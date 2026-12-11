"use client";

import { useEffect, useRef, useState } from "react";
import type { Reminder } from "@/fp/lib/data";
import { send } from "@/fp/lib/client";

// Reminders from the organizers. Each stays until you mark it done.
export default function Inbox({ reminders }: { reminders: Reminder[] }) {
  const [items, setItems] = useState(reminders);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function done(id: string) {
    setError("");
    const previous = items;
    setItems((xs) => xs.filter((x) => x.id !== id));
    const result = await send("POST", "/api/inbox", { id });
    if (!result.ok) {
      setItems(previous);
      setError(result.error);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={items.length ? `Inbox, ${items.length} reminders` : "Inbox"}
        className="relative flex h-10 w-10 items-center justify-center rounded-md text-text-secondary hover:bg-white/70 hover:text-accent"
      >
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
          <path d="M10 2.5a5 5 0 0 0-5 5v3.2L3.5 14h13L15 10.7V7.5a5 5 0 0 0-5-5zM8 16.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        {items.length > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold text-white">
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <div className="card absolute right-0 z-50 mt-2 w-[min(360px,calc(100vw-32px))] p-2 shadow-[0_1px_2px_rgba(24,20,31,0.04),0_20px_48px_-20px_rgba(58,14,99,0.28)] max-sm:fixed max-sm:inset-x-3 max-sm:top-auto max-sm:bottom-3 max-sm:mt-0 max-sm:w-auto max-sm:max-h-[70dvh] max-sm:overflow-y-auto">
          <h2 className="px-3 pt-2 pb-1 text-[19px]">Inbox</h2>
          {items.length === 0 && <p className="px-3 py-4 text-[14px] text-muted">You're all caught up.</p>}
          <ul>
            {items.map((r) => (
              <li key={r.id} className="rounded-lg px-3 py-3 hover:bg-paper">
                <p className="text-[15px] font-semibold text-text">{r.title}</p>
                {r.message && <p className="mt-0.5 text-[13.5px] leading-relaxed whitespace-pre-wrap text-text-secondary">{r.message}</p>}
                <div className="mt-2 flex items-center gap-3">
                  {r.link && (
                    <a href={r.link} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-accent hover:underline">
                      Open link
                    </a>
                  )}
                  <button type="button" className="text-[13px] font-semibold text-muted hover:text-accent" onClick={() => done(r.id)}>
                    Mark done
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {error && <p className="px-3 pb-2 text-[13px] text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}
