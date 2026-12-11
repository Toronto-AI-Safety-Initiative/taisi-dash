import { redirect } from "next/navigation";
import Planner from "@/fp/components/admin/Planner";
import TopBar from "@/fp/components/TopBar";
import { fromSlots, parseTimetable } from "@/fp/lib/availability";
import { getPlannerData, getRoster, getViewer } from "@/fp/lib/data";
import { planFromDraft, planFromRoster } from "@/fp/lib/plan";

export const metadata = { title: "Cohort planner | TAISI Portal" };

// The cohort planner on its own page, opened from Edit cohorts at
// (/f26/edit). It is the old admin's "Make cohorts" tab as
// it was (the fellowship portal's styles), kept whole because it's a big
// tool used once a term.
export default async function Plan() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.account.role !== "admin") redirect("/f26");
  const [roster, planner] = await Promise.all([getRoster(), getPlannerData()]);
  // Fellows who dropped out or declined stay out of the planner.
  const activeRoster = { ...roster, fellows: roster.fellows.filter((f) => !f.status) };
  const fellows = activeRoster.fellows
    .map((f) => ({
      id: f.id,
      name: f.name,
      timetable: f.timetable,
      availability: parseTimetable(f.timetable),
      ...(planner.profiles.get(f.id) ?? { major: "", year: "", track: "", prior: "", hopes: "", ml: "", links: "", resume: [] }),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <TopBar title="cohort planner" subtitle={`${activeRoster.fellows.length} fellows · ${roster.cohorts.length} cohorts`}>
        <a href="/f26/edit" className="btn btn-secondary px-3 py-1.5 text-[13px]">Back to cohorts</a>
      </TopBar>
      <main className="mx-auto max-w-[1800px] px-4 pt-6 pb-28 sm:px-6 lg:pb-0">
        <Planner
          fellows={fellows}
          facilitators={planner.facilitators.map((f) => ({ id: f.id, name: f.name, preferences: f.preferences, comments: f.comments, availability: fromSlots(f.slots) }))}
          storedNumbers={Object.fromEntries(roster.cohorts.map((c) => [c.id, c.groupName]))}
          initial={planFromDraft(planner.draft, activeRoster)}
          airtable={planFromRoster(activeRoster)}
        />
      </main>
    </>
  );
}
