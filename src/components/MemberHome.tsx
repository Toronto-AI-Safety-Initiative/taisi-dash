import type { Viewer } from "@/lib/auth";
import { memberships } from "@/lib/people";
import { introBases } from "@/lib/programs";
import { introSummary } from "@/lib/intro";
import { Shell, STATUS, dateRange } from "@/components/Shell";

export function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-CA", { hour: "numeric", hourCycle: "h23", timeZone: "America/Toronto" }).format(new Date()));
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

// A fellow or facilitator: one tile per fellowship they were part of, most
// recent first. Fellowships with portal pages open them; older ones are
// just a record.
export async function MemberHome({ viewer, email, preview }: { viewer: Viewer; email: string; preview?: { name: string } }) {
  const mine = await memberships(email);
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
        {preview && (
          <p className="notice dev" style={{ marginTop: 24 }}>
            Previewing the home page of {preview.name} ({email}) as they see it. You aren&apos;t signed in as them, and nothing here acts for them. <a href="/preview">Back to search</a>
          </p>
        )}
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
                const href = !preview
                  ? `/${m.code.toLowerCase()}`
                  : m.role === "facilitator"
                    ? `/${m.code.toLowerCase()}/preview/facilitator?as=${m.personId}`
                    : `/${m.code.toLowerCase()}/preview/fellow${m.cohortId ? `?cohort=${m.cohortId}` : ""}`;
                return m.hasPortal ? (
                  <a key={m.code} className={cls} href={href}>{body}</a>
                ) : (
                  <div key={m.code} className={`${cls} quiet`}>{body}</div>
                );
              })}
            </div>
          ) : (
            <p className="empty">No fellowships found for {email}.</p>
          )}
        </section>
      </div>
    </Shell>
  );
}

