import { env } from "cloudflare:workers";

export const COLLECTIONS = ["rooms", "ideas", "todos", "expenses", "renders", "inbox", "contacts", "designers"] as const;
export type Collection = (typeof COLLECTIONS)[number];
export type Item = { id: string; [k: string]: unknown };

export const isCollection = (s: string): s is Collection => (COLLECTIONS as readonly string[]).includes(s);
export const validId = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(s);
export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

// Data lives in D1 (Cloudflare's SQLite), one row per item, so two people saving different things at
// the same moment never overwrite each other. Saves merge into the stored item inside the database.
// Photos live in R2. Both are strongly consistent: a save is visible to the next read everywhere.
const db = () => env.DB;
const images = () => env.IMAGES;

let ready: Promise<unknown> | null = null;
/** Creates the tables on first use, so a fresh database needs no setup step. */
function schema() {
  ready ||= db().batch([
    db().prepare("CREATE TABLE IF NOT EXISTS items (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (col, id))"),
    db().prepare("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"),
  ]).catch((e) => { ready = null; throw e; });
  return ready;
}

const parse = (rows: { data: string }[]) => rows.map((r) => JSON.parse(r.data) as Item);

export async function getCollection(col: Collection): Promise<Item[]> {
  await schema();
  const { results } = await db().prepare("SELECT data FROM items WHERE col = ?").bind(col).all<{ data: string }>();
  return parse(results);
}

export async function getItem(col: Collection, id: string): Promise<Item | null> {
  await schema();
  const row = await db().prepare("SELECT data FROM items WHERE col = ? AND id = ?").bind(col, id).first<{ data: string }>();
  return row ? (JSON.parse(row.data) as Item) : null;
}

/** Create, or merge the given fields into the existing item. */
export async function upsert(col: Collection, item: Item): Promise<Item> {
  await schema();
  const patch = JSON.stringify({ ...item, updatedAt: Date.now() });
  const row = await db()
    .prepare("INSERT INTO items (col, id, data) VALUES (?1, ?2, ?3) ON CONFLICT (col, id) DO UPDATE SET data = json_patch(items.data, excluded.data) RETURNING data")
    .bind(col, item.id, patch)
    .first<{ data: string }>();
  return JSON.parse(row!.data) as Item;
}

export async function remove(col: Collection, id: string) {
  await schema();
  await db().prepare("DELETE FROM items WHERE col = ? AND id = ?").bind(col, id).run();
}

export async function getHome(): Promise<Record<string, unknown>> {
  await schema();
  const row = await db().prepare("SELECT value FROM meta WHERE key = 'home'").first<{ value: string }>();
  return row ? JSON.parse(row.value) : {};
}

export async function patchHome(patch: Record<string, unknown>) {
  await schema();
  const row = await db()
    .prepare("INSERT INTO meta (key, value) VALUES ('home', ?1) ON CONFLICT (key) DO UPDATE SET value = json_patch(meta.value, excluded.value) RETURNING value")
    .bind(JSON.stringify({ ...patch, updatedAt: Date.now() }))
    .first<{ value: string }>();
  return JSON.parse(row!.value) as Record<string, unknown>;
}

export async function getState() {
  await schema();
  const [home, { results }] = await Promise.all([getHome(), db().prepare("SELECT col, data FROM items").all<{ col: string; data: string }>()]);
  const state: Record<string, unknown> = { home };
  for (const c of COLLECTIONS) state[c] = [];
  for (const r of results) if (isCollection(r.col)) (state[r.col] as Item[]).push(JSON.parse(r.data));
  return state as { home: Record<string, unknown> } & Record<Collection, Item[]>;
}

/** True the first time a key is claimed, false ever after (e.g. one-time sign-in codes). */
export async function claimOnce(key: string) {
  await schema();
  const r = await db().prepare("INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)").bind(`once/${key}`, String(Date.now())).run();
  return r.meta.changes === 1;
}

export async function putImage(id: string, bytes: ArrayBuffer, type: string) {
  await images().put(id, bytes, { httpMetadata: { contentType: type } });
}

export async function getImage(id: string): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  const obj = await images().get(id);
  if (!obj) return null;
  return { bytes: await obj.arrayBuffer(), type: obj.httpMetadata?.contentType || "image/jpeg" };
}

export async function deleteImage(id: string) {
  await images().delete(id);
}

/**
 * Append one value to a list field of an item (e.g. a photo id to an idea's images), inside the
 * database, so photos arriving at the same moment never overwrite each other. Null if no such item.
 */
export async function appendToItemList(col: Collection, id: string, field: string, value: unknown): Promise<Item | null> {
  await schema();
  const path = `$.${field}`;
  const row = await db()
    .prepare("UPDATE items SET data = json_set(data, ?3, json_insert(COALESCE(json_extract(data, ?3), json('[]')), '$[#]', json(?4)), '$.updatedAt', ?5) WHERE col = ?1 AND id = ?2 RETURNING data")
    .bind(col, id, path, JSON.stringify(value), Date.now())
    .first<{ data: string }>();
  return row ? (JSON.parse(row.data) as Item) : null;
}

/** Append one entry to a list in the home details (e.g. a plan to docs), inside the database. */
export async function appendToHomeList(field: string, value: unknown): Promise<Record<string, unknown>> {
  await schema();
  const path = `$.${field}`;
  const row = await db()
    .prepare("INSERT INTO meta (key, value) VALUES ('home', json_object(?1, json_array(json(?2)), 'updatedAt', ?3)) ON CONFLICT (key) DO UPDATE SET value = json_set(meta.value, ?4, json_insert(COALESCE(json_extract(meta.value, ?4), json('[]')), '$[#]', json(?2)), '$.updatedAt', ?3) RETURNING value")
    .bind(field, JSON.stringify(value), Date.now(), path)
    .first<{ value: string }>();
  return JSON.parse(row!.value) as Record<string, unknown>;
}
