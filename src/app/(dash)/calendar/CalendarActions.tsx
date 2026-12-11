"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CalendarAction({ action, label }: { action: "setup" | "sync"; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run() {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/calendar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const data = (await res.json().catch(() => ({}))) as { error?: string; added?: number; updated?: number; errors?: number };
    setBusy(false);
    if (!res.ok) return setMsg(data.error || "That didn't work.");
    if (action === "sync") setMsg(`${data.added} added, ${data.updated} updated${data.errors ? `, ${data.errors} Luma lookups failed` : ""}`);
    router.refresh();
  }

  return (
    <span className="cal-action">
      <button className={action === "setup" ? "btn btn-solid" : "btn btn-line btn-sm"} onClick={run} disabled={busy}>
        {busy ? (action === "sync" ? "Syncing…" : "Setting up…") : label}
      </button>
      {msg && <span className="muted">{msg}</span>}
    </span>
  );
}
