import { notFound } from "next/navigation";
import CurriculumPage from "@/fp/curriculum/CurriculumPage";

// Both curricula for anyone with the link, no account needed. Only what's
// published: each week's intro and readings, never facilitator guides.
// The public address is taisi.ca/curriculums/f26: taisi.ca's vercel.json
// rewrites /curriculums/* to this app, which serves the same path.

export const metadata = { title: "Curriculum | TAISI Intro Fellowship" };

export default async function Curriculum({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ track?: string; week?: string }> }) {
  const { code } = await params;
  if (code !== "f26") notFound();
  const { track, week } = await searchParams;
  return <CurriculumPage base={`/curriculums/${code}`} track={track} week={week} />;
}
