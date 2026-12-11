"use client";

import { useMemo, useState } from "react";
import { FilterMenu } from "@/components/Filters";
import { CopyButton, Drawer, Field, useAction } from "@/components/Edit";
import { ATTENDANCE_CHOICES, MarkKey, MarkPicker } from "@/components/Marks";
import { FELLOW_STATUSES } from "@/fp/lib/schema";
import { PreviewLink } from "../PreviewMenu";

type Answer = { q: string; a: string };
export type FellowRow = {
  id: string;
  name: string;
  email: string;
  discord: string;
  account: string;
  confirmed: boolean;
  status: string;
  statusReason: string;
  cohortId: string;
  cohort: string;
  attendance: Record<number, string>;
  held: Record<number, boolean>;
  moves: { week: number; label: string }[];
  visited: Record<number, string>;
  highlights: { week: number; by: string; note: string }[];
  feedback: number[];
  answers: Record<number, Answer[] | null>;
  background: { major: string; year: string; track: string; prior: string; hopes: string; ml: string; links: string; resume: { name: string; url: string }[] } | null;
  sent: { subject: string; sentAt: string; body: string }[];
};
export type FacilitatorRow = { id: string; name: string; email: string; account: string; cohorts: string; weeks: Record<number, string> };
type CohortOpt = { id: string; label: string; meeting: string };
type Signup = { id: string; email: string; name: string; created: string };
type Candidate = { id: string; role: "fellow" | "facilitator"; name: string; detail: string };

const WEEKS = [1, 2, 3, 4, 5, 6];
const CAME = ["Fully present", "Left early", "Attended different cohort"];
const SHOW = [
  { key: "active", label: "Taking part" },
  { key: "noAccount", label: "No account yet" },
  { key: "notConfirmed", label: "Confirmation form not filled in" },
  { key: "highlighted", label: "Highlighted by a facilitator" },
  { key: "left", label: "Dropped out, declined or deferred" },
  { key: "all", label: "Everyone" },
] as const;
type Show = (typeof SHOW)[number]["key"];

const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" }) : "");

