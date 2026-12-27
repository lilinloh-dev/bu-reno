import { guessKind, SHAPES, type ShapeKind } from "./shapes3d";

/**
 * Reads a product off a shop's page (or text copied from one) in the browser, by rules, not AI: the details shops
 * publish for search engines (JSON-LD, Open Graph) and sizes written out in the text.
 */

/** A size as found; what the page didn't say is missing, never guessed. */
export type FoundSize = { w?: number; d?: number; h?: number; /** The words it came from. */ from: string; /** No unit was written. */ unsure?: boolean };
export type FoundProduct = { name?: string; brand?: string; colour?: string; price?: number; currency?: string; shop?: string; images: string[]; sizes: FoundSize[] };

const UNIT: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4, inch: 25.4, inches: 25.4, '"': 25.4, "”": 25.4, "″": 25.4, ft: 304.8 };
const N = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?`, U = String.raw`mm|cm|inches|inch|in|m|"|”|″`;
const AXIS = String.raw`width|depth|height|length|diameter|dia|[wdhl]|ø`;
const num = (s: string) => parseFloat(/^\d{1,3}(,\d{3})+/.test(s) ? s.replace(/,/g, "") : s.replace(",", "."));
type Axis = "w" | "d" | "h" | "l" | "dia";
const axis = (s?: string): Axis | undefined => { const c = s?.toLowerCase(); return !c ? undefined : c.startsWith("dia") || c === "ø" ? "dia" : (c[0] as Axis); };

const tidy = (text: string) => text.replace(/[\u00a0\u2000-\u200a\u202f]/g, " ").replace(/[×✕✖⨯]/g, "x").replace(/(\d)\s*(?:''|&quot;)/g, '$1"');
/** Sizes of the box it comes in or of some part of it, not of the whole thing. */
const PART = /pack(ag|ing|ed)|carton|\bbox\b|parcel|shipping|seat|arm|\bleg|cushion|mattress|inner|internal|interior|between|under|shelf\b|drawer|back\s?rest|headboard|door|lift|weight|max|min\b|screen|thick|clearance/i;

/** Width, depth and height from what was measured: "length" is a sofa's or table's long side, but a bed's depth. */
function settle(got: Partial<Record<Axis, number>>, kind: ShapeKind) {
  let { w, d, h } = got;
  const { l, dia } = got;
  if (dia) { w ??= dia; d ??= dia; }
  if (l) {
    if (kind === "bed") d ??= l;
    else if (w === undefined) w = l;
    else if (d === undefined) { d = Math.min(w, l); w = Math.max(w, l); }
  }
  const mm = (v?: number) => (v ? Math.round(v) : undefined);
  return { w: mm(w), d: mm(d), h: mm(h) };
}
const sane = (v?: number) => v === undefined || (v >= 5 && v <= 6000);
/** Without a unit: under 10 it's metres, under 400 centimetres, else millimetres. */
const guessUnit = (vals: number[]) => { const m = Math.max(...vals); return m < 10 ? 1000 : m < 400 ? 10 : 1; };

