import { notFound } from "next/navigation";

// The fellowship portal ported from fellowship.taisi.ca (src/fp) reads the
// F26 Intro base by table and field IDs, so for now it serves only /f26.
export default async function FellowshipPortalLayout({ params, children }: { params: Promise<{ code: string }>; children: React.ReactNode }) {
  if ((await params).code !== "f26") notFound();
  return children;
}
