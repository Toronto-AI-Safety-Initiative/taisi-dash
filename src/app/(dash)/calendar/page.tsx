import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { airtableUrl } from "@/lib/airtable";
import { CALENDAR_BASE, CALENDAR_TABLE, DAY_KINDS, KINDS, loadCalendar, type CalendarItem, type Kind } from "@/lib/calendar";
import { Shell } from "@/components/Shell";
import { FilterMenu, Segmented } from "@/components/Filters";
import { CalendarAction } from "./CalendarActions";
import { AddDraft, DraftDnD } from "./DraftBoard";

export const metadata: Metadata = { title: "Calendar" };
export const dynamic = "force-dynamic";

const TZ = "America/Toronto";
const ymd = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
const time = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso)).replace(":00", "").replace(/\s?([ap])\.m\./, " $1m");
const monthName = (y: number, m: number) => new Date(Date.UTC(y, m, 15)).toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" });
const KIND_CLASS: Record<Kind, string> = { Event: "k-event", "Application deadline": "k-deadline", Program: "k-program", Internal: "k-internal", "No school": "k-noschool", Exams: "k-exams" };
const KIND_LABEL: Record<Kind, string> = { Event: "Events", "Application deadline": "Deadlines", Program: "Program dates", Internal: "Internal", "No school": "No school", Exams: "Exams" };
const ITEM_KINDS = KINDS.filter((k) => !(DAY_KINDS as readonly string[]).includes(k));
const isDayKind = (k: Kind) => (DAY_KINDS as readonly string[]).includes(k);
const addDay = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const range = (a: string, b: string) => {
  const da = new Date(`${a}T12:00:00Z`), db = new Date(`${b}T12:00:00Z`);
  const md = (d: Date, withMonth: boolean) => d.toLocaleDateString("en-CA", { ...(withMonth ? { month: "short" } : {}), day: "numeric", timeZone: "UTC" });
  return a === b ? md(da, true) : `${md(da, true)} to ${md(db, da.getUTCMonth() !== db.getUTCMonth())}`;
};

