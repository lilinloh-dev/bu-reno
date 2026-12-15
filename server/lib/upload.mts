import * as db from "./store.mts";
import { readToken, signToken } from "./auth.mts";
import { addPhotoToInbox, IMAGE_TYPES, MAX_IMAGE_BYTES } from "./inbox.mts";

/**
 * Upload links: a signed, expiring link that adds pictures to one place (e.g. an ID's floor plan).
 * Claude can't pass a picture pasted into a chat to a tool, so the connector hands out a link
 * instead: the person opens it and picks or pastes the picture, or Claude POSTs a file it can read.
 */
export const UPLOAD_TARGETS = {
  "designer-floor-plan": { col: "designers", field: "floorPlan", label: (i: db.Item) => `Floor plan for ${i.firm}` },
  "designer-photos": { col: "designers", field: "photos", label: (i: db.Item) => `Meeting photos & sketches for ${i.firm}` },
  "designer-quote": { col: "designers", field: "quoteImages", label: (i: db.Item) => `Quotation for ${i.firm}` },
  "idea-photos": { col: "ideas", field: "images", label: (i: db.Item) => `Photos for the idea "${i.title}"` },
  "product-photos": { col: "products", field: "images", label: (i: db.Item) => `Photos of ${i.name}` },
  inbox: { col: null, field: null, label: () => "Reno HQ inbox" },
} as const;
export type UploadTarget = keyof typeof UPLOAD_TARGETS;
type Grant = { to: UploadTarget; id?: string; by: string };

const TTL = 60 * 60; // an hour: long enough to find the picture, short enough not to linger in a chat

/** Makes a link for `to` (and the item `id`, except for the inbox). Throws if the item doesn't exist. */
export async function uploadLink(origin: string, to: UploadTarget, id: string | undefined, by: string) {
  const t = UPLOAD_TARGETS[to];
  if (!t) throw new Error("Unknown upload target");
  let label: string = t.label({ id: "" });
  if (t.col) {
    if (!db.validId(id)) throw new Error("Give the id of the item to add the pictures to");
    const item = await db.getItem(t.col, id);
    if (!item) throw new Error(`No ${t.col.replace(/s$/, "")} with id ${id}. Use find to look it up.`);
    label = t.label(item);
  }
  const token = signToken("upload", { to, ...(t.col ? { id } : {}), by } satisfies Grant, TTL);
  return { url: `${origin}/api/upload/${token}`, for: label, expiresInMinutes: TTL / 60 };
}

async function grantFor(token: string) {
  const g = readToken<Grant>("upload", token);
  const t = g && UPLOAD_TARGETS[g.to];
  if (!g || !t) return null;
  const item = t.col ? await db.getItem(t.col, String(g.id)) : null;
  if (t.col && !item) return null;
  return { g, t, item, label: t.col ? t.label(item!) : t.label() };
}

const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** GET shows the upload page; POST takes one image as the request body. */
export async function handleUpload(req: Request, token: string): Promise<Response> {
  const found = await grantFor(token);
  if (req.method === "GET") {
    if (!found) return html(page("Link expired", `<p>This upload link has expired or isn't valid. Ask Claude for a new one.</p>`), 410);
    return html(page(found.label, FORM));
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!found) return Response.json({ error: "This upload link has expired or isn't valid. Ask for a new one." }, { status: 410 });
  const type = (req.headers.get("content-type") || "").split(";")[0].trim();
  if (!IMAGE_TYPES.includes(type)) return Response.json({ error: "Send a JPEG, PNG, WebP or GIF image as the request body" }, { status: 415 });
  const bytes = await req.arrayBuffer();
  if (!bytes.byteLength) return Response.json({ error: "No image in the request" }, { status: 400 });
  if (bytes.byteLength > MAX_IMAGE_BYTES) return Response.json({ error: "Image is over 5.5 MB" }, { status: 413 });
  const { g, t } = found;
  if (!t.col) {
    await addPhotoToInbox(bytes, type, g.by);
    return Response.json({ ok: true, for: found.label });
  }
  const imageId = db.newId();
  await db.putImage(imageId, bytes, type);
  // Read again just before saving, so pictures sent one after another all stay.
  const latest = (await db.getItem(t.col, String(g.id)))!;
  const list = Array.isArray(latest[t.field]) ? (latest[t.field] as string[]) : [];
  await db.upsert(t.col, { id: latest.id, [t.field]: [...list, imageId] });
  return Response.json({ ok: true, for: found.label, count: list.length + 1 });
}

const FORM = `
<label class="drop" id="drop">
  <input id="file" type="file" accept="image/*" multiple hidden>
  <b>Choose pictures</b><span>or paste a screenshot here</span>
</label>
<ul id="list"></ul>
<script>
const MAX = 5.4 * 1024 * 1024, OK = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const list = document.getElementById("list");
// Big screenshots and HEIC photos are turned into a JPEG the server accepts.
async function fit(f) {
  if (OK.includes(f.type) && f.size <= MAX) return f;
  const img = await createImageBitmap(f);
  let scale = Math.min(1, 3200 / Math.max(img.width, img.height));
  for (let q = 0.9; ; q -= 0.15, scale *= 0.85) {
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", Math.max(q, 0.5)));
    if (b.size <= MAX || q < 0.4) return b;
  }
}
async function send(files) {
  for (const f of files) {
    const li = document.createElement("li");
    li.textContent = (f.name || "Pasted picture") + " · uploading…";
    list.appendChild(li);
    try {
      const b = await fit(f);
      const r = await fetch(location.pathname, { method: "POST", headers: { "Content-Type": b.type }, body: b });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Upload failed");
      li.textContent = (f.name || "Pasted picture") + " · added ✓";
      li.className = "ok";
    } catch (e) {
      li.textContent = (f.name || "Pasted picture") + " · " + e.message;
      li.className = "bad";
    }
  }
  if (list.querySelector(".ok")) document.getElementById("done").hidden = false;
}
document.getElementById("file").onchange = (e) => send([...e.target.files]);
document.addEventListener("paste", (e) => send([...e.clipboardData.files].filter((f) => f.type.startsWith("image/"))));
const drop = document.getElementById("drop");
drop.ondragover = (e) => e.preventDefault();
drop.ondrop = (e) => { e.preventDefault(); send([...e.dataTransfer.files]); };
</script>
<p id="done" hidden>Done. You can close this page and tell Claude.</p>`;

const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · Reno HQ</title>
<style>
body { font: 16px/1.5 system-ui, -apple-system, sans-serif; background: #f6f1ea; color: #2b2622; margin: 0; padding: 2rem 1rem; }
main { max-width: 32rem; margin: auto; background: #fffdf9; border: 1px solid #e7ddd0; border-radius: 14px; padding: 1.4rem; }
small { color: #7b7067; } h1 { font-size: 1.2rem; margin: .2rem 0 1rem; }
.drop { display: flex; flex-direction: column; align-items: center; gap: .2rem; border: 2px dashed #d9c6b2; border-radius: 12px; padding: 1.6rem; cursor: pointer; text-align: center; }
.drop b { background: #8a5a3b; color: #fff8ef; padding: .55rem 1.1rem; border-radius: 10px; } .drop span { color: #7b7067; font-size: .9rem; }
ul { list-style: none; padding: 0; } li { padding: .3rem 0; border-top: 1px solid #e7ddd0; font-size: .92rem; }
.ok { color: #4f7a57; } .bad { color: #b04a38; } #done { color: #4f7a57; font-weight: 600; }
</style></head><body><main><small>Reno HQ · add pictures to</small><h1>${esc(title)}</h1>${body}</main></body></html>`;
