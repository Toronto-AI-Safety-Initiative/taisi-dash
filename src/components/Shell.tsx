import Link from "next/link";
import type { Viewer } from "@/lib/auth";
import { TopNav } from "./TopNav";

export function Mark() {
  // The TAISI mark, as on taisi.ca.
  return (
    <svg viewBox="0 0 1000 988" aria-hidden="true">
      <defs>
        <clipPath id="portal-mark">
          <path d="M0 0H1000L500 988Z" />
        </clipPath>
      </defs>
      <path d="M0 0H1000L500 988Z" fill="#501684" />
      <path
        clipPath="url(#portal-mark)"
        fill="none"
        stroke="#FF9F03"
        strokeWidth="26"
        strokeLinecap="round"
        d="M228.6 0L52.7 155.6M228.6 0L326.3 91.9M326.3 91.9L500 255.2M326.3 91.9L47.1 144.1M326.3 91.9L340.9 446.1M70.7 139.7L340.9 446.1M500 255.2L373.4 -21.8M500 255.2L342.2 476.7M500 -24V1012M342.2 476.7L187.9 403.9M500 551.2L349.2 738.4"
      />
    </svg>
  );
}

export type Crumb = { href?: string; label: string };

export function Shell({ viewer, crumbs = [], children }: { viewer: Viewer; crumbs?: Crumb[]; children: React.ReactNode }) {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link className="brand" href="/">
            <Mark />
            <span>
              TAISI Portal{viewer.role === "admin" && <span className="role-tag" title="You're in the admin view"> admin</span>}
            </span>
          </Link>
          {viewer.role === "admin" && <TopNav />}
          {crumbs.length > 0 && (
            <nav className="crumbs" aria-label="Breadcrumb">
              {crumbs.map((c, i) => (
                <span key={i} style={{ display: "contents" }}>
                  <span className="sep">/</span>
                  {c.href && i < crumbs.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span className="here">{c.label}</span>}
                </span>
              ))}
            </nav>
          )}
          <div className="who">
            <span className="email">{viewer.email}</span>
            <form action="/api/auth/logout" method="post">
              <button className="link-btn" type="submit">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}

export const STATUS = { upcoming: "Upcoming", running: "Running now", finished: "Finished" } as const;

export function StatusBadge({ status }: { status: "upcoming" | "running" | "finished" }) {
  const label = { upcoming: "Upcoming", running: "Running now", finished: "Finished" }[status];
  return <span className={`badge ${status}`}>{label}</span>;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function shortDate(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}
export function dateRange(first: string | null, last: string | null) {
  if (!first || !last) return null;
  return `${shortDate(first)} to ${shortDate(last)}, ${last.slice(0, 4)}`;
}