/** Every overall size written in a text, fullest first. */
export function findSizes(raw: string, kind: ShapeKind = "box"): FoundSize[] {
  const text = tidy(raw), out: (FoundSize & { score: number })[] = [];
  const push = (got: Partial<Record<Axis, number>>, from: string, at: number, unsure?: boolean) => {
    const s = settle(got, kind), n = [s.w, s.d, s.h].filter((v) => v !== undefined).length;
    if (n < 2 || ![s.w, s.d, s.h].every(sane) || Math.max(s.w ?? 0, s.d ?? 0, s.h ?? 0) < 100) return;
    // The words just before it, on its own line or else the heading above, say what it's the size of.
    const above = text.slice(Math.max(0, at - 60), at).split("\n"), before = [above.pop()!, above.filter((l) => l.trim()).pop() ?? ""].find((l) => /[a-z]/i.test(l)) ?? "";
    const score = n * 10 - (PART.test(before) ? 40 : 0) - (unsure ? 5 : 0) + (/overall|product|dimension|size|assembled/i.test(before) ? 3 : 0);
    const same = out.find((o) => (["w", "d", "h"] as const).every((k) => o[k] === s[k] || o[k] === undefined || s[k] === undefined));
    if (same) { if (score > same.score) Object.assign(same, { ...s, from, score, unsure }); return; }
    out.push({ ...s, from: from.replace(/\s+/g, " ").trim().slice(0, 80), score, unsure });
  };

  // "W220 x D95 x H85 cm", "220W x 95D x 85H cm", "88" x 38"", "220cm (L) x 95cm (W)".
  const one = (i: number) => String.raw`(?:(?:\b|(?=ø))(?<a${i}>${AXIS})\.?\s*[:.]?\s*)?(?<n${i}>${N})\s*(?<u${i}>${U})?\s*(?:\(?(?<z${i}>${AXIS})\b\)?)?\s*(?<v${i}>cm|mm)?`;
  const join = String.raw`\s*(?:x|\*|by|/|,)\s*`;
  const chain = new RegExp(String.raw`(?<![\d.,])${one(1)}${join}${one(2)}(?:${join}${one(3)})?(?![\d])`, "gi");
  for (const m of text.matchAll(chain)) {
    const g = m.groups!, ps = [1, 2, 3].filter((i) => g[`n${i}`]).map((i) => ({ v: num(g[`n${i}`]), u: (g[`u${i}`] || g[`v${i}`])?.toLowerCase(), a: axis(g[`a${i}`] || g[`z${i}`]) }));
    // Slashes and commas also part prices, dates and lists: only with every side named.
    if (!/x|\*|by/i.test(m[0].replace(/max/gi, "")) && !ps.every((p) => p.a)) continue;
    const after = text.slice(m.index! + m[0].length).match(/^\s*\(?(mm|cm|inches|inch|in|m)\b/i)?.[1].toLowerCase();
    const shared = [...ps].reverse().find((p) => p.u)?.u ?? after;
    if (!shared && ps.length < 3 && !ps.every((p) => p.a)) continue;
    const k = shared ? 0 : guessUnit(ps.map((p) => p.v)), got: Partial<Record<Axis, number>> = {};
    const free: Axis[] = (kind === "bed" ? ["w", "d", "h"] : ["w", "d", "h"]).filter((a) => !ps.some((p) => p.a === a)) as Axis[];
    for (const p of ps) got[p.a ?? free.shift() ?? "h"] = p.v * (p.u ? UNIT[p.u] : shared ? UNIT[shared] : k);
    push(got, m[0], m.index!, !shared);
  }

  // One to a line or table row: "Width: 220 cm", "Depth 95cm", "Height (cm) 85".
  const row = new RegExp(String.raw`(?<head>[^\n]{0,24}?)\b(?<a>width|depth|height|length|diameter)\b\s*(?:\((?<pu>cm|mm|in|inches|m)\))?\s*[:\-–|]?\s*(?<n>${N})\s*(?<u>${U})?(?![\d])`, "gi");
  let run: { got: Partial<Record<Axis, number>>; from: string[]; at: number; end: number } | null = null;
  const close = () => { if (run) push(run.got, run.from.join(", "), run.at); run = null; };
  for (const m of text.matchAll(row)) {
    const g = m.groups!, u = (g.u || g.pu)?.toLowerCase();
    if (!u || PART.test(g.head)) continue;
    const a = axis(g.a)!;
    if (run && (run.got[a] !== undefined || m.index! - run.end > 250)) close();
    run ??= { got: {}, from: [], at: m.index!, end: 0 };
    run.got[a] = num(g.n) * UNIT[u];
    run.from.push(`${g.a} ${g.n} ${u}`);
    run.end = m.index! + m[0].length;
  }
  close();
  return out.sort((a, b) => b.score - a.score).filter((s) => s.score > 0).slice(0, 6).map(({ score: _, ...s }) => s);
}

const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BR|DD|DIV|DL|DT|FIGCAPTION|FOOTER|H[1-6]|HEADER|LI|MAIN|NAV|OL|OPTION|P|SECTION|TABLE|TD|TH|TR|UL|BUTTON|SUMMARY)$/;
/** A page's words, a line for each block. */
function words(node: Node, out: string[] = []): string[] {
  for (const c of Array.from(node.childNodes)) {
    if (c.nodeType === 3) out.push(c.textContent!.replace(/\s+/g, " "));
    else if (c.nodeType === 1 && !/^(SCRIPT|STYLE|NOSCRIPT|SVG|TEMPLATE)$/i.test(c.nodeName)) {
      const b = BLOCK.test(c.nodeName);
      if (b) out.push("\n");
      words(c, out);
      if (b) out.push("\n");
    }
  }
  return out;
}

type Json = Record<string, unknown>;
const isObj = (x: unknown): x is Json => !!x && typeof x === "object" && !Array.isArray(x);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);
const str = (x: unknown): string | undefined => { const v = isObj(x) ? x.name ?? x["@value"] : Array.isArray(x) ? x[0] : x; return typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim() || undefined : undefined; };
/** The product in a page's JSON-LD, wherever it's nested. */
function findLd(x: unknown, depth = 0): Json | null {
  if (depth > 6) return null;
  if (Array.isArray(x)) { for (const y of x) { const p = findLd(y, depth + 1); if (p) return p; } return null; }
  if (!isObj(x)) return null;
  if (list(x["@type"]).some((t) => /^(https?:\/\/schema\.org\/)?(Product|ProductGroup)$/.test(String(t)))) return x;
  return findLd(x["@graph"], depth + 1) ?? findLd(x.mainEntity, depth + 1) ?? findLd(x.itemOffered, depth + 1);
}
const LD_UNIT: Record<string, number> = { MMT: 1, CMT: 10, MTR: 1000, INH: 25.4 };
const ldLength = (x: unknown): number | undefined => {
  if (isObj(x)) { const v = Number(x.value), u = LD_UNIT[String(x.unitCode ?? "").toUpperCase()] ?? UNIT[String(x.unitText ?? x.unitCode ?? "").toLowerCase()]; return v && u ? v * u : undefined; }
  const m = tidy(String(x ?? "")).match(new RegExp(`^\\s*(${N})\\s*(${U})\\s*$`, "i"));
  return m ? num(m[1]) * UNIT[m[2].toLowerCase()] : undefined;
};

