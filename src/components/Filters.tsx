"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Two filter controls, used everywhere instead of rows of chips:
// Segmented for a few short choices you flip between (track, week, view),
// FilterMenu for longer lists (cohort, status), shown as one compact button.

export type Choice = { key: string; label: string; href?: string };

export function Segmented({ choices, value, onSelect, label }: { choices: Choice[]; value: string; onSelect?: (key: string) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {choices.map((c) =>
        c.href ? (
          <Link key={c.key} href={c.href} scroll={false} aria-current={c.key === value ? "true" : undefined}>
            {c.label}
          </Link>
        ) : (
          <button key={c.key} type="button" aria-pressed={c.key === value} onClick={() => onSelect?.(c.key)}>
            {c.label}
          </button>
        ),
      )}
    </div>
  );
}

export function FilterMenu({ label, choices, value, onSelect }: { label: string; choices: Choice[]; value: string; onSelect?: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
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
  const current = choices.find((c) => c.key === value) ?? choices[0];
  const isDefault = current?.key === choices[0]?.key;

  return (
    <div className="fmenu" ref={root}>
      <button type="button" className={`fmenu-btn${isDefault ? "" : " set"}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="k">{label}</span>
        <span className="v">{current?.label}</span>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <ul className="fmenu-list" role="menu">
          {choices.map((c) => (
            <li key={c.key} role="none">
              {c.href ? (
                <Link role="menuitemradio" aria-checked={c.key === value} href={c.href} scroll={false} onClick={() => setOpen(false)}>
                  {c.label}
                </Link>
              ) : (
                <button role="menuitemradio" aria-checked={c.key === value} type="button" onClick={() => { onSelect?.(c.key); setOpen(false); }}>
                  {c.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
