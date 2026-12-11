import "server-only";
import { findTable, ids, num, readTable, str } from "./airtable";
import { loadCohorts, loadFellows } from "./intro";

const SESSION_TEXT = [
  "What worked well",
  "What was done not so well?",
  "Improvement suggestions",
  "Is there anything your facilitator did that worked really well?",
  "What could your facilitator have done better?",
  "Which topic do you think you grasped well?",
  "Which topic do you think you currently have a poor understanding of, if any?",
  "Are there any concepts that were mentioned that you'd like to dive deeper into or understand better?",
  "Additional comments",
];
const REPORT_TEXT = ["Comments", "Support", "Activity Guide", "Which topic do you think you grasped well?", "Which topic do you think you currently have a poor understanding of, if any?", "Anything else you'd like to share?"];

export type Answer = { q: string; a: string };
export type SessionResponse = {
  id: string; week: number | null; cohortId: string; cohort: string; name: string;
  overall: number | null; facilitation: number | null; food: number | null; prep: string; answers: Answer[];
};
export type Report = {
  id: string; week: number | null; cohortId: string; cohort: string; name: string;
  overall: number | null; prep: string; answers: Answer[]; highlights: string[]; highlightNote: string;
};
export type Question =
  | { kind: "number"; q: string; n: number; mean: number; dist: [number, number][] }
  | { kind: "choice"; q: string; n: number; counts: [string, number][]; multi: boolean }
  | { kind: "text"; q: string; answers: string[] };

const weekOf = (v: unknown) => {
  const n = num(v) ?? Number(/\d+/.exec(str(v))?.[0] ?? NaN);
  return Number.isFinite(n) ? n : null;
};
const texts = (f: Record<string, unknown>, qs: string[]): Answer[] =>
  qs.map((q) => ({ q, a: str(f[q]).trim() })).filter((x) => x.a && !/^(n\/?a|no|none|nope|-)\.?$/i.test(x.a));

export async function loadFeedback(baseId: string) {
  const [cohorts, fellows, session, reports] = await Promise.all([
    loadCohorts(baseId),
    loadFellows(baseId),
    readTable(baseId, "participant feedback form", ["Week", "Cohort", "Name (optional)", "Overall session rating", "Facilitation rating", "Food", "Preparation time", ...SESSION_TEXT]),
    readTable(baseId, "facilitator feedback form", ["Week", "Cohort", "Name", "Overall Session Rating", "Preparation time", "Highlighted fellows", "Highlight note", ...REPORT_TEXT]),
  ]);
  const cohortName = new Map(cohorts.map((c) => [c.id, c.name]));
  const fellowName = new Map(fellows.map((f) => [f.id, f.name]));

  const responses: SessionResponse[] = session.map((r) => {
    const f = r.fields;
    const cohortId = ids(f["Cohort"])[0] ?? "";
    return {
      id: r.id, week: weekOf(f["Week"]), cohortId, cohort: cohortName.get(cohortId) ?? "No cohort",
      name: str(f["Name (optional)"]).trim(),
      overall: num(f["Overall session rating"]), facilitation: num(f["Facilitation rating"]), food: num(f["Food"]),
      prep: str(f["Preparation time"]), answers: texts(f, SESSION_TEXT),
    };
  });
  const facilitatorReports: Report[] = reports.map((r) => {
    const f = r.fields;
    const cohortId = ids(f["Cohort"])[0] ?? "";
    return {
      id: r.id, week: weekOf(f["Week"]), cohortId, cohort: cohortName.get(cohortId) ?? "No cohort",
      name: str(f["Name"]), overall: num(f["Overall Session Rating"]), prep: str(f["Preparation time"]),
      answers: texts(f, REPORT_TEXT),
      highlights: ids(f["Highlighted fellows"]).map((x) => fellowName.get(x) ?? "").filter(Boolean),
      highlightNote: str(f["Highlight note"]),
    };
  });
  return { cohorts: cohorts.map((c) => ({ id: c.id, name: c.name })), responses, reports: facilitatorReports };
}

// Every question of the end of fellowship survey, summarised by its field type.
const SKIP = new Set(["Name", "Key", "Fellow", "Cohort", "Track", "Sent at"]);

export async function loadEndSurvey(baseId: string): Promise<{ responses: number; questions: Question[] } | null> {
  const table = await findTable(baseId, "End of Fellowship Survey");
  if (!table) return null;
  const rows = await readTable(baseId, "End of Fellowship Survey");
  const questions: Question[] = [];
  for (const field of table.fields) {
    if (SKIP.has(field.name)) continue;
    const vals = rows.map((r) => r.fields[field.name]);
    if (field.type === "number" || field.type === "rating") {
      const xs = vals.map(num).filter((x): x is number => x != null);
      if (!xs.length) continue;
      const dist = new Map<number, number>();
      xs.forEach((x) => dist.set(x, (dist.get(x) ?? 0) + 1));
      questions.push({ kind: "number", q: field.name, n: xs.length, mean: xs.reduce((a, b) => a + b, 0) / xs.length, dist: [...dist].sort((a, b) => a[0] - b[0]) });
    } else if (field.type === "singleSelect" || field.type === "multipleSelects") {
      const choices = ((field.options?.choices as { name: string }[]) ?? []).map((c) => c.name);
      const picked = vals.flatMap((v) => (Array.isArray(v) ? v.map(str) : v ? [str(v)] : []));
      const answered = vals.filter((v) => (Array.isArray(v) ? v.length : v)).length;
      if (!answered) continue;
      const counts = choices.map((c) => [c, picked.filter((p) => p === c).length] as [string, number]).filter(([, n]) => n > 0);
      if (field.type === "multipleSelects") counts.sort((a, b) => b[1] - a[1]);
      questions.push({ kind: "choice", q: field.name, n: answered, counts, multi: field.type === "multipleSelects" });
    } else if (field.type === "multilineText" || field.type === "singleLineText") {
      const answers = vals.map((v) => str(v).trim()).filter((a) => a && !/^(n\/?a|no|none|-)\.?$/i.test(a));
      if (answers.length) questions.push({ kind: "text", q: field.name, answers });
    }
  }
  return { responses: rows.length, questions };
}
