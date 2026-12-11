"use client";

import { useCallback, useState } from "react";
import { Drawer } from "@/components/Edit";
import type { Cell, CohortSessions } from "@/lib/sessions";
import { SessionEditor, type EditData } from "./SessionsAdmin";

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

// `edit` (F26) turns a picked session's lists into controls: attendance,
// visitors, one-week moves and changes to the session.
export function SessionGrid({ rows, today, edit }: { rows: CohortSessions[]; today: string; edit?: EditData | null }) {
  const [sel, setSel] = useState<{ c: number; w: number } | null>(null);
  const picked = sel ? rows[sel.c] : null;
  const cell: Cell | null = picked && sel ? picked.cells[sel.w] : null;
  const close = useCallback(() => setSel(null), []);

  return (
    <>
      <div className="table-wrap">
        <table className="data grid-table compact">
          <thead>
            <tr>
              <th>Cohort</th>
              {rows[0]?.cells.map((c) => <th key={c.week} className="c">W{c.week}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ci) => (
              <tr key={r.cohort.id}>
                <td className="name" title={[r.cohort.day && `${r.cohort.day}s`, r.cohort.facilitators.join(", ")].filter(Boolean).join(" · ")}>{r.cohort.name}</td>
                {r.cells.map((c, wi) => {
                  const expected = c.present.length + c.absent.length + c.unmarked.length + c.visitors.length;
                  const future = !!c.date && c.date > today;
                  const came = c.present.length + c.visitors.filter((v) => v.came).length;
                  const taken = came + c.absent.length > 0;
                  const active = sel?.c === ci && sel?.w === wi;
                  const tip = [
                    c.date && short(c.date),
                    c.sub && `led by ${c.sub}`,
                    c.moved && "moved",
                    c.visitors.length > 0 && `${c.visitors.length} from other cohorts`,
                    !future && (c.report ? "report sent" : "no report"),
                  ].filter(Boolean).join(" · ");
                  return (
                    <td key={c.week} className="c">
                      <button className={`cell${active ? " on" : ""}${future || !taken ? " future" : ""}`} onClick={() => setSel({ c: ci, w: wi })} aria-pressed={active} title={tip}>
                        <span className="n num">{future ? (c.date ? short(c.date) : "–") : taken ? `${came}/${expected}` : "–"}</span>
                        {(c.sub || c.moved) && <i>{c.sub ? "S" : "M"}</i>}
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
        <Drawer
          title={`${picked.cohort.name}, week ${cell.week}`}
          sub={[
            [cell.date && short(cell.date), cell.time].filter(Boolean).join(", "),
            cell.sub && `led by ${cell.sub}`,
            `${cell.feedback} feedback`,
            cell.report ? "report sent" : "no report",
          ].filter(Boolean).join(" · ")}
          onClose={close}
        >
          <section>
            {edit ? (
              <SessionEditor key={`${picked.cohort.id}:${cell.week}`} edit={edit} cohortId={picked.cohort.id} week={cell.week} />
            ) : (
              <div className="who-grid">
                <Names title="Present" people={cell.present} />
                <Names title="Visiting" people={cell.visitors} note={(p: { from: string; came: boolean }) => `from ${p.from}${p.came ? "" : ", not marked present"}`} />
                <Names title="Absent" people={cell.absent} note={(p: { warned: boolean }) => (p.warned ? "said in advance" : "no warning")} />
                <Names title="At another cohort" people={cell.away} note={(p: { to: string }) => p.to} />
                <Names title="Not marked" people={cell.unmarked} />
              </div>
            )}
          </section>
        </Drawer>
      )}
    </>
  );
}
