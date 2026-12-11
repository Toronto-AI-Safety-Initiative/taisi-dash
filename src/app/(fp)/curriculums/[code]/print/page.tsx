import { notFound } from "next/navigation";
import CurriculumPrint from "@/fp/curriculum/CurriculumPrint";

export const metadata = { title: "Curriculum PDF | TAISI Fellowship" };

export default async function Print({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ track?: string; week?: string }> }) {
  if ((await params).code !== "f26") notFound();
  const { track, week } = await searchParams;
  return <CurriculumPrint track={track} week={week} />;
}
