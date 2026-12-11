"use client";

import { useState } from "react";
import { Drawer, Field, useAction } from "@/components/Edit";
import { WEEKDAYS, WEEK_NUMBERS } from "@/fp/lib/schema";
import { PreviewLink } from "../PreviewMenu";

export type CohortRow = {
  id: string;
  label: string;
  groupName: string;
  track: string;
  facilitators: string[];
  currentWeek: number;
  meetingDay: string;
  startTime: string;
  endTime: string;
  firstMeeting: string;
  lastMeeting: string;
  location: string;
  address: string;
  format: string;
  sessionDoc: string;
  fellows: number;
};
type Person = { id: string; name: string };

export type BoardFellow = { id: string; name: string; cohortId: string };

// Every cohort as a column of its fellows. Drag a fellow to another column
// (or use the menu on their card); moves wait until Save, then each is
// written for good, attendance so far kept.
export function CohortsEditor({ code, cohorts, fellows, facilitators }: { code: string; cohorts: CohortRow[]; fellows: BoardFellow[]; facilitators: Person[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const { busy, error, setError, run } = useAction();
  const open = cohorts.find((c) => c.id === openId);
  const names = (ids: string[]) => ids.map((id) => facilitators.find((f) => f.id === id)?.name).filter(Boolean).join(", ");
  const where = (f: BoardFellow) => moves[f.id] ?? f.cohortId;
  const label = (id: string) => cohorts.find((c) => c.id === id)?.label ?? "Not in a cohort";
  const columns = [...cohorts.map((c) => ({ id: c.id, cohort: c })), { id: "", cohort: null }];
  const pending = Object.entries(moves);

  function move(fellowId: string, to: string) {
    const f = fellows.find((x) => x.id === fellowId);
    if (!f) return;
    setMoves((m) => {
      const next = { ...m };
      if (to === f.cohortId) delete next[fellowId];
      else next[fellowId] = to;
      return next;
    });
  }

  async function save() {
    setError("");
    let done = 0;
    for (const [fellow, to] of pending) {
      setProgress(`Saving ${++done} of ${pending.length}…`);
      if (!(await run("save", "PATCH", "/api/admin/fellows", { fellow, cohort: to || null }))) break;
      setMoves((m) => {
        const next = { ...m };
        delete next[fellow];
        return next;
      });
    }
    setProgress("");
  }

  return (
    <div className="stack-lg">
      <section>
        {pending.length > 0 && (
          <div className="savebar">
            <span>{pending.length} {pending.length === 1 ? "move" : "moves"}: {pending.map(([id, to]) => `${fellows.find((f) => f.id === id)?.name} to ${label(to)}`).join(", ")}</span>
            <button className="btn btn-solid btn-sm" disabled={!!busy} onClick={save}>{progress || "Save"}</button>
            <button className="btn-quiet" disabled={!!busy} onClick={() => setMoves({})}>Undo</button>
          </div>
        )}
        {error && <p className="err" style={{ marginBottom: 10 }}>{error}</p>}
        <div className="board">
          {columns.map(({ id, cohort }) => {
            const here = fellows.filter((f) => where(f) === id).sort((x, y) => x.name.localeCompare(y.name));
            if (!cohort && !here.length && !dragging) return null;
            return (
              <div
                key={id || "none"}
                className={`col${over === id && dragging ? " over" : ""}`}
                onDragOver={(e) => (e.preventDefault(), setOver(id))}
                onDragLeave={() => setOver((o) => (o === id ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  const fid = e.dataTransfer.getData("text/plain");
                  if (fid) move(fid, id);
                  setDragging(null);
                  setOver(null);
                }}
              >
                <header>
                  {cohort ? (
                    <>
                      <button className="link-btn" onClick={() => setOpenId(cohort.id)}>{cohort.label}</button>
                      <span className="muted">{here.length}</span>
                      <span className="sub">{names(cohort.facilitators) || "No facilitator"}</span>
                      <span className="sub">{[cohort.meetingDay && `${cohort.meetingDay.slice(0, 3)}`, cohort.startTime].filter(Boolean).join(" ")}</span>
                    </>
                  ) : (
                    <>
                      <span>Not in a cohort</span>
                      <span className="muted">{here.length}</span>
                    </>
                  )}
                </header>
                <ul>
                  {here.map((f) => (
                    <li
                      key={f.id}
                      draggable={!busy}
                      className={`${moves[f.id] !== undefined ? "moved" : ""}${dragging === f.id ? " lifting" : ""}`}
                      onDragStart={(e) => (e.dataTransfer.setData("text/plain", f.id), (e.dataTransfer.effectAllowed = "move"), setDragging(f.id))}
                      onDragEnd={() => (setDragging(null), setOver(null))}
                    >
                      <span className="nm">{f.name}</span>
                      {moves[f.id] !== undefined && <span className="sub">from {label(f.cohortId)}</span>}
                      <select
                        className="mv-pick"
                        aria-label={`Move ${f.name}`}
                        value=""
                        onChange={(e) => e.target.value && move(f.id, e.target.value === "none" ? "" : e.target.value)}
                      >
                        <option value="">Move…</option>
                        {cohorts.filter((c) => c.id !== where(f)).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                        {where(f) !== "" && <option value="none">Not in a cohort</option>}
                      </select>
                    </li>
                  ))}
                </ul>
                {cohort && (
                  <footer>
                    <button className="link-btn" onClick={() => setOpenId(cohort.id)}>Details</button>
                    <PreviewLink code={code} kind="fellow" id={cohort.id}>Preview</PreviewLink>
                  </footer>
                )}
              </div>
            );
          })}
        </div>
        <form
          className="form-actions"
          style={{ marginTop: 20 }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("add", "POST", "/api/admin/cohorts", { name })) setName("");
          }}
        >
          <input className="inp sm" style={{ width: 240 }} placeholder="Group name" aria-label="New cohort's group name" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-line btn-sm" type="submit" disabled={!name.trim() || !!busy}>{busy === "add" ? "Adding…" : "Add a cohort"}</button>
          <span style={{ flex: 1 }} />
          <a className="link-btn arrow" href={`/${code.toLowerCase()}/plan`}>Plan cohorts from availability</a>
        </form>
      </section>

      {open && <CohortDrawer key={open.id} cohort={open} facilitators={facilitators} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function CohortDrawer({ cohort, facilitators, onClose }: { cohort: CohortRow; facilitators: Person[]; onClose: () => void }) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const [f, setF] = useState({
    groupName: cohort.groupName,
    currentWeek: cohort.currentWeek,
    meetingDay: cohort.meetingDay,
    startTime: cohort.startTime,
    endTime: cohort.endTime,
    firstMeeting: cohort.firstMeeting,
    lastMeeting: cohort.lastMeeting,
    location: cohort.location,
    address: cohort.address,
    format: cohort.format,
    sessionDoc: cohort.sessionDoc,
    facilitators: cohort.facilitators,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => (setF((x) => ({ ...x, [k]: v })), setSaved(false));
  const others = facilitators.filter((p) => !f.facilitators.includes(p.id));
  return (
    <Drawer title={cohort.label} sub={`${cohort.fellows} fellows${cohort.track ? ` · ${cohort.track}` : ""}`} onClose={onClose}>
      <form
        className="form two"
        style={{ paddingTop: 22 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run("save", "PATCH", "/api/admin/cohorts", { id: cohort.id, ...f })) setSaved(true);
        }}
      >
        <Field wide label="Group name">
          <input className="inp" value={f.groupName} onChange={(e) => set("groupName", e.target.value)} />
        </Field>
        <div className="fld wide">
          <span>Facilitators</span>
          <ul className="plain-list" style={{ marginBottom: 8 }}>
            {f.facilitators.map((id) => (
              <li key={id}>
                {facilitators.find((p) => p.id === id)?.name ?? "Unknown"}
                <button type="button" className="btn-quiet" onClick={() => set("facilitators", f.facilitators.filter((x) => x !== id))}>Remove</button>
              </li>
            ))}
            {!f.facilitators.length && <li className="muted">None yet</li>}
          </ul>
          {others.length > 0 && (
            <select className="inp sm" style={{ width: "auto" }} aria-label="Add a facilitator" value="" onChange={(e) => e.target.value && set("facilitators", [...f.facilitators, e.target.value])}>
              <option value="">Add a facilitator</option>
              {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>
        <Field label="Meets on">
          <select className="inp" value={f.meetingDay} onChange={(e) => set("meetingDay", e.target.value)}>
            <option value="">Not set</option>
            {WEEKDAYS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Current week">
          <select className="inp" value={f.currentWeek} onChange={(e) => set("currentWeek", Number(e.target.value))}>
            {WEEK_NUMBERS.map((n) => <option key={n} value={n}>Week {n}</option>)}
          </select>
        </Field>
        <Field label="From"><input className="inp" type="time" value={f.startTime} onChange={(e) => set("startTime", e.target.value)} /></Field>
        <Field label="To"><input className="inp" type="time" value={f.endTime} onChange={(e) => set("endTime", e.target.value)} /></Field>
        <Field label="First session"><input className="inp" type="date" value={f.firstMeeting} onChange={(e) => set("firstMeeting", e.target.value)} /></Field>
        <Field label="Last session"><input className="inp" type="date" value={f.lastMeeting} onChange={(e) => set("lastMeeting", e.target.value)} /></Field>
        <Field label="Location"><input className="inp" value={f.location} onChange={(e) => set("location", e.target.value)} /></Field>
        <Field label="Format">
          <select className="inp" value={f.format} onChange={(e) => set("format", e.target.value)}>
            <option value="">Not set</option>
            <option>In-Person</option>
            <option>Online</option>
          </select>
        </Field>
        <Field wide label="Address"><input className="inp" value={f.address} onChange={(e) => set("address", e.target.value)} /></Field>
        <Field wide label="Session doc">
          <input className="inp" type="url" placeholder="https://docs.google.com/…" value={f.sessionDoc} onChange={(e) => set("sessionDoc", e.target.value)} />
        </Field>
        <div className="form-actions wide">
          <button className="btn btn-solid btn-sm" type="submit" disabled={!!busy}>{busy ? "Saving…" : "Save"}</button>
          {saved && <span className="okay">Saved.</span>}
          {error && <span className="err">{error}</span>}
        </div>
      </form>
    </Drawer>
  );
}
