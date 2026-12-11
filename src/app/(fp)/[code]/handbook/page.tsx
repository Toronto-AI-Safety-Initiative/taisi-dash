import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { redirect } from "next/navigation";
import Markdown from "@/fp/components/Markdown";
import PreviewFrame from "@/fp/components/PreviewFrame";
import Menu from "@/fp/components/Menu";
import TopBar from "@/fp/components/TopBar";
import { getViewer } from "@/fp/lib/data";
import { asset } from "@/fp/assets";

export const metadata = { title: "Facilitation handbook | TAISI Fellowship Portal" };

// The general part of the facilitator guide. It changes rarely, so it lives
// in the repo as content/handbook.md rather than in Airtable.
export default async function Handbook() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.account.role !== "facilitator") redirect("/f26");
  const text = await readFile(path.join(process.cwd(), "content", "handbook.md"), "utf8");

  return (
    <div className="fellow-look">
      <img className="fl-wash is-top" src={asset("/assets/wash-portrait-lilac.svg")} alt="" />
      {viewer.preview && <PreviewFrame />}
      <TopBar title="Facilitation handbook" subtitle={viewer.person.name}>
        <Menu items={[]} />
      </TopBar>
      <main className="mx-auto max-w-[760px] px-4 pt-8 pb-28 sm:px-6 sm:pt-10">
        <Link href="/f26" className="text-[14px] font-semibold text-accent hover:text-accent-hover">
          ← Back to your cohort
        </Link>
        <div className="card mt-5 px-6 py-7 sm:px-10 sm:py-9">
          <Markdown>{text}</Markdown>
        </div>
      </main>
    </div>
  );
}
