"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SubNav({ code }: { code: string }) {
  const path = usePathname();
  const base = `/${code.toLowerCase()}`;
  const items = [
    { href: base, label: "Overview" },
    { href: `${base}/fellows`, label: "Fellows" },
    { href: `${base}/sessions`, label: "Sessions" },
    { href: `${base}/readings`, label: "Curriculum" },
    { href: `${base}/feedback`, label: "Feedback" },
  ];
  const later: string[] = [];
  return (
    <nav className="subnav" aria-label="Fellowship sections">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
      {later.map((l) => (
        <span key={l} className="soon" title="Coming next">{l}</span>
      ))}
    </nav>
  );
}
