"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function TopNav() {
  const path = usePathname();
  const items = [
    { href: "/", label: "Programs", on: path === "/" || /^\/[sf]\d{2}(\/|$)/.test(path) },
    { href: "/calendar", label: "Calendar", on: path.startsWith("/calendar") },
    { href: "/preview", label: "Preview", on: path.startsWith("/preview") },
  ];
  return (
    <nav className="topnav" aria-label="Portal">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.on ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
