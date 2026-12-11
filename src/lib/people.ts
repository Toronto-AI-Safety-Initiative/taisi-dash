import "server-only";
import { ids, readTable, str } from "./airtable";
import { introBases, type Term } from "./programs";
import { getRoster, personForEmail } from "@/fp/lib/data";

// Who an email is across the intro fellowships: one entry per fellowship
// they were a fellow or facilitator in. F26 has the full fellowship portal
// (src/fp, ported from fellowship.taisi.ca), which matches people the way
// that portal always did. Older bases are read by field name and only give
// a tile.

export const PORTAL_CODES = ["F26"] as const; // terms with fellow and facilitator pages
// Only those terms can be edited and previewed from the admin pages, through
// the ported portal's API routes (src/app/api, F26 Intro by field ID).
export const isEditable = (code: string) => PORTAL_CODES.includes(code.toUpperCase() as (typeof PORTAL_CODES)[number]);

export type Membership = {
  code: string;
  term: Term;
  role: "fellow" | "facilitator";
  cohort: string;
  status: string; // "Dropped out", "Declined", ... or "" while taking part
  hasPortal: boolean;
  personId: string; // their Fellows or Facilitators record
  cohortId: string; // their (first) cohort, for the fellow preview
};

const norm = (e: string) => e.trim().toLowerCase();
// Fellows who declined or deferred didn't take part, so that fellowship isn't theirs.
const TOOK_PART = (status: string) => !/^(declined|deferred)/i.test(status.trim());
const emailsIn = (v: unknown) => str(v).split(/[,\s]+/).map(norm).filter(Boolean);

async function portalMembership(email: string, term: Term): Promise<Membership | null> {
  const person = await personForEmail(email);
  if (!person) return null;
  const roster = await getRoster();
  const fellow = person.role === "fellow" ? roster.fellows.find((f) => f.id === person.id) : undefined;
  const cohorts = roster.cohorts.filter((c) => person.cohortIds.includes(c.id)).map((c) => c.label);
  return {
    code: term.code,
    term,
    role: person.role === "facilitator" ? "facilitator" : "fellow",
    cohort: cohorts.join(", "),
    status: fellow?.status ?? "",
    hasPortal: true,
    personId: person.id,
    cohortId: person.cohortIds[0] ?? "",
  };
}

async function baseMembership(baseId: string, email: string, term: Term): Promise<Membership | null> {
  const [facilitators, fellows, cohorts] = await Promise.all([
    readTable(baseId, "Facilitators", ["Full Name", "Email", "Cohorts"]),
    readTable(baseId, "Fellows", ["Name", "Email", "Status", "Cohort"]),
    readTable(baseId, "Cohorts", ["Cohort Name", "Group name"]),
  ]);
  const cohortName = (rid: string) => {
    const c = cohorts.find((x) => x.id === rid);
    return c ? str(c.fields["Cohort Name"]).replace(/(\s*-\s*)+$/, "").trim() || str(c.fields["Group name"]) : "";
  };
  const fac = facilitators.find((r) => emailsIn(r.fields["Email"]).includes(email));
  if (fac) return { code: term.code, term, role: "facilitator", cohort: ids(fac.fields["Cohorts"]).map(cohortName).filter(Boolean).join(", "), status: "", hasPortal: false, personId: fac.id, cohortId: ids(fac.fields["Cohorts"])[0] ?? "" };
  const fel = fellows.find((r) => emailsIn(r.fields["Email"]).includes(email));
  if (fel) return { code: term.code, term, role: "fellow", cohort: ids(fel.fields["Cohort"]).map(cohortName).filter(Boolean).join(", "), status: str(fel.fields["Status"]), hasPortal: false, personId: fel.id, cohortId: ids(fel.fields["Cohort"])[0] ?? "" };
  return null;
}

export async function memberships(email: string): Promise<Membership[]> {
  const address = norm(email);
  const bases = await introBases();
  const found = await Promise.all(
    bases.map(({ base, term }) =>
      (PORTAL_CODES.includes(term.code as (typeof PORTAL_CODES)[number]) ? portalMembership(address, term) : baseMembership(base.id, address, term)).catch(
        (e) => {
          console.error(`memberships ${term.code}`, e);
          return null;
        },
      ),
    ),
  );
  return found.filter((m): m is Membership => m !== null && TOOK_PART(m.status));
}

/** Whether this email may sign in as a fellow or facilitator: only someone who took part in a fellowship. */
export async function isMember(email: string): Promise<boolean> {
  return (await memberships(email)).length > 0;
}

// ---------- directory (admin previews) ----------

export type DirectoryEntry = { key: string; name: string; email: string; roles: string[] };

/** Everyone who can sign in as a member, one entry per email, for the admin's Preview search. `key` is a record ID, so emails stay out of addresses. */
export async function directory(): Promise<DirectoryEntry[]> {
  const byEmail = new Map<string, DirectoryEntry>();
  const add = (key: string, name: string, email: string, role: string) => {
    const address = norm(email);
    if (!address || !name.trim()) return;
    const e = byEmail.get(address) ?? { key, name: name.trim(), email: address, roles: [] };
    if (!e.roles.includes(role)) e.roles.push(role);
    byEmail.set(address, e);
  };
  for (const { base, term } of await introBases()) {
    if (PORTAL_CODES.includes(term.code as (typeof PORTAL_CODES)[number])) {
      const roster = await getRoster();
      for (const f of roster.facilitators) add(f.id, f.name, f.emails[0] ?? "", `${term.code} facilitator`);
      for (const f of roster.fellows) if (TOOK_PART(f.status)) add(f.id, f.name, f.email || f.emails[0] || "", `${term.code} fellow`);
      continue;
    }
    const [facilitators, fellows] = await Promise.all([
      readTable(base.id, "Facilitators", ["Full Name", "Email"]).catch(() => []),
      readTable(base.id, "Fellows", ["Name", "Email", "Status"]).catch(() => []),
    ]);
    for (const r of facilitators) add(r.id, str(r.fields["Full Name"]), emailsIn(r.fields["Email"])[0] ?? "", `${term.code} facilitator`);
    for (const r of fellows) if (TOOK_PART(str(r.fields["Status"]))) add(r.id, str(r.fields["Name"]), emailsIn(r.fields["Email"])[0] ?? "", `${term.code} fellow`);
  }
  return [...byEmail.values()].sort((a, b) => a.name.localeCompare(b.name));
}
