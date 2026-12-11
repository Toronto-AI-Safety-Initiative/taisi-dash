// Small server-rendered SVG charts. One series each, in brand purple on a
// light track, direct labels on the bars, native hover titles with the counts.

export type Col = { label: string; value: number | null; display: string; detail: string };

export function ColumnChart({ cols, max, caption }: { cols: Col[]; max: number; caption?: string }) {
  const W = 520, H = 200, top = 22, bottom = 26;
  const plot = H - top - bottom;
  const step = W / cols.length;
  const bw = Math.min(44, step * 0.58);
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={caption}>
        <line className="grid" x1="0" x2={W} y1={top + plot + 0.5} y2={top + plot + 0.5} />
        {cols.map((c, i) => {
          const x = i * step + (step - bw) / 2;
          const h = c.value == null ? 0 : Math.max(2, (c.value / max) * plot);
          return (
            <g key={c.label} className="col">
              <title>{c.detail}</title>
              <rect className="bar-rest" x={x} y={top} width={bw} height={plot} rx="4" />
              {c.value != null && <rect className="bar" x={x} y={top + plot - h} width={bw} height={h} rx="4" />}
              <text className="val" x={x + bw / 2} y={c.value == null ? top + plot - 8 : top + plot - h - 7} textAnchor="middle">
                {c.display}
              </text>
              <text className="axis" x={x + bw / 2} y={H - 6} textAnchor="middle">{c.label}</text>
              <rect className="hit" x={i * step} y={0} width={step} height={H} />
            </g>
          );
        })}
      </svg>
      {caption && <figcaption className="caption">{caption}</figcaption>}
    </figure>
  );
}

export type ShiftRow = { label: string; question: string; start: number; end: number; n: number };

export function Shifts({ rows, min = 1, max = 7 }: { rows: ShiftRow[]; min?: number; max?: number }) {
  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  return (
    <div>
      <div className="legend">
        <span><i style={{ background: "var(--lilac)" }} /> At the start</span>
        <span><i style={{ background: "var(--purple)" }} /> At the end</span>
      </div>
      <div className="shifts">
        {rows.map((r) => {
          const d = r.end - r.start;
          const lo = Math.min(r.start, r.end), hi = Math.max(r.start, r.end);
          return (
            <div className="shift" key={r.label} title={`${r.question}\nStart ${r.start.toFixed(1)}, end ${r.end.toFixed(1)} (1 to 7, ${r.n} fellows who answered both)`}>
              <span className="q">{r.label}</span>
              <div className="track">
                <span className="seg" style={{ left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})` }} />
                <span className="dot start" style={{ left: pos(r.start) }} />
                <span className="dot end" style={{ left: pos(r.end) }} />
              </div>
              <span className={`delta${d < 0 ? " down" : ""}`}>{d >= 0 ? "+" : "−"}{Math.abs(d).toFixed(1)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
