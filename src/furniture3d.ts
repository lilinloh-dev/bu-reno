import { ROOMS3D, roomSize } from "./model3d";
import { woosaBedParts } from "./bed3d";
import { RS90F, rs90fParts } from "./fridge3d";
import { WD12BB, wd12bbParts } from "./washer3d";
import { FITOUT, PLAN_VERSION, type Category, type Source } from "./fitout3d";
import { guessKind, shapeLook, shapeParts } from "./shapes3d";
import { libCad, libItem, libName, libParts, turnOf, type LibItem } from "./library";
import { HEATER_KEY, heaterColour, heaterPage, heaterParts } from "./heater3d";
import { chosen, counterKind, machinePiece, onCounter } from "./counter3d";
import { dress, themeOf } from "./theme3d";
import type { Pair } from "./compare3d";
import type { RomGroup } from "./rom3d";
import type { Home, Place3D, Product } from "./types";

/**
 * Furniture in the 3D view: the model's rough pieces (src/model3d.ts) and confirmed Buy list items, each at
 * its saved spot (home.layout3d) or its default. Plan units (mm); a piece's w runs along plan x when rot = 0.
 */

export type Dims = { w: number; d: number; h: number };
/** A picture drawn onto a part (src/skins3d.ts). "brushed" runs on across all the piece's parts that have it;
 *  "weave" and "quilt" are cloth, repeated at their real size and tinted with the part's colour. */
