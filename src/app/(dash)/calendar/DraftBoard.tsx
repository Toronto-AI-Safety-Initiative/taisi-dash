"use client";

import { useAction } from "@/components/Edit";
import { useState } from "react";

// Drag and drop for the drawing board. The page renders the drafts and the
// days on the server; this wrapper only listens. A draft carries
// data-draft="<record id>", a day carries data-day="YYYY-MM-DD", and the
// board itself carries data-board (dropping there takes the date off).
export function DraftDnD({ children }: { children: React.ReactNode }) {
  const { busy, error, run } = useAction();
  const [over, setOver] = useState<HTMLElement | null>(null);

  const target = (e: React.DragEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-day], [data-board]");
  const mark = (el: HTMLElement | null) => {
    if (over === el) return;
    over?.classList.remove("drop-over");
    el?.classList.add("drop-over");
    setOver(el);
  };

  return (
    <div
      className={busy ? "dnd busy" : "dnd"}
      onDragStart={(e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>("[data-draft]");
        if (!el) return;
        e.dataTransfer.setData("text/x-draft", el.dataset.draft!);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("text/x-draft")) return;
        const el = target(e);
        if (!el) return mark(null);
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        mark(el);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) mark(null);
      }}
      onDrop={(e) => {
        const id = e.dataTransfer.getData("text/x-draft");
        const el = target(e);
        mark(null);
        if (!id || !el) return;
        e.preventDefault();
        run("move", "POST", "/api/calendar", { action: "move", id, day: el.dataset.day ?? null });
      }}
      onDragEnd={() => mark(null)}
    >
      {error && <p className="notice" style={{ marginBottom: 12 }}>{error}</p>}
      {children}
    </div>
  );
}

const KINDS = ["Event", "Application deadline", "Program", "Internal"] as const;

export function AddDraft() {
  const { busy, error, run } = useAction();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string>("Event");
  return (
    <form
      className="add-draft"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        if (await run("add", "POST", "/api/calendar", { action: "add-draft", name, kind })) setName("");
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New draft, e.g. Speaker event" aria-label="Draft name" />
      <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind">
        {KINDS.map((k) => <option key={k}>{k}</option>)}
      </select>
      <button className="btn btn-line btn-sm" disabled={!!busy || !name.trim()}>{busy ? "Adding…" : "Add"}</button>
      {error && <span className="muted">{error}</span>}
    </form>
  );
}
