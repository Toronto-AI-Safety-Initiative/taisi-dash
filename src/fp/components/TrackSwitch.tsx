"use client";

import { useState } from "react";

// A week's page can be read as the other track has it: one dashed button at
// the right opens it, and Back returns to the cohort's own. The page always
// opens on the cohort's own track; the choice isn't remembered.
// A view's `heading` (the week's title) shares a row with the button, so the
// button sits level with it instead of on a line of its own.
export default function TrackSwitch({ views }: { views: { label: string; content: React.ReactNode; warning?: string; heading?: React.ReactNode }[] }) {
  const [other, setOther] = useState(false);
  const [own, alt] = views;
  const heading = (other ? alt : own).heading;
  return (
    <>
      {/* The heading, then the switch under it as a quiet link. */}
      {heading}
      <div className={heading ? "-mt-3 mb-6" : "mb-5"}>
        {other ? (
          <button type="button" onClick={() => setOther(false)} className="inline-flex items-center gap-1.5 rounded-md py-1 text-[14px] font-semibold text-accent hover:text-accent-hover">
            ← Back to the {own.label.toLowerCase()}
          </button>
        ) : (
          <button type="button" onClick={() => setOther(true)} className="inline-flex items-center gap-1.5 rounded-md py-1 text-[14px] font-semibold text-accent hover:text-accent-hover">
            See the {alt.label.toLowerCase()} →
          </button>
        )}
      </div>
      {other && alt.warning && (
        <p role="status" className="mb-6 rounded-[12px] border border-[#f2daae] bg-[var(--warn-wash)] px-4 py-3 text-[14.5px] font-semibold text-[var(--warn)]">
          {alt.warning}
        </p>
      )}
      {other ? alt.content : own.content}
    </>
  );
}
