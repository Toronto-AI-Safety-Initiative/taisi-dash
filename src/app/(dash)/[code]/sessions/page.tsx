import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { introBase } from "@/lib/programs";
import { loadSessions, type SessionsData } from "@/lib/sessions";
import { isEditable } from "@/lib/people";
import { getChanges, getRoster, getVisits } from "@/fp/lib/data";
import { describe, getRequests, isOpen } from "@/fp/lib/requests";
import { torontoToday } from "@/fp/lib/schedule";
import { SessionGrid } from "./SessionGrid";
import { Queue, ScheduleChanges, type EditData } from "./SessionsAdmin";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Sessions · ${(await params).code.toUpperCase()}` };
}

const STATUS_ORDER = ["Pending", "Waiting", "Approved", "Noted", "Declined", "Withdrawn"];

export default async function Sessions({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib) notFound();
  const editable = isEditable(code);
  const [data, edit] = await Promise.all([loadSessions(ib.base.id), editable ? editData() : Promise.resolve(null)]);

  return (
    <>
      {edit && (edit.asks.length > 0 || edit.cantMake.length > 0) && (
        <section className="section" style={{ paddingTop: 32 }}>
          <div className="section-head">
            <h2>To decide</h2>
          </div>
          <Queue edit={edit} />
        </section>
      )}

      <section className="section" style={{ paddingTop: 32 }}>
        <SessionGrid rows={data.rows} today={data.today} edit={edit} />
      </section>

      {edit ? (
        <section className="section">
          <div className="section-head">
            <h2>Schedule changes</h2>
          </div>
          <ScheduleChanges edit={edit} />
        </section>
      ) : (
        <ReadOnlyChanges data={data} />
      )}

      <RequestHistory data={data} />
    </>
  );
}

// What the editing controls need, from the ported portal's data (F26 by ID).
async function editData(): Promise<EditData> {
  const [roster, visits, requests, changes] = await Promise.all([getRoster(), getVisits(), getRequests(), getChanges()]);
  const today = torontoToday();
  const open = requests.filter(isOpen);
  const label = (id: string) => roster.cohorts.find((c) => c.id === id)?.label ?? "a cohort";
  return {
    today,
    cohorts: roster.cohorts.map((c) => ({
      id: c.id,
      label: c.label,
      facilitators: c.facilitatorNames.join(", "),
      sessions: c.sessions.map((s) => ({ week: s.week, date: s.date, start: s.start, end: s.end, sub: s.sub, moved: s.moved })),
    })),
    fellows: roster.fellows
      .filter((f) => !f.status)
      .map((f) => ({ id: f.id, name: f.name, home: f.cohortIds[0] ?? "", attendance: f.attendance }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    visits: visits.map((v) => ({ fellowId: v.fellowId, cohortId: v.cohortId, week: v.week, planned: v.planned })),
    facilitators: roster.facilitators.map((f) => ({ id: f.id, name: f.name })).sort((a, b) => a.name.localeCompare(b.name)),
    asks: describe(open, { fellows: roster.fellows, cohorts: roster.cohorts, visits, requests }, () => true).map((r) => ({
      id: r.id,
      permanent: r.permanent,
      name: r.name,
      when: r.when,
      from: r.from,
      to: r.to,
      reason: r.reason,
      sent: r.sent,
      toCount: r.toCount,
    })),
    cantMake: changes
      .filter((c) => c.kind === "Can't facilitate" && c.status === "Pending")
      .map((c) => {
        const cohort = roster.cohorts.find((x) => x.id === c.cohortIds[0]);
        const s = cohort?.sessions.find((x) => x.week === c.week);
        return {
          id: c.id,
          who: roster.facilitators.find((f) => f.id === c.facilitatorIds[0])?.name || c.createdBy,
          whoId: c.facilitatorIds[0] ?? "",
          cohort: label(c.cohortIds[0]),
          week: c.week,
          date: s?.date ?? "",
          start: s?.start ?? "",
          end: s?.end ?? "",
          note: c.note,
          subId: c.subId,
          subName: c.subName || roster.facilitators.find((f) => f.id === c.subId)?.name || "",
        };
      }),
    changes: changes
      .filter((c) => c.status === "Approved" && c.kind !== "Can't facilitate")
      .map((c) => ({
        id: c.id,
        kind: c.kind,
        cohorts: c.cohortIds.length ? c.cohortIds.map(label).join(", ") : "All cohorts",
        from: c.from,
        to: c.to,
        week: c.week,
        newDate: c.newDate,
        start: c.start,
        end: c.end,
        sub: c.subName || roster.facilitators.find((f) => f.id === c.subId)?.name || "",
        note: c.note,
        single: c.cohortIds.length === 1,
      })),
  };
}

function ReadOnlyChanges({ data }: { data: SessionsData }) {
  if (!data.changes.length) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Schedule changes</h2>
      </div>
      <ul className="plain-list">
        {data.changes.map((c, i) => (
          <li key={i}>
            <span className="pill">{c.kind}</span>
            <span>
              <b>{c.cohorts}</b>
              {c.kind === "No sessions" && ` · ${c.from}${c.to && c.to !== c.from ? ` to ${c.to}` : ""}`}
              {c.week != null && ` · week ${c.week}`}
              {c.newDate && ` · moved to ${c.newDate}`}
              {c.subName && ` · led by ${c.subName}`}
              {c.status !== "Approved" && ` · ${c.status.toLowerCase()}`}
            </span>
            {c.note && <span className="muted">{c.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RequestHistory({ data }: { data: SessionsData }) {
  const counts = STATUS_ORDER.map((s) => [s, data.requests.filter((r) => r.status === s).length] as const).filter(([, n]) => n > 0);
  return (
    <section className="section">
      <div className="section-head">
        <h2>Requests</h2>
        <p>{counts.map(([s, n]) => `${n} ${s.toLowerCase()}`).join(" · ") || "None"}</p>
      </div>
      {data.requests.length ? (
        <details>
          <summary className="link-btn" style={{ cursor: "pointer", marginBottom: 12 }}>Show</summary>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Fellow</th>
                  <th>Asked for</th>
                  <th>Week</th>
                  <th>Status</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {data.requests.map((r) => (
                  <tr key={r.id}>
                    <td className="name">{r.fellow}</td>
                    <td>
                      {r.kind === "Permanent change" ? "Change cohort" : r.to ? "Switch for a week" : "Miss a session"}
                      <span className="sub">{[r.from, r.to].filter(Boolean).join(" → ")}</span>
                    </td>
                    <td className="num">{r.kind === "Permanent change" ? "–" : r.week ?? "–"}</td>
                    <td>
                      <span className={`pill${r.status === "Declined" || r.status === "Withdrawn" ? " out" : r.status === "Pending" || r.status === "Waiting" ? " gov" : ""}`}>{r.status}</span>
                      {r.decidedBy && <span className="sub">{r.decidedBy}</span>}
                    </td>
                    <td className="muted" style={{ maxWidth: 360 }}>{r.reason || "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : (
        <p className="empty">No requests.</p>
      )}
    </section>
  );
}
