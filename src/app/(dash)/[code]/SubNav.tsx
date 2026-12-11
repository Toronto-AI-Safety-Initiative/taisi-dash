"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// The fellowship's pages. "Edit cohorts" (terms edited here) is the one
// screen for rearranging: curriculum and messages are changed through Claude.
export function SubNav({ code, editable }: { code: string; editable: boolean }) {
  const path = usePathname();
  const base = `/${code.toLowerCase()}`;
  const items = [
    { href: base, label: "Overview" },
    { href: `${base}/fellows`, label: "Fellows" },
    { href: `${base}/sessions`, label: "Sessions" },
    { href: `${base}/readings`, label: "Curriculum" },
    { href: `${base}/feedback`, label: "Feedback" },
  ];
  return (
    <nav className="subnav" aria-label="Fellowship sections">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
      {editable && <span className="gap" />}
      {editable && (
        <Link className="edit-link" href={`${base}/edit`} aria-current={path === `${base}/edit` ? "page" : undefined}>
          Edit cohorts
        </Link>
      )}
    </nav>
  );
}
