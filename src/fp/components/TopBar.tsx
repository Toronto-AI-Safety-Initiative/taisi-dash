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
    <header className="fl-top z-40 sm:sticky sm:top-0">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5 sm:px-6">
        <span className="flex min-w-0 items-center gap-2">
        {/* Back to the portal's home page, the tiles of every fellowship you're part of. */}
        <a href="/" aria-label="Back to home" title="Back to home" className="-ml-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-md text-muted hover:bg-white/70 hover:text-accent">
          <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true"><path d="M13 6H1.5M6 1.5L1.5 6 6 10.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </a>
        <Link href="/f26" className="flex min-w-0 items-center gap-3">
          <TaisiMark detail="compact" className="h-8 w-8 shrink-0" />
          <span className="min-w-0">
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="fl-brand truncate">{title}</span>
              {track && <span className="shrink-0 rounded-full bg-accent/10 px-2.5 text-[12px] leading-[22px] font-semibold tracking-[0.02em] text-accent">{track}</span>}
              {role && <span className="shrink-0 text-[13.5px] text-muted max-sm:hidden">{role}</span>}
            </span>
            {subtitle && <span className="mt-0.5 block truncate text-[13.5px] text-muted">{subtitle}</span>}
          </span>
        </Link>
        </span>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">{children}</div>
      </div>
    </header>
  );
}
