import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { airtableUrl } from "@/lib/airtable";
import { introBase } from "@/lib/programs";
import { introSummary } from "@/lib/intro";
import { PORTAL_CODES } from "@/lib/people";
import { Shell, STATUS, dateRange } from "@/components/Shell";
import { SubNav } from "./SubNav";

export default async function FellowshipLayout({ params, children }: { params: Promise<{ code: string }>; children: React.ReactNode }) {
  const viewer = await requireAdmin();
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib) notFound();
  const s = await introSummary(ib);

  return (
    <Shell viewer={viewer}>
      <div className="wrap">
        <section className="page-head gold">
          <h1>{code} Intro Fellowship</h1>
          <p className="lead"><span className={`state ${s.status}`}>{STATUS[s.status]}</span> · {dateRange(s.first, s.last) ?? s.term.months}</p>
          <div className="actions">
            <a className="ext" href={airtableUrl(ib.base.id)} target="_blank" rel="noreferrer">Airtable base</a>
            <a className="ext" href={`https://taisi.ca/curriculums/${code.toLowerCase()}`} target="_blank" rel="noreferrer">Public curriculum</a>
            {PORTAL_CODES.includes(code as (typeof PORTAL_CODES)[number]) && <a href={`/${code.toLowerCase()}/manage`}>Edit in the fellowship admin</a>}
          </div>
        </section>
        <SubNav code={code} />
        {children}
      </div>
    </Shell>
  );
}
