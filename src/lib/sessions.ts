import "server-only";
import { ids, num, readTable, str } from "./airtable";
import { attendanceKind, isActive, loadCohorts, loadFellows, WEEKS, type Cohort } from "./intro";

// Each cohort's six sessions as they actually happened: weekly from the first
// meeting, skipping "No sessions" dates, with moves and substitutes applied
// (same rules as the old portal's buildSessions), and who was at each.

type Change = {
  kind: string;
  cohortIds: string[];
  from: string;
  to: string;
  week: number | null;
  newDate: string;
  start: string;
  end: string;
  subId: string;
  subName: string;
  status: string;
  note: string;
};

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export type Person = { id: string; name: string };
export type Cell = {
  week: number;
  date: string | null;
  time: string;
  moved: boolean;
  sub: string;
  present: Person[];
  absent: (Person & { warned: boolean })[];
  unmarked: Person[];
  away: (Person & { to: string })[];
  visitors: (Person & { from: string; came: boolean })[];
  feedback: number;
  report: boolean;
};
export type CohortSessions = { cohort: Cohort; cells: Cell[] };
export type Request = {
  id: string;
  fellow: string;
  kind: string;
  week: number | null;
  date: string;
  from: string;
  to: string;
  status: string;
  reason: string;
  decidedBy: string;
};
export type SessionsData = { rows: CohortSessions[]; requests: Request[]; changes: (Change & { cohorts: string })[]; today: string };

export async function loadSessions(baseId: string): Promise<SessionsData> {
  const [cohorts, fellows, facilitators, changeRows, visits, requestRows, feedback, reports] = await Promise.all([
    loadCohorts(baseId),
    loadFellows(baseId),
    readTable(baseId, "Facilitators", ["Full Name"]),
    readTable(baseId, "Session Changes", ["Kind", "Cohorts", "From", "To", "Week", "New date", "Start time", "End time", "Substitute", "Substitute name", "Status", "Note"]),
    readTable(baseId, "Cohort Visits", ["Fellow", "Cohort", "Week", "Planned"]),
    readTable(baseId, "Session Requests", ["Fellow", "Week", "Date", "From cohort", "To cohort", "Kind", "Status", "Reason", "Decided by"]),
    readTable(baseId, "participant feedback form", ["Week", "Cohort"]),
    readTable(baseId, "facilitator feedback form", ["Week", "Cohort"]),
  ]);

  const facName = new Map(facilitators.map((f) => [f.id, str(f.fields["Full Name"])]));
  const fellowName = new Map(fellows.map((f) => [f.id, f.name]));
  const cohortName = new Map(cohorts.map((c) => [c.id, c.name]));
  const names = (xs: string[]) => xs.map((x) => cohortName.get(x) ?? "").filter(Boolean).join(", ");

  const changes: Change[] = changeRows.map((r) => {
    const f = r.fields;
    return {
      kind: str(f["Kind"]), cohortIds: ids(f["Cohorts"]), from: str(f["From"]), to: str(f["To"]), week: num(f["Week"]),
      newDate: str(f["New date"]), start: str(f["Start time"]), end: str(f["End time"]),
      subId: ids(f["Substitute"])[0] ?? "", subName: str(f["Substitute name"]), status: str(f["Status"]), note: str(f["Note"]),
    };
  });

  const weekOf = (v: unknown) => num(v) ?? Number(/\d+/.exec(str(v))?.[0] ?? NaN);

  const rows: CohortSessions[] = cohorts.map((c) => {
    // Dates
    const mine = (x: Change) => x.status === "Approved" && (x.cohortIds.length === 0 || x.cohortIds.includes(c.id));
    const blocks = changes.filter((x) => x.kind === "No sessions" && mine(x) && x.from);
    const dates: (string | null)[] = [];
    if (c.first) {
      for (let k = 0; dates.length < WEEKS.length && k < 60; k++) {
        const d = addDays(c.first, 7 * k);
        if (!blocks.some((b) => b.from <= d && d <= (b.to || b.from))) dates.push(d);
      }
    }
    const home = fellows.filter((f) => f.cohortId === c.id && isActive(f));

    const cells: Cell[] = WEEKS.map((w, i) => {
      const at = (kind: string) => changes.filter((x) => x.kind === kind && x.week === w && x.status === "Approved" && x.cohortIds.includes(c.id)).at(-1);
      const move = at("Moved");
      const sub = at("Substitute");
      const cell: Cell = {
        week: w,
        date: move?.newDate || dates[i] || null,
        time: move?.start ? `${move.start}${move.end ? `–${move.end}` : ""}` : c.time,
        moved: !!move,
        sub: sub ? sub.subName || facName.get(sub.subId) || "Substitute" : "",
        present: [], absent: [], unmarked: [], away: [], visitors: [],
        feedback: feedback.filter((r) => weekOf(r.fields["Week"]) === w && ids(r.fields["Cohort"]).includes(c.id)).length,
        report: reports.some((r) => weekOf(r.fields["Week"]) === w && ids(r.fields["Cohort"]).includes(c.id)),
      };
      for (const f of home) {
        const a = f.attendance[i];
        const visit = visits.find((v) => ids(v.fields["Fellow"]).includes(f.id) && num(v.fields["Week"]) === w);
        const p = { id: f.id, name: f.name };
        if (a === "Attended different cohort" || (visit && !ids(visit.fields["Cohort"]).includes(c.id))) {
          cell.away.push({ ...p, to: names(visit ? ids(visit.fields["Cohort"]) : []) || "another cohort" });
        } else {
          const k = attendanceKind(a);
          if (k === "present") cell.present.push(p);
          else if (k === "absent") cell.absent.push({ ...p, warned: a === "Absent with warning" });
          else cell.unmarked.push(p);
        }
      }
      for (const v of visits) {
        if (num(v.fields["Week"]) !== w || !ids(v.fields["Cohort"]).includes(c.id)) continue;
        const fid = ids(v.fields["Fellow"])[0];
        const f = fellows.find((x) => x.id === fid);
        if (!f || f.cohortId === c.id) continue;
        // The host ticks "Present", which clears Planned.
        cell.visitors.push({ id: f.id, name: f.name, from: (f.cohortId && cohortName.get(f.cohortId)) || "", came: !v.fields["Planned"] });
      }
      return cell;
    });
    return { cohort: c, cells };
  });

  const requests: Request[] = requestRows
    .map((r) => {
      const f = r.fields;
      return {
        id: r.id,
        fellow: ids(f["Fellow"]).map((x) => fellowName.get(x) ?? "").filter(Boolean).join(", ") || "Unknown fellow",
        kind: str(f["Kind"]), week: num(f["Week"]), date: str(f["Date"]),
        from: names(ids(f["From cohort"])), to: names(ids(f["To cohort"])),
        status: str(f["Status"]) || "Pending", reason: str(f["Reason"]), decidedBy: str(f["Decided by"]),
      };
    })
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  return {
    rows,
    requests,
    changes: changes.filter((x) => x.status !== "Declined").map((x) => ({ ...x, cohorts: x.cohortIds.length ? names(x.cohortIds) : "All cohorts" })),
    today: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date()),
  };
}
