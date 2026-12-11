import "server-only";
import { airtableUrl, findTable, ids, num, readTable, str, type AirtableRecord } from "./airtable";
import type { IntroBase, Term } from "./programs";

// Reads an intro fellowship base by table and field names. Works on any
// "<term> Intro" base: sections whose tables or fields are missing (older
// bases from before the portal) come back empty instead of failing.

export const WEEKS = [1, 2, 3, 4, 5, 6] as const;
const PRESENT = new Set(["Fully present", "Left early", "Attended different cohort"]);
const ABSENT = new Set(["Absent without warning", "Absent with warning"]);
const INACTIVE = new Set(["Dropped out", "Declined", "Deferred to winter"]);

export type Status = "upcoming" | "running" | "finished";

export type Cohort = {
  id: string;
  name: string;
  facilitators: string[];
  track: string;
  day: string;
  time: string;
  start: string;
  end: string;
  location: string;
  first: string | null;
  last: string | null;
};

export type Fellow = {
  id: string;
  name: string;
  email: string;
  cohortId: string | null;
  status: string; // "" when taking part
  attendance: string[]; // index 0 = week 1
  feedbackWeeks: number[];
};

// Older bases keep free text ("Thursday 7 pm Oct 9th") in the date columns; only real dates count.
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

export async function loadCohorts(baseId: string): Promise<Cohort[]> {
  const rows = await readTable(baseId, "Cohorts", [
    "Cohort Name", "Group name", "Full Name (from Facilitator)", "Track", "Program", "Meeting day",
    "Start time", "End time", "Time", "Meeting location", "First meeting time", "Last meeting time",
  ]);
  return rows
    .map((r) => {
      const f = r.fields;
      const time = f["Start time"] ? `${str(f["Start time"])}${f["End time"] ? `–${str(f["End time"])}` : ""}` : str(f["Time"]);
      return {
        id: r.id,
        // The formula gives "Shivam -  - 5" when a part is empty.
        name: str(f["Cohort Name"]).split(/\s+[-–·](?=\s|$)/).map((s) => s.trim()).filter(Boolean).join(" · ") || str(f["Group name"]) || "Unnamed cohort",
        facilitators: (Array.isArray(f["Full Name (from Facilitator)"]) ? (f["Full Name (from Facilitator)"] as unknown[]) : []).map(str).filter(Boolean),
        track: shortTrack(str(f["Track"]) || str(f["Program"])),
        day: str(f["Meeting day"]),
        time,
        start: str(f["Start time"]),
        end: str(f["End time"]),
        location: str(f["Meeting location"]),
        first: day(f["First meeting time"]),
        last: day(f["Last meeting time"]),
      };
    })
    .sort((a, b) => dayIndex(a.day) - dayIndex(b.day) || a.name.localeCompare(b.name));
}

