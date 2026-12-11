import "server-only";
import { ids, num, readTable, str } from "./airtable";

// The curriculum as admins see it: every week's draft (the Readings table),
// whether it's published for each track (Weeks.Live), and how fellows took
// each reading (Reading Logs).

export const TRACKS = [
  { key: "technical", label: "Technical", value: "AI Safety Fundamentals" },
  { key: "governance", label: "Governance", value: "AI Governance and Safety" },
] as const;
export type TrackKey = (typeof TRACKS)[number]["key"];

const SECTION_ORDER = ["Core", "Recommended", "Optional", "Extra", "Algorithmic progress", "Takeoff modelling"];

export type ReadingRow = {
  id: string;
  title: string;
  url: string;
  section: string;
  heading: string;
  time: string;
  tracks: TrackKey[];
  insteadOf: boolean;
  reads: number;
  rating: number | null;
  ratings: number;
  understanding: number | null;
  minutes: number | null;
};
export type WeekRow = {
  number: number;
  title: Record<TrackKey, string>;
  published: Record<TrackKey, boolean>;
  publishedAt: string;
  readings: ReadingRow[];
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const trackKey = (v: string): TrackKey | null => TRACKS.find((t) => t.value === v)?.key ?? null;

export async function loadCurriculum(baseId: string): Promise<WeekRow[]> {
  const [weeks, readings, logs] = await Promise.all([
    readTable(baseId, "Weeks", ["Number", "Title", "Governance title", "Published", "Live", "Published at"]),
    readTable(baseId, "Readings", ["Title", "URL", "Week", "Section", "Heading", "Time", "Order", "Tracks", "Instead of", "Part of"]),
    readTable(baseId, "Reading Logs", ["Reading", "Done", "Rating", "Minutes", "How much do you think this improved your understanding?"]),
  ]);

  const byReading = new Map<string, typeof logs>();
  for (const l of logs) for (const r of ids(l.fields["Reading"])) byReading.set(r, [...(byReading.get(r) ?? []), l]);

  return weeks
    .map((w) => {
      const f = w.fields;
      let liveTracks: string[] | null = null;
      try {
        const live = str(f["Live"]) ? (JSON.parse(str(f["Live"])) as { tracks?: string[] }) : null;
        liveTracks = live ? (live.tracks?.length ? live.tracks : TRACKS.map((t) => t.value)) : null;
      } catch {
        liveTracks = null;
      }
      const tech = str(f["Title"]);
      const rows: ReadingRow[] = readings
        .filter((r) => ids(r.fields["Week"]).includes(w.id) && !ids(r.fields["Part of"]).length)
        .sort((a, b) => {
          const sa = SECTION_ORDER.indexOf(str(a.fields["Section"])), sb = SECTION_ORDER.indexOf(str(b.fields["Section"]));
          return (sa < 0 ? 99 : sa) - (sb < 0 ? 99 : sb) || (num(a.fields["Order"]) ?? 99) - (num(b.fields["Order"]) ?? 99);
        })
        .map((r) => {
          const L = byReading.get(r.id) ?? [];
          const rated = L.map((l) => num(l.fields["Rating"])).filter((x): x is number => x != null);
          const tracks = (Array.isArray(r.fields["Tracks"]) ? (r.fields["Tracks"] as string[]) : []).map(trackKey).filter((x): x is TrackKey => !!x);
          return {
            id: r.id,
            title: str(r.fields["Title"]) || str(r.fields["URL"]),
            url: str(r.fields["URL"]),
            section: str(r.fields["Section"]) || "Other",
            heading: str(r.fields["Heading"]),
            time: str(r.fields["Time"]),
            tracks: tracks.length ? tracks : TRACKS.map((t) => t.key),
            insteadOf: ids(r.fields["Instead of"]).length > 0,
            reads: L.filter((l) => l.fields["Done"]).length,
            rating: mean(rated),
            ratings: rated.length,
            understanding: mean(L.map((l) => num(l.fields["How much do you think this improved your understanding?"])).filter((x): x is number => x != null)),
            minutes: mean(L.map((l) => num(l.fields["Minutes"])).filter((x): x is number => x != null && x > 0)),
          };
        });
      return {
        number: num(f["Number"]) ?? 0,
        title: { technical: tech, governance: str(f["Governance title"]) || tech },
        published: {
          technical: !!liveTracks?.includes(TRACKS[0].value),
          governance: !!liveTracks?.includes(TRACKS[1].value),
        },
        publishedAt: str(f["Published at"]).slice(0, 10),
        readings: rows,
      };
    })
    .sort((a, b) => a.number - b.number);
}
