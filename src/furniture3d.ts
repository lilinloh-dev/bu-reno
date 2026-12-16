import { ROOMS3D, roomSize } from "./model3d";
import type { Home, Place3D, Product } from "./types";

/**
 * Furniture in the 3D view: the model's rough pieces (src/model3d.ts) and confirmed Buy list items, each at
 * its saved spot (home.layout3d) or its default. Plan units (mm); a piece's w runs along plan x when rot = 0.
 */

export type Dims = { w: number; d: number; h: number };
/** One box of a piece, relative to the piece's centre (mm), unturned. */
export type Part = { x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; color: string };
export type Piece = {
  key: string; room: string; label: string; w: number; d: number; h: number; parts: Part[];
  x: number; y: number; rot: number; approx?: boolean; product?: Product;
  /** Where a model piece starts (and goes back to on Reset). */
  start?: Place3D;
};

export const CONFIRMED: Product["status"][] = ["decided", "ordered", "delivered"];
export const isConfirmed = (p: Product) => CONFIRMED.includes(p.status);

const BED_SIZES: [RegExp, number, number][] = [
  [/super\s*king/i, 1830, 2000], [/super\s*single/i, 1070, 1900], [/\bking\b/i, 1830, 1900], [/\bqueen\b/i, 1520, 1900], [/\bsingle\b/i, 910, 1900],
];
const defaultHeight = (p?: Pick<Product, "kind" | "name">) =>
  /bed|mattress/i.test(p?.name ?? "") ? 500 : p?.kind === "Appliance" ? 850 : p?.kind === "Electronics" ? 600 : 750;

/**
 * Reads a size like "180 x 200 cm", "W90 D60 H180cm", "1800 × 600 mm" or "King" (bed). Without a unit, small
 * numbers are metres or centimetres. Two numbers are width and depth; the height is guessed from the kind.
 */
export function parseSize(text: string | undefined, p?: Pick<Product, "kind" | "name">): Dims | null {
  if (!text) return null;
  const nums = [...text.matchAll(/([WwDdHhLl])?\s*[:=]?\s*(\d+(?:[.,]\d+)?)/g)].map((m) => ({ tag: m[1]?.toLowerCase(), v: parseFloat(m[2].replace(",", ".")) }));
  if (nums.length < 2) {
    const bed = BED_SIZES.find(([re]) => re.test(text));
    return bed ? { w: bed[1], d: bed[2], h: 500 } : null;
  }
  const max = Math.max(...nums.map((n) => n.v));
  const k = /mm/i.test(text) ? 1 : /cm/i.test(text) ? 10 : /\d\s*m\b/i.test(text) || max < 10 ? 1000 : max < 400 ? 10 : 1;
  const mm = nums.map((n) => ({ ...n, v: Math.round(n.v * k) }));
  const tagged = (t: string[]) => mm.find((n) => n.tag && t.includes(n.tag))?.v;
  const order = mm.filter((n) => !n.tag || !"wldh".includes(n.tag)).map((n) => n.v);
  const w = tagged(["w", "l"]) ?? order.shift(), d = tagged(["d"]) ?? order.shift(), h = tagged(["h"]) ?? order.shift() ?? defaultHeight(p);
  return w && d && w >= 50 && d >= 50 ? { w, d, h } : null;
}

export const productDims = (p: Product): Dims | null => p.dims ?? parseSize(p.size, p);

const KIND_COLOR: Record<string, string> = { Furniture: "#c9a77c", Appliance: "#e6e6e3", Electronics: "#3d3a38", "Soft furnishing": "#d9cbb6" };
export const productColor = (p: Product) => KIND_COLOR[p.kind] ?? "#b9ab9c";

