import { headers } from "next/headers";
import { CopyButton } from "@/components/Edit";
import { guidesKey } from "@/fp/lib/auth";
import { getAccounts, getAnnouncement, getReminders, getRoster, getSettings } from "@/fp/lib/data";
import { SETTINGS } from "@/fp/lib/schema";

// What fellows and facilitators are being told, read-only: the banner,
// inbox reminders and the links behind the portal's buttons, plus links to
// hand out. They're changed through Claude.
const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" }) : "");

export async function Messages({ code }: { code: string }) {
  const [banner, reminders, accounts, settings, roster] = await Promise.all([getAnnouncement(), getReminders(), getAccounts(), getSettings(), getRoster()]);
  const host = (await headers()).get("host") ?? "dash.taisi.ca";
  const origin = `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
  const term = code.toLowerCase();
  const links = [
    ...SETTINGS.filter((s) => s.name !== "Shared doc").map((s) => ({ name: s.name, url: settings[s.name] })),
    { name: "Confirmation form", url: `${origin}/${term}/confirm` },
    { name: "Public curriculum", url: `https://www.taisi.ca/curriculums/${term}` },
    { name: "Curriculum and facilitator guides (private)", url: `${origin}/${term}/guides/${guidesKey()}` },
  ];
  return (
    <section className="section">
      <div className="section-head">
        <h2>Messages</h2>
      </div>
      <ul className="rows">
        <li>
          <div className="row-line">
            <span className="t">
              Banner
              <span className="muted" style={{ whiteSpace: "pre-wrap" }}>
                {banner.text ? `${banner.text}${banner.until ? `\nUntil ${banner.until.replace("T", " ")}` : ""}` : "Off"}
              </span>
            </span>
          </div>
        </li>
        {[...reminders]
          .sort((a, b) => b.created.localeCompare(a.created))
          .map((r) => (
            <li key={r.id}>
              <div className="row-line">
                <span className="t">
                  {r.title}
                  <span className="muted">
                    Reminder to {roster.cohorts.find((c) => c.id === r.cohortId)?.label ?? r.audience.toLowerCase()} · {day(r.created)} · {accounts.filter((a) => a.dismissed.includes(r.id)).length} done
                  </span>
                </span>
              </div>
            </li>
          ))}
      </ul>
      <details style={{ marginTop: 16 }}>
        <summary className="link-btn" style={{ cursor: "pointer" }}>Links</summary>
        <ul className="rows" style={{ marginTop: 10 }}>
          {links.map((l) => (
            <li key={l.name}>
              <div className="row-line">
                <span className="t">{l.name}<span className="muted" style={{ overflowWrap: "anywhere" }}>{l.url || "Not set"}</span></span>
                {l.url && <CopyButton text={l.url} />}
              </div>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