export function PeopleAdmin({
  code,
  fellows,
  facilitators,
  cohorts,
  signups,
  candidates,
}: {
  code: string;
  fellows: FellowRow[];
  facilitators: FacilitatorRow[];
  cohorts: CohortOpt[];
  signups: Signup[];
  candidates: Candidate[];
}) {
  const [q, setQ] = useState("");
  const [cohort, setCohort] = useState("");
  const [show, setShow] = useState<Show>("active");
  const [openId, setOpenId] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const open = fellows.find((f) => f.id === openId) ?? null;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return fellows
      .filter((f) => {
        if (show === "left") { if (!f.status) return false; }
        else if (show !== "all" && f.status) return false;
        if (show === "noAccount" && f.account) return false;
        if (show === "notConfirmed" && f.confirmed) return false;
        if (show === "highlighted" && !f.highlights.length) return false;
        if (cohort === "none" ? f.cohortId : cohort && f.cohortId !== cohort) return false;
        return !needle || f.name.toLowerCase().includes(needle) || f.email.toLowerCase().includes(needle) || f.discord.toLowerCase().includes(needle);
      })
      .sort((a, b) => a.cohort.localeCompare(b.cohort) || a.name.localeCompare(b.name));
  }, [fellows, q, cohort, show]);

  const taking = fellows.filter((f) => !f.status);
  const emails = shown.filter((f) => f.email).map((f) => f.email);

  function mark(f: FellowRow, week: number, status: string | null) {
    void run(`${f.id}:${week}`, "PUT", "/api/attendance", { cohort: f.cohortId, week, fellow: f.id, status });
  }

  return (
    <>
      {signups.length > 0 && (
        <section className="section" style={{ paddingTop: 32 }}>
          <div className="section-head">
            <h2>Sign-ups to match</h2>
          </div>
          <div className="queue">
            {signups.map((s) => <SignupCard key={s.id} signup={s} candidates={candidates} />)}
          </div>
        </section>
      )}

      <section className="section" style={{ paddingTop: 32 }}>
        <div className="filterbar">
          <input className="search" type="search" placeholder="Search fellows" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search fellows" />
          <FilterMenu
            label="Cohort"
            value={cohort}
            onSelect={setCohort}
            choices={[{ key: "", label: "All" }, ...cohorts.map((c) => ({ key: c.id, label: c.label })), { key: "none", label: "Not in a cohort" }]}
          />
          <FilterMenu label="Show" value={show} onSelect={(k) => setShow(k as Show)} choices={SHOW.map((s) => ({ key: s.key, label: s.label }))} />
          <span className="count">
            {shown.length} fellows
            {emails.length > 0 && <> · <CopyButton text={emails.join(", ")} label={`Copy ${emails.length === 1 ? "email" : `${emails.length} emails`}`} /></>}
          </span>
        </div>
        <p className="muted" style={{ fontSize: 14, margin: "-4px 0 16px" }}>
          {taking.filter((f) => f.confirmed).length} of {taking.length} filled in the confirmation form · {taking.filter((f) => f.account).length} have an account ·{" "}
          {taking.filter((f) => f.discord).length} gave a Discord ID
        </p>
        {error && <p className="err" style={{ marginBottom: 12 }}>{error}</p>}

        {shown.length ? (
          <div className={`table-wrap${busy ? " busy" : ""}`}>
            <table className="data">
              <thead>
                <tr>
                  <th>Fellow</th>
                  <th>Cohort</th>
                  <th>Weeks 1 to 6</th>
                  <th className="r">Came</th>
                  <th className="r">Feedback</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((f) => (
                  <tr key={f.id} style={f.status ? { opacity: 0.6 } : undefined}>
                    <td>
                      <button className="link-btn name" style={{ color: "var(--ink)", fontSize: 15, textAlign: "left" }} onClick={() => setOpenId(f.id)}>
                        {f.name}
                        {f.highlights.length > 0 && <span title="Highlighted by a facilitator" style={{ color: "var(--gold)" }}> ★</span>}
                      </button>
                      <span className="sub">{f.email}{!f.account && " · no account yet"}</span>
                    </td>
                    <td>
                      {f.cohort || <span className="muted">Not in a cohort</span>}
                      {f.status && <span className="sub"><span className="pill out">{f.status}</span></span>}
                      {!f.status && !f.confirmed && <span className="sub">Confirmation form not yet</span>}
                    </td>
                    <td>
                      <span className="marks-row">
                        {WEEKS.map((w) =>
                          f.cohortId ? (
                            <MarkPicker
                              key={w}
                              label={`${f.name}, week ${w}`}
                              status={f.attendance[w] ?? ""}
                              moved={f.moves.find((m) => m.week === w)?.label}
                              note={`Week ${w}${f.visited[w] ? `, went to ${f.visited[w]}` : ""}`}
                              onPick={(s) => mark(f, w, s)}
                            />
                          ) : (
                            <span key={w} className="mk">·</span>
                          ),
                        )}
                      </span>
                    </td>
                    <td className="r num">{WEEKS.filter((w) => CAME.includes(f.attendance[w] ?? "")).length}/{WEEKS.filter((w) => f.held[w]).length}</td>
                    <td className="r num">{f.feedback.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No fellows match.</p>
        )}
        <MarkKey extra={[{ cls: "mv", short: "→", label: "Moved to another cohort that week" }]} />
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Facilitators</h2>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Facilitator</th>
                <th>Cohorts</th>
                <th>Weeks 1 to 6</th>
                <th className="r"></th>
              </tr>
            </thead>
            <tbody>
              {facilitators.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="name">{p.name}</span>
                    <span className="sub">{p.email}{!p.account && " · no account yet"}</span>
                  </td>
                  <td>{p.cohorts || <span className="muted">None</span>}</td>
                  <td>
                    <span className="marks-row">
                      {WEEKS.map((w) => {
                        const v = p.weeks[w];
                        return v === "led" ? <span key={w} className="mk f" title={`Week ${w}: led it`}>F</span> : v ? <span key={w} className="mk s" title={`Week ${w}: ${v} substituted`}>S</span> : <span key={w} className="mk">·</span>;
                      })}
                    </span>
                  </td>
                  <td className="r">
                    <PreviewLink code={code} kind="facilitator" id={p.id} title={`The portal as ${p.name} sees it. Nothing done there is saved.`}>Preview</PreviewLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="key"><span><span className="mk f">F</span>Led the session</span><span><span className="mk s">S</span>Someone substituted (hover for who)</span></p>
      </section>


      {open && <FellowDrawer key={open.id} fellow={open} cohorts={cohorts} onClose={() => setOpenId(null)} />}
    </>
  );
}

function FellowDrawer({ fellow: f, cohorts, onClose }: { fellow: FellowRow; cohorts: CohortOpt[]; onClose: () => void }) {
  const { busy, error, run } = useAction();
  const [to, setTo] = useState(f.cohortId);
  const [status, setStatus] = useState(f.status);
  const [reason, setReason] = useState(f.statusReason);
  const target = cohorts.find((c) => c.id === to);
  const statusChanged = status !== f.status || (status && reason !== f.statusReason);

  return (
    <Drawer title={f.name} sub={[f.cohort || "Not in a cohort", f.status || "Taking part"].join(" · ")} onClose={onClose}>
      {error && <p className="err" style={{ marginTop: 16 }}>{error}</p>}
      <section>
        <dl className="kv">
          <dt>Email</dt>
          <dd>{f.email || "None"} {f.email && <CopyButton text={f.email} />}</dd>
          <dt>Discord</dt>
          <dd>{f.discord || <span className="muted">Not given</span>} {f.discord && <CopyButton text={f.discord} />}</dd>
          <dt>Account</dt>
          <dd>{f.account ? `Signed in as ${f.account}` : <span className="muted">No account yet</span>}</dd>
          <dt>Confirmation form</dt>
          <dd>{f.confirmed ? "Filled in" : <span className="muted">Not yet</span>}</dd>
        </dl>
      </section>

      <section>
        <h3>Attendance</h3>
        <ul className="plain-list" style={{ gap: 8 }}>
          {WEEKS.map((w) => {
            const move = f.moves.find((m) => m.week === w);
            const stars = f.highlights.filter((h) => h.week === w);
            const answers = f.answers[w];
            return (
              <li key={w} style={{ display: "block" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ width: 64 }}>Week {w}</span>
                  {f.cohortId ? (
                    <select
                      className="inp sm"
                      style={{ maxWidth: 260 }}
                      value={f.attendance[w] || "Not marked"}
                      disabled={!!busy}
                      onChange={(e) => run(`w${w}`, "PUT", "/api/attendance", { cohort: f.cohortId, week: w, fellow: f.id, status: e.target.value === "Not marked" ? null : e.target.value })}
                    >
                      {ATTENDANCE_CHOICES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  ) : (
                    <span className="muted">Not in a cohort</span>
                  )}
                  {busy === `w${w}` && <span className="muted">Saving…</span>}
                </div>
                {(move || f.visited[w] || stars.length > 0 || f.feedback.includes(w)) && (
                  <div className="muted" style={{ fontSize: 14, marginLeft: 76, marginTop: 4 }}>
                    {move && <div>Moved to {move.label} for this week</div>}
                    {f.visited[w] && <div>Went to {f.visited[w]}</div>}
                    {stars.map((h, i) => <div key={i}>★ Highlighted by {h.by}{h.note && `: “${h.note}”`}</div>)}
                    {f.feedback.includes(w) &&
                      (answers ? (
                        <details>
                          <summary style={{ cursor: "pointer", color: "var(--purple)" }}>Their session feedback</summary>
                          <dl className="kv" style={{ gridTemplateColumns: "1fr", marginTop: 8 }}>
                            {answers.map((a) => (
                              <div key={a.q}><dt>{a.q}</dt><dd style={{ color: "var(--body)" }}>{a.a}</dd></div>
                            ))}
                          </dl>
                        </details>
                      ) : (
                        <div>Sent session feedback anonymously</div>
                      ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3>Cohort</h3>
        <Field label="Their cohort" hint="For good. Attendance so far stays.">
          <select className="inp" value={to} onChange={(e) => setTo(e.target.value)}>
            {!f.cohortId && <option value="">Not in a cohort</option>}
            {cohorts.map((c) => <option key={c.id} value={c.id}>{c.label}{c.meeting && ` (${c.meeting})`}</option>)}
          </select>
        </Field>
        {to !== f.cohortId && target && (
          <div className="form-actions" style={{ marginTop: 12 }}>
            <button className="btn btn-solid btn-sm" disabled={!!busy} onClick={async () => (await run("cohort", "PATCH", "/api/admin/fellows", { fellow: f.id, cohort: to })) && onClose()}>
              {busy === "cohort" ? "Moving…" : `Move to ${target.label}`}
            </button>
            <button className="btn-quiet" onClick={() => setTo(f.cohortId)}>Cancel</button>
          </div>
        )}
      </section>

      <section>
        <h3>Taking part</h3>
        <div className="form">
          <Field label="Status">
            <select className="inp" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">In the fellowship</option>
              {FELLOW_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          {status && (
            <Field label="Reason" hint="Optional, only admins see it.">
              <textarea className="inp" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
          )}
          {statusChanged && (
            <>
              <div className="form-actions">
                <button className="btn btn-solid btn-sm" disabled={!!busy} onClick={() => run("status", "PATCH", "/api/admin/fellows", { fellow: f.id, status, reason })}>
                  {busy === "status" ? "Saving…" : "Save"}
                </button>
                <button className="btn-quiet" onClick={() => (setStatus(f.status), setReason(f.statusReason))}>Cancel</button>
              </div>
            </>
          )}
        </div>
      </section>

      <section>
        <h3>From their application</h3>
        {f.background ? (
          <dl className="kv" style={{ gridTemplateColumns: "1fr", gap: 4 }}>
            {[f.background.major, f.background.year, f.background.track].some(Boolean) && (
              <dd style={{ marginBottom: 10 }}>{[f.background.major, f.background.year, f.background.track].filter(Boolean).join(" · ")}</dd>
            )}
            {[
              ["LinkedIn, site and resume", f.background.links],
              ["Prior engagement with AI Safety", f.background.prior],
              ["ML experience", f.background.ml],
              ["Hopes from the fellowship", f.background.hopes],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} style={{ marginBottom: 10 }}>
                  <dt>{k}</dt>
                  <dd style={{ whiteSpace: "pre-line" }}>{v}</dd>
                </div>
              ))}
            {f.background.resume.map((r) => (
              <dd key={r.url}><a className="ext" href={r.url} target="_blank" rel="noopener noreferrer">{r.name}</a></dd>
            ))}
          </dl>
        ) : (
          <p className="muted">No application linked.</p>
        )}
      </section>

      {f.sent.length > 0 && (
        <section>
          <h3>Emails we sent them</h3>
          {f.sent.map((e, i) => (
            <details key={i} style={{ marginBottom: 8 }}>
              <summary style={{ cursor: "pointer" }}>{e.subject || "No subject"} <span className="muted">· {day(e.sentAt)}</span></summary>
              <p style={{ whiteSpace: "pre-line", fontSize: 14, marginTop: 6 }}>{e.body}</p>
            </details>
          ))}
        </section>
      )}
    </Drawer>
  );
}

// An email that isn't on any application: find who it is, or dismiss it.
function SignupCard({ signup, candidates }: { signup: Signup; candidates: Candidate[] }) {
  const { busy, error, run } = useAction();
  const [query, setQuery] = useState(signup.name);
  const [picked, setPicked] = useState<Candidate | null>(null);
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const matches = candidates
    .map((c) => ({ c, score: words.filter((w) => c.name.toLowerCase().includes(w) || c.detail.toLowerCase().includes(w)).length }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name))
    .slice(0, 6)
    .map((m) => m.c);
  const answer = (body: Record<string, unknown>) => run("x", "POST", "/api/admin/requests", { id: signup.id, email: signup.email, ...body });
  return (
    <div className="ask stack">
      <div className="what">
        {signup.name}
        <span className="muted">{signup.email} · {day(signup.created)}</span>
      </div>
      {picked ? (
        <div className="do">
          <span>Send a sign-in link to {signup.email} for {picked.name} ({picked.role})?</span>
          <button className="btn btn-solid btn-sm" disabled={!!busy} onClick={() => answer({ person: picked.id })}>{busy ? "Sending…" : "Yes, send it"}</button>
          <button className="btn-quiet" onClick={() => setPicked(null)}>Back</button>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <input className="inp sm" style={{ maxWidth: 360 }} aria-label="Find who this is" placeholder="Find who this is" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul className="plain-list" style={{ marginTop: 6 }}>
            {matches.map((c) => (
              <li key={c.id}>
                <button className="link-btn" onClick={() => setPicked(c)}>{c.name}</button>
                <span className="muted">{c.role}{c.detail ? `, ${c.detail}` : ""}</span>
              </li>
            ))}
            {words.length > 0 && !matches.length && <li className="muted">No one without an account matches.</li>}
          </ul>
          <button className="btn-quiet" style={{ marginTop: 6 }} disabled={!!busy} onClick={() => answer({ dismiss: true })}>Dismiss</button>
        </div>
      )}
      {error && <p className="err" style={{ marginTop: 8 }}>{error}</p>}
    </div>
  );
}