/** The model's rough furniture, grouped into pieces, centred on their footprint. */
function modelPieces(): Piece[] {
  const out: Piece[] = [];
  for (const [room, shape] of Object.entries(ROOMS3D)) {
    const groups = new Map<string, NonNullable<typeof shape.furniture>>();
    for (const b of shape.furniture ?? []) {
      const g = b.group ?? b.label;
      groups.set(g, [...(groups.get(g) ?? []), b]);
    }
    for (const [g, blocks] of groups) {
      const x0 = Math.min(...blocks.map((b) => b.x0)), x1 = Math.max(...blocks.map((b) => b.x1));
      const y0 = Math.min(...blocks.map((b) => b.y0)), y1 = Math.max(...blocks.map((b) => b.y1));
      const x = (x0 + x1) / 2, y = (y0 + y1) / 2, main = blocks.find((b) => !b.quiet) ?? blocks[0];
      out.push({
        key: `m:${room}:${g.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, room, label: main.label, approx: true,
        w: x1 - x0, d: y1 - y0, h: Math.max(...blocks.map((b) => b.z1)), x, y, rot: 0,
        parts: blocks.map((b) => ({ x0: b.x0 - x, x1: b.x1 - x, y0: b.y0 - y, y1: b.y1 - y, z0: b.z0 ?? 0, z1: b.z1, color: b.color })),
        start: { room, x, y, rot: 0 },
      });
    }
  }
  return out;
}
const MODEL = modelPieces();

/** A product as a piece, at `place`. */
export function productPiece(p: Product, dims: Dims, place: Place3D): Piece {
  return {
    key: `p:${p.id}`, room: place.room, label: p.name + (p.brand ? ` · ${p.brand}` : ""), product: p,
    w: dims.w, d: dims.d, h: dims.h, x: place.x, y: place.y, rot: place.rot,
    parts: [{ x0: -dims.w / 2, x1: dims.w / 2, y0: -dims.d / 2, y1: dims.d / 2, z0: 0, z1: dims.h, color: productColor(p) }],
  };
}

/** Every piece in the flat: the ones standing, the model pieces taken out, and the confirmed items with their sizes. */
export function furnitureOf(home: Home, products: Product[]) {
  const layout = home.layout3d ?? {};
  const placed: Piece[] = [], removed: Piece[] = [];
  for (const m of MODEL) {
    const at = layout[m.key];
    const piece = at ? { ...m, room: at.room, x: at.x, y: at.y, rot: at.rot } : m;
    (at?.hidden ? removed : placed).push(piece);
  }
  const confirmed = products.filter(isConfirmed).map((p) => {
    const dims = productDims(p), place = layout[`p:${p.id}`];
    const standing = dims && place && !place.hidden && ROOMS3D[place.room];
    if (standing) placed.push(productPiece(p, dims, place));
    return { product: p, dims, place: standing ? place : null };
  });
  return { placed, removed, confirmed };
}

/** The room's box a piece stays inside (its clear width × depth). */
export const roomBox = (room: string) => roomSize(room);

/** Its footprint on the plan once turned. */
export const footprint = (p: Pick<Piece, "w" | "d" | "rot">) => (p.rot % 180 ? { w: p.d, d: p.w } : { w: p.w, d: p.d });

/** Keeps a piece's centre inside its room (snapped to 10 mm). */
export function clampPlace(room: string, x: number, y: number, size: { w: number; d: number }) {
  const s = roomBox(room), snap = (v: number) => Math.round(v / 10) * 10;
  const fit = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  return { x: snap(fit(x, s.x0 + size.w / 2, s.x1 - size.w / 2)), y: snap(fit(y, s.y0 + size.d / 2, s.y1 - size.d / 2)) };
}

/** Gaps from a piece to the room's walls, as on the plan (mm). */
export function gaps(p: Pick<Piece, "room" | "x" | "y" | "w" | "d" | "rot">) {
  const s = roomBox(p.room), f = footprint(p);
  return { top: p.y - f.d / 2 - s.y0, bottom: s.y1 - (p.y + f.d / 2), left: p.x - f.w / 2 - s.x0, right: s.x1 - (p.x + f.w / 2) };
}
