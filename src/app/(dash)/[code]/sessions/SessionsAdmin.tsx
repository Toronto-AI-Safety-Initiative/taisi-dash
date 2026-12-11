"use client";

import { useState } from "react";
import { Segmented } from "@/components/Filters";
import { Field, useAction } from "@/components/Edit";
import { ATTENDANCE_CHOICES } from "@/components/Marks";
import { CAPACITY } from "@/fp/lib/schema";

type Sess = { week: number; date: string; start: string; end: string; sub: string; moved: boolean };
export type EditData = {
  today: string;
  cohorts: { id: string; label: string; facilitators: string; sessions: Sess[] }[];
  fellows: { id: string; name: string; home: string; attendance: Record<number, string> }[];
  visits: { fellowId: string; cohortId: string; week: number; planned: boolean }[];
  facilitators: { id: string; name: string }[];
  asks: { id: string; permanent: boolean; name: string; when: string; from: string; to: string; reason: string; sent: string; toCount: { expected: number; joining: number; leaving: number } | null }[];
  cantMake: { id: string; who: string; whoId: string; cohort: string; week: number; date: string; start: string; end: string; note: string; subId: string; subName: string }[];
  changes: { id: string; kind: string; cohorts: string; from: string; to: string; week: number; newDate: string; start: string; end: string; sub: string; note: string; single: boolean }[];
};

// "Sat, Oct 10"
export const day = (date: string) => (date ? new Date(`${date}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "");

// ---------- Waiting for a decision ----------

export function Queue({ edit }: { edit: EditData }) {
  return (
    <div className="queue">
      {edit.cantMake.map((c) => <CantMake key={c.id} c={c} facilitators={edit.facilitators.filter((f) => f.id !== c.whoId)} />)}
      {edit.asks.map((r) => <Ask key={r.id} r={r} />)}
    </div>
  );
}

function Ask({ r }: { r: EditData["asks"][number] }) {
  const { busy, error, run } = useAction();
  const decide = (decision: "approve" | "decline") => run(decision, "PATCH", "/api/requests", { id: r.id, decision });
  const count = r.toCount ? r.toCount.expected + r.toCount.joining - r.toCount.leaving : null;
  return (
    <div className="ask">
      <div className="what">
        {r.permanent ? `${r.name} asks to move to ${r.to} for good` : `${r.name} can't make ${r.from} and asks to join ${r.to}`}
        <span className="muted">
          {r.when} · asked {r.sent}
          {count != null && ` · ${r.to} would have ${count}${r.permanent ? "" : ` of ${CAPACITY}`}`}
        </span>
        {r.reason && <span className="muted">“{r.reason}”</span>}
      </div>
      <div className="do">
        <button className="btn btn-solid btn-sm" disabled={!!busy} onClick={() => decide("approve")}>{busy === "approve" ? "Approving…" : "Approve"}</button>
        <button className="btn btn-line btn-sm" disabled={!!busy} onClick={() => decide("decline")}>{busy === "decline" ? "Declining…" : "Decline"}</button>
      </div>
      {error && <p className="err" style={{ width: "100%" }}>{error}</p>}
    </div>
  );
}

function CantMake({ c, facilitators }: { c: EditData["cantMake"][number]; facilitators: { id: string; name: string }[] }) {
  const { busy, error, run } = useAction();
  const [mode, setMode] = useState<"sub" | "move">("sub");
  const [sub, setSub] = useState({ subId: c.subId, subName: c.subId ? "" : c.subName });
  const [move, setMove] = useState({ newDate: c.date, start: c.start, end: c.end });
  return (
    <div className="ask stack">
      <div className="what">
        {c.who} can&apos;t make {c.cohort}, week {c.week}
        <span className="muted">
          {day(c.date)}
          {c.subName && ` · suggested substitute: ${c.subName}`}
        </span>
        {c.note && <span className="muted">“{c.note}”</span>}
      </div>
      <div style={{ marginTop: 12 }}>
        <Segmented label="What to do" value={mode} onSelect={(k) => setMode(k as "sub" | "move")} choices={[{ key: "sub", label: "Put in a substitute" }, { key: "move", label: "Move the session" }]} />
      </div>
      <div className="do">
        {mode === "sub" ? <SubPicker facilitators={facilitators} value={sub} onChange={setSub} /> : <MoveFields value={move} onChange={setMove} />}
        <button
          className="btn btn-solid btn-sm"
          disabled={!!busy || (mode === "sub" ? !sub.subId && !sub.subName.trim() : !move.newDate)}
          onClick={() => run("yes", "PATCH", "/api/schedule", mode === "sub" ? { id: c.id, decision: "substitute", ...sub } : { id: c.id, decision: "move", ...move })}
        >
          {busy === "yes" ? "Saving…" : mode === "sub" ? "Save substitute" : "Move it"}
        </button>
        <button className="btn-quiet" disabled={!!busy} onClick={() => run("no", "PATCH", "/api/schedule", { id: c.id, decision: "decline" })}>Decline</button>
      </div>
      {error && <p className="err" style={{ marginTop: 8 }}>{error}</p>}
    </div>
  );
}

