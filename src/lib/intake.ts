import "server-only";
import { airtableUrl, findTable, readTable, str } from "./airtable";
import { introBases } from "./programs";
import { introSummary } from "./intro";
import { listBases } from "./airtable";

// What's come in through TAISI's forms and is waiting on someone: the admin
// home page's Applications section. The taisi.ca forms write one table each
// (taisi-site-v2 api/_airtable.js): applications have a Status, where the
// waiting ones are those still at the first status (or none); expressions of
// interest have no status and are just counted. A running or upcoming intro
// fellowship base adds its applicants with no Application decision.

type Source = { base: string; table: string; title: string; kind: "application" | "interest"; waiting?: string[] };

export const INTAKE: Source[] = [
  { base: "S27", table: "Membership Applications", title: "Membership applications", kind: "application", waiting: ["New"] },
  { base: "S27", table: "Mentor Interest", title: "Mentor interest", kind: "application", waiting: ["New"] },
  { base: "S27", table: "Mentor Applications", title: "Mentor applications", kind: "application", waiting: ["New"] },
  { base: "Summer Intensives", table: "Working Professionals EOI", title: "Working professionals", kind: "application", waiting: ["Todo"] },
  { base: "S27", table: "Intro Fellowship Interest", title: "Intro fellowship interest", kind: "interest" },
  { base: "S27", table: "Research Mentorship Interest", title: "Research mentorship interest", kind: "interest" },
];

export type IntakeTile = {
  title: string;
  kind: "application" | "interest";
  url: string;
  total: number;
  waiting: number; // applications: not yet reviewed; interest: everyone
  recent: number; // in the last 30 days
  latest: string | null; // YYYY-MM-DD
  error?: string;
};

const TIME_FIELDS = ["Submission time", "Submitted at", "Created"];
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

async function tile(baseId: string, s: Source): Promise<IntakeTile | null> {
  const table = await findTable(baseId, s.table);
  if (!table) return null;
  const rows = await readTable(baseId, s.table, ["Status", ...TIME_FIELDS]);
  const when = rows.map((r) => TIME_FIELDS.map((f) => day(r.fields[f])).find(Boolean) ?? day(r.createdTime)).filter((d): d is string => !!d).sort();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const waiting =
    s.kind === "interest" ? rows.length : rows.filter((r) => !str(r.fields["Status"]) || s.waiting?.includes(str(r.fields["Status"]))).length;
  return {
    title: s.title,
    kind: s.kind,
    url: airtableUrl(baseId, table.id),
    total: rows.length,
    waiting,
    recent: when.filter((d) => d >= since).length,
    latest: when.at(-1) ?? null,
  };
}

export async function intake(): Promise<IntakeTile[]> {
  const bases = await listBases();
  const fromForms = INTAKE.map(async (s) => {
    const b = bases.find((x) => x.name === s.base);
    if (!b) return null;
    return tile(b.id, s).catch((e) => ({ title: s.title, kind: s.kind, url: airtableUrl(b.id), total: 0, waiting: 0, recent: 0, latest: null, error: e instanceof Error ? e.message : String(e) }));
  });
  // Intro fellowship applicants still waiting on a decision, for a term that's running or coming up.
  const fromIntro = (await introBases()).map(async (ib) => {
    const s = await introSummary(ib);
    if (s.status === "finished") return null;
    const table = await findTable(ib.base.id, "Applicants");
    if (!table) return null;
    const rows = await readTable(ib.base.id, "Applicants", ["Application decision", "Created"]);
    const when = rows.map((r) => day(r.fields["Created"]) ?? day(r.createdTime)).filter((d): d is string => !!d).sort();
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    return {
      title: `${ib.term.code} Intro Fellowship applications`,
      kind: "application" as const,
      url: airtableUrl(ib.base.id, table.id),
      total: rows.length,
      waiting: rows.filter((r) => !str(r.fields["Application decision"])).length,
      recent: when.filter((d) => d >= since).length,
      latest: when.at(-1) ?? null,
    };
  });
  const all = (await Promise.all([...fromIntro, ...fromForms])).filter((t): t is IntakeTile => t !== null);
  // Applications first, then interest; an application form nobody has used yet is left out.
  return [...all.filter((t) => t.kind === "application" && t.total > 0), ...all.filter((t) => t.kind === "interest")];
}
