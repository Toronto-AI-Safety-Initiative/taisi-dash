import "server-only";
import { createTable, findTable, listBases, num, readTable, str, writeRecords } from "./airtable";
import { loadEvents, type EventType } from "./events";

// The TAISI calendar: every event, application deadline and program date in
// one Airtable base named exactly "TAISI Calendar", table "Calendar". Luma
// events are pulled in by "Sync from Luma" (matched on Luma ID); everything
// else is added by hand in Airtable.

export const CALENDAR_BASE = "TAISI Calendar";
export const CALENDAR_TABLE = "Calendar";

export const KINDS = ["Event", "Application deadline", "Program", "Internal", "No school", "Exams"] as const;
// Kinds that shade whole days (U of T Arts & Science dates) instead of showing as items.
// Holidays during term are left out on purpose: only stretches with no classes or with exams.
export const DAY_KINDS = ["No school", "Exams"] as const;
export type Kind = (typeof KINDS)[number];
export const TYPES = ["Speaker event", "Coworking", "Hackathon", "Social", "Fellowship", "Other"] as const;
export const PROGRAMS = ["Intro fellowship", "Research mentorship", "Membership", "Summer intensive", "Writing Desk", "Colloquium", "Reading group", "General"] as const;

const choices = (xs: readonly string[]) => ({ choices: xs.map((name) => ({ name })) });
const dateTime = { dateFormat: { name: "iso" }, timeFormat: { name: "24hour" }, timeZone: "America/Toronto" };

// The table's fields, in order. The first is the primary field.
export const CALENDAR_FIELDS: Record<string, unknown>[] = [
  { name: "Name", type: "singleLineText" },
  { name: "Kind", type: "singleSelect", options: choices(KINDS), description: "Event, application deadline, program dates, internal (team only), or a U of T no-school or exam period (shades those days)." },
  { name: "Start", type: "dateTime", options: dateTime },
  { name: "End", type: "dateTime", options: dateTime },
  { name: "All day", type: "checkbox", options: { icon: "check", color: "greenBright" } },
  { name: "Type", type: "singleSelect", options: choices(TYPES), description: "For events: what kind of event." },
  { name: "Program", type: "singleSelect", options: choices(PROGRAMS) },
  { name: "Location", type: "singleLineText" },
  { name: "Link", type: "url" },
  { name: "Registered", type: "number", options: { precision: 0 }, description: "Luma sign-ups. Filled in by Sync from Luma." },
  { name: "Attended", type: "number", options: { precision: 0 }, description: "Check-ins, if counted." },
  { name: "Public", type: "checkbox", options: { icon: "check", color: "purpleBright" }, description: "Safe to show outside the team." },
  { name: "Source", type: "singleSelect", options: choices(["Luma", "Manual"]) },
  { name: "Luma ID", type: "singleLineText", description: "The slug from luma.com/<slug>. Sync from Luma matches on it." },
  { name: "Notes", type: "multilineText" },
  { name: "Draft", type: "checkbox", options: { icon: "check", color: "orangeBright" }, description: "A planning draft. Shown dashed on the dash calendar; with no Start it waits on the drawing board. Untick when the date is final." },
];

export type CalendarItem = {
  id: string;
  name: string;
  kind: Kind;
  start: string; // ISO
  end: string;
  allDay: boolean;
  type: string;
  program: string;
  location: string;
  link: string;
  registered: number | null;
  attended: number | null;
  isPublic: boolean;
  source: string;
  draft: boolean;
  notes: string;
};

export type CalendarState =
  | { state: "no-base" }
  | { state: "no-table"; baseId: string }
  | { state: "ready"; baseId: string; tableId: string; items: CalendarItem[]; board: CalendarItem[] };

export async function calendarBase() {
  return (await listBases()).find((b) => b.name === CALENDAR_BASE) ?? null;
}

export async function loadCalendar(): Promise<CalendarState> {
  const base = await calendarBase();
  if (!base) return { state: "no-base" };
  const table = await findTable(base.id, CALENDAR_TABLE);
  if (!table) return { state: "no-table", baseId: base.id };
  const rows = await readTable(base.id, CALENDAR_TABLE, CALENDAR_FIELDS.map((f) => f.name as string), 30_000);
  const all: CalendarItem[] = rows.map((r) => {
    const f = r.fields;
    return {
      id: r.id,
      name: str(f["Name"]) || "Untitled",
      kind: (KINDS as readonly string[]).includes(str(f["Kind"])) ? (str(f["Kind"]) as Kind) : "Event",
      start: str(f["Start"]),
      end: str(f["End"]),
      allDay: !!f["All day"],
      type: str(f["Type"]),
      program: str(f["Program"]),
      location: str(f["Location"]),
      link: str(f["Link"]),
      registered: num(f["Registered"]),
      attended: num(f["Attended"]),
      isPublic: !!f["Public"],
      source: str(f["Source"]),
      draft: !!f["Draft"],
      notes: str(f["Notes"]),
    };
  });
  const items = all.filter((i) => i.start).sort((a, b) => a.start.localeCompare(b.start));
  // The drawing board: drafts with no date yet, waiting to be dragged onto a day.
  const board = all.filter((i) => !i.start && i.draft).sort((a, b) => a.name.localeCompare(b.name));
  return { state: "ready", baseId: base.id, tableId: table.id, items, board };
}

