"use client";

import { ATTENDANCE } from "@/fp/lib/schema";
import { PopMenu } from "./Edit";

// Attendance as a letter in a small square, the same everywhere on the admin
// pages. Statuses are the Airtable choices, spelled as there.
export const MARK: Record<string, { short: string; cls: string }> = {
  "Fully present": { short: "P", cls: "p" },
  "Left early": { short: "L", cls: "l" },
  "Absent with warning": { short: "A", cls: "a" },
  "Absent without warning": { short: "X", cls: "x" },
  "Attended different cohort": { short: "V", cls: "v" },
};

export const ATTENDANCE_CHOICES = [...ATTENDANCE, "Not marked"] as const;

export function Mark({ status }: { status: string }) {
  const m = MARK[status];
  return <span className={`mk ${m?.cls ?? ""}`}>{m?.short ?? "·"}</span>;
}

// A fellow's week: click to set it. `note` is shown first in the menu.
export function MarkPicker({ status, note, label, onPick, moved }: { status: string; note?: string; label: string; onPick: (status: string | null) => void; moved?: string }) {
  const m = MARK[status];
  return (
    <PopMenu
      className={`mk ${moved && status !== "Attended different cohort" ? "mv" : m?.cls ?? ""}`}
      text={moved && status !== "Attended different cohort" ? "→" : m?.short ?? "·"}
      hover={[moved && `Moved to ${moved} for this week`, status || "Not marked", note].filter(Boolean).join(" · ")}
      label={label}
      title={note}
      value={status || "Not marked"}
      choices={ATTENDANCE_CHOICES.map((s) => ({
        key: s,
        label: (
          <>
            <Mark status={s} />
            {s}
          </>
        ),
      }))}
      onPick={(k) => onPick(k === "Not marked" ? null : k)}
    />
  );
}

export function MarkKey({ extra = [] }: { extra?: { cls: string; short: string; label: string }[] }) {
  return (
    <p className="key">
      {Object.entries(MARK).map(([s, m]) => (
        <span key={s}><span className={`mk ${m.cls}`}>{m.short}</span>{s}</span>
      ))}
      {extra.map((e) => (
        <span key={e.label}><span className={`mk ${e.cls}`}>{e.short}</span>{e.label}</span>
      ))}
    </p>
  );
}
