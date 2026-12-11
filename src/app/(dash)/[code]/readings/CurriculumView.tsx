"use client";

import { useState } from "react";
import { Segmented } from "@/components/Filters";
import { useAction } from "@/components/Edit";
import type { Reading, Week } from "@/fp/lib/data";
import { CURRICULA, WEEK_NUMBERS } from "@/fp/lib/schema";

// Each week's draft as it stands, with what's published and a Publish
// button. The draft itself is edited through Claude (or Airtable).

type Stats = Record<string, { reads: number; rating: number | null; ratings: number }>;

// A reading as it matters for "has the draft changed since publishing".
const shape = (r: Reading) => [r.id, r.title, r.url, r.section, r.time, r.note, r.partOf, r.tag ?? "", (r.tracks ?? []).join(), r.heading ?? "", r.insteadOf ?? ""].join("\u0001");
function changedSinceLive(week: Week | undefined, readings: Reading[]) {
  const live = week?.live;
  if (!week || !live) return false;
  return (
    live.title !== week.title ||
    live.goals !== week.goals ||
    (live.govTitle ?? "") !== week.govTitle ||
    (live.govGoals ?? "") !== week.govGoals ||
    (live.nextWeek ?? "") !== week.nextWeek ||
    (live.govNextWeek ?? "") !== week.govNextWeek ||
    live.guide !== week.guide ||
    live.readings.map(shape).join("\u0002") !== readings.map(shape).join("\u0002")
  );
}
const trackName = (t: string) => CURRICULA.find((c) => c.track === t)?.title ?? "Both tracks";
const when = (iso: string) => (iso ? new Date(iso).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }) : "");
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export function CurriculumView({ weeks, readings, stats, initial }: { weeks: Week[]; readings: Reading[]; stats: Stats; initial: number }) {
  const [selected, setSelected] = useState(initial);
  const week = weeks.find((w) => w.number === selected);
  const inWeek = readings.filter((r) => r.week === selected);
  const ids = new Set(inWeek.map((r) => r.id));
  const list = inWeek.filter((r) => !r.partOf || !ids.has(r.partOf)).flatMap((r) => [r, ...inWeek.filter((p) => p.partOf === r.id)]);
  const status = (n: number) => {
    const w = weeks.find((x) => x.number === n);
    if (!w?.live) return "";
    return changedSinceLive(w, readings.filter((r) => r.week === n)) ? " •" : " ✓";
  };
  const title = (id: string) => list.find((o) => o.id === id)?.title ?? "another reading";

  return (
    <>
      <div className="filterbar">
        <Segmented label="Week" value={String(selected)} onSelect={(k) => setSelected(Number(k))} choices={WEEK_NUMBERS.map((n) => ({ key: String(n), label: `Week ${n}${status(n)}` }))} />
        <span className="count">✓ published · • unpublished changes</span>
      </div>
      <PublishBar key={selected} number={selected} week={week} changed={changedSinceLive(week, inWeek)} />
      {week && <h2 style={{ fontSize: 26, margin: "28px 0 4px" }}>{week.title || `Week ${selected}`}</h2>}
      {week?.govTitle && week.govTitle !== week.title && <p className="muted">Governance: {week.govTitle}</p>}
      {list.length > 0 ? (
        <ul className="rows" style={{ marginTop: 16 }}>
          {list.map((r) => {
            const s = stats[r.id];
            return (
              <li key={r.id} className={r.partOf ? "part" : ""}>
                <div className="row-line">
                  <span className="t">
                    {r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a> : r.title}
                    <span className="muted">
                      {[
                        r.partOf ? null : r.section,
                        r.insteadOf && `instead of ${title(r.insteadOf)}`,
                        r.time || "no time",
                        r.tracks.length === 1 && `${trackName(r.tracks[0])} only`,
                        host(r.url),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {s && (s.reads > 0 || s.ratings > 0) && (
                    <span className="muted num" style={{ fontSize: 13.5 }} title={`${s.reads} marked read, ${s.ratings} ratings out of 5`}>
                      {s.reads} read{s.rating != null && ` · ${s.rating.toFixed(1)}★`}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="empty" style={{ marginTop: 16 }}>No readings.</p>
      )}
    </>
  );
}

function PublishBar({ number, week, changed }: { number: number; week?: Week; changed: boolean }) {
  const { busy, error, run } = useAction();
  const live = week?.live;
  const liveTrack = live?.tracks?.length === 1 ? live.tracks[0] : "";
  const [track, setTrack] = useState(liveTrack);
  const dirty = changed || (!!live && track !== liveTrack);
  if (!week) return null;
  return (
    <div className="ask" style={{ marginTop: 16 }}>
      <span className="what">
        {live ? `Published${liveTrack ? ` for the ${trackName(liveTrack)} only` : ""}` : "Not published"}
        {live && <span className="muted">{when(week.publishedAt)}{dirty && " · unpublished changes"}</span>}
      </span>
      <span className="do">
        <select className="inp sm" style={{ width: "auto" }} aria-label="Publish for" value={track} onChange={(e) => setTrack(e.target.value)}>
          <option value="">Both tracks</option>
          {CURRICULA.map((c) => <option key={c.track} value={c.track}>{c.title} only</option>)}
        </select>
        <button
          className="btn btn-solid btn-sm"
          disabled={!!busy || (!!live && !dirty)}
          onClick={() => confirm(`Publish week ${number} to ${track ? `the ${trackName(track)}` : "fellows and facilitators"}?`) && run("pub", "POST", "/api/admin/publish", { week: number, tracks: track ? [track] : [] })}
        >
          {busy === "pub" ? "Publishing…" : live ? "Publish changes" : "Publish"}
        </button>
        {live && (
          <button className="btn-danger" disabled={!!busy} onClick={() => confirm(`Hide week ${number} from fellows?`) && run("un", "POST", "/api/admin/publish", { week: number, action: "unpublish" })}>
            Unpublish
          </button>
        )}
      </span>
      {error && <p className="err" style={{ width: "100%" }}>{error}</p>}
    </div>
  );
}
