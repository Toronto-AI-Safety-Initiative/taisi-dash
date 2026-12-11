"use client";

// Tap-to-choose answers, used in place of dropdowns: outlined boxes with a
// radio dot, the chosen one tinted lilac (fl-choice in fellow-look.css).
// `sm` is a lighter row without dots, for a quick pick inside a form.
export default function Chips<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format = String,
  size = "md",
  required = false,
}: {
  label?: string;
  options: readonly T[];
  value: T | "";
  onChange: (v: T) => void;
  format?: (v: T) => string;
  size?: "sm" | "md";
  // Marks the label with a star.
  required?: boolean;
}) {
  const buttons = (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={`fl-choice ${size === "sm" ? "is-sm" : ""}`}
        >
          {format(o)}
        </button>
      ))}
    </div>
  );
  if (!label) return buttons;
  return (
    <fieldset>
      <legend className="fl-question mb-2.5">
        {label}
        {required && <Star />}
      </legend>
      {buttons}
    </fieldset>
  );
}

// After a required question's label.
export function Star() {
  return (
    <span className="ml-0.5 text-danger" aria-label="required">
      *
    </span>
  );
}
