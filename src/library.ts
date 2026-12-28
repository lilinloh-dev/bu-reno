import items from "./data/furniture.json";
import { asKind, guessKind, shapeParts, type ShapeKind } from "./shapes3d";
import type { Dims, Part, Piece } from "./furniture3d";
import type { Product } from "./types";

/**
 * The furniture library: real makers' 3D models (public/furniture/<id>.glb, with a picture <id>.webp), five of each type,
 * listed with their true sizes in src/data/furniture.json. Models, pictures and sizes are from Amazon Berkeley Objects
 * (CC BY 4.0, see public/furniture/CREDITS.md). Every model has its back along -y and its front facing +y, like our pieces.
 * No DOM or three.js here: the Worker imports this file.
 */
export type LibType = "sofa" | "lsofa" | "armchair" | "ottoman" | "coffee" | "side" | "tvconsole" | "rug" | "lamp" | "bed" | "bedside" | "drawers" | "wardrobe" | "mirror"
  | "table" | "chair" | "stool" | "bench" | "sideboard" | "desk" | "officechair" | "shelf";
/** Sizes in mm; `hex` is its main colour, for the stand-in shown while the model loads. */
export type LibItem = { id: string; type: LibType; name: string; brand: string; colour: string; w: number; d: number; h: number; hex: string; /** The Amazon site it's listed on; its id is the product number there. */ shop: string; /** Its name starts with the range's name. */ nick?: boolean };
export const LIBRARY = items as LibItem[];

export const LIB_TYPES: Record<LibType, { label: string; /** The kind it's placed (and drawn, until it loads) as. */ kind: ShapeKind; in: string[] }> = {
  sofa: { label: "Sofas", kind: "sofa", in: ["Living"] }, lsofa: { label: "L-shaped sofas", kind: "lsofa", in: ["Living"] }, armchair: { label: "Armchairs", kind: "armchair", in: ["Living", "Bedroom"] },
  ottoman: { label: "Ottomans", kind: "stool", in: ["Living", "Bedroom"] }, coffee: { label: "Coffee tables", kind: "coffee", in: ["Living"] }, side: { label: "Side tables", kind: "coffee", in: ["Living"] },
  tvconsole: { label: "TV consoles", kind: "tvconsole", in: ["Living"] }, rug: { label: "Rugs", kind: "rug", in: ["Living", "Bedroom"] }, lamp: { label: "Floor lamps", kind: "lamp", in: ["Living", "Bedroom", "Study"] },
  bed: { label: "Beds", kind: "bed", in: ["Bedroom"] }, bedside: { label: "Bedside tables", kind: "bedside", in: ["Bedroom"] }, drawers: { label: "Chests of drawers", kind: "drawers", in: ["Bedroom"] },
  wardrobe: { label: "Wardrobes", kind: "wardrobe", in: ["Bedroom"] }, mirror: { label: "Mirrors", kind: "mirror", in: ["Bedroom"] },
  table: { label: "Dining tables", kind: "table", in: ["Dining"] }, chair: { label: "Dining chairs", kind: "chair", in: ["Dining"] }, stool: { label: "Counter stools", kind: "stool", in: ["Dining"] },
  bench: { label: "Benches", kind: "box", in: ["Dining", "Bedroom"] }, sideboard: { label: "Sideboards", kind: "sideboard", in: ["Dining", "Living"] },
  desk: { label: "Desks", kind: "desk", in: ["Study"] }, officechair: { label: "Office chairs", kind: "officechair", in: ["Study"] }, shelf: { label: "Shelves", kind: "shelf", in: ["Study", "Living"] },
};
export const LIB_ROOMS = ["Living", "Bedroom", "Dining", "Study"];

const byId = new Map(LIBRARY.map((i) => [i.id, i]));
export const libItem = (id: string | null | undefined) => (id ? byId.get(id) : undefined);
export const libName = (i: LibItem) => (i.brand && !i.name.startsWith(i.brand) ? `${i.name} · ${i.brand}` : i.name);
export const libCad = (i: LibItem) => `/furniture/${i.id}.glb`;
export const libPicture = (i: LibItem) => `/furniture/${i.id}.webp`;
export const libKind = (i: LibItem): ShapeKind => (i.type === "table" && /round/i.test(i.name) ? "roundtable" : LIB_TYPES[i.type].kind);
/** What stands in for the model until it has loaded, and in the plan's drawing file. */
export function libParts(i: LibItem): Part[] {
  const kind = libKind(i), dims: Dims = { w: i.w, d: i.d, h: i.h };
  return shapeParts({ kind: i.type === "bench" ? "coffee" : kind, color: i.hex, wood: i.hex, side: "right" }, dims);
}