// One of the facilitators, or someone else's name typed in.
function SubPicker({ facilitators, value, onChange }: { facilitators: { id: string; name: string }[]; value: { subId: string; subName: string }; onChange: (v: { subId: string; subName: string }) => void }) {
  const other = !value.subId && value.subName !== "" ? true : undefined;
  const [typing, setTyping] = useState(!!other);
  return (
    <>
      <select
        className="inp sm"
        style={{ width: "auto", minWidth: 200 }}
        aria-label="Substitute"
        value={typing ? "__other" : value.subId}
        onChange={(e) => {
          const v = e.target.value;
          setTyping(v === "__other");
          onChange(v === "__other" ? { subId: "", subName: "" } : { subId: v, subName: "" });
        }}
      >
        <option value="">Pick a facilitator</option>
        {facilitators.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        <option value="__other">Someone else</option>
      </select>
      {typing && <input className="inp sm" style={{ width: 200 }} aria-label="Substitute's name" placeholder="Their name" value={value.subName} onChange={(e) => onChange({ subId: "", subName: e.target.value })} />}
    </>
  );
}

function MoveFields({ value, onChange }: { value: { newDate: string; start: string; end: string }; onChange: (v: { newDate: string; start: string; end: string }) => void }) {
  return (
    <>
      <input className="inp sm" style={{ width: "auto" }} type="date" aria-label="New date" value={value.newDate} onChange={(e) => onChange({ ...value, newDate: e.target.value })} />
      <input className="inp sm" style={{ width: "auto" }} type="time" aria-label="From" value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value })} />
      <span className="muted">to</span>
      <input className="inp sm" style={{ width: "auto" }} type="time" aria-label="To" value={value.end} onChange={(e) => onChange({ ...value, end: e.target.value })} />
    </>
  );
}

// ---------- One session, opened from the grid ----------

