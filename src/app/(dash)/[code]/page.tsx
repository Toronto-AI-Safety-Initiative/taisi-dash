import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { introBase } from "@/lib/programs";
import { introOverview } from "@/lib/intro";
import { ColumnChart, Shifts } from "@/components/Charts";
import Link from "next/link";
import { isEditable } from "@/lib/people";
import { getChanges, getSignupRequests } from "@/fp/lib/data";
import { getRequests, isOpen } from "@/fp/lib/requests";
import { PreviewLink } from "./PreviewMenu";
import { Messages } from "./Messages";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `${(await params).code.toUpperCase()} Intro Fellowship` };
}

const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
const one = (x: number | null) => (x == null ? "–" : x.toFixed(1));

export default async function Overview({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib) notFound();
  const editable = isEditable(code);
  const [o, waiting] = await Promise.all([introOverview(ib), editable ? waitingCounts() : Promise.resolve(null)]);

  const done = o.status === "finished";
  const sentence =
    o.status === "upcoming"
      ? `${o.active} fellows in ${o.cohorts} cohorts so far.`
      : `${o.active} fellows ${done ? "took" : "are taking"} part across ${o.cohorts} cohorts led by ${o.facilitators} facilitators. ${o.completed} ${done ? "came to" : "have come to"} four or more of the six sessions.`;

  const base = `/${code.toLowerCase()}`;
  return (
    <>
      {waiting && (waiting.requests > 0 || waiting.cantMake > 0 || waiting.signups > 0) && (
        <p className="notice" style={{ marginTop: 28 }}>
          Waiting for you:{" "}
          {[
            waiting.requests > 0 && <Link key="r" href={`${base}/sessions`}>{waiting.requests} {waiting.requests === 1 ? "request" : "requests"} from fellows</Link>,
            waiting.cantMake > 0 && <Link key="c" href={`${base}/sessions`}>{waiting.cantMake} {waiting.cantMake === 1 ? "facilitator" : "facilitators"} who can&apos;t make a session</Link>,
            waiting.signups > 0 && <Link key="s" href={`${base}/fellows`}>{waiting.signups} {waiting.signups === 1 ? "sign-up" : "sign-ups"} to match</Link>,
          ]
            .filter(Boolean)
            .flatMap((x, i) => (i ? [" · ", x] : [x]))}
        </p>
      )}
      <section className="figures">
        <div className="figure">
          <div className="value num">{o.applicants || "–"}</div>
          <div className="label">Applied</div>
          {o.accepted > 0 && <div className="note">{o.accepted} accepted</div>}
        </div>
        <div className="figure">
          <div className="value num">{o.active}</div>
          <div className="label">Fellows taking part</div>
          {o.fellows > o.active && <div className="note">{o.fellows - o.active} dropped, declined or deferred</div>}
        </div>
        <div className="figure">
          <div className="value num">{pct(o.attendanceRate)}</div>
          <div className="label">Attendance</div>
          <div className="note">of marked sessions</div>
        </div>
        <div className="figure">
          <div className="value num">{one(o.sessionRating)}<small>/10</small></div>
          <div className="label">Session rating</div>
          <div className="note">{o.feedbackCount} feedback forms</div>
        </div>
        {o.survey && (
          <div className="figure">
            <div className="value num">{one(o.survey.overall)}<small>/10</small></div>
            <div className="label">Fellowship rating</div>
            <div className="note">
              {o.survey.responses} end surveys{o.survey.nps != null ? ` · NPS ${o.survey.nps > 0 ? "+" : ""}${o.survey.nps}` : ""}
            </div>
          </div>
        )}
      </section>
      <p className="lead" style={{ marginTop: 20, maxWidth: "44em" }}>{sentence}</p>

      <div className="split">
        <section className="section">
          <div className="section-head"><h2>Attendance</h2></div>
          <ColumnChart
            max={1}
            caption="Share of fellows marked present each week. Unmarked fellows are left out."
            cols={o.weeks.map((w) => {
              const marked = w.present + w.absent;
              const v = marked ? w.present / marked : null;
              return {
                label: `Week ${w.week}`,
                value: v,
                display: pct(v),
                detail: `Week ${w.week}: ${w.present} present, ${w.absent} absent, ${w.unmarked} not marked`,
              };
            })}
          />
        </section>
        <section className="section">
          <div className="section-head"><h2>Session ratings</h2></div>
          <ColumnChart
            max={10}
            caption="Average overall session rating from fellows' weekly feedback, out of 10."
            cols={o.weeks.map((w) => ({
              label: `Week ${w.week}`,
              value: w.rating,
              display: one(w.rating),
              detail: `Week ${w.week}: ${w.feedback} responses, average ${one(w.rating)}`,
            }))}
          />
        </section>
      </div>

      {o.survey && o.survey.shifts.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>What changed for fellows</h2>
            <p>Confirmation form at the start against the end of fellowship survey, 1 to 7, fellows who answered both.</p>
          </div>
          <Shifts rows={o.survey.shifts} />
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Cohorts</h2>
          <p>{o.cohorts} cohorts</p>
        </div>
        {o.cohortRows.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Cohort</th>
                  <th>Track</th>
                  <th>When and where</th>
                  <th className="r">Fellows</th>
                  <th className="r">Attendance</th>
                  <th className="r">Session rating</th>
                  {editable && <th className="r"></th>}
                </tr>
              </thead>
              <tbody>
                {o.cohortRows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className="name">{c.name}</span>
                      <span className="sub">{c.facilitators.join(", ") || "No facilitator"}</span>
                    </td>
                    <td>{c.track && <span className={`pill${c.track === "Governance" ? " gov" : ""}`}>{c.track}</span>}</td>
                    <td>
                      {[c.day && `${c.day}s`, c.time].filter(Boolean).join(", ") || "–"}
                      {c.location && <span className="sub">{c.location}</span>}
                    </td>
                    <td className="r">{c.active}{c.fellows > c.active && <span className="sub">of {c.fellows}</span>}</td>
                    <td className="r">{pct(c.rate)}</td>
                    <td className="r">{one(c.rating)}{c.responses > 0 && <span className="sub">{c.responses} forms</span>}</td>
                    {editable && (
                      <td className="r">
                        <PreviewLink code={code} kind="fellow" id={c.id} title={`The portal as a fellow in ${c.name} sees it`}>Preview</PreviewLink>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No cohorts yet.</p>
        )}
      </section>
      {editable && <Messages code={code} />}
    </>
  );
}

// Decisions waiting on an admin, linked from the top of the Overview.
async function waitingCounts() {
  const [requests, changes, signups] = await Promise.all([getRequests(), getChanges(), getSignupRequests()]);
  return {
    requests: requests.filter(isOpen).length,
    cantMake: changes.filter((c) => c.kind === "Can't facilitate" && c.status === "Pending").length,
    signups: signups.length,
  };
}