export function readPage(html: string, url: string): FoundProduct {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const meta = (...names: string[]) => { for (const n of names) { const v = doc.querySelector(`meta[property="${n}"], meta[name="${n}"], meta[itemprop="${n}"]`)?.getAttribute("content")?.trim(); if (v) return v; } return undefined; };
  let ld: Json | null = null;
  for (const s of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    try { ld ??= findLd(JSON.parse(s.textContent!)); } catch { /* a broken block: try the next */ }
  }
  const variant = list(ld?.hasVariant).find(isObj), offer = [...list(ld?.offers), ...list(variant?.offers)].find(isObj);
  const spec = list(offer?.priceSpecification).find(isObj);
  const site = meta("og:site_name"), title = meta("og:title", "twitter:title") ?? doc.querySelector("h1")?.textContent ?? doc.title;
  // "KIVIK 3-seat sofa | IKEA Singapore" → its first part.
  const name = str(ld?.name) ?? title?.split(/\s[|–—]\s/)[0].replace(/\s+/g, " ").trim();
  const price = Number(String(offer?.price ?? offer?.lowPrice ?? spec?.price ?? meta("product:price:amount", "og:price:amount", "price") ?? "").replace(/,/g, "")) || undefined;
  const images = [...list(ld?.image), ...list(variant?.image), meta("og:image:secure_url", "og:image", "twitter:image")].flatMap((i) => {
    const s = isObj(i) ? i.contentUrl ?? i.url : i;
    try { const u = typeof s === "string" && s ? new URL(s, url) : null; return u && /^https?:$/.test(u.protocol) ? [u.href.replace(/^http:/, "https:")] : []; } catch { return []; }
  });
  const kind = guessKind(name ?? "");
  const own = settle({ w: ldLength(ld?.width), d: ldLength(ld?.depth), h: ldLength(ld?.height) }, kind);
  const said = [str(ld?.description), ...list(ld?.additionalProperty).filter(isObj).map((p) => `${str(p.name)}: ${str(p.value)} ${str(p.unitText) ?? ""}`)].filter(Boolean).join("\n").replace(/<[^>]+>/g, "\n");
  let sizes = findSizes(`${said}\n${words(doc.body).join("")}`, kind);
  if (!sizes.length) {
    // Shops that draw their page with scripts keep the words in them.
    const data = Array.from(doc.querySelectorAll("script:not([src])")).map((s) => s.textContent!).join("\n").slice(0, 1_500_000)
      .replace(/\\u003c|&lt;/gi, "<").replace(/\\u003e|&gt;/gi, ">").replace(/\\u00d7/gi, "x").replace(/\\n|<[^>]{0,200}>/g, "\n").replace(/\\"/g, '"');
    sizes = findSizes(data, kind);
  }
  if (own.w && own.d) sizes = [{ ...own, from: "The shop's own product data" }, ...sizes.filter((s) => s.w !== own.w || s.d !== own.d)];
  return {
    name: name?.slice(0, 120), brand: str(ld?.brand) ?? meta("product:brand", "og:brand"), colour: str(ld?.color) ?? str(variant?.color) ?? meta("product:color"),
    price, currency: str(offer?.priceCurrency) ?? str(spec?.priceCurrency) ?? meta("product:price:currency", "og:price:currency", "priceCurrency"),
    shop: site ?? new URL(url).hostname.replace(/^www\./, ""), images: [...new Set(images)].slice(0, 8), sizes,
  };
}

/** A shop's page by its link, fetched through the Worker. */
export async function readLink(link: string): Promise<FoundProduct> {
  const r = await fetch("/api/page", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link }) });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || "Couldn't read that page");
  const bytes = await r.arrayBuffer();
  let decode: TextDecoder;
  try { decode = new TextDecoder(r.headers.get("X-Page-Charset") || "utf-8"); } catch { decode = new TextDecoder(); }
  return readPage(decode.decode(bytes), r.headers.get("X-Page-Url") || link);
}

/** The Buy list type a kind of furniture belongs to. */
export const listType = (kind: ShapeKind) => SHAPES[kind].type;