export function SessionEditor({ edit, cohortId, week }: { edit: EditData; cohortId: string; week: number }) {
  const { busy, error, run } = useAction();
  const cohort = edit.cohorts.find((c) => c.id === cohortId);
  const session = cohort?.sessions.find((s) => s.week === week);
  const label = (id: string) => edit.cohorts.find((c) => c.id === id)?.label ?? "another cohort";
  const home = edit.fellows.filter((f) => f.home === cohortId);
  const visitors = edit.visits.filter((v) => v.cohortId === cohortId && v.week === week);
  const awayOf = (id: string) => edit.visits.find((v) => v.fellowId === id && v.week === week && v.cohortId !== cohortId);
  const others = edit.fellows.filter((f) => f.home && f.home !== cohortId && !visitors.some((v) => v.fellowId === f.id));
  const [moving, setMoving] = useState("");
  const past = !!session?.date && session.date < edit.today;
  const name = (id: string) => edit.fellows.find((f) => f.id === id)?.name ?? "A fellow";

  async function moveHere() {
    const body = { cohort: cohortId, week, fellow: moving };
    // After the session, a move is a record that they came.
    if ((await run("move", "POST", "/api/attendance", { ...body, planned: true })) && past) await run("move", "PATCH", "/api/attendance", { ...body, came: true });
    setMoving("");
  }

  if (!cohort) return null;
  return (
    <div className={busy ? "busy" : ""} style={{ marginTop: 8 }}>
      {error && <p className="err" style={{ marginBottom: 10 }}>{error}</p>}
      <h4 style={{ font: "500 15px var(--sans)", color: "var(--ink)", marginBottom: 8 }}>Attendance</h4>
      <ul className="plain-list" style={{ gap: 6 }}>
        {home.map((f) => {
          const away = awayOf(f.id);
          return (
            <li key={f.id} style={{ alignItems: "center" }}>
              <span style={{ minWidth: 200 }}>{f.name}</span>
              <select
                className="inp sm"
                style={{ width: "auto", minWidth: 230 }}
                aria-label={`${f.name}, week ${week}`}
                value={f.attendance[week] || "Not marked"}
                onChange={(e) => run(f.id, "PUT", "/api/attendance", { cohort: cohortId, week, fellow: f.id, status: e.target.value === "Not marked" ? null : e.target.value })}
              >
                {ATTENDANCE_CHOICES.map((s) => <option key={s}>{s}</option>)}
              </select>
              {away && (
                <span className="muted">
                  {away.planned ? "Moved to" : "Went to"} {label(away.cohortId)}{" "}
                  <button className="btn-quiet" onClick={() => run(f.id, "DELETE", "/api/attendance", { cohort: away.cohortId, week, fellow: f.id })}>Undo</button>
                </span>
              )}
            </li>
          );
        })}
        {!home.length && <li className="muted">No fellows in this cohort.</li>}
      </ul>

      {visitors.length > 0 && (
        <>
          <h4 style={{ font: "500 15px var(--sans)", color: "var(--ink)", margin: "18px 0 8px" }}>From other cohorts</h4>
          <ul className="plain-list" style={{ gap: 6 }}>
            {visitors.map((v) => (
              <li key={v.fellowId} style={{ alignItems: "center" }}>
                <span style={{ minWidth: 200 }}>{name(v.fellowId)} <span className="muted">from {label(edit.fellows.find((f) => f.id === v.fellowId)?.home ?? "")}</span></span>
                <select
                  className="inp sm"
                  style={{ width: "auto", minWidth: 230 }}
                  aria-label={`${name(v.fellowId)} came`}
                  value={v.planned ? "no" : "yes"}
                  onChange={(e) => run(v.fellowId, "PATCH", "/api/attendance", { cohort: cohortId, week, fellow: v.fellowId, came: e.target.value === "yes" })}
                >
                  <option value="no">Expected, not marked yet</option>
                  <option value="yes">Came</option>
                </select>
                <button className="btn-quiet" onClick={() => run(v.fellowId, "DELETE", "/api/attendance", { cohort: cohortId, week, fellow: v.fellowId })}>Remove</button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="form-actions" style={{ marginTop: 16 }}>
        <select className="inp sm" style={{ width: "auto", minWidth: 260 }} aria-label="Fellow to bring to this session" value={moving} onChange={(e) => setMoving(e.target.value)}>
          <option value="">Add a fellow from another cohort</option>
          {others.map((f) => <option key={f.id} value={f.id}>{f.name} ({label(f.home)})</option>)}
        </select>
        {moving && <button className="btn btn-solid btn-sm" onClick={moveHere}>{busy === "move" ? "Adding…" : "Add for this week"}</button>}
      </div>

      {session && session.date >= edit.today && <ChangeSession cohort={cohort} session={session} facilitators={edit.facilitators} />}
    </div>
  );
}

function ChangeSession({ cohort, session, facilitators }: { cohort: EditData["cohorts"][number]; session: Sess; facilitators: { id: string; name: string }[] }) {
  const { busy, error, run } = useAction();
  const [mode, setMode] = useState("");
  const [sub, setSub] = useState({ subId: "", subName: "" });
  const [move, setMove] = useState({ newDate: session.date, start: session.start, end: session.end });
  const base = { cohort: cohort.id, week: session.week };
  const done = async (p: Promise<unknown>) => (await p) && setMode("");
  return (
    <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--line)" }}>
      <h4 style={{ font: "500 15px var(--sans)", color: "var(--ink)", marginBottom: 4 }}>Change this session</h4>
      <p className="muted" style={{ fontSize: 14, marginBottom: 10 }}>
        {day(session.date)}, {session.start} to {session.end} · led by {session.sub || cohort.facilitators || "their facilitator"}
        {session.moved && " · already moved"}
      </p>
      <Segmented
        label="Change"
        value={mode}
        onSelect={setMode}
        choices={[
          { key: "sub", label: "Substitute facilitator" },
          { key: "move", label: "New date or time" },
          { key: "skip", label: "Push back a week" },
        ]}
      />
      {mode && (
        <div className="form-actions" style={{ marginTop: 12 }}>
          {mode === "sub" && (
            <>
              <SubPicker facilitators={facilitators} value={sub} onChange={setSub} />
              <button className="btn btn-solid btn-sm" disabled={!!busy || (!sub.subId && !sub.subName.trim())} onClick={() => done(run("x", "POST", "/api/schedule", { kind: "Substitute", ...base, ...sub }))}>
                {busy ? "Saving…" : "Save substitute"}
              </button>
            </>
          )}
          {mode === "move" && (
            <>
              <MoveFields value={move} onChange={setMove} />
              <button className="btn btn-solid btn-sm" disabled={!!busy || !move.newDate} onClick={() => done(run("x", "POST", "/api/schedule", { kind: "Moved", ...base, ...move }))}>
                {busy ? "Saving…" : "Move this session"}
              </button>
            </>
          )}
          {mode === "skip" && (
            <>
              <span style={{ fontSize: 14.5 }}>This and later sessions move back a week.</span>
              <button className="btn btn-solid btn-sm" disabled={!!busy} onClick={() => done(run("x", "POST", "/api/schedule", { kind: "No sessions", from: session.date, to: session.date, cohorts: [cohort.id], note: "" }))}>
                {busy ? "Saving…" : "Push back"}
              </button>
            </>
          )}
        </div>
      )}
      {error && <p className="err" style={{ marginTop: 8 }}>{error}</p>}
    </div>
  );
}

// ---------- Schedule changes ----------

export function ScheduleChanges({ edit }: { edit: EditData }) {
  const { busy, error, run } = useAction();
  const [adding, setAdding] = useState(false);
  const [b, setB] = useState({ from: "", to: "", cohort: "", note: "" });
  const upcoming = edit.changes.filter((c) => (c.kind === "No sessions" ? (c.to || c.from) >= edit.today : true));
  const describe = (c: EditData["changes"][number]) => {
    if (c.kind === "No sessions")
      return c.single && (!c.to || c.to === c.from)
        ? `${c.cohorts} · no session on ${day(c.from)}, later sessions pushed back a week`
        : `No sessions ${day(c.from)}${c.to && c.to !== c.from ? ` to ${day(c.to)}` : ""} · ${c.cohorts}`;
    if (c.kind === "Moved") return `${c.cohorts}, week ${c.week} · moved to ${day(c.newDate)}${c.start ? `, ${c.start}${c.end ? ` to ${c.end}` : ""}` : ""}`;
    return `${c.cohorts}, week ${c.week} · led by ${c.sub}`;
  };
  return (
    <>
      {error && <p className="err" style={{ marginBottom: 10 }}>{error}</p>}
      {upcoming.length > 0 ? (
        <ul className="rows">
          {upcoming.map((c) => (
            <li key={c.id}>
              <div className="row-line">
                <span className="t">
                  {describe(c)}
                  {c.note && <span className="muted">{c.note}</span>}
                </span>
                <button className="btn-danger" disabled={!!busy} onClick={() => run(c.id, "DELETE", "/api/schedule", { id: c.id })}>
                  {busy === c.id ? "Removing…" : "Remove"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">None coming up.</p>
      )}
      {adding ? (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="form two">
            <Field label="First date with no sessions">
              <input className="inp" type="date" value={b.from} onChange={(e) => setB({ ...b, from: e.target.value })} />
            </Field>
            <Field label="Last date" hint="Leave empty for one day.">
              <input className="inp" type="date" value={b.to} onChange={(e) => setB({ ...b, to: e.target.value })} />
            </Field>
            <Field label="Which cohorts">
              <select className="inp" value={b.cohort} onChange={(e) => setB({ ...b, cohort: e.target.value })}>
                <option value="">All cohorts</option>
                {edit.cohorts.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </Field>
            <Field label="Note" hint="Optional.">
              <input className="inp" placeholder="Reading week, Thanksgiving…" value={b.note} onChange={(e) => setB({ ...b, note: e.target.value })} />
            </Field>
            <div className="form-actions wide">
              <button
                className="btn btn-solid btn-sm"
                disabled={!!busy || !b.from}
                onClick={async () => {
                  if (await run("add", "POST", "/api/schedule", { kind: "No sessions", from: b.from, to: b.to || b.from, cohorts: b.cohort ? [b.cohort] : [], note: b.note })) {
                    setAdding(false);
                    setB({ from: "", to: "", cohort: "", note: "" });
                  }
                }}
              >
                {busy === "add" ? "Saving…" : "Add these dates"}
              </button>
              <button className="btn-quiet" onClick={() => setAdding(false)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <button className="btn btn-line btn-sm" style={{ marginTop: 16 }} onClick={() => setAdding(true)}>Add dates with no sessions</button>
      )}
    </>
  );
}
