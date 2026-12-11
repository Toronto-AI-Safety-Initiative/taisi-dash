import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { introBase } from "@/lib/programs";
import { introOverview, isActive, presentCount } from "@/lib/intro";
import { FellowTable, type Row } from "./FellowTable";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Fellows · ${(await params).code.toUpperCase()}` };
}

export default async function Fellows({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib) notFound();
  const o = await introOverview(ib);

  const rows: Row[] = o.fellowList.map((f) => ({
    id: f.id,
    name: f.name,
    email: f.email,
    cohort: f.cohort,
    status: f.status,
    active: isActive(f),
    attendance: f.attendance,
    present: presentCount(f),
    feedback: f.feedbackWeeks.length,
  }));

  return (
    <section className="section" style={{ paddingTop: 32 }}>
      <FellowTable rows={rows} cohorts={o.cohortRows.map((c) => c.name)} />
    </section>
  );
}
