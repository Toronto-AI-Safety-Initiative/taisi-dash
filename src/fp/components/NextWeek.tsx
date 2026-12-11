import Markdown from "./Markdown";

// A peek at next week: a link near the top of the week's page, and the peek
// itself at the bottom, marked as subject to change.
export function NextWeekLink() {
  return (
    <a href="#next-week" className="mb-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent hover:text-accent-hover">
      Preview next week
      <svg width="11" height="12" viewBox="0 0 11 12" aria-hidden>
        <path d="M5.5 1v9.5M1.5 6.5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </a>
  );
}

export function NextWeek({ text }: { text: string }) {
  return (
    <section id="next-week" className="mt-12 scroll-mt-24 rounded-[14px] border border-[var(--line-strong)] bg-white/55 px-5 py-5 sm:px-6">
      <h3 className="flex flex-wrap items-center gap-2.5 text-[21px] leading-tight">
        A peek at next week
        {/* The site's gold badge. */}
        <span className="rounded-full bg-[#ffe6b8] px-2.5 font-sans text-[12px] leading-[22px] font-semibold tracking-[0.02em] text-[#7a4600]">Subject to change</span>
      </h3>
      <div className="mt-3 text-text-secondary">
        <Markdown>{text}</Markdown>
      </div>
    </section>
  );
}
