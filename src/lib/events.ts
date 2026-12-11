import "server-only";

// TAISI events from Luma. Without a Luma API key we only get what Luma shows
// publicly: the calendar's public events plus private events looked up by
// slug, each with its registration count (guest_count), not check-ins. With
// LUMA_API_KEY (Luma Plus) this could list every event and count check-ins.

const CALENDAR = "cal-HuTqV1xFYDLchnP";

// Private events Luma leaves out of the public feed. Same list as the
// website's api/events.js; add a slug from its luma.com/<slug> link.
// `type` overrides the guess from the name.
export const PRIVATE_EVENTS: { slug: string; type?: EventType }[] = [
  { slug: "mxld5ny3" }, // Pacing the Frontier of AI + Coworking
  { slug: "ztwojsow" }, // Anthropic AI Strategy Q&A: Gavin Weinberg
  { slug: "shy3k2on" }, // Understanding METR's Anthropic Assessment + Coworking
  { slug: "ryln4m8x" }, // The Measurement Science of AI Control: Goodharting + Coworking
  { slug: "l8t7o242" }, // Understanding the Goodfire Results + Coworking
  { slug: "uxqt5g2l", type: "Speaker events" }, // Characterizing the Reward-Seeker Threat Model (colloquium)
];

export const EVENT_TYPES = ["Speaker events", "Coworking", "Hackathons", "Socials", "Other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type TaisiEvent = { slug: string; name: string; start: string; end: string; location: string; type: EventType; registered: number; url: string; isPrivate: boolean };

export function guessType(name: string): EventType {
  if (/sprint|hackathon/i.test(name)) return "Hackathons";
  if (/cowork/i.test(name)) return "Coworking";
  if (/mixer|social|dinner|party|retreat/i.test(name)) return "Socials";
  if (/colloquium|q&a|talk|speaker|lecture|panel|future|after agi|threat model/i.test(name)) return "Speaker events";
  return "Other";
}

type LumaEvent = { url: string; name: string; start_at: string; end_at?: string; geo_address_info?: { address?: string; city?: string } };
type LumaEntry = { event: LumaEvent; guest_count?: number };

async function getJson<T>(url: string): Promise<T> {
  // Luma throttles requests with Node's default user agent.
  const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; taisi-portal/1.0)" }, cache: "no-store" });
  if (!res.ok) throw new Error(`Luma ${res.status}`);
  return (await res.json()) as T;
}

function shape(e: LumaEvent, registered: number, isPrivate: boolean, type?: EventType): TaisiEvent {
  const geo = e.geo_address_info ?? {};
  return { slug: e.url, name: e.name, start: e.start_at, end: e.end_at ?? "", location: geo.address || geo.city || "", type: type ?? guessType(e.name), registered, url: `https://luma.com/${e.url}`, isPrivate };
}

let cache: { at: number; value: Promise<{ events: TaisiEvent[]; errors: number }> } | null = null;

export function loadEvents() {
  if (cache && Date.now() - cache.at < 15 * 60_000) return cache.value;
  const value = (async () => {
    let errors = 0;
    const out = new Map<string, TaisiEvent>();
    for (const period of ["past", "future"]) {
      try {
        const { entries = [] } = await getJson<{ entries?: LumaEntry[] }>(
          `https://api.lu.ma/calendar/get-items?calendar_api_id=${CALENDAR}&period=${period}&pagination_limit=50`,
        );
        for (const x of entries) out.set(x.event.url, shape(x.event, x.guest_count ?? 0, false));
      } catch {
        errors++;
      }
    }
    for (const p of PRIVATE_EVENTS) {
      if (out.has(p.slug)) continue;
      try {
        const j = await getJson<{ data?: { event: LumaEvent; guest_count?: number } }>(`https://api.lu.ma/url?url=${p.slug}`);
        if (j.data?.event) out.set(p.slug, shape(j.data.event, j.data.guest_count ?? 0, true, p.type));
      } catch {
        errors++;
      }
    }
    return { events: [...out.values()].sort((a, b) => b.start.localeCompare(a.start)), errors };
  })();
  cache = { at: Date.now(), value };
  value.catch(() => (cache = null));
  return value;
}