function when(i: CalendarItem) {
  if (i.allDay) return "All day";
  return i.end && ymd(i.end) === ymd(i.start) ? `${time(i.start)}–${time(i.end)}` : time(i.start);
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; month?: string; kind?: string }> }) {
  const viewer = await requireAdmin();
  const sp = await searchParams;
  const cal = await loadCalendar();
  const today = ymd(new Date().toISOString());
  const [ty, tm] = today.split("-").map(Number);
  const m = /^(\d{4})-(\d{2})$/.exec(sp.month ?? "");
  const year = m ? Number(m[1]) : ty;
  const month = m ? Number(m[2]) - 1 : tm - 1;
  const view = sp.view === "list" ? "list" : "month";
  const kind = (KINDS as readonly string[]).includes(sp.kind ?? "") ? (sp.kind as Kind) : null;
  const key = (y: number, mo: number) => `${y}-${String(mo + 1).padStart(2, "0")}`;
  const link = (q: Record<string, string | null>) => {
    const merged: Record<string, string | null> = { view: view === "list" ? "list" : null, month: m ? key(year, month) : null, kind, ...q };
    const qs = new URLSearchParams(Object.entries(merged).filter(([, v]) => v) as [string, string][]).toString();
    return qs ? `?${qs}` : "?";
  };

  return (
    <Shell viewer={viewer}>
      <div className="wrap">
        <section className="page-head">
          <h1>Calendar</h1>
          {cal.state === "ready" && (
            <div className="actions">
              <CalendarAction action="sync" label="Sync from Luma" />
              <a className="ext" href={airtableUrl(cal.baseId, cal.tableId)} target="_blank" rel="noreferrer">Add or edit in Airtable</a>
            </div>
          )}
        </section>

        {cal.state === "no-base" && (
          <div className="setup-card">
            <h2>Create the {CALENDAR_BASE} base</h2>
            <p>
              Events, application deadlines and program dates will all live in one Airtable base. Create an empty base named exactly{" "}
              <code>{CALENDAR_BASE}</code> in the TAISI workspace, then come back here to set it up.
            </p>
          </div>
        )}
        {cal.state === "no-table" && (
          <div className="setup-card">
            <h2>Set up {CALENDAR_BASE}</h2>
            <p>
              This adds a <code>{CALENDAR_TABLE}</code> table to the base with fields for the kind of item (event, application deadline, program dates,
              internal), start and end, type, program, location, link, Luma sign-ups and whether it&apos;s public. Luma events can then be pulled in.
            </p>
            <CalendarAction action="setup" label="Set up the calendar" />
          </div>
        )}

        {cal.state === "ready" && (() => {
          const items = cal.items.filter((i) => !isDayKind(i.kind) && (!kind || i.kind === kind));
          const byDay = new Map<string, CalendarItem[]>();
          for (const i of items) byDay.set(ymd(i.start), [...(byDay.get(ymd(i.start)) ?? []), i]);
          // No-school and exam days are always shaded, whatever the filter. Exams win over no school.
          const shade = new Map<string, { kind: Kind; name: string; first: boolean }>();
          for (const p of cal.items.filter((i) => isDayKind(i.kind)).sort((a, b) => (a.kind === "Exams" ? 1 : 0) - (b.kind === "Exams" ? 1 : 0))) {
            const a = ymd(p.start), b = p.end ? ymd(p.end) : a;
            for (let d = a, n = 0; d <= b && n < 400; d = addDay(d, 1), n++) shade.set(d, { kind: p.kind, name: p.name, first: d === a });
          }
          const periods = cal.items.filter((i) => isDayKind(i.kind) && (i.end ? ymd(i.end) : ymd(i.start)) >= today);
          const prev = month === 0 ? key(year - 1, 11) : key(year, month - 1);
          const next = month === 11 ? key(year + 1, 0) : key(year, month + 1);

          // Monday-first weeks covering the month.
          const first = new Date(Date.UTC(year, month, 1));
          const lead = (first.getUTCDay() + 6) % 7;
          const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
          const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
            const d = new Date(Date.UTC(year, month, 1 + i - lead));
            return { iso: d.toISOString().slice(0, 10), inMonth: d.getUTCMonth() === month, day: d.getUTCDate() };
          });
          const upcoming = [...items.filter((i) => ymd(i.start) >= today), ...(kind ? [] : periods)].sort((a, b) => a.start.localeCompare(b.start));
          const groups = new Map<string, CalendarItem[]>();
          for (const i of view === "list" ? upcoming : []) {
            const k = ymd(i.start).slice(0, 7);
            groups.set(k, [...(groups.get(k) ?? []), i]);
          }

          return (
            <>
              <div className="filterbar">
                <Segmented
                  label="View"
                  value={view}
                  choices={[
                    { key: "month", label: "Month", href: link({ view: null }) },
                    { key: "list", label: "Coming up", href: link({ view: "list" }) },
                  ]}
                />
                <FilterMenu
                  label="Show"
                  value={kind ?? ""}
                  choices={[{ key: "", label: "Everything", href: link({ kind: null }) }, ...ITEM_KINDS.map((k) => ({ key: k, label: KIND_LABEL[k], href: link({ kind: k }) }))]}
                />
                {view === "month" && (
                  <div className="month-nav">
                    <Link href={link({ month: prev })} scroll={false} aria-label="Previous month">‹</Link>
                    <span>{monthName(year, month)}</span>
                    <Link href={link({ month: next })} scroll={false} aria-label="Next month">›</Link>
                    {(year !== ty || month !== tm - 1) && <Link className="today-link" href={link({ month: null })} scroll={false}>Today</Link>}
                  </div>
                )}
                <span className="legend cal-legend" style={{ marginLeft: "auto", marginBottom: 0 }}>
                  {KINDS.map((k) => <span key={k}><i className={KIND_CLASS[k]} />{KIND_LABEL[k]}</span>)}
                </span>
              </div>

              {view === "month" ? (
                <DraftDnD>
                <section className="board" data-board>
                  <div className="board-head">
                    <h2>Drawing board</h2>
                    <span className="muted">Drafts with no date. Drag one onto a day; drag it back here to take the date off. Untick Draft in Airtable when a date is final.</span>
                  </div>
                  <div className="board-items">
                    {cal.board.map((i) => (
                      <span key={i.id} className={`ev draft ${KIND_CLASS[i.kind]}`} draggable data-draft={i.id} title={i.notes || i.name}>
                        {i.name}
                        {i.notes && <span className="t"> · {i.notes}</span>}
                      </span>
                    ))}
                    {!cal.board.length && <span className="muted">Nothing waiting. Add a draft below.</span>}
                  </div>
                  <AddDraft />
                </section>
                <div className="month">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="dow">{d}</div>)}
                  {cells.map((c) => {
                    const its = byDay.get(c.iso) ?? [];
                    const sh = shade.get(c.iso);
                    // Label a period on its first day and at the start of each week it runs into.
                    const label = sh && (sh.first || new Date(`${c.iso}T12:00:00Z`).getUTCDay() === 1);
                    return (
                      <div key={c.iso} data-day={c.iso} className={`day${c.inMonth ? "" : " out"}${c.iso === today ? " today" : ""}${sh ? ` ${KIND_CLASS[sh.kind]}` : ""}`} title={sh?.name}>
                        <span className="n">{c.day}{label && <span className="period">{sh.name}</span>}</span>
                        {(its.some((i) => i.draft) ? its : its.slice(0, 3)).map((i) => (
                          <a
                            key={i.id}
                            className={`ev ${KIND_CLASS[i.kind]}${i.draft ? " draft" : ""}`}
                            href={i.link || airtableUrl(cal.baseId, cal.tableId)}
                            target="_blank"
                            rel="noreferrer"
                            draggable={i.draft || undefined}
                            data-draft={i.draft ? i.id : undefined}
                            title={`${i.draft ? "Draft: drag to another day, or back to the drawing board\n" : ""}${i.name}\n${when(i)}${i.location ? ` · ${i.location}` : ""}${i.registered != null ? `\n${i.registered} registered` : ""}${i.notes ? `\n${i.notes}` : ""}`}
                          >
                            {!i.allDay && <span className="t">{time(i.start)}</span>} {i.name}
                          </a>
                        ))}
                        {!its.some((i) => i.draft) && its.length > 3 && <span className="more-n">{its.length - 3} more</span>}
                      </div>
                    );
                  })}
                </div>
                </DraftDnD>
              ) : upcoming.length ? (
                <div className="agenda">
                  {[...groups].map(([k, list]) => (
                    <section key={k}>
                      <h2>{monthName(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1)}</h2>
                      <ul>
                        {list.map((i) => {
                          const d = new Date(`${ymd(i.start)}T12:00:00Z`);
                          return (
                            <li key={i.id} className={KIND_CLASS[i.kind]}>
                              <span className="date"><b>{d.getUTCDate()}</b>{d.toLocaleDateString("en-CA", { weekday: "short", timeZone: "UTC" })}</span>
                              <span className="what">
                                {i.link ? <a href={i.link} target="_blank" rel="noreferrer">{i.name}</a> : <span>{i.name}</span>}
                                {i.draft && <span className="muted">Draft</span>}
                                <span className="muted">{isDayKind(i.kind) ? `${range(ymd(i.start), i.end ? ymd(i.end) : ymd(i.start))} · ${i.kind === "Exams" ? "U of T exams" : "No classes"}` : [when(i), i.location, i.type || i.kind, i.program].filter(Boolean).join(" · ")}</span>
                              </span>
                              {i.registered != null && <span className="reg num">{i.registered} registered</span>}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              ) : (
                <p className="empty">Nothing coming up.</p>
              )}
              {cal.items.length === 0 && <p className="notice" style={{ marginTop: 16 }}>The calendar is empty. Sync from Luma to pull in events, and add deadlines and program dates in Airtable.</p>}
            </>
          );
        })()}
      </div>
    </Shell>
  );
}