export async function setUpCalendar(): Promise<string> {
  const base = await calendarBase();
  if (!base) throw new Error(`No Airtable base is named exactly "${CALENDAR_BASE}".`);
  const existing = await findTable(base.id, CALENDAR_TABLE);
  if (existing) return existing.id;
  const t = await createTable(base.id, {
    name: CALENDAR_TABLE,
    description: "Every TAISI event, application deadline and program date. Read by portal.taisi.ca.",
    fields: CALENDAR_FIELDS,
  });
  return t.id;
}

const TYPE_FROM_LUMA: Record<EventType, string> = {
  "Speaker events": "Speaker event",
  Coworking: "Coworking",
  Hackathons: "Hackathon",
  Socials: "Social",
  Other: "Other",
};

/** Adds new Luma events and refreshes name, times, place, link and sign-ups on ones already there. Never deletes. */
export async function syncLuma(): Promise<{ added: number; updated: number; errors: number }> {
  const cal = await loadCalendar();
  if (cal.state !== "ready") throw new Error("Set up the calendar first.");
  const rows = await readTable(cal.baseId, CALENDAR_TABLE, ["Luma ID"], 0);
  const byLuma = new Map(rows.map((r) => [str(r.fields["Luma ID"]), r.id]).filter(([k]) => k) as [string, string][]);
  const { events, errors } = await loadEvents();
  const creates: Record<string, unknown>[] = [];
  const updates: { id: string; fields: Record<string, unknown> }[] = [];
  for (const e of events) {
    const fields: Record<string, unknown> = {
      Name: e.name,
      Start: e.start,
      End: e.end || null,
      Location: e.location,
      Link: e.url,
      Registered: e.registered,
    };
    const id = byLuma.get(e.slug);
    if (id) updates.push({ id, fields });
    else creates.push({ ...fields, Kind: "Event", Type: TYPE_FROM_LUMA[e.type], Source: "Luma", "Luma ID": e.slug, Public: !e.isPrivate });
  }
  await writeRecords(cal.baseId, cal.tableId, creates, updates);
  return { added: creates.length, updated: updates.length, errors };
}

// Drawing board writes. Only rows ticked Draft can be moved here, so a real
// event is never shifted by a stray drag.

const TZ = "America/Toronto";
const torontoDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
const torontoTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
/** The instant that is `hhmm` on `day` in Toronto (handles daylight time). */
function torontoInstant(day: string, hhmm: string): string {
  for (const off of ["-05:00", "-04:00"]) {
    const iso = new Date(`${day}T${hhmm}:00${off}`).toISOString();
    if (torontoDay(iso) === day && torontoTime(iso) === hhmm) return iso;
  }
  return new Date(`${day}T${hhmm}:00-05:00`).toISOString();
}

/** Puts a draft on `day` (YYYY-MM-DD), keeping its time and length, or back on the board when `day` is null. */
export async function moveDraft(id: string, day: string | null) {
  const cal = await loadCalendar();
  if (cal.state !== "ready") throw new Error("Set up the calendar first.");
  const item = [...cal.items, ...cal.board].find((i) => i.id === id);
  if (!item) throw new Error("That item is no longer in the calendar.");
  if (!item.draft) throw new Error("Only drafts can be moved here. Change real dates in Airtable.");
  let fields: Record<string, unknown>;
  if (!day) fields = { Start: null, End: null };
  else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Bad date.");
    const hhmm = item.start && !item.allDay ? torontoTime(item.start) : "12:00";
    const start = torontoInstant(day, hhmm);
    const length = item.start && item.end ? Date.parse(item.end) - Date.parse(item.start) : null;
    fields = { Start: start, End: length != null && length >= 0 ? new Date(Date.parse(start) + length).toISOString() : null };
    if (!item.start) fields["All day"] = true;
  }
  await writeRecords(cal.baseId, cal.tableId, [], [{ id, fields }]);
}

/** Adds a new undated draft to the drawing board. */
export async function addDraft(name: string, kind: string) {
  const cal = await loadCalendar();
  if (cal.state !== "ready") throw new Error("Set up the calendar first.");
  const clean = name.trim().slice(0, 200);
  if (!clean) throw new Error("Give the draft a name.");
  const k = (KINDS as readonly string[]).includes(kind) && !(DAY_KINDS as readonly string[]).includes(kind) ? kind : "Event";
  await writeRecords(cal.baseId, cal.tableId, [{ Name: clean, Kind: k, Draft: true, Source: "Manual" }], []);
}
