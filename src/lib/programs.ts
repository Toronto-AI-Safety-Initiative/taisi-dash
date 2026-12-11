import "server-only";
import { listBases, type BaseInfo } from "./airtable";

// ---------- Intro fellowship terms ----------
//
// An intro fellowship exists in the portal when, and only when, an Airtable
// base is named exactly "<term> Intro": an S or F, two digits, a space, then
// "Intro", case and spacing exact. "S27 Intro" is detected; "S27", "s27 intro"
// and "S27 Intro fellowship" are not. Naming a base that way is the deliberate
// act that creates a fellowship here.

export const INTRO_BASE = /^([SF])(\d{2}) Intro$/;

export type Season = "S" | "F";
export type Term = {
  code: string; // "F26"
  season: Season;
  year: number; // 2026
  label: string; // "Fall 2026"
  months: string; // "September to December 2026"
  start: Date; // rough window, used when a base has no cohort dates yet
  end: Date;
  order: number;
};

export function parseTerm(code: string): Term | null {
  const m = /^([SF])(\d{2})$/.exec(code);
  if (!m) return null;
  const season = m[1] as Season;
  const year = 2000 + Number(m[2]);
  return season === "S"
    ? {
        code, season, year, label: `Winter ${year}`, months: `January to April ${year}`,
        start: new Date(Date.UTC(year, 0, 5)), end: new Date(Date.UTC(year, 3, 30)), order: year * 10 + 1,
      }
    : {
        code, season, year, label: `Fall ${year}`, months: `September to December ${year}`,
        start: new Date(Date.UTC(year, 8, 1)), end: new Date(Date.UTC(year, 11, 15)), order: year * 10 + 3,
      };
}

export function nextTerm(t: Term): Term {
  const yy = String(t.year % 100).padStart(2, "0");
  const next = t.season === "S" ? `F${yy}` : `S${String((t.year + 1) % 100).padStart(2, "0")}`;
  return parseTerm(next)!;
}

export type IntroBase = { base: BaseInfo; term: Term };

export async function introBases(): Promise<IntroBase[]> {
  const bases = await listBases();
  return bases
    .map((base) => {
      const m = INTRO_BASE.exec(base.name);
      const term = m ? parseTerm(m[1] + m[2]) : null;
      return term ? { base, term } : null;
    })
    .filter((x): x is IntroBase => x !== null)
    .sort((a, b) => b.term.order - a.term.order);
}

export async function introBase(code: string): Promise<IntroBase | null> {
  return (await introBases()).find((b) => b.term.code === code) ?? null;
}

// ---------- Other programming ----------
//
// Programs that don't have portal pages yet. Each appears on the home page when
// a base with exactly this name exists, linking to it in Airtable for now.

export type OtherProgram = { base: string; title: string; blurb: string; wash: Wash; shard: number };
export type Wash = "gold" | "lilac" | "rose" | "plum";

export const OTHER_PROGRAMS: OtherProgram[] = [
  { base: "S27", title: "Applications and interest", blurb: "taisi.ca forms: fellowship interest, research mentorship, membership and mentor applications.", wash: "lilac", shard: 2 },
  { base: "Summer Intensives", title: "Summer intensives", blurb: "Applications and participants for the summer intensive.", wash: "gold", shard: 3 },
  { base: "F26 Reading Group", title: "Technical reading group", blurb: "The invite-only technical reading group.", wash: "plum", shard: 4 },
  { base: "Colloquium", title: "Colloquium", blurb: "Speaker events and RSVPs.", wash: "rose", shard: 5 },
  { base: "Apart Hackathons", title: "Hackathons", blurb: "Apart Research sprints at Trajectory Labs.", wash: "gold", shard: 6 },
  { base: "TAISI 26 Retreat", title: "Retreat", blurb: "The 2026 member retreat.", wash: "lilac", shard: 7 },
  { base: "TAISI Member Tracking", title: "Members", blurb: "Member tracking across programs.", wash: "plum", shard: 8 },
];

export async function otherPrograms(): Promise<(OtherProgram & { baseId: string })[]> {
  const bases = await listBases();
  return OTHER_PROGRAMS.flatMap((p) => {
    const b = bases.find((x) => x.name === p.base);
    return b ? [{ ...p, baseId: b.id }] : [];
  });
}
