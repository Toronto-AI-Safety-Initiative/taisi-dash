import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { introBase } from "@/lib/programs";
import { isEditable } from "@/lib/people";
import { getRoster } from "@/fp/lib/data";
import { CohortsEditor, type CohortRow } from "./CohortsEditor";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Cohorts · ${(await params).code.toUpperCase()}` };
}

export default async function EditCohorts({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib || !isEditable(code)) notFound();
  const roster = await getRoster();
  const cohorts: CohortRow[] = roster.cohorts.map((c) => ({
    id: c.id,
    label: c.label,
    groupName: c.groupName,
    track: c.track,
    facilitators: c.facilitatorIds,
    currentWeek: c.currentWeek ?? 0,
    meetingDay: c.meeting.day,
    startTime: c.meeting.start,
    endTime: c.meeting.end,
    firstMeeting: c.meeting.first,
    lastMeeting: c.meeting.last,
    location: c.location,
    address: c.address,
    format: c.format,
    sessionDoc: c.sessionDoc,
    fellows: roster.fellows.filter((f) => !f.status && f.cohortIds[0] === c.id).length,
  }));
  const fellows = roster.fellows
    .filter((f) => !f.status)
    .map((f) => ({ id: f.id, name: f.name, cohortId: roster.cohorts.some((c) => c.id === f.cohortIds[0]) ? f.cohortIds[0] : "" }));
  return (
    <section className="section" style={{ paddingTop: 32 }}>
      <CohortsEditor
        code={code}
        cohorts={cohorts}
        fellows={fellows}
        facilitators={roster.facilitators.map((f) => ({ id: f.id, name: f.name })).sort((a, b) => a.name.localeCompare(b.name))}
      />
    </section>
  );
}