/** Our own pieces that aren't called what they are, or that weren't drawn with their back at the top: their type, and how far a
 *  piece with its back along -y turns (degrees clockwise) to stand the same way. */
const OURS: [RegExp, LibType | null, number][] = [
  [/:r_master_bedroom:bed$/, "bed", 90], [/:dining-table/, "table", 90], [/:jute-rug$/, "rug", 90], [/:dressing-table/, "desk", 180], [/:study-shelves/, "shelf", 270],
  [/:tv-wall-low-drawers$/, "tvconsole", 270], [/:pole-system-wardrobe-outer-wall$/, "wardrobe", 90], [/:pole-system-wardrobe-bath-wall$/, "wardrobe", 180],
  [/:dressing-stool$/, "ottoman", 0], [/:weight-bench$/, null, 0],
];
export const turnOf = (key: string) => OURS.find(([re]) => re.test(key))?.[2] ?? 0;

export function typeOfKind(kind: ShapeKind, name = ""): LibType | null {
  if (kind === "roundtable") return "table";
  if (/\bbench\b/i.test(name)) return "bench";
  if (/ottoman|pouf/i.test(name)) return "ottoman";
  if (kind === "coffee") return /side|end|bedside/i.test(name) && !/coffee/i.test(name) ? "side" : "coffee";
  return kind === "box" || kind === "fridge" ? null : (kind as LibType);
}
export const typeOfProduct = (p: Product) => (p.kind === "Appliance" || p.kind === "Electronics" ? null : typeOfKind(p.shape3d ? asKind(p.shape3d.kind) : guessKind(p.name), p.name));

/** What a piece in the flat can be replaced with; null for what's fixed (carpentry, kitchen, on the wall). */
export function replaceType(p: Piece): LibType | null {
  if (p.lib) return p.lib.type;
  if (p.product) return typeOfProduct(p.product);
  const known = OURS.find(([re]) => re.test(p.key));
  if (known) return known[1];
  return (p.cat === "Furniture" || p.cat === "Curtains & rugs") && (p.z0 ?? 0) < 100 ? typeOfKind(guessKind(p.label), p.label) : null;
}
/** A numbered piece's set: all the dining chairs for one of them. */
export function setOf(p: Piece, pieces: Piece[]): Piece[] {
  const base = (q: Piece) => q.key.replace(/-\d+$/, "");
  return /^m:.*-\d$/.test(p.key) ? pieces.filter((q) => base(q) === base(p)) : [p];
}
/** Kinds that stand against the wall, where the back stays put when a deeper or shallower one takes its place. */
const BACKED = new Set<LibType>(["sofa", "lsofa", "bed", "bedside", "tvconsole", "sideboard", "drawers", "wardrobe", "shelf", "desk", "mirror"]);
/** Where a piece this deep, with its back along -y, goes to take `old`'s place. */
export function inPlaceOf(old: Piece, type: LibType | null, d: number): { x: number; y: number; rot: number } {
  const turn = old.lib || old.product ? 0 : turnOf(old.key), rot = (old.rot + turn) % 360, was = turn % 180 ? old.w : old.d;
  const a = (rot * Math.PI) / 180, by = type && BACKED.has(type) ? (d - was) / 2 : 0;
  return { x: Math.round(old.x - Math.sin(a) * by), y: Math.round(old.y + Math.cos(a) * by), rot };
}
/** The shop page it's listed on: its Amazon site and product number. */
export const shopLink = (i: LibItem) => `https://www.${i.shop}/dp/${i.id}`;
/** Shops that deliver here seldom carry these makers, so a search for one like it. */
export const similarLink = (i: LibItem) => {
  const what = (i.nick ? i.name.replace(/^\S+ /, "") : i.name).replace(/,/g, ""), colour = /white|gr[ae]y|beige|cream|ivory|black|walnut|oak/i.exec(i.colour)?.[0].toLowerCase();
  return `https://www.google.com/search?tbm=shop&gl=sg&q=${encodeURIComponent(`${colour && !what.toLowerCase().includes(colour) ? `${colour} ` : ""}${what} Singapore`)}`;
};
