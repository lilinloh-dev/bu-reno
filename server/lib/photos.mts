import * as auth from "./auth.mts";
import * as db from "./store.mts";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, storeRemoteImage } from "./inbox.mts";

/**
 * Adding photos from Claude. A chat can't hand the photos people attach to a connector, so Claude
 * gets an upload link instead: a signed, expiring link to a small page where the person picks the
 * same photos on their phone and they land on the right item. Photos already on the web (a product
 * page, a supplier's catalogue) Claude can pass as URLs and the server fetches them itself.
 */

export const PHOTO_TARGETS = ["idea", "designer", "inbox", "home"] as const;
export type PhotoTarget = (typeof PHOTO_TARGETS)[number];

/** Where each kind of photo is kept. */
const PLACES: Record<Exclude<PhotoTarget, "home">, { col: db.Collection; field: string }> = {
  idea: { col: "ideas", field: "images" },
  designer: { col: "designers", field: "quoteImages" },
  inbox: { col: "inbox", field: "images" },
};

export type Grant = { target: PhotoTarget; id?: string; title?: string; floorPlan?: boolean; email: string; name: string };

const LINK_TTL = 60 * 60 * 24; // a day
const TOKEN = "photos";
const MAX_URLS = 10;

export class PhotoError extends Error {}

/** The item the photos go to, or an error saying why it can't take them. */
async function itemFor(g: Pick<Grant, "target" | "id">) {
  if (g.target === "home") return null;
  if (!db.validId(g.id)) throw new PhotoError(`Give the id of the ${g.target} (from find)`);
  const item = await db.getItem(PLACES[g.target].col, g.id!);
  if (!item) throw new PhotoError(`No ${g.target} with id ${g.id}. Use find to look it up.`);
  return item;
}

/** Plain-words name of where the photos go, shown on the upload page and back to Claude. */
async function placeName(g: Pick<Grant, "target" | "id" | "floorPlan">) {
  if (g.target === "home") return g.floorPlan ? "Home: floor plan" : "Home: plans & documents";
  const item = (await itemFor(g))!;
  if (g.target === "designer") return `Quotation photos: ${item.firm}`;
  if (g.target === "inbox") return `Inbox: ${item.title || item.url}`;
  const room = (await db.getCollection("rooms")).find((r) => r.id === item.roomId);
  return `${room ? `${room.name}: ` : ""}${item.title}`;
}

function photoCount(g: Pick<Grant, "target">, item: Record<string, unknown>) {
  const list = item[g.target === "home" ? "docs" : PLACES[g.target as Exclude<PhotoTarget, "home">].field];
  return Array.isArray(list) ? list.length : 0;
}

/** Record a stored image on its item. Returns the item's new photo count. */
async function attach(g: Grant, imageId: string, n: number) {
  if (g.target === "home") {
    const title = g.title ? (n > 1 ? `${g.title} (${n})` : g.title) : g.floorPlan ? "Floor plan" : `Document ${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" })}`;
    let home = await db.appendToHomeList("docs", { imageId, title });
    if (g.floorPlan) home = await db.patchHome({ floorPlanImageId: imageId });
    return photoCount(g, home);
  }
  const { col, field } = PLACES[g.target];
  const item = await db.appendToItemList(col, g.id!, field, imageId);
  if (!item) {
    await db.deleteImage(imageId);
    throw new PhotoError(`That ${g.target} was deleted`);
  }
  return photoCount(g, item);
}

/** Fetch photos from the web and add them. Unfetchable ones are reported, not fatal. */
export async function addFromUrls(g: Grant, urls: string[]) {
  await itemFor(g);
  const good = urls.map((u) => String(u).trim()).filter(Boolean).slice(0, MAX_URLS);
  const failed: string[] = [];
  let photos = 0, added = 0;
  for (const u of good) {
    let ok = false;
    try { ok = new URL(u).protocol === "https:"; } catch { /* not a URL */ }
    const id = ok ? await storeRemoteImage(u) : undefined;
    if (!id) { failed.push(u); continue; }
    photos = await attach(g, id, ++added);
  }
  return { added, failed, photos };
}

/** A link the person opens to pick photos for this item. */
export async function uploadLink(origin: string, g: Grant) {
  const place = await placeName(g);
  const token = auth.signToken(TOKEN, { ...g }, LINK_TTL);
  return { place, url: `${origin}/api/photos/${token}`, expiresInHours: LINK_TTL / 3600 };
}

// ---------- the upload page (/api/photos/<token>) ----------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

function readGrant(token: string) {
  const g = auth.readToken<Grant>(TOKEN, token);
  // Removing someone from ALLOWED_EMAILS stops their links working too.
  return g && auth.isAllowed(g.email) && (PHOTO_TARGETS as readonly string[]).includes(g.target) ? g : null;
}

