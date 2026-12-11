import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { introBase } from "@/lib/programs";
import { loadSessions } from "@/lib/sessions";
import { SessionGrid } from "./SessionGrid";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Sessions · ${(await params).code.toUpperCase()}` };
}

const STATUS_ORDER = ["Pending", "Waiting", "Approved", "Noted", "Declined", "Withdrawn"];

export default async function Sessions({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib) notFound();
  const data = await loadSessions(ib.base.id);
  const open = data.requests.filter((r) => r.status === "Pending" || r.status === "Waiting");
  const counts = STATUS_ORDER.map((s) => [s, data.requests.filter((r) => r.status === s).length] as const).filter(([, n]) => n > 0);

  return (
    <>
      <section className="section" style={{ paddingTop: 32 }}>
        <SessionGrid rows={data.rows} today={data.today} />
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Requests from fellows</h2>
          <p>{counts.map(([s, n]) => `${n} ${s.toLowerCase()}`).join(" · ") || "None"}</p>
        </div>
        {open.length > 0 && (
          <p className="notice" style={{ marginBottom: 16 }}>
            {open.length} waiting for a decision. Deciding from the portal comes with S27; for now use the old admin.
          </p>
        )}
        {data.requests.length ? (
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
        ) : (
          <p className="empty">No requests.</p>
        )}
      </section>

      {data.changes.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Schedule changes</h2>
            <p>Weeks off, moved sessions and substitutes</p>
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
      )}
    </>
  );
}
