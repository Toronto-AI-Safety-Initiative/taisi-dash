import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { airtableUrl } from "@/lib/airtable";
import { introBase } from "@/lib/programs";
import { introSummary } from "@/lib/intro";
import { isEditable } from "@/lib/people";
import { Shell, STATUS, dateRange } from "@/components/Shell";
import { getRoster, PREVIEW_COOKIE } from "@/fp/lib/data";
import { SubNav } from "./SubNav";
import { PreviewMenu } from "./PreviewMenu";

export default async function FellowshipLayout({ params, children }: { params: Promise<{ code: string }>; children: React.ReactNode }) {
  const viewer = await requireAdmin();
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib) notFound();
  const s = await introSummary(ib);
  const editable = isEditable(code);
  const roster = editable ? await getRoster() : null;
  const jar = await cookies();
  const preview = jar.get(PREVIEW_COOKIE)?.value ?? "";
  // The cohort and facilitator previewed last (set by the preview route).
  const lastCohort = jar.get("taisi_portal_preview_cohort")?.value ?? "";
  const lastFacilitator = jar.get("taisi_portal_preview_last")?.value ?? "";
  const previewing = (() => {
    if (!preview || !roster) return preview ? "the portal" : "";
    const [role, id] = preview.split(":");
    if (role === "facilitator") return roster.facilitators.find((f) => f.id === id)?.name ?? "a facilitator";
    const cohort = roster.cohorts.find((c) => c.id === id)?.label;
    return cohort ? `a fellow in ${cohort}` : "a fellow";
  })();

  return (
    <Shell viewer={viewer}>
      <div className="wrap">
        <section className="page-head gold">
          <a className="back" href="/">
            <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true"><path d="M13 6H1.5M6 1.5L1.5 6 6 10.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            All programs
          </a>
          <h1>{code} Intro Fellowship</h1>
          <p className="lead"><span className={`state ${s.status}`}>{STATUS[s.status]}</span> · {dateRange(s.first, s.last) ?? s.term.months}</p>
          <div className="actions">
            {roster && (
              <>
                <PreviewMenu
                  code={code}
                  kind="fellow"
                  label="Preview as a fellow"
                  last={lastCohort}
                  items={roster.cohorts.map((c) => ({ id: c.id, name: c.label, detail: c.facilitatorNames.join(", ") }))}
                />
                <PreviewMenu
                  code={code}
                  kind="facilitator"
                  label="Preview as a facilitator"
                  last={lastFacilitator}
                  items={[...roster.facilitators]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((f) => ({ id: f.id, name: f.name, detail: roster.cohorts.filter((c) => f.cohortIds.includes(c.id)).map((c) => c.label).join(", ") || "No cohort" }))}
                />
              </>
            )}
            <a className="ext" href={airtableUrl(ib.base.id)} target="_blank" rel="noreferrer">Airtable base</a>
            <a className="ext" href={`https://taisi.ca/curriculums/${code.toLowerCase()}`} target="_blank" rel="noreferrer">Public curriculum</a>
          </div>
          {previewing && (
            <p className="edit-banner">
              <span>You&apos;re previewing the portal as {previewing}, so changes on these pages won&apos;t save.</span>
              <a href={`/${code.toLowerCase()}/preview/exit`}>Stop previewing</a>
            </p>
          )}
        </section>
        <SubNav code={code} editable={editable} />
        {children}
      </div>
    </Shell>
  );
}
