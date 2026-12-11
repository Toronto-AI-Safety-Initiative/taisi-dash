import Link from "next/link";
import { requireViewer, type Viewer } from "@/lib/auth";
import { memberships } from "@/lib/people";
import { intake, type IntakeTile } from "@/lib/intake";
import { airtableUrl } from "@/lib/airtable";
import { introBases, nextTerm, otherPrograms, parseTerm } from "@/lib/programs";
import { introSummary, type IntroSummary } from "@/lib/intro";
import { Shell, STATUS, dateRange, shortDate } from "@/components/Shell";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-CA", { hour: "numeric", hourCycle: "h23", timeZone: "America/Toronto" }).format(new Date()));
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function FellowshipTile({ s, feature }: { s: IntroSummary; feature?: boolean }) {
  const range = dateRange(s.first, s.last);
  const body = (
    <>
      <img className="shard" src={`/assets/shards/shard-${feature ? 1 : ((s.term.year + (s.term.season === "F" ? 1 : 0)) % 7) + 2}.svg`} alt="" />
      <h3>{s.code} Intro Fellowship</h3>
      <p className="when"><span className={`state ${s.status}`}>{STATUS[s.status]}</span> · {range ?? s.term.months}</p>
      {s.error ? (
        <p className="notice warn" style={{ marginTop: 10 }}>Couldn&apos;t read this base: {s.error}</p>
      ) : (
        <div className="facts">
          <span><b className="num">{s.active}</b> fellows{s.fellows > s.active ? ` (of ${s.fellows})` : ""}</span>
          <span><b className="num">{s.cohorts}</b> cohorts</span>
          <span><b className="num">{s.facilitators}</b> facilitators</span>
        </div>
      )}
      {!s.hasPortal && <div className="foot ext">Open in Airtable</div>}
    </>
  );
  const cls = `tile${feature ? " feature" : ""}`;
  return s.hasPortal ? (
    <Link className={cls} href={`/${s.code.toLowerCase()}`}>{body}</Link>
  ) : (
    <a className={cls} href={airtableUrl(s.baseId)} target="_blank" rel="noreferrer">{body}</a>
  );
}

// A fellow or facilitator: one tile per fellowship they were part of, most
// recent first. Fellowships with portal pages open them; older ones are
// just a record.
async function MemberHome({ viewer }: { viewer: Viewer }) {
  const mine = await memberships(viewer.email);
  const intros = await introBases();
  const summaries = await Promise.all(
    mine.map(async (m) => {
      const ib = intros.find((b) => b.term.code === m.code);
      return { m, s: ib ? await introSummary(ib) : null };
    }),
  );
  return (
    <Shell viewer={viewer}>
      <div className="wrap">
        <section className="page-head">
          <h1>{greeting()}</h1>
        </section>
        <section>
          {summaries.length ? (
            <div className="tiles">
              {summaries.map(({ m, s }, i) => {
                const range = s ? dateRange(s.first, s.last) : null;
                const body = (
                  <>
                    <img className="shard" src={`/assets/shards/shard-${i === 0 ? 1 : ((m.term.year + (m.term.season === "F" ? 1 : 0)) % 7) + 2}.svg`} alt="" />
                    <h3>{m.code} Intro Fellowship</h3>
                    <p className="when">
                      {s && <><span className={`state ${s.status}`}>{STATUS[s.status]}</span> · </>}
                      {range ?? m.term.months}
                    </p>
                    <p>
                      {m.role === "facilitator" ? "Facilitator" : "Fellow"}
                      {m.cohort && <> · {m.cohort}</>}
                      {m.status && <> · {m.status}</>}
                    </p>
                  </>
                );
                const cls = `tile${i === 0 ? " feature" : ""}`;
                return m.hasPortal ? (
                  <a key={m.code} className={cls} href={`/${m.code.toLowerCase()}`}>{body}</a>
                ) : (
                  <div key={m.code} className={`${cls} quiet`}>{body}</div>
                );
              })}
            </div>
          ) : (
            <p className="empty">No fellowships found for {viewer.email}.</p>
          )}
        </section>
      </div>
    </Shell>
  );
}