function shortTrack(t: string) {
  if (/governance|policy/i.test(t)) return "Governance";
  if (/fundamentals|alignment|technical/i.test(t)) return "Technical";
  return t;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const dayIndex = (d: string) => (DAYS.indexOf(d) + 8) % 8;

export async function loadFellows(baseId: string): Promise<Fellow[]> {
  const rows = await readTable(baseId, "Fellows", [
    "Name", "Email", "Cohort", "Status", "Feedback given", ...WEEKS.map((w) => `Week ${w} attendance`),
  ]);
  return rows
    .map((r) => {
      const f = r.fields;
      return {
        id: r.id,
        name: str(f["Name"]).trim(),
        email: str(f["Email"]),
        cohortId: ids(f["Cohort"])[0] ?? null,
        status: str(f["Status"]),
        attendance: WEEKS.map((w) => str(f[`Week ${w} attendance`])),
        feedbackWeeks: (Array.isArray(f["Feedback given"]) ? (f["Feedback given"] as string[]) : [])
          .map((s) => Number(/\d+/.exec(s)?.[0]))
          .filter(Boolean),
      };
    })
    .filter((f) => f.name)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const isActive = (f: Fellow) => !INACTIVE.has(f.status);
export const presentCount = (f: Fellow) => f.attendance.filter((a) => PRESENT.has(a)).length;
export const attendanceKind = (a: string): "present" | "absent" | "other" | "none" =>
  PRESENT.has(a) ? "present" : ABSENT.has(a) ? "absent" : a ? "other" : "none";

function statusFrom(term: Term, cohorts: Cohort[], today = new Date()): { status: Status; first: string | null; last: string | null } {
  // Trust cohort dates only when they sit near the term (S26's base has last
  // meetings before its first ones, for instance).
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const lo = iso(new Date(term.start.getTime() - 60 * 86_400_000));
  const hi = iso(new Date(term.end.getTime() + 45 * 86_400_000));
  const near = (x: string | null): x is string => !!x && x >= lo && x <= hi;
  const firsts = cohorts.map((c) => c.first).filter(near).sort();
  const first = firsts[0] ?? null;
  const lasts = cohorts.map((c) => c.last).filter(near).filter((x) => !first || x >= first).sort();
  const last = lasts[lasts.length - 1] ?? null;
  const t = today.toISOString().slice(0, 10);
  const start = first ?? term.start.toISOString().slice(0, 10);
  const end = last ?? term.end.toISOString().slice(0, 10);
  return { status: t < start ? "upcoming" : t > end ? "finished" : "running", first, last };
}

// ---------- tile summary (home page) ----------

export type IntroSummary = {
  code: string;
  term: Term;
  baseId: string;
  status: Status;
  first: string | null;
  last: string | null;
  fellows: number;
  active: number;
  cohorts: number;
  facilitators: number;
  hasPortal: boolean; // has the tables the portal pages need
  error?: string;
};

export async function introSummary({ base, term }: IntroBase): Promise<IntroSummary> {
  const blank = { code: term.code, term, baseId: base.id, first: null, last: null, fellows: 0, active: 0, cohorts: 0, facilitators: 0 };
  try {
    const [cohorts, fellows, facilitators, weeks] = await Promise.all([
      loadCohorts(base.id),
      loadFellows(base.id),
      readTable(base.id, "Facilitators", ["Full Name"]),
      findTable(base.id, "Weeks"),
    ]);
    return {
      ...blank,
      ...statusFrom(term, cohorts),
      fellows: fellows.length,
      active: fellows.filter(isActive).length,
      cohorts: cohorts.length,
      facilitators: facilitators.length,
      hasPortal: !!weeks,
    };
  } catch (e) {
    return { ...blank, status: "upcoming", hasPortal: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ---------- overview ----------

export type WeekAttendance = { week: number; present: number; absent: number; unmarked: number; feedback: number; rating: number | null };
export type CohortRow = Cohort & { fellows: number; active: number; rate: number | null; rating: number | null; responses: number };
export type Shift = { label: string; question: string; start: number; end: number; n: number };

export type Overview = IntroSummary & {
  airtable: string;
  applicants: number;
  accepted: number;
  completed: number; // active fellows at 4+ of 6 sessions
  attendanceRate: number | null;
  weeks: WeekAttendance[];
  cohortRows: CohortRow[];
  fellowList: (Fellow & { cohort: string })[];
  sessionRating: number | null;
  facilitationRating: number | null;
  feedbackCount: number;
  survey: { responses: number; overall: number | null; nps: number | null; shifts: Shift[] } | null;
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const norm = (s: string) => s.replace(/[‘’]/g, "'").trim();

// The confirmation form (start) and end of fellowship survey (end) ask the
// same 1 to 7 questions; the career one gained "full-time" at the end.
const PAIRED: { label: string; start: string; end?: string }[] = [
  { label: "Could explain AI risk to a friend", start: "I could explain to a smart friend, in under 5 minutes, why some researchers think advanced AI could pose catastrophic risks." },
  { label: "Can name 5 AI safety organizations", start: "I can name at least 5 organizations working on AI safety and roughly what each one focuses on." },
  { label: "Understands the labs' safety work", start: "I understand what the major AI labs are doing on safety and how their approaches differ." },
  { label: "Knows their first steps into the field", start: "If I wanted to start working in AI safety tomorrow, I would know exactly what my first steps should be." },
  { label: "Knows the problem they want to work on", start: "I know what specific problem in AI safety I'd like to contribute to, or the way I'd like to contribute." },
  { label: "Knows which skills they're missing", start: "I have a realistic sense of which skills I'm missing for the kind of AI safety work I'd want to do." },
  { label: "Likely to pursue an AI safety career", start: "How likely are you to pursue a career in AI safety?", end: "How likely are you to pursue a career in AI safety full-time?" },
];

function field(r: AirtableRecord, name: string): unknown {
  const want = norm(name);
  for (const [k, v] of Object.entries(r.fields)) if (norm(k) === want) return v;
  return undefined;
}

export async function introOverview(ib: IntroBase): Promise<Overview> {
  const baseId = ib.base.id;
  const [summary, cohorts, fellows, applicants, feedback, confirmations, surveys] = await Promise.all([
    introSummary(ib),
    loadCohorts(baseId),
    loadFellows(baseId),
    readTable(baseId, "Applicants", ["Application decision"]),
    readTable(baseId, "participant feedback form", ["Week", "Overall session rating", "Facilitation rating", "Cohort"]),
    readTable(baseId, "Confirmation Form"),
    readTable(baseId, "End of Fellowship Survey"),
  ]);

  const active = fellows.filter(isActive);
  const cohortName = new Map(cohorts.map((c) => [c.id, c.name]));

  const weeks: WeekAttendance[] = WEEKS.map((w, i) => {
    let present = 0, absent = 0, unmarked = 0;
    for (const f of active) {
      const k = attendanceKind(f.attendance[i]);
      if (k === "present") present++;
      else if (k === "absent") absent++;
      else unmarked++;
    }
    const rows = feedback.filter((r) => str(r.fields["Week"]) === `Week ${w}`);
    return {
      week: w, present, absent, unmarked, feedback: rows.length,
      rating: mean(rows.map((r) => num(r.fields["Overall session rating"])).filter((x): x is number => x != null)),
    };
  });
  const marked = weeks.reduce((a, w) => a + w.present + w.absent, 0);
  const attended = weeks.reduce((a, w) => a + w.present, 0);

  const cohortRows: CohortRow[] = cohorts.map((c) => {
    const mine = fellows.filter((f) => f.cohortId === c.id);
    const act = mine.filter(isActive);
    let p = 0, m = 0;
    for (const f of act) for (const a of f.attendance) {
      const k = attendanceKind(a);
      if (k === "present") { p++; m++; } else if (k === "absent") m++;
    }
    const fb = feedback.filter((r) => ids(r.fields["Cohort"]).includes(c.id));
    return {
      ...c, fellows: mine.length, active: act.length, rate: m ? p / m : null, responses: fb.length,
      rating: mean(fb.map((r) => num(r.fields["Overall session rating"])).filter((x): x is number => x != null)),
    };
  });

  const ratings = (key: string) => feedback.map((r) => num(r.fields[key])).filter((x): x is number => x != null);

  let survey: Overview["survey"] = null;
  if (surveys.length) {
    const startBy = new Map<string, AirtableRecord>();
    for (const c of confirmations) for (const id of ids(c.fields["Fellow"])) startBy.set(id, c);
    const shifts: Shift[] = PAIRED.map((q) => {
      const s: number[] = [], e: number[] = [];
      for (const sv of surveys) {
        const fellowId = ids(sv.fields["Fellow"])[0] ?? str(sv.fields["Key"]);
        const start = startBy.get(fellowId);
        const a = start ? num(field(start, q.start)) : null;
        const b = num(field(sv, q.end ?? q.start));
        if (a != null && b != null) { s.push(a); e.push(b); }
      }
      return { label: q.label, question: q.end ?? q.start, start: mean(s) ?? 0, end: mean(e) ?? 0, n: s.length };
    }).filter((x) => x.n > 0);
    const rec = surveys.map((r) => num(field(r, "How likely are you to recommend the fellowship to a friend?"))).filter((x): x is number => x != null);
    survey = {
      responses: surveys.length,
      overall: mean(surveys.map((r) => num(field(r, "Overall, how would you rate the fellowship?"))).filter((x): x is number => x != null)),
      nps: rec.length ? Math.round(((rec.filter((x) => x >= 9).length - rec.filter((x) => x <= 6).length) / rec.length) * 100) : null,
      shifts,
    };
  }

  return {
    ...summary,
    airtable: airtableUrl(baseId),
    applicants: applicants.length,
    accepted: applicants.filter((r) => str(r.fields["Application decision"]) === "Accept").length,
    completed: active.filter((f) => presentCount(f) >= 4).length,
    attendanceRate: marked ? attended / marked : null,
    weeks,
    cohortRows,
    fellowList: fellows.map((f) => ({ ...f, cohort: (f.cohortId && cohortName.get(f.cohortId)) || "No cohort" })),
    sessionRating: mean(ratings("Overall session rating")),
    facilitationRating: mean(ratings("Facilitation rating")),
    feedbackCount: feedback.length,
    survey,
  };
}
