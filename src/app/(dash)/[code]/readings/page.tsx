import type { Metadata } from "next";
import { Segmented } from "@/components/Filters";
import { notFound } from "next/navigation";
import { getContent } from "@/fp/lib/data";
import { CurriculumView } from "./CurriculumView";
import { isEditable } from "@/lib/people";
import { introBase } from "@/lib/programs";
import { loadCurriculum, TRACKS, type TrackKey } from "@/lib/curriculum";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: `Curriculum · ${(await params).code.toUpperCase()}` };
}

const one = (x: number | null) => (x == null ? "–" : x.toFixed(1));

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default async function Curriculum({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ track?: string; sort?: string }> }) {
  const code = (await params).code.toUpperCase();
  const sp = await searchParams;
  const track: TrackKey = sp.track === "governance" ? "governance" : "technical";
  const byRating = sp.sort === "rating";
  const ib = await introBase(code);
  if (!ib) notFound();
  const weeks = await loadCurriculum(ib.base.id);
  // Terms run here: the draft per week with Publish (F26 by ID).
  if (isEditable(code)) {
    const content = await getContent();
    const stats = Object.fromEntries(weeks.flatMap((w) => w.readings.map((r) => [r.id, { reads: r.reads, rating: r.rating, ratings: r.ratings }])));
    return (
      <section className="section" style={{ paddingTop: 32 }}>
        <CurriculumView weeks={content.weeks} readings={content.readings} stats={stats} initial={[...content.weeks].reverse().find((w) => w.live)?.number ?? 0} />
      </section>
    );
  }
  const href = (q: Record<string, string>) => `?${new URLSearchParams({ track, ...(byRating ? { sort: "rating" } : {}), ...q }).toString()}`;

  if (!weeks.length) return <p className="empty" style={{ marginTop: 32 }}>This base has no Weeks table yet.</p>;

  const all = weeks.flatMap((w) => w.readings.filter((r) => r.tracks.includes(track)).map((r) => ({ ...r, week: w.number })));
  const ranked = [...all].filter((r) => r.ratings >= 3).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  return (
    <section className="section" style={{ paddingTop: 32 }}>
      <div className="filterbar">
        <Segmented label="Track" value={track} choices={TRACKS.map((t) => ({ key: t.key, label: `${t.label} track`, href: href({ track: t.key }) }))} />
        <Segmented
          label="View"
          value={byRating ? "rating" : "week"}
          choices={[
            { key: "week", label: "By week", href: `?track=${track}` },
            { key: "rating", label: "Best rated", href: `?track=${track}&sort=rating` },
          ]}
        />
      </div>

      {byRating ? (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Reading</th><th className="r">Week</th><th className="r">Rating</th><th className="r">Understanding</th><th className="r">Read by</th></tr>
            </thead>
            <tbody>
              {ranked.map((r) => (
                <tr key={r.id}>
                  <td><a className="name" href={r.url} target="_blank" rel="noreferrer">{r.title}</a><span className="sub">{r.section} · {host(r.url)}</span></td>
                  <td className="r">{r.week}</td>
                  <td className="r">{one(r.rating)}<span className="sub">{r.ratings} ratings</span></td>
                  <td className="r">{one(r.understanding)}</td>
                  <td className="r">{r.reads}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 13.5, padding: "12px 16px" }}>Readings with at least 3 ratings, out of 5.</p>
        </div>
      ) : (
        <div className="weeks">
          {weeks.map((w) => {
            const rows = w.readings.filter((r) => r.tracks.includes(track));
            const sections = [...new Set(rows.map((r) => r.section))];
            return (
              <article key={w.number} className="week" id={`week-${w.number}`}>
                <header>
                  <span className="wk num">Week {w.number}</span>
                  <h3>{w.title[track] || "Untitled"}</h3>
                  <span className={`badge ${w.published[track] ? "running" : "finished"}`}>{w.published[track] ? "Published" : "Draft"}</span>
                </header>
                {rows.length ? (
                  sections.map((s) => (
                    <div key={s} className="reading-group">
                      <h4>{s}</h4>
                      <ul className="readings">
                        {rows.filter((r) => r.section === s).map((r) => (
                          <li key={r.id} className={r.insteadOf ? "alt" : ""}>
                            <img src={`https://www.google.com/s2/favicons?domain=${host(r.url)}&sz=32`} alt="" width={16} height={16} />
                            <span className="t">
                              <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                              <span className="muted">{[r.insteadOf && "instead option", r.time, host(r.url)].filter(Boolean).join(" · ")}</span>
                            </span>
                            <span className="s num" title={`${r.reads} marked read, ${r.ratings} ratings out of 5`}>
                              <b>{r.reads}</b> read{r.rating != null && <> · <b>{one(r.rating)}</b>★</>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                ) : (
                  <p className="muted" style={{ fontSize: 14.5 }}>No readings for this track.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