function IntakeCard({ t }: { t: IntakeTile }) {
  const waiting = t.kind === "application" && t.waiting > 0;
  return (
    <a className="tile quiet" href={t.url} target="_blank" rel="noreferrer">
      <h3>{t.title}</h3>
      {t.error ? (
        <p className="notice warn">Couldn&apos;t read this table: {t.error}</p>
      ) : (
        <p className="when">
          {t.kind === "application" ? (
            waiting ? <span className="state upcoming">{t.waiting} waiting for review</span> : "None waiting"
          ) : (
            <>{t.total} {t.total === 1 ? "person" : "people"}</>
          )}
          {t.latest && <> · latest {shortDate(t.latest)}</>}
        </p>
      )}
      <div className="facts">
        {t.kind === "application" && <span><b className="num">{t.total}</b> in all</span>}
        <span><b className="num">{t.recent}</b> in the last 30 days</span>
      </div>
      <div className="foot ext">Open in Airtable</div>
    </a>
  );
}

export default async function Home() {
  const viewer = await requireViewer();
  if (viewer.role !== "admin") return <MemberHome viewer={viewer} />;
  const [intros, others, inbox] = await Promise.all([introBases(), otherPrograms(), intake()]);
  const summaries = await Promise.all(intros.map(introSummary));

  // The fellowship to lead with: one that's running, else the next upcoming, else the latest.
  const lead =
    summaries.find((s) => s.status === "running") ??
    [...summaries].reverse().find((s) => s.status === "upcoming") ??
    summaries[0];
  const rest = summaries.filter((s) => s !== lead);
  const next = summaries.length ? nextTerm(summaries[0].term) : parseTerm("S27")!;

  return (
    <Shell viewer={viewer}>
      <div className="wrap">
        <section className="page-head">
          <h1>{greeting()}</h1>
        </section>

        <section>
          <div className="section-head">
            <h2>Intro fellowship</h2>
            <p>One Airtable base per term, found automatically.</p>
          </div>
          <div className="tiles">
            {lead && <FellowshipTile s={lead} feature />}
            <div className="tile ghost">
              <img className="shard" src="/assets/shards/shard-1.svg" alt="" />
              <h3>{next.code} Intro Fellowship</h3>
              <p className="when">{next.months}</p>
              <p style={{ marginTop: 6 }}>
                Not set up yet. It appears here as soon as an Airtable base is named exactly <code>{next.code} Intro</code>.
              </p>
            </div>
            {rest.map((s) => (
              <FellowshipTile key={s.code} s={s} />
            ))}
          </div>
        </section>

        {inbox.length > 0 && (
          <section className="section">
            <div className="section-head">
              <h2>Applications</h2>
              <p>{inbox.filter((t) => t.kind === "application").reduce((n, t) => n + t.waiting, 0)} waiting for review</p>
            </div>
            <div className="tiles">
              {inbox.map((t) => (
                <IntakeCard key={t.title} t={t} />
              ))}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section className="section">
            <div className="section-head">
              <h2>Other programming</h2>
              <p>In Airtable for now. Portal pages for these come after the fellowship.</p>
            </div>
            <div className="tiles">
              {others.map((p) => (
                <a key={p.base} className="tile quiet" href={airtableUrl(p.baseId)} target="_blank" rel="noreferrer">
                  <img className="shard" src={`/assets/shards/shard-${p.shard}.svg`} alt="" />
                  <h3>{p.title}</h3>
                  <p className="muted">{p.blurb}</p>
                  <div className="foot ext">Open in Airtable</div>
                </a>
              ))}
            </div>
          </section>
        )}

        <section className="section">
          <div className="section-head">
            <h2>Team</h2>
            <p>Moving here from admin.taisi.ca later.</p>
          </div>
          <div className="tiles">
            {[
              ["People and roles", "Exec and ops, and what each can see and change."],
              ["API access", "Airtable and other keys for the team's Claude accounts."],
              ["Claude connector", "One MCP connector with all of TAISI's information."],
            ].map(([title, blurb]) => (
              <a key={title} className="tile quiet ghost" href="https://admin.taisi.ca" target="_blank" rel="noreferrer">
                <h3>{title}</h3>
                <p className="muted">{blurb}</p>
                <div className="foot ext">admin.taisi.ca</div>
              </a>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}
