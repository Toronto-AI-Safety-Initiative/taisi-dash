import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { introBase } from "@/lib/programs";
import { introOverview, isActive, presentCount } from "@/lib/intro";
import { isEditable } from "@/lib/people";
import { getBackgrounds, getHighlights, getNamedFeedback, getPeopleActivity, getRoster, getSentEmails, getSignupRequests, getVisits } from "@/fp/lib/data";
import { torontoToday } from "@/fp/lib/schedule";
import { FellowTable, type Row } from "./FellowTable";
import { PeopleAdmin, type FacilitatorRow, type FellowRow } from "./PeopleAdmin";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Fellows · ${(await params).code.toUpperCase()}` };
}

export default async function Fellows({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const ib = await introBase(code);
  if (!ib) notFound();

  if (isEditable(code)) return <Editable code={code} />;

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

// F26: everyone on the roster, with what an admin changes day to day:
// attendance, whether a fellow is still taking part, moving them to another
// cohort, and sign-ups from unknown emails.
async function Editable({ code }: { code: string }) {
  const [roster, activity, highlights, backgrounds, sent, named, signups, visits] = await Promise.all([
    getRoster(),
    getPeopleActivity(),
    getHighlights(),
    getBackgrounds(),
    getSentEmails(),
    getNamedFeedback(),
    getSignupRequests(),
    getVisits(),
  ]);
  const today = torontoToday();
  const label = (id: string) => roster.cohorts.find((c) => c.id === id)?.label ?? "";

  const fellows: FellowRow[] = roster.fellows.map((f) => {
    const home = roster.cohorts.find((c) => c.id === f.cohortIds[0]);
    return {
      id: f.id,
      name: f.name,
      email: f.email || f.emails[0] || "",
      discord: f.discord ?? "",
      account: activity.accounts.get(f.id)?.email ?? "",
      confirmed: f.confirmed,
      status: f.status,
      statusReason: f.statusReason,
      cohortId: home?.id ?? "",
      cohort: home?.label ?? "",
      attendance: f.attendance,
      // Weeks whose session has happened (or is today), so unmarked future
      // weeks don't read as missing.
      held: Object.fromEntries((home?.sessions ?? []).map((s) => [s.week, !!s.date && s.date <= today])),
      moves: visits.filter((v) => v.fellowId === f.id && v.planned).map((v) => ({ week: v.week, label: label(v.cohortId) })),
      visited: Object.fromEntries(visits.filter((v) => v.fellowId === f.id && !v.planned).map((v) => [v.week, label(v.cohortId)])),
      highlights: highlights.get(f.id) ?? [],
      feedback: f.feedbackWeeks,
      answers: Object.fromEntries(f.feedbackWeeks.map((w) => [w, named.get(`${f.name.trim().toLowerCase()}|${w}`) ?? null])),
      background: backgrounds.get(f.id) ?? null,
      sent: (sent.get(f.id) ?? []).map((e) => ({ subject: e.subject, sentAt: e.sentAt, body: e.body })),
    };
  });

  const facilitators: FacilitatorRow[] = [...roster.facilitators]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => {
      const theirs = roster.cohorts.filter((c) => p.cohortIds.includes(c.id));
      return {
        id: p.id,
        name: p.name,
        email: p.emails[0] ?? "",
        account: activity.accounts.get(p.id)?.email ?? "",
        cohorts: theirs.map((c) => c.label).join(", "),
        // Each week: "led" once they've led it, the substitute's name when
        // someone else did, "" before it happens.
        weeks: Object.fromEntries(
          [1, 2, 3, 4, 5, 6].map((w) => {
            const held = theirs.flatMap((c) => c.sessions.filter((s) => s.week === w && s.date && s.date <= today));
            const subs = held.map((s) => s.sub).filter(Boolean);
            return [w, !held.length ? "" : subs.length ? subs.join(", ") : "led"];
          }),
        ),
      };
    });

  const candidates = [...roster.fellows, ...roster.facilitators]
    .filter((p) => !activity.accounts.has(p.id))
    .map((p) => ({
      id: p.id,
      role: p.role as "fellow" | "facilitator",
      name: p.name,
      detail: p.cohortIds.map(label).filter(Boolean).join(", ") || p.emails[0] || "",
    }));

  return (
    <PeopleAdmin
      code={code}
      fellows={fellows}
      facilitators={facilitators}
      cohorts={roster.cohorts.map((c) => ({ id: c.id, label: c.label, meeting: [c.meeting.day && `${c.meeting.day}s`, c.meeting.start && c.meeting.end ? `${c.meeting.start} to ${c.meeting.end}` : ""].filter(Boolean).join(", ") }))}
      signups={signups}
      candidates={candidates}
    />
  );
}
