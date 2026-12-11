import "server-only";

// Thin Airtable client. Everything is addressed by base, table name and field
// name, so the same code works on any base that follows the template (F26
// Intro, S27 Intro, ...). Reads are cached in memory for a short while; the
// cache is per server instance, which is fine at TAISI's scale.

const API = "https://api.airtable.com/v0";

export type AirtableRecord = { id: string; createdTime: string; fields: Record<string, unknown> };
export type FieldSchema = { id: string; name: string; type: string; options?: Record<string, unknown> };
export type TableSchema = { id: string; name: string; primaryFieldId: string; fields: FieldSchema[] };
export type BaseInfo = { id: string; name: string; permissionLevel: string };

function token() {
  const pat = process.env.AIRTABLE_PAT;
  if (!pat) throw new Error("AIRTABLE_PAT is not set");
  return pat;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Airtable allows 5 requests a second per base and locks a base out for 30
  // seconds when that is exceeded, so keep retrying 429s for a while.
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
    });
    if (res.status === 429 && attempt < 30) {
      await sleep(1000 + attempt * 100);
      continue;
    }
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Airtable ${res.status} on ${path.split("?")[0]}: ${body.slice(0, 300)}`);
    }
    return (await res.json()) as T;
  }
}

// ---------- cache ----------

type Entry = { at: number; value: Promise<unknown> };
// On globalThis so route handlers and pages, which Next bundles separately, share it:
// a write in an API route then clears what the next page load reads.
const cache: Map<string, Entry> = ((globalThis as { __taisiAirtableCache?: Map<string, Entry> }).__taisiAirtableCache ??= new Map());

function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  return value;
}

export function clearCache(prefix = "") {
  for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
}

// ---------- meta ----------

export function listBases(): Promise<BaseInfo[]> {
  return cached("meta:bases", 5 * 60_000, async () => {
    const out: BaseInfo[] = [];
    let offset: string | undefined;
    do {
      const page = await request<{ bases: BaseInfo[]; offset?: string }>(
        `/meta/bases${offset ? `?offset=${offset}` : ""}`,
      );
      out.push(...page.bases);
      offset = page.offset;
    } while (offset);
    return out;
  });
}

export function baseSchema(baseId: string): Promise<TableSchema[]> {
  return cached(`meta:schema:${baseId}`, 5 * 60_000, async () => {
    const res = await request<{ tables: TableSchema[] }>(`/meta/bases/${baseId}/tables`);
    return res.tables;
  });
}

export async function findTable(baseId: string, name: string): Promise<TableSchema | undefined> {
  const tables = await baseSchema(baseId);
  return tables.find((t) => t.name === name);
}

// ---------- records ----------

/**
 * Every record of a table. Only asks for the wanted fields that exist in this
 * base, so an older base missing a column still loads. Returns [] when the
 * table itself doesn't exist.
 */
export async function readTable(
  baseId: string,
  tableName: string,
  fields?: string[],
  ttlMs = 60_000,
): Promise<AirtableRecord[]> {
  const table = await findTable(baseId, tableName);
  if (!table) return [];
  let present = fields?.filter((f) => table.fields.some((tf) => tf.name === f));
  // An empty list means "just count the rows": ask for the primary field only.
  if (present && present.length === 0) present = [table.fields.find((f) => f.id === table.primaryFieldId)?.name ?? table.fields[0].name];
  const key = `rec:${baseId}:${table.id}:${present?.join("|") ?? "*"}`;
  return cached(key, ttlMs, async () => {
    const out: AirtableRecord[] = [];
    let offset: string | undefined;
    do {
      const qs = new URLSearchParams({ pageSize: "100" });
      present?.forEach((f) => qs.append("fields[]", f));
      if (offset) qs.set("offset", offset);
      const page = await request<{ records: AirtableRecord[]; offset?: string }>(
        `/${baseId}/${table.id}?${qs.toString()}`,
      );
      out.push(...page.records);
      offset = page.offset;
    } while (offset);
    return out;
  });
}

export function airtableUrl(baseId: string, tableId?: string) {
  return `https://airtable.com/${baseId}${tableId ? `/${tableId}` : ""}`;
}

// ---------- field helpers ----------

export const str = (v: unknown): string => {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(str).filter(Boolean).join(", ");
  if (typeof v === "object" && "name" in (v as object)) return String((v as { name: unknown }).name);
  return String(v);
};
export const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
export const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

// ---------- writes ----------

export async function createTable(baseId: string, body: { name: string; description?: string; fields: Record<string, unknown>[] }) {
  const t = await request<TableSchema>(`/meta/bases/${baseId}/tables`, { method: "POST", body: JSON.stringify(body) });
  clearCache(`meta:schema:${baseId}`);
  return t;
}

/** Creates and updates records in batches of 10 (Airtable's limit), then drops the table's cached reads. */
export async function writeRecords(
  baseId: string,
  tableId: string,
  creates: Record<string, unknown>[],
  updates: { id: string; fields: Record<string, unknown> }[],
) {
  for (let i = 0; i < creates.length; i += 10) {
    await request(`/${baseId}/${tableId}`, { method: "POST", body: JSON.stringify({ records: creates.slice(i, i + 10).map((fields) => ({ fields })), typecast: true }) });
  }
  for (let i = 0; i < updates.length; i += 10) {
    await request(`/${baseId}/${tableId}`, { method: "PATCH", body: JSON.stringify({ records: updates.slice(i, i + 10), typecast: true }) });
  }
  clearCache(`rec:${baseId}:${tableId}`);
}
