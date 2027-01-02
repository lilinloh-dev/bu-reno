/**
 * The mood board: the ideas, room by room, around the floor plan. Signed in, it's a view of the Rooms tab;
 * shared, it's a read-only page at /board/<token> for the interior designers we talk to, built by the
 * Worker with `buildBoard` so only what's on the board ever leaves the server.
 * No DOM or React here: the Worker imports this file too.
 */
import { blockAddress, pinOf } from "./place.ts";
import { briefGroups, briefSummary } from "./brief.ts";
import type { BriefKind, Home, Idea, Product, ProductStatus, Room, Swatch } from "./types";

export type BoardOptions = { hidePrices: boolean; showDropped: boolean; /** Leaves the map, address and window view off the share link. */ hideMap?: boolean; /** Shows our brief and what we're buying, room by room. */ showBrief?: boolean };
/** The share link's settings, kept by the Worker (meta key "board"). */
export type BoardShare = BoardOptions & { token: string; /** Readable words before the token in the link; only for show. */ name?: string; createdAt: number; by?: string };
export type BoardIdea = Pick<Idea, "id" | "roomId" | "title" | "details" | "motivation" | "worries" | "pending" | "status" | "images">;
/** Our brief on the board, without its 🔒 lines. `group` is a room's name or a topic (e.g. Hob); what we're buying goes by room name. */
export type BoardBrief = {
  facts: { k: string; v: string; note?: string }[];
  lines: { group: string; kind: BriefKind; text: string }[];
  buys: { id: string; groups: string[]; name: string; sub?: string; status: ProductStatus; nice?: boolean }[];
  topics: string[];
};
export type Board = {
  home: { name?: string; type?: string; area?: string; style?: string; palette: Swatch[]; place?: { lat: number; lng: number; address: string } };
  rooms: Pick<Room, "id" | "name" | "order">[];
  ideas: BoardIdea[];
  brief?: BoardBrief;
  updatedAt: number;
};

export const DEFAULT_BOARD: BoardOptions = { hidePrices: true, showDropped: false, hideMap: false, showBrief: false };

const AMOUNT = String.raw`(?:S\$|SGD\s?|\$)\s?\d[\d,]*(?:\.\d+)?\s*k?`;
const PRICE = new RegExp(
  String.raw`\s*\(?\s*(?:about\s+|around\s+|approx\.?\s+)?~?\s*${AMOUNT}(?:\s*(?:[–-]|to)\s*(?:${AMOUNT}|\d[\d,]*(?:\.\d+)?\s*k?))?(?:\s*\b(?:each|for both|in total|total|per \w+)\b)?\s*\)?`,
  "gi",
);

/** Takes amounts like "~S$1,500", "(S$640–1,830)" or "S$350 each" out of a note, and lines left empty by that. */
export function stripPrices(text?: string): string | undefined {
  if (!text) return text;
  const out = text.split("\n").map((line) => line
    .replace(PRICE, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/[\s,;:–-]+$/, "")
    .replace(/^(\s*[-•*])(?=\S)/, "$1 ")
    .replace(/^(\s*[-•*]\s*)(?:incl\.?|including)\s+/i, "$1Includes ")
    .trimEnd(),
  ).filter((line) => !/^\s*[-•*]?\s*$/.test(line));
  return out.join("\n") || undefined;
}

/** Swatches with a usable colour, in "#rrggbb". */
export const cleanPalette = (p?: unknown): Swatch[] => (Array.isArray(p) ? p : [])
  .filter((x): x is Swatch => !!x && typeof x.name === "string" && typeof x.hex === "string" && /^#[0-9a-f]{6}$/i.test(x.hex))
  .slice(0, 24)
  .map((x) => ({ name: x.name.slice(0, 40), hex: x.hex.toLowerCase(), use: typeof x.use === "string" && x.use ? x.use.slice(0, 60) : undefined }));

/** Words as they appear in the link: "Our Reno!" becomes "our-reno". */
export const linkName = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "");

