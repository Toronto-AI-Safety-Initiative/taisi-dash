"use client";

import { useEffect, useState } from "react";

// The announcement banner, floating at the bottom left of every portal page
// as a raised white card. Closing it hides that announcement on this device; a new one
// shows again.
export default function Announcement({ text, url }: { text: string; url: string }) {
  const [hidden, setHidden] = useState(true);
  // Each closed announcement is remembered by its text.
  const key = `portal:announcement-closed:${text.slice(0, 80)}`;
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(key) === text || localStorage.getItem("portal:announcement-closed") === text);
    } catch {
      setHidden(false);
    }
  }, [text]);
  if (!text || hidden) return null;
  const close = () => {
    setHidden(true);
    try {
      localStorage.setItem(key, text);
    } catch {}
  };
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-[14px] border border-line bg-white px-5 py-4 shadow-[0_1px_2px_rgba(24,20,31,0.04),0_24px_56px_-20px_rgba(58,14,99,0.35)]"
    >
      <div className="min-w-0 flex-1 text-[14.5px] leading-snug">
        {/* The first line is the headline; any further lines are the details. */}
        <p className="text-[18px] leading-snug text-text font-serif">
          <Bold text={text.split("\n")[0]} />
        </p>
        {text.includes("\n") && (
          <p className="mt-1.5 whitespace-pre-wrap text-text-secondary">
            <Bold text={text.slice(text.indexOf("\n") + 1)} />
          </p>
        )}
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-3">
            Register on Luma →
          </a>
        )}
      </div>
      <button type="button" onClick={close} aria-label="Close" className="-mt-1 -mr-2 rounded-md px-2 py-1 text-[20px] leading-none text-muted hover:text-accent">
        ×
      </button>
    </div>
  );
}

// **Like this** in the text is bold.
function Bold({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-semibold text-text">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}
