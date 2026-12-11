import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { introBase } from "@/lib/programs";
import { loadEndSurvey, loadFeedback, type Question } from "@/lib/feedback";
import { WEEKS } from "@/lib/intro";
import { FilterMenu, Segmented } from "@/components/Filters";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Feedback · ${(await params).code.toUpperCase()}` };
}

type View = "fellows" | "facilitators" | "end";
const one = (x: number | null) => (x == null ? "–" : x.toFixed(1));
const mean = (xs: (number | null)[]) => {
  const ys = xs.filter((x): x is number => x != null);
  return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : null;
};

function Bars({ rows, total }: { rows: [string, number][]; total: number }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <ul className="hbars">
      {rows.map(([label, n]) => (
        <li key={label} title={`${n} of ${total}`}>
          <span className="l">{label}</span>
          <span className="b"><i style={{ width: `${(n / max) * 100}%` }} /></span>
          <span className="n num">{n}</span>
        </li>
      ))}
    </ul>
  );
}

function SurveyQuestion({ q }: { q: Question }) {
  if (q.kind === "number") {
    return (
      <div className="q-block">
        <h4>{q.q}</h4>
        <p className="q-meta"><b className="num">{q.mean.toFixed(1)}</b> average · {q.n} answers</p>
        <Bars rows={q.dist.map(([v, n]) => [String(v), n])} total={q.n} />
      </div>
    );
  }
  if (q.kind === "choice") {
    return (
      <div className="q-block">
        <h4>{q.q}</h4>
        <p className="q-meta">{q.n} answers{q.multi ? ", more than one allowed" : ""}</p>
        <Bars rows={q.counts} total={q.n} />
      </div>
    );
  }
  return (
    <details className="q-block text">
      <summary>
        <h4>{q.q}</h4>
        <span className="q-meta">{q.answers.length} answers</span>
      </summary>
      <ul className="quotes">{q.answers.map((a, i) => <li key={i}>{a}</li>)}</ul>
    </details>
  );
}

export default async function Feedback({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ view?: string; week?: string; cohort?: string }> }) {
  const code = (await params).code.toUpperCase();
  const sp = await searchParams;
  const view: View = sp.view === "facilitators" ? "facilitators" : sp.view === "end" ? "end" : "fellows";
  const week = sp.week ? Number(sp.week) : null;
  const cohort = sp.cohort ?? null;
  const ib = await introBase(code);
  if (!ib) notFound();

  const [fb, end] = await Promise.all([loadFeedback(ib.base.id), view === "end" ? loadEndSurvey(ib.base.id) : Promise.resolve(null)]);
  const link = (q: Partial<Record<"view" | "week" | "cohort", string | null>>) => {
    const merged = { view, week: week ? String(week) : null, cohort, ...q };
    const qs = new URLSearchParams(Object.entries(merged).filter(([, v]) => v) as [string, string][]);
    return `?${qs.toString()}`;
  };
  const match = (x: { week: number | null; cohortId: string }) => (!week || x.week === week) && (!cohort || x.cohortId === cohort);
  const responses = fb.responses.filter(match).sort((a, b) => (b.week ?? 0) - (a.week ?? 0));
  const reports = fb.reports.filter(match).sort((a, b) => (b.week ?? 0) - (a.week ?? 0));

  return (
    <section className="section" style={{ paddingTop: 32 }}>
      <Segmented
        label="Which feedback"
        value={view}
        choices={[
          { key: "fellows", label: `Fellows' session feedback`, href: link({ view: "fellows" }) },
          { key: "facilitators", label: "Facilitator reports", href: link({ view: "facilitators" }) },
          { key: "end", label: "End of fellowship survey", href: link({ view: "end", week: null, cohort: null }) },
        ]}
      />

      {view !== "end" && (
        <>
          <div className="filterbar" style={{ marginTop: 16 }}>
            <Segmented
              label="Week"
              value={week ? String(week) : ""}
              choices={[{ key: "", label: "All weeks", href: link({ week: null }) }, ...WEEKS.map((w) => ({ key: String(w), label: `Week ${w}`, href: link({ week: String(w) }) }))]}
            />
            <FilterMenu
              label="Cohort"
              value={cohort ?? ""}
              choices={[{ key: "", label: "All", href: link({ cohort: null }) }, ...fb.cohorts.map((c) => ({ key: c.id, label: c.name, href: link({ cohort: c.id }) }))]}
            />
            <span className="count">{view === "fellows" ? `${responses.length} responses` : `${reports.length} reports`}</span>
          </div>

          {view === "fellows" ? (
            <>
              <section className="figures compact">
                <div className="figure"><div className="value num">{one(mean(responses.map((r) => r.overall)))}<small>/10</small></div><div className="label">Session</div></div>
                <div className="figure"><div className="value num">{one(mean(responses.map((r) => r.facilitation)))}<small>/10</small></div><div className="label">Facilitation</div></div>
                <div className="figure"><div className="value num">{one(mean(responses.map((r) => r.food)))}<small>/5</small></div><div className="label">Food</div></div>
              </section>
              <div className="responses">
                {responses.map((r) => (
                  <article key={r.id} className="response">
                    <header>
                      <span className="who">{r.name || "Anonymous"}</span>
                      <span className="muted">Week {r.week ?? "?"} · {r.cohort}</span>
                      <span className="scores num">
                        {r.overall != null && <span title="Overall session rating">Session <b>{r.overall}</b></span>}
                        {r.facilitation != null && <span title="Facilitation rating">Facilitation <b>{r.facilitation}</b></span>}
                        {r.prep && <span title="Preparation time">{r.prep}</span>}
                      </span>
                    </header>
                    {r.answers.length > 0 && (
                      <dl>
                        {r.answers.map((a) => (
                          <div key={a.q}><dt>{a.q}</dt><dd>{a.a}</dd></div>
                        ))}
                      </dl>
                    )}
                  </article>
                ))}
                {!responses.length && <p className="empty">No feedback for this week and cohort.</p>}
              </div>
            </>
          ) : (
            <div className="responses" style={{ marginTop: 24 }}>
              {reports.map((r) => (
                <article key={r.id} className="response">
                  <header>
                    <span className="who">{r.name || "Facilitator"}</span>
                    <span className="muted">Week {r.week ?? "?"} · {r.cohort}</span>
                    <span className="scores num">
                      {r.overall != null && <span>Session <b>{r.overall}</b></span>}
                      {r.prep && <span>{r.prep} prep</span>}
                    </span>
                  </header>
                  {r.highlights.length > 0 && (
                    <p className="highlight">★ Highlighted: {r.highlights.join(", ")}{r.highlightNote && <span className="muted"> · {r.highlightNote.replace(/\n/g, " · ")}</span>}</p>
                  )}
                  {r.answers.length > 0 && (
                    <dl>{r.answers.map((a) => <div key={a.q}><dt>{a.q}</dt><dd>{a.a}</dd></div>)}</dl>
                  )}
                </article>
              ))}
              {!reports.length && <p className="empty">No reports for this week and cohort.</p>}
            </div>
          )}
        </>
      )}

      {view === "end" &&
        (end ? (
          <>
            <p className="lead" style={{ margin: "8px 0 24px" }}>{end.responses} fellows answered. Text answers open on click.</p>
            <div className="survey">{end.questions.map((q) => <SurveyQuestion key={q.q} q={q} />)}</div>
          </>
        ) : (
          <p className="empty">This base has no End of Fellowship Survey table.</p>
        ))}
    </section>
  );
}
