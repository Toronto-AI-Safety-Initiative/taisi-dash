import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { directory } from "@/lib/people";
import { MemberHome } from "@/components/MemberHome";
import { Shell } from "@/components/Shell";
import { PeopleSearch } from "./PeopleSearch";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview" };

// Admins see any fellow's or facilitator's home page as that person sees it.
// It renders under the admin's own session: nothing switches accounts, and
// the tiles open the fellowship's read-only previews.
export default async function Preview({ searchParams }: { searchParams: Promise<{ person?: string }> }) {
  const viewer = await requireAdmin();
  const { person } = await searchParams;
  const people = await directory();
  const picked = person ? people.find((p) => p.key === person) : undefined;
  if (picked) return <MemberHome viewer={viewer} email={picked.email} preview={{ name: picked.name }} />;

  return (
    <Shell viewer={viewer}>
      <div className="wrap">
        <section className="page-head">
          <h1>Preview</h1>
          <p className="lead">See a fellow&apos;s or facilitator&apos;s home page as they see it, without signing in as them.</p>
        </section>
        <PeopleSearch people={people.map(({ key, name, email, roles }) => ({ key, name, email, roles }))} />
      </div>
    </Shell>
  );
}
