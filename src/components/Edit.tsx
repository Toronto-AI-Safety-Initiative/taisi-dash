"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { send } from "@/fp/lib/client";

// Small pieces the admin's editing controls share. Writes go to the API
// routes ported from the fellowship portal (src/app/api), which check the
// admin's session themselves.

// Runs one write, then reloads the page's data. `busy` names what's running.
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function run<T = Record<string, unknown>>(key: string, method: string, url: string, body: unknown): Promise<T | null> {
    setBusy(key);
    setError("");
    const result = await send<T>(method, url, body);
    setBusy("");
    if (!result.ok) {
      setError(result.error);
      return null;
    }
    if ((result.data as { preview?: boolean })?.preview) {
      setError("Nothing was saved: you're previewing the portal. Stop previewing first.");
      return null;
    }
    router.refresh();
    return result.data;
  }
  return { busy, error, setError, run };
}

// A panel from the right. Escape or the backdrop closes it.
export function Drawer({ title, sub, onClose, children }: { title: string; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer-head">
          <div style={{ flex: 1 }}>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button className="link-btn" onClick={onClose}>Close</button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </>
  );
}

export function Field({ label, hint, children, wide }: { label: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`fld${wide ? " wide" : ""}`}>
      <span>{label}</span>
      {hint && <span className="hint">{hint}</span>}
      {children}
    </label>
  );
}

export function CopyButton({ text, label = "Copy", className = "link-btn" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {}
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

// A button that opens a short list of choices below it; picking one runs
// `onPick`. Used for attendance squares.
export function PopMenu({
  className,
  text,
  hover,
  title,
  choices,
  value,
  onPick,
  label,
}: {
  className: string;
  text: React.ReactNode;
  hover?: string;
  title?: string;
  choices: { key: string; label: React.ReactNode }[];
  value: string;
  onPick: (key: string) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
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
  return (
    <span className="pop" ref={root}>
      <button type="button" className={className} title={hover} onClick={() => setOpen(!open)} aria-label={label} aria-expanded={open}>
        {text}
      </button>
      {open && (
        <span className="pop-menu" role="menu">
          {title && <p>{title}</p>}
          {choices.map((c) => (
            <button
              key={c.key}
              type="button"
              role="menuitemradio"
              aria-checked={c.key === value}
              onClick={() => {
                setOpen(false);
                if (c.key !== value) onPick(c.key);
              }}
            >
              {c.label}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
