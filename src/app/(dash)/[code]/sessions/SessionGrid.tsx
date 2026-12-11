"use client";

import { useEffect, useRef, useState } from "react";
import type { Cell, CohortSessions } from "@/lib/sessions";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;

function Names({ title, people, note }: { title: string; people: { id: string; name: string }[]; note?: (p: never) => string }) {
  if (!people.length) return null;
  return (
    <div className="who-list">
      <h4>{title} <span className="muted num">{people.length}</span></h4>
      <ul>
        {people.map((p) => (
          <li key={p.id}>
            {p.name}
            {note && <span className="muted"> · {note(p as never)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SessionGrid({ rows, today }: { rows: CohortSessions[]; today: string }) {
  const [sel, setSel] = useState<{ c: number; w: number } | null>(null);
  const picked = sel ? rows[sel.c] : null;
  const cell: Cell | null = picked && sel ? picked.cells[sel.w] : null;
  const detail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sel) detail.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [sel]);

  return (
    <>
      <div className="section-head">
        <h2>Who came, week by week</h2>
        <p>Present out of expected. Pick a session to see who.</p>
      </div>
      <div className="table-wrap">
        <table className="data grid-table">
          <thead>
            <tr>
              <th>Cohort</th>
              {rows[0]?.cells.map((c) => <th key={c.week} className="c">Week {c.week}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ci) => (
              <tr key={r.cohort.id}>
                <td>
                  <span className="name">{r.cohort.name}</span>
                  <span className="sub">{[r.cohort.day && `${r.cohort.day}s`, r.cohort.facilitators.join(", ")].filter(Boolean).join(" · ")}</span>
                </td>
                {r.cells.map((c, wi) => {
                  const expected = c.present.length + c.absent.length + c.unmarked.length + c.visitors.length;
                  const future = !!c.date && c.date > today;
                  const came = c.present.length + c.visitors.filter((v) => v.came).length;
                  const taken = came + c.absent.length > 0;
                  const rate = expected && taken ? came / expected : 0;
                  const active = sel?.c === ci && sel?.w === wi;
                  return (
                    <td key={c.week} className="c">
                      <button
                        className={`cell${active ? " on" : ""}${future || !taken ? " future" : ""}`}
                        onClick={() => setSel(active ? null : { c: ci, w: wi })}
                        aria-pressed={active}
                        style={{ ["--fill" as string]: future ? 0 : rate }}
                      >
                        <span className="d">{c.date ? short(c.date) : "–"}</span>
                        <span className="n num">{future ? "–" : taken ? `${came}/${expected}` : <span className="nt">not taken</span>}</span>
                        <span className="marks">
                          {c.sub && <i title={`Led by ${c.sub}`}>sub</i>}
                          {c.moved && <i title="Moved from its usual time">moved</i>}
                          {c.visitors.length > 0 && <i title={`${c.visitors.length} from other cohorts`}>+{c.visitors.length}</i>}
                          {c.report && <i className="ok" title="Facilitator sent their session report">report</i>}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {cell && picked && (
        <div className="detail" ref={detail}>
          <div className="detail-head">
            <h3>{picked.cohort.name}, week {cell.week}</h3>
            <p className="muted">
              {[cell.date && short(cell.date), cell.time, picked.cohort.location].filter(Boolean).join(" · ")}
              {cell.sub && ` · led by ${cell.sub}`}
              {` · ${cell.feedback} feedback form${cell.feedback === 1 ? "" : "s"}`}
              {cell.report ? " · report sent" : " · no report"}
            </p>
            <button className="link-btn" onClick={() => setSel(null)}>Close</button>
          </div>
          <div className="who-grid">
            <Names title="Present" people={cell.present} />
            <Names title="Visiting" people={cell.visitors} note={(p: { from: string; came: boolean }) => `from ${p.from}${p.came ? "" : ", not marked present"}`} />
            <Names title="Absent" people={cell.absent} note={(p: { warned: boolean }) => (p.warned ? "said in advance" : "no warning")} />
            <Names title="At another cohort" people={cell.away} note={(p: { to: string }) => p.to} />
            <Names title="Not marked" people={cell.unmarked} />
          </div>
        </div>
      )}
      <p className="muted" style={{ fontSize: 13.5, marginTop: 12 }}>
        Fellows who dropped out, declined or deferred aren&apos;t counted. Fellows visiting from other cohorts count where they went.
      </p>
    </>
  );
}
