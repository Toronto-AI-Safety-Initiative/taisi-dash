import Link from "next/link";
import TaisiMark from "./TaisiMark";

// The one bar across the top of every signed-in page: which cohort you're
// in on the left, and everything you act on (next meeting, inbox, forms,
// the More menu with Sign out) on the right. On a phone the title shares
// its row with the buttons that fit, and the rest wrap underneath. `track` and `role` sit beside the title.
export default function TopBar({
  title,
  subtitle,
  track,
  role,
  children,
}: {
  title: string;
  subtitle?: string;
  track?: string;
  role?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="z-40 border-b border-line bg-paper sm:sticky sm:top-0 sm:bg-paper/90 sm:backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <span className="flex min-w-0 items-center gap-2">
        {/* Back to the portal's home page, the tiles of every fellowship you're part of. */}
        <a href="/" aria-label="Back to home" title="Back to home" className="-ml-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-black/[0.04] hover:text-accent">
          <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true"><path d="M13 6H1.5M6 1.5L1.5 6 6 10.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </a>
        <Link href="/f26" className="flex min-w-0 items-center gap-3">
          <TaisiMark detail="compact" className="h-7 w-7 shrink-0" />
          <span className="min-w-0">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-[16px] leading-tight font-semibold">{title}</span>
              {track && <span className="shrink-0 rounded-full bg-accent/10 px-2 text-[12px] leading-[20px] font-semibold text-accent">{track}</span>}
              {role && <span className="shrink-0 text-[13px] text-muted">{role}</span>}
            </span>
            {subtitle && <span className="block truncate text-[12.5px] text-muted">{subtitle}</span>}
          </span>
        </Link>
        </span>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">{children}</div>
      </div>
    </header>
  );
}
