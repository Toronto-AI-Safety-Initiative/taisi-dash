"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// "Preview as a fellow" and "Preview as a facilitator" in the fellowship
// header: a split button. The button opens the portal as the cohort (or
// facilitator) previewed last; the arrow on its right lists every other one.
// The preview's "Stop previewing" comes back to the page you left from.
export function PreviewMenu({
  code,
  label,
  kind,
  items,
  last,
}: {
  code: string;
  label: string;
  kind: "fellow" | "facilitator";
  items: { id: string; name: string; detail: string }[];
  // The one previewed last, if any.
  last: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  if (!items.length) return null;
  const current = items.find((i) => i.id === last) ?? items[0];
  return (
    <div className="split-btn preview-pick" ref={root}>
      <a className="btn btn-line btn-sm main" href={previewHref(code, kind, current.id, path)} title={`${label}: ${current.name}. Nothing done there is saved.`}>
        {label}
        <span className="muted">{current.name}</span>
      </a>
      <button type="button" className="btn btn-line btn-sm more" aria-expanded={open} aria-label={`${label}: pick another`} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <ul className="fmenu-list" role="menu">
          {items.map((i) => (
            <li key={i.id} role="none">
              <a role="menuitemradio" aria-checked={i.id === current.id} href={previewHref(code, kind, i.id, path)}>
                {i.name}
                {i.detail && <span className="d">{i.detail}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function previewHref(code: string, kind: "fellow" | "facilitator", id: string, back: string) {
  const q = new URLSearchParams({ [kind === "fellow" ? "cohort" : "as"]: id, back });
  return `/${code.toLowerCase()}/preview/${kind}?${q.toString()}`;
}

// A plain "Preview" link for one cohort or facilitator, remembering this page.
export function PreviewLink({ code, kind, id, children, title }: { code: string; kind: "fellow" | "facilitator"; id: string; children: React.ReactNode; title?: string }) {
  const path = usePathname();
  return (
    <a href={previewHref(code, kind, id, path)} title={title}>
      {children}
    </a>
  );
}
