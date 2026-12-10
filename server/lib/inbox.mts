import * as db from "./store.mts";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_IMAGE_BYTES = 5.5 * 1024 * 1024;
/** Plans and documents can also be PDFs. */
export const MAX_PDF_BYTES = 30 * 1024 * 1024;


const platformOf = (host: string) =>
  /tiktok\.com$/.test(host) ? "tiktok" : /instagram\.com$/.test(host) ? "instagram" : /(youtube\.com|youtu\.be)$/.test(host) ? "youtube" : /xiaohongshu\.com|xhslink\.com$/.test(host) ? "xiaohongshu" : "web";

async function fetchWithTimeout(u: string, ms = 6000) {
  return fetch(u, { signal: AbortSignal.timeout(ms), headers: { "User-Agent": "Mozilla/5.0 (compatible; link-preview)" } });
}

/** Downloads a public image and stores it; undefined if it isn't a usable image. */
export async function storeRemoteImage(u: string): Promise<string | undefined> {
  try {
    const r = await fetchWithTimeout(u);
    const type = (r.headers.get("content-type") || "").split(";")[0];
    if (!r.ok || !IMAGE_TYPES.includes(type)) return;
    const bytes = await r.arrayBuffer();
    if (bytes.byteLength > MAX_IMAGE_BYTES) return;
    const id = db.newId();
    await db.putImage(id, bytes, type);
    return id;
  } catch {
    return;
  }
}

export async function addToInbox(b: Record<string, string>, by: string) {
  // Share sheets often put the link inside the text rather than the url field.
  const raw = b.url || (`${b.text || ""} ${b.title || ""}`.match(/https?:\/\/\S+/) || [""])[0];
  let link: URL;
  try {
    link = new URL(raw);
  } catch {
    throw new Error("No link found in what was shared");
  }
  if (link.protocol !== "https:" && link.protocol !== "http:") throw new Error("Unsupported link");
  const platform = platformOf(link.hostname);
  const item: db.Item = {
    id: db.newId(), url: link.href, platform, title: (b.title || "").slice(0, 300), author: "",
    note: (b.note || (b.url ? b.text : "") || "").slice(0, 2000), images: [], status: "new", by, createdAt: Date.now(),
  };
  // TikTok and YouTube publish caption + cover image for any public post. Instagram does not.
  const oembed = platform === "tiktok" ? `https://www.tiktok.com/oembed?url=${encodeURIComponent(link.href)}`
    : platform === "youtube" ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link.href)}` : "";
  if (oembed) {
    try {
      const r = await fetchWithTimeout(oembed);
      if (r.ok) {
        const o = (await r.json()) as Record<string, string>;
        item.title = String(o.title || item.title || "").slice(0, 500);
        item.author = o.author_name || "";
        if (o.thumbnail_url) {
          const id = await storeRemoteImage(o.thumbnail_url);
          if (id) item.images = [id];
        }
      }
    } catch { /* keep the bare link */ }
  }
  return db.upsert("inbox", item);
}

/** A photo shared from the phone (e.g. a TikTok screenshot), kept in the inbox without a link. */
export async function addPhotoToInbox(bytes: ArrayBuffer, type: string, by: string, note = "") {
  const id = db.newId();
  await db.putImage(id, bytes, type);
  return db.upsert("inbox", {
    id: db.newId(), url: "", platform: "photo", title: "", author: "", note: note.slice(0, 2000),
    images: [id], status: "new", by, createdAt: Date.now(),
  });
}