/** The random part: 18 bytes in base64url. It alone opens the board, so the name can change without breaking links already sent. */
const TOKEN_LENGTH = 24;
export const boardPath = (s: Pick<BoardShare, "token" | "name">) => `/board/${s.name ? `${s.name}-` : ""}${s.token}`;
export const tokenIn = (path: string) => path.match(/^\/board\/([A-Za-z0-9_-]+)\/?$/)?.[1].slice(-TOKEN_LENGTH);

/** Dark or light text on a swatch, whichever reads better. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#2b2723" : "#fbf8f3";
}

export const stamp = (x: object) => { const t = x as { updatedAt?: unknown; createdAt?: unknown }; return Number(t.updatedAt || t.createdAt) || 0; };

/** The brief and the Furniture list as the board shows them: always the current ones, field by field, with nothing marked 🔒. */
function buildBrief(home: Home, rooms: Room[], products: Product[], clean: (s?: string) => string | undefined): BoardBrief {
  const lines = (home.brief || []).filter((x) => !x.private).map((x) => ({ group: x.group, kind: x.kind, text: clean(x.text) || "" })).filter((x) => x.text);
  const roomName = (id?: string) => rooms.find((r) => r.id === id)?.name || "Whole home";
  return {
    facts: briefSummary(home).filter((f) => !f.private && f.v).map((f) => ({ k: f.k, v: clean(f.v) || "", note: clean(f.note) })).filter((f) => f.v),
    lines,
    buys: products.filter((p) => p.status !== "dropped").map((p) => ({
      id: p.id, groups: [...new Set((p.rooms?.length ? p.rooms.map((x) => x.roomId) : [p.roomId]).map(roomName))],
      name: clean(p.name) || "", sub: clean([p.brand, p.model].filter(Boolean).join(" ")), status: p.status, nice: p.necessity === "nice",
    })).filter((p) => p.name).sort((a, b) => Number(a.nice) - Number(b.nice) || a.name.localeCompare(b.name)),
    topics: briefGroups(lines).filter((g) => !rooms.some((r) => r.name === g)),
  };
}

/** What goes on the board: ideas with something to show, minus any kept off it, prices and dropped ones as set. */
export function buildBoard(home: Home, rooms: Room[], ideas: Idea[], opts: BoardOptions, products: Product[] = []): Board {
  const clean = opts.hidePrices ? stripPrices : (s?: string) => s;
  const shown = ideas
    .filter((i) => !i.offBoard && !i.archived && (opts.showDropped || i.status !== "rejected"))
    .map((i): BoardIdea => ({
      id: i.id, roomId: i.roomId, title: i.title, status: i.status, images: (i.images || []).slice(0, 12),
      details: clean(i.details), motivation: clean(i.motivation), worries: clean(i.worries), pending: clean(i.pending),
    }))
    .filter((i) => i.images.length || i.details || i.motivation || i.worries || i.pending || !/^untitled/i.test(i.title));
  const pin = opts.hideMap ? null : pinOf(home);
  const brief = opts.showBrief ? buildBrief(home, rooms, products, clean) : undefined;
  const used = new Set(shown.map((i) => i.roomId));
  if (brief) for (const r of rooms) if (brief.lines.some((x) => x.group === r.name) || brief.buys.some((p) => p.groups.includes(r.name))) used.add(r.id);
  return {
    home: { name: home.name, type: home.type, area: home.area, style: home.style, palette: cleanPalette(home.palette), place: pin ? { lat: pin.lat, lng: pin.lng, address: blockAddress(home.address) } : undefined },
    rooms: rooms.filter((r) => used.has(r.id)).map((r) => ({ id: r.id, name: r.name, order: r.order })),
    ideas: shown,
    brief,
    updatedAt: Math.max(0, ...ideas.map(stamp), ...rooms.map(stamp)),
  };
}