export async function handlePhotos(req: Request, token: string) {
  const g = readGrant(token);
  if (req.method === "POST") {
    if (!g) return reply({ error: "This link has expired. Ask Claude for a new one." }, 401);
    const type = (req.headers.get("content-type") || "").split(";")[0];
    if (!IMAGE_TYPES.includes(type)) return reply({ error: "Only JPEG, PNG, WebP or GIF images" }, 415);
    const bytes = await req.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > MAX_IMAGE_BYTES) return reply({ error: "Image is empty or too large" }, 413);
    const n = Math.max(1, Number(new URL(req.url).searchParams.get("n")) || 1);
    try {
      await itemFor(g);
      const id = db.newId();
      await db.putImage(id, bytes, type);
      return reply({ photos: await attach(g, id, n) });
    } catch (e) {
      if (e instanceof PhotoError) return reply({ error: e.message }, 404);
      throw e;
    }
  }
  if (req.method !== "GET") return reply({ error: "Not found" }, 404);
  if (!g) return page("Link expired", `<h1>This link has expired</h1><p>Upload links work for a day. Ask Claude for a new one, or add the photos in the app.</p><p><a class="btn" href="/">Open Reno HQ</a></p>`, 401);
  let place: string, count: number;
  try {
    place = await placeName(g);
    count = g.target === "home" ? photoCount(g, await db.getHome()) : photoCount(g, (await itemFor(g))!);
  } catch (e) {
    if (e instanceof PhotoError) return page("Not found", `<h1>Nothing to add photos to</h1><p>${esc(e.message)}</p><p><a class="btn" href="/">Open Reno HQ</a></p>`, 404);
    throw e;
  }
  const single = !!g.floorPlan;
  return page("Add photos", `<h1>Add photos</h1>
<p class="place">${esc(place)}</p>
<p id="status">${count ? `${count} photo${count === 1 ? "" : "s"} there already.` : "No photos yet."}</p>
<label class="pick"><input id="files" type="file" accept="image/*" ${single ? "" : "multiple"}><span>${single ? "Choose the floor plan" : "Choose photos"}</span></label>
<div id="thumbs"></div>
<p><a class="btn" href="/">Open Reno HQ</a></p>
<script>
const files = document.getElementById("files"), status = document.getElementById("status"), thumbs = document.getElementById("thumbs");
let sent = 0;
async function shrink(file, max = 1800) {
  if (file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 900000 && file.type === "image/jpeg") return file;
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => b ? res(b) : rej(new Error("Couldn't read that image")), "image/jpeg", 0.85));
}
files.addEventListener("change", async () => {
  const list = Array.from(files.files || []);
  files.disabled = true;
  // One at a time, in the order picked.
  for (let i = 0; i < list.length; i++) {
    status.textContent = "Uploading " + (i + 1) + " of " + list.length + "…";
    const fig = document.createElement("figure");
    try {
      const blob = await shrink(list[i]);
      const img = document.createElement("img"); img.src = URL.createObjectURL(blob); fig.append(img); thumbs.append(fig);
      const r = await fetch(location.pathname + "?n=" + (++sent), { method: "POST", body: blob, headers: { "Content-Type": blob.type } });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b.error || "Upload failed");
      fig.className = "done";
      status.textContent = "Saved. " + b.photos + " photo" + (b.photos === 1 ? "" : "s") + " there now.";
    } catch (e) {
      fig.className = "failed"; thumbs.append(fig);
      status.textContent = (list[i].name || "A photo") + ": " + e.message;
      break;
    }
  }
  files.value = ""; files.disabled = false;
});
</script>`);
}

function page(title: string, body: string, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Reno HQ</title>
<style>body{font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;background:#f6f1ea;color:#2b2622;display:grid;place-items:center;min-height:100vh;margin:0;padding:1rem}
main{background:#fffdf9;border:1px solid #e7ddd0;border-radius:16px;padding:1.6rem;width:min(420px,100%);box-sizing:border-box;box-shadow:0 4px 16px rgba(60,40,20,.08)}
h1{font-size:1.3rem;margin:.6rem 0}p{color:#7b7067;line-height:1.5}.place{color:#2b2622;font-weight:600}
a.btn{display:inline-block;font:inherit;font-weight:600;border-radius:10px;padding:.6rem 1.1rem;border:1px solid #e7ddd0;background:#fff;color:inherit;text-decoration:none}
.pick{display:block;margin:1rem 0}.pick input{position:absolute;opacity:0;width:1px;height:1px}
.pick span{display:block;text-align:center;font-weight:600;border-radius:10px;padding:.8rem 1.1rem;background:#8a5a3b;color:#fff8ef;cursor:pointer}
.pick input:disabled+span{opacity:.5}.pick input:focus-visible+span{outline:3px solid #2b2622}
#thumbs{display:grid;grid-template-columns:repeat(4,1fr);gap:.4rem}#thumbs figure{margin:0;aspect-ratio:1;border-radius:8px;overflow:hidden;background:#eee4d8;opacity:.5}
#thumbs figure.done{opacity:1}#thumbs figure.failed{outline:2px solid #b3261e}#thumbs img{width:100%;height:100%;object-fit:cover}</style></head><body><main><img src="/icon.svg" width="44" height="44" alt="">${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "frame-ancestors 'none'", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" } });
}