export type Skin = "brushed" | "screen" | "controls" | "samsung" | "weave" | "quilt" | "mysa" | "washer" | "gloss" | "knob" | "drum" | "heater";
/** One box of a piece, relative to the piece's centre (mm), unturned. */
export type Part = {
  x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; color: string;
  /** Its colour in the look on the right while two are compared (src/compare3d.ts), if that differs. */ alt?: string;
  /** box (default); round = a box with soft edges of radius r; cylX / cylY = a cylinder lying along plan x / y;
   *  panel = a flat sheet at y0, facing +y; panelX = one at x0, facing -x; headboard = an upright slab across plan y
   *  with rounded top corners and a dip in the middle, edges softened by r; piping = the cord round that slab's edges. */
  shape?: "box" | "round" | "cylX" | "cylY" | "panel" | "panelX" | "headboard" | "piping" | "prismX" | "prismY" | "prismZ" | "cylZ" | "lathe" | "tube" | "bowed" | "pebbles" | "ball" | "bloom"; r?: number;
  /** prismY = a flat shape of [x, z] points from y0 to y1 (prismX: [y, z], from x0 to x1), less its `hole`;
   *  prismZ = the same lying flat, [x, y] points from z0 to z1, less its `hole`; cylZ = an upright cylinder (oval if w and d differ);
   *  lathe = [radius, y] points turned round the part's middle along plan y. All in the piece's own mm. */
  /** bowed = an upright sheet with corners rounded by r, from y0 out to a front that follows `outline`, [y, z] points from the bottom up. */
  /** bloom = a small flower head (or a leaf, a light), cheap enough for hundreds. */
  /** pebbles = low rounded stones of mixed sizes standing at `outline`, [x, y] points. */
  outline?: [number, number][]; hole?: [number, number][]; /** More than one (prismX and prismY). */ holes?: [number, number][][];
  /** tube = a pipe of radius r through these [x, y, z] points. */
  path?: [number, number, number][];
  /** Mirror glass, facing +y (1) or -y (-1): it reflects up close (src/mirror3d.ts). */
  mirror?: 1 | -1;
  /** Leans the part back by this many degrees (about plan x, top towards -y). */
  tilt?: number; rough?: number; metal?: number; skin?: Skin;
  /** Kitchen top: drawn in the sintered stone chosen for it (src/stones.ts). */ stone?: true;
  /** How much of its own colour shows whatever the light (0–1), so dark finishes don't go flat black in the shade. */
  glow?: number;
  /** See-through parts (glass shelves, clear drawers): 0–1. */
  opacity?: number;
  /** On a door: which one, the hinge it turns on (plan x, y like the part's) and how far it opens (degrees, clockwise from above). */
  door?: { id: string; x: number; y: number; swing: number;
    /** A drawer: slides this far (mm, plan x and y) instead of turning. */ slide?: [number, number];
    /** A drop-down door (oven): turns forward about an edge along plan x at this height, instead of about an upright one. */ tip?: number; /** The same, about an edge along plan y. */ tipY?: true;
    /** A curtain: stretches along plan x or y from the hinge to this many times its bunched width. */ draw?: { axis: "x" | "y"; by: number };
    /** The second panel of a folding door: its hinge (x, y) is carried round by the panel hung at this x, y, turning by this swing. */ on?: { x: number; y: number; swing: number };
    /** What to call it, when its piece has doors that differ. */ name?: string;
    /** An inside door, drawn open: it turns to shut. */ drawnOpen?: true;
    /** Doors with the same `shared` name open together, even on different pieces. */ shared?: string };
  /** On a cylZ: its top's width as a share of its bottom's. */ taper?: number;
  /** Turns from side to side about the piece's middle, this many degrees each way (a fan's head). */ osc?: number;
};
export type Piece = {
  key: string; room: string; label: string; w: number; d: number; h: number; parts: Part[];
  x: number; y: number; rot: number; approx?: boolean; product?: Product;
  /** From the furniture library (src/library.ts), standing in for `was` if it replaced a piece. */
  lib?: LibItem; was?: string;
  /** Its 3D model file (a GLB), shown over `parts` once loaded: a web address, or `img:` and the id of one we uploaded. */
  cad?: string;
  /** How far it's turned from the way the piece it replaced was drawn (degrees), for the routine's places. */ turn?: number;
  /** Where a model piece starts (and goes back to on Reset). */
  start?: Place3D;
  /** For the Layers list: what kind of thing it is, where it comes from and a line about it. */
  cat: Category; src?: Source; note?: string;
  /** Its underside, if it doesn't stand on the floor (mm). */
  z0?: number;
  /** The page of the exact product it's drawn from, when that isn't on the Buy list. */
  shop?: string;
  /** Part of the ROM setup (src/rom3d.ts), and which part. */
  rom?: RomGroup;
  /** Many tiny parts that never move: drawn as one mesh for each finish. */
  small?: boolean;
  /** Too small to need a label in the view. */
  quiet?: boolean;
  /** Doesn't stop you when walking (doors, shower screens). */
  passable?: boolean;
  /** Part of the ceiling: drawn only from inside the room, so it doesn't cover the view from above. */
  overhead?: boolean;
  /** A fan: blows out of its front, sweeping this many degrees each way. */
  wind?: { sweep: number };
  /** An aircon: cold air out of its front, spread this many degrees each way, felt this far (mm). */
  cool?: { spread: number; far: number };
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

/**
 * Exact products modelled from their photos, matched by model number. They stand at `start` until they're moved
 * or taken out, even while still being considered, so you can see how they'd look.
 */
const MODELLED: { match: RegExp; dims: Dims; parts: (dims: Dims) => Part[]; start: Place3D }[] = [
  // Against the kitchen's left wall, after the tall unit at the entrance: 5 cm behind it, 6 cm either side. Its front
  // stands 12 cm proud of the tall unit, which clears the right-hand door's hinge.
  { match: /RS90F65D3F/i, dims: RS90F, parts: rs90fParts, start: { room: "r_kitchen", x: 5060, y: 8215, rot: 270 } },
  // The service yard's bottom right corner, as on our marked-up plan: under the worktop, 5 cm behind it for the hoses.
  { match: /WD12BB944/i, dims: WD12BB, parts: wd12bbParts, start: { room: "r_service_yard", x: 9762, y: 9110, rot: 180 } },
];
export const modelled = (p: Product) => MODELLED.find((k) => k.match.test(`${p.name} ${p.model ?? ""}`));

/** Buy list items our marked-up plan gives a spot to. The sofa faces the TV, its eyes about 2.2 m from it. */
const PLANNED: { match: RegExp; start: Place3D }[] = [{ match: /HENDEL/i, start: { room: "r_living_dining", x: 2350, y: 3770, rot: 90 } }];
const plannedSpot = (p: Product) => PLANNED.find((k) => k.match.test(`${p.name} ${p.model ?? ""}`))?.start ?? modelled(p)?.start;
/** A saved spot, unless it's from before the marked-up plan and that gives the piece one of its own. */
const savedSpot = (at: Place3D | null | undefined, start?: Place3D) => (at && (!start || (at.plan ?? 1) >= PLAN_VERSION) ? at : undefined);

export const productDims = (p: Product): Dims | null => p.dims ?? parseSize(p.size, p) ?? modelled(p)?.dims ?? null;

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
        key: `m:${room}:${g.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, room, label: main.label, approx: true, cat: "Furniture", src: "plan",
        w: x1 - x0, d: y1 - y0, h: Math.max(...blocks.map((b) => b.z1)), x, y, rot: 0,
        parts: main.model === "woosa-king" ? woosaBedParts() : blocks.map((b) => ({ x0: b.x0 - x, x1: b.x1 - x, y0: b.y0 - y, y1: b.y1 - y, z0: b.z0 ?? 0, z1: b.z1, color: b.color })),
        start: { room, x, y, rot: 0 },
      });
    }
  }
  return out;
}
const MODEL = [...modelPieces(), ...FITOUT];

/** A product as a piece, at `place`. */
export function productPiece(p: Product, dims: Dims, place: Place3D): Piece {
  return {
    key: `p:${p.id}`, room: place.room, label: p.name + (p.brand ? ` · ${p.brand}` : ""), product: p,
    cat: p.kind === "Appliance" || p.kind === "Electronics" ? "Appliances" : p.kind === "Soft furnishing" ? "Curtains & rugs" : "Furniture", note: p.size,
    w: dims.w, d: dims.d, h: dims.h, x: place.x, y: place.y, rot: place.rot,
    parts: productParts(p, dims), ...(p.model3d ? { cad: `img:${p.model3d}` } : {}),
  };
}

const isSofa = (p: Product) => /sofa|couch|settee|loveseat/i.test(`${p.name} ${p.model ?? ""}`);
const about = (p: Product) => `${p.name} ${p.model ?? ""} ${p.specs ?? ""} ${p.colour ?? ""} ${p.notes ?? ""}`;

/** Fabric and wood colours from what the item says about itself. */
export function fabricColor(text: string) {
  const c: [RegExp, string][] = [
    [/cream|ivory|off.?white|boucl/i, "#e8dfcf"], [/\bwhite\b/i, "#efede8"], [/beige|oat|sand|linen/i, "#d6c6ab"],
    [/charcoal|dark grey|dark gray/i, "#55534f"], [/grey|gray/i, "#9a9893"], [/black/i, "#2f2d2b"], [/green|olive|sage/i, "#8a927a"],
    [/blue|navy/i, "#4c5d78"], [/brown|tan|cognac|leather/i, "#8a5a3a"], [/pink|blush|rose/i, "#d8b4a8"], [/terracotta|rust|orange/i, "#b56a45"],
  ];
  return c.find(([re]) => re.test(text))?.[1] ?? "#cfc3b0";
}
export const woodColor = (text: string) => (/walnut|dark wood/i.test(text) ? "#5b3a24" : /white oak|ash|light wood/i.test(text) ? "#c49a6c" : "#93623a");

/** The words in a note that change how a sofa is drawn (its fabric, wood, seats and arms), and nothing else. */
export const lookWords = (text?: string) => text?.match(/\d\s*-?\s*seat|bolster|roll(ed)?\s*arm|cylind|white oak|(light|dark) wood|wood|oak|walnut|teak|timber|ash|cream|ivory|off.?white|boucl|white|beige|oat|sand|linen|charcoal|dark gr[ea]y|gr[ea]y|black|green|olive|sage|blue|navy|brown|tan|cognac|leather|pink|blush|rose|terracotta|rust|orange/gi)?.join(", ");

/** The parts that draw a product: a shaped model for the kinds we know, a box for the rest. */
export function productParts(p: Product, dims: Dims): Part[] {
  const exact = modelled(p);
  if (exact) return exact.parts(dims);
  // Without a chosen shape, sofas keep the look their words give them.
  if (!p.shape3d && isSofa(p)) return sofaParts(dims, about(p));
  const look = p.shape3d ?? { ...shapeLook(guessKind(p.name), about(p)), color: productColor(p) };
  return shapeParts(look, dims, about(p));
}

/**
 * A sofa built to its size, back along -y and seat facing +y: upholstered base, seat cushion and back cushions
 * (one per seat), with bolster arms on wood side frames when it says so (rolled / bolster arms, wood base),
 * otherwise padded box arms on short legs.
 */
export function sofaParts({ w, d, h }: Dims, text: string, look?: { color: string; wood: string }): Part[] {
  const fabric = look?.color ?? fabricColor(text), wood = look?.wood ?? woodColor(text), out: Part[] = [];
  const W = w / 2, D = d / 2, add = (q: Part) => out.push({ rough: 0.95, ...q });
  const seats = Number(text.match(/(\d)\s*-?\s*seat/i)?.[1]) || Math.max(1, Math.min(4, Math.round(w / 700)));
  const bolsters = /bolster|roll(ed)?\s*arm|cylind/i.test(text);
  const woodFrame = /wood|oak|walnut|teak|timber/i.test(text);
  const seatTop = Math.min(460, h * 0.54), back = Math.min(200, d * 0.22);

  let inner: number, seatIn: number; // half the width between the arms, and of the seat cushion
  if (bolsters) {
    const r = Math.min(145, h * 0.17), frame = Math.min(130, w * 0.06), rail = seatTop - 60;
    inner = W - frame;
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -W : W - frame, x1 = x0 + frame;
      const sides = woodFrame ? { color: wood, rough: 0.6 } : { color: fabric };
      add({ x0, x1, y0: D - 130, y1: D, z0: 0, z1: rail, ...sides, shape: "round", r: 12 });   // front post
      add({ x0, x1, y0: -D, y1: -D + 130, z0: 0, z1: rail, ...sides, shape: "round", r: 12 }); // back post
      add({ x0, x1, y0: -D, y1: D, z0: rail - 110, z1: rail, ...sides, shape: "round", r: 12 }); // top rail
      const cx = s * (W - r - 20);
      add({ x0: cx - r, x1: cx + r, y0: -D + back - 40, y1: D - 10, z0: rail, z1: rail + 2 * r, color: fabric, shape: "cylY" });
    }
    seatIn = W - 2 * r - 25;
  } else {
    const arm = Math.min(200, w * 0.09), armTop = Math.min(h - 150, seatTop + 180);
    inner = seatIn = W - arm;
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -W : W - arm;
      add({ x0, x1: x0 + arm, y0: -D, y1: D, z0: 120, z1: armTop, color: fabric, shape: "round", r: 50 });
    }
    for (const [x, y] of [[-W + 60, -D + 60], [W - 60, -D + 60], [-W + 60, D - 60], [W - 60, D - 60]])
      add({ x0: x - 25, x1: x + 25, y0: y - 25, y1: y + 25, z0: 0, z1: 120, color: woodFrame ? wood : "#3b3632", rough: 0.6 });
  }

  // Base, the back it leans on and the seat cushion.
  const base0 = bolsters ? 140 : 120, cushion = Math.min(160, seatTop * 0.35);
  add({ x0: -inner, x1: inner, y0: -D, y1: D - 30, z0: base0, z1: seatTop - cushion, color: fabric, shape: "round", r: 30 });
  add({ x0: -inner, x1: inner, y0: -D, y1: -D + back, z0: seatTop - cushion, z1: Math.min(h - 120, seatTop + 220), color: fabric, shape: "round", r: 40 });
  add({ x0: -seatIn, x1: seatIn, y0: -D + back - 20, y1: D - 20, z0: seatTop - cushion, z1: seatTop, color: fabric, shape: "round", r: 45 });

  // Back cushions, one per seat, leaning back a little.
  const gap = 10, each = (2 * seatIn - gap * (seats - 1)) / seats, thick = Math.min(190, d * 0.2);
  // Leaning lowers (or lifts) their top a little: made up for, so the sofa is exactly h tall.
  const lean = (10 * Math.PI) / 180, bottom = seatTop - 10;
  let top = h;
  for (let k = 0; k < 6; k++) {
    const r = Math.min(90, each / 2, (top - bottom) / 2, thick / 2);
    top += h - ((top + bottom) / 2 + ((top - bottom) / 2 - r) * Math.cos(lean) + (thick / 2 - r) * Math.sin(lean) + r);
  }
  for (let i = 0; i < seats; i++) {
    const x0 = -seatIn + i * (each + gap);
    add({ x0, x1: x0 + each, y0: -D + back - 30, y1: -D + back - 30 + thick, z0: bottom, z1: top, color: fabric, shape: "round", r: 90, tilt: 10 });
  }
  return out;
}

/** Every piece in the flat: the ones standing, the model pieces taken out, and the
 *  Buy list items that can be placed (confirmed ones, and any with a 3D model) with their sizes.
 *  Comparing two looks (their ids), in the left one's colours with the right one's alongside. */
export function furnitureOf(home: Home, products: Product[], pair?: Pair | null) {
  const layout = home.layout3d ?? {}, theme = themeOf(pair ? pair.left : home.look3d), other = pair ? themeOf(pair.right) : undefined;
  const placed: Piece[] = [], removed: Piece[] = [];
  for (const m of MODEL) {
    const at = savedSpot(layout[m.key], m.start), item = libItem(at?.model);
    let piece: Piece = at && item ? { ...libPiece(m.key, item, at), was: m.label, turn: turnOf(m.key), start: m.start } : at ? { ...m, room: at.room, x: at.x, y: at.y, rot: at.rot } : m;
    // The gas water heater comes in the colour chosen for it.
    if (m.key === HEATER_KEY && !item) { const c = heaterColour(home.heater); piece = { ...piece, parts: heaterParts(c, m.z0!), shop: heaterPage(c) }; }
    // The coffee machine and water dispenser are the ones chosen, kept on the pantry counter whatever their size.
    const kind = item ? undefined : counterKind(m);
    if (kind) { piece = { ...piece, ...machinePiece(kind, chosen(kind, home)) }; Object.assign(piece, keepIn(piece, piece.x, piece.y)); }
    if (!item) piece = dress(piece, theme, other);
    (at?.hidden ? removed : placed).push(piece);
  }
  const confirmed = products.filter((p) => isConfirmed(p) || (p.status !== "dropped" && (p.shape3d || modelled(p)))).map((p) => {
    const dims = productDims(p), start = plannedSpot(p), place = savedSpot(layout[`p:${p.id}`], start) ?? start;
    const standing = dims && place && !place.hidden && ROOMS3D[place.room];
    const item = standing && libItem(place.model);
    if (standing) placed.push(item ? { ...libPiece(`p:${p.id}`, item, place), was: p.name } : productPiece(p, dims, place));
    return { product: p, dims, place: standing ? place : null };
  });
  for (const [key, at] of Object.entries(layout)) {
    const item = key.startsWith("l:") && at && !at.hidden && ROOMS3D[at.room] && libItem(at.model);
    if (item) placed.push(libPiece(key, item, at));
  }
  return { placed, removed, confirmed };
}

/** Something from the library, at `place`. Ones added to the flat (rather than in a piece's place) have keys starting "l:". */
function libPiece(key: string, i: LibItem, place: Place3D): Piece {
  return {
    key, room: place.room, label: libName(i).replace(/( ·|$)/, `${/^m:.*-(\d)$/.exec(key)?.[1]?.padStart(2, " ") ?? ""}$1`), lib: i, cad: libCad(i), cat: i.type === "rug" ? "Curtains & rugs" : "Furniture",
    w: i.w, d: i.d, h: i.h, x: place.x, y: place.y, rot: place.rot, parts: libParts(i),
  };
}

/** Pieces of the plan that stand for an item on the Buy list: the piece's label, and the item's name, brand and model. */
const ON_LIST: [RegExp, RegExp][] = [
  [/^Shark TurboBlade/, /TF200|turboblade/i], [/" TV$/, /^TV\b/i], [/^Built-in oven$/, /^oven\b/i], [/^Aircon: /, /^air-?con/i], [/water heater$/, /^water heater/i], [/^Wi-Fi router$/, /^wi-?fi router/i],
  [/^CCTV/, /^CCTV/i], [/^Dreame/, /dreame|robot/i], [/slatted gate$/, /\bgate\b/i], [/bath door$/, /^toilet door/i], [/^(Master smart|Common) toilet$/, /smart toilet(?! seat)|toilet bowl/i], [/^(Master|Common) vanity/, /^basin\b/i], [/king bed/i, /^bed\b(?! size)/i],
];
const plain = (t: string) => t.replace(/[:(].*$/, "").replace(/\s*\d+$/, "").trim().toLowerCase();
/** What to call a piece on the Buy list for it to be found: its label without its place, size or number. */
export const listName = (p: Piece) => p.label.replace(/[:(].*$/, "").replace(/\s+\d+$/, "").trim();
/** The Buy list item a piece stands for, if there is one: the one furthest along. */
export function itemOf(piece: Piece, products: Product[]): Product | undefined {
  if (piece.product) return piece.product;
  if (piece.lib) return undefined;
  const match = ON_LIST.find(([label]) => label.test(piece.label))?.[1];
  const order: Product["status"][] = ["delivered", "ordered", "decided", "considering"];
  return products.filter((p) => p.status !== "dropped" && (plain(p.name) === plain(piece.label) || match?.test(`${p.name} ${p.brand ?? ""} ${p.model ?? ""}`)))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))[0];
}

/** The room's box a piece stays inside (its clear width × depth). */
export const roomBox = (room: string) => roomSize(room);

/** Its footprint on the plan once turned. */
export const footprint = (p: Pick<Piece, "w" | "d" | "rot">) => (p.rot % 180 ? { w: p.d, d: p.w } : { w: p.w, d: p.d });

/** Keeps a piece's centre inside its room (snapped to 10 mm). */
export function clampPlace(room: string, x: number, y: number, size: { w: number; d: number }) {
  // The dining end runs past the living area's own box, as far as the pantry and the island.
  const dining = room === "r_living_dining" && y - size.d / 2 >= 5135 && x + size.w / 2 > 5650;
  const s = dining ? { x0: 5470, y0: 5135, x1: 8600, y1: 7090 } : roomBox(room), snap = (v: number) => Math.round(v / 10) * 10;
  const fit = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  return { x: snap(fit(x, s.x0 + size.w / 2, s.x1 - size.w / 2)), y: snap(fit(y, s.y0 + size.d / 2, s.y1 - size.d / 2)) };
}

/** The same, or on the pantry counter if that's where it lives. */
export const keepIn = (p: Pick<Piece, "key" | "lib" | "room" | "w" | "d" | "rot">, x: number, y: number) => (counterKind(p) ? onCounter(x, y, footprint(p)) : clampPlace(p.room, x, y, footprint(p)));

/** Gaps from a piece to the room's walls, as on the plan (mm). */
export function gaps(p: Pick<Piece, "room" | "x" | "y" | "w" | "d" | "rot">) {
  const s = roomBox(p.room), f = footprint(p);
  return { top: p.y - f.d / 2 - s.y0, bottom: s.y1 - (p.y + f.d / 2), left: p.x - f.w / 2 - s.x0, right: s.x1 - (p.x + f.w / 2) };
}
