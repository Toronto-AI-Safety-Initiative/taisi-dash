import Link from "next/link";
import { redirect } from "next/navigation";
import FinalFeedback from "@/fp/components/FinalFeedback";
import TaisiMark from "@/fp/components/TaisiMark";
import { getViewer, surveyWeeks } from "@/fp/lib/data";
import { asset } from "@/fp/assets";

export const metadata = { title: "End of fellowship feedback | TAISI Fellowship" };

// The end of fellowship feedback on a page of its own, opened from a
// fellow's week 6 page and their top bar. Fellows only.
export default async function FinalFeedbackPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.account.role !== "fellow") redirect("/f26");
  const cohort = viewer.cohorts[0] ?? null;
  const weeks = await surveyWeeks(cohort?.track ?? "", cohort?.id ?? "");
  return (
    <div className="fellow-look">
      <img className="fl-wash is-top" src={asset("/assets/wash-portrait-lilac.svg")} alt="" />
      <header className="fl-top is-flat">
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <span className="flex items-center gap-3">
            <TaisiMark detail="compact" className="h-8 w-8 shrink-0" />
            <span className="fl-brand">TAISI Fellowship</span>
          </span>
          <Link href="/f26?week=6" className="text-[14px] font-semibold text-accent hover:text-accent-hover">
            Back to the portal
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-4 pt-10 pb-28 sm:px-6 sm:pt-14">
        <h1 className="text-[clamp(32px,4vw,44px)] leading-[1.08] tracking-[-0.018em]">End of fellowship feedback</h1>
        {viewer.preview && <p className="mt-2 text-[14.5px] text-muted">Preview as a fellow. Nothing here is saved.</p>}
        <div className="mt-8">
          <FinalFeedback cohortId={cohort?.id ?? null} weeks={weeks} page />
        </div>
      </main>
    </div>
  );
}
