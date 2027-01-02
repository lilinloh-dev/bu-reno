import type { Part, Piece } from "./furniture3d";
import { MONOGRAM } from "./monogram";
import type { Place3D } from "./types";

/**
 * Our ROM (solemnisation) at home, as a layer of its own over the 3D view: what we'd rent, buy or make for the day.
 * The aisle runs from the corridor, straight down the living room, to a backdrop that stands in front of the TV wall:
 * we walk in from the master bedroom, the windows light us from the side, and guests come in behind the last row.
 * Plan units (mm) as in src/furniture3d.ts; pieces are drawn with their front towards +y.
 */

export type RomGroup = "Ceremony" | "Seats" | "Flowers" | "Decorations" | "Welcome & food";
export const ROM_GROUPS: RomGroup[] = ["Ceremony", "Seats", "Flowers", "Decorations", "Welcome & food"];
/** What of our own layout stays on show: nothing but doors, what's built in, or all of it. */
export type RomBase = "none" | "fixed" | "all";
export type RomSetup = { on: boolean; base: RomBase; rows: number; flowers: string };

/** Flower colours: blooms, then leaves, and the candles and ribbon that go with them. */
export const FLOWERS: { id: string; name: string; blooms: string[]; accent: string }[] = [
  { id: "white", name: "White & green", blooms: ["#fbf8f0", "#f3ecdc", "#fffdf8", "#e9e2c9"], accent: "#f6efe0" },
  { id: "blush", name: "Blush & cream", blooms: ["#f0cfc4", "#fbf3e8", "#e2ab9f", "#f6ded4"], accent: "#ecc9bd" },
  { id: "red", name: "Red & gold", blooms: ["#b3262b", "#d2423d", "#f4dfc0", "#8f1a22"], accent: "#b3262b" },
];
const LEAVES = ["#7d9069", "#94a582", "#5f7650"];
export const ROWS = [2, 3, 4];
const DEFAULT: RomSetup = { on: false, base: "fixed", rows: 4, flowers: "white" };

export function readRom(): RomSetup {
  try {
    const s = { ...DEFAULT, ...(JSON.parse(localStorage.getItem("reno.3dRom") ?? "{}") as Partial<RomSetup>) };
    return { on: !!s.on, base: ["none", "fixed", "all"].includes(s.base) ? s.base : "fixed", rows: ROWS.includes(s.rows) ? s.rows : 4, flowers: FLOWERS.some((f) => f.id === s.flowers) ? s.flowers : "white" };
  } catch { return DEFAULT; }
}

// ── Where things go ──
const L = "r_living_dining";
/** The middle of the aisle (plan y), its width between the chairs, and the chairs' spacing. */
const MID = 4520, AISLE = 1000, SEAT = 450, FIRST_ROW = 2915, ROW = 800;
/** Chairs a side in each row: the far side of rows 2 to 4 is short, to leave the way in from the main door. */
const WINDOW_SIDE = 3, doorSide = (row: number) => (row ? 2 : 3);
export const seatsFor = (rows: number) => Array.from({ length: rows }, (_, r) => WINDOW_SIDE + doorSide(r)).reduce((a, b) => a + b, 0);
/** Clear widths to check on the day, mm: the aisle, between its candles, and from the main door past the last chairs to the wall. */
export const WIDTHS = { aisle: AISLE, wayIn: 6840 - (MID + AISLE / 2 + SEAT * doorSide(1)) };
/** Standing at the corridor end of the aisle, looking down it; and in the last row by the window. */
export const ROM_SPOTS = { aisle: { room: "r_corridor", x: 7300, y: MID, look: 270 }, front: { room: L, x: 2250, y: MID, look: 90 }, door: { room: "r_entrance", x: 3860, y: 8050, look: 0 } };
export type RomSpot = keyof typeof ROM_SPOTS;

// ── Parts ──
type More = Partial<Part>;
const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: More = {}): Part => ({ x0, x1, y0, y1, z0, z1, color, rough: 0.7, ...more });
const rod = (x: number, y: number, w: number, z0: number, z1: number, color: string, more: More = {}) => b(x - w / 2, x + w / 2, y - w / 2, y + w / 2, z0, z1, color, { shape: "cylZ", ...more });
const soft = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r: number, color: string, more: More = {}) => b(x0, x1, y0, y1, z0, z1, color, { shape: "round", r, rough: 0.95, ...more });
const bloom = (x: number, y: number, z: number, size: number, color: string, more: More = {}) => b(x - size / 2, x + size / 2, y - size / 2, y + size / 2, z - size / 2, z + size / 2, color, { shape: "bloom", rough: 0.9, ...more });
const moved = (parts: Part[], dx: number, dy: number, dz: number): Part[] => parts.map((p) => ({ ...p, x0: p.x0 + dx, x1: p.x1 + dx, y0: p.y0 + dy, y1: p.y1 + dy, z0: p.z0 + dz, z1: p.z1 + dz, ...(p.outline && { outline: p.outline.map(([x, z]): [number, number] => [x + dx, z + dz]) }), ...(p.holes && { holes: p.holes.map((h) => h.map(([x, z]): [number, number] => [x + dx, z + dz])) }) }));

const WOOD = "#c49a6c", GOLD = "#c9a45c", WHITE = "#f8f5ee", CLOTH = "#f3ecdf", SAGE = "#a9b39a", PAPER = "#fffdf8", DARK = "#4a4038", FLAME = "#ffd88a";
const gold = { metal: 0.6, rough: 0.35 };

/** The same scatter every time, so nothing jumps about when a switch is flicked. */
function dice(seed: number) {
  let s = seed;
  return (lo = 0, hi = 1) => { s = (s * 16807) % 2147483647; return lo + ((s % 10007) / 10007) * (hi - lo); };
}
type Palette = (typeof FLOWERS)[number];
/** A mound of flowers and leaves, rx × ry × rz about a point. */
function mound(f: Palette, seed: number, n: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, size = 95): Part[] {
  const r = dice(seed), out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const a = r(0, Math.PI * 2), t = r(0.05, 1), up = r(-0.5, 1), leaf = i % 3 === 0, k = Math.sqrt(t) * Math.cos(up * 0.9);
    out.push(bloom(x + rx * k * Math.cos(a), y + ry * k * Math.sin(a), z + rz * up, size * (leaf ? r(0.55, 0.85) : r(0.75, 1.25)), leaf ? LEAVES[i % LEAVES.length] : f.blooms[i % f.blooms.length]));
  }
  return out;
}
/** Our monogram, k of its full 720 mm width, its middle at height z, its back at depth y. */
const monogram = (k: number, y: number, z: number, color: string, more: More = {}): Part[] => MONOGRAM.map(({ outline, holes }) => {
  const at = (l: [number, number][]) => l.map(([u, v]): [number, number] => [u * k, z + v * k]), o = at(outline), us = o.map((q) => q[0]), vs = o.map((q) => q[1]);
  return b(Math.min(...us), Math.max(...us), y, y + 8, Math.min(...vs), Math.max(...vs), color, { shape: "prismY", outline: o, holes: holes?.map(at), ...gold, glow: 0.25, ...more });
});
const candle = (x: number, y: number, z = 0, h = 150): Part[] => [rod(x, y, 60, z, z + h * 0.6, "#fbf3e2", { glow: 0.25 }), bloom(x, y, z + h * 0.6 + 14, 24, FLAME, { glow: 1 }), rod(x, y, 90, z, z + h, "#eaf1f0", { opacity: 0.25, rough: 0.1 })];

/** A cross-back chair, 40 × 43 cm. */
function chair(): Part[] {
  const X = 200, Y = 215, out: Part[] = [];
  for (const s of [-1, 1]) {
    out.push(rod(s * (X - 16), Y - 20, 30, 0, 440, WOOD), rod(s * (X - 16), -Y + 16, 30, 0, 900, WOOD));
    out.push(b(s * (X - 16) - 9, s * (X - 16) + 9, -Y + 20, Y - 24, 190, 210, WOOD));
  }
  out.push(soft(-X, X, -Y + 4, Y, 425, 450, 10, WOOD, { rough: 0.6 }), soft(-X + 14, X - 14, -Y + 30, Y - 10, 450, 485, 15, CLOTH));
  out.push(soft(-X, X, -Y, -Y + 30, 860, 920, 14, WOOD, { rough: 0.6 }), b(-X + 20, X - 20, -Y + 9, -Y + 23, 560, 585, WOOD));
  for (const x of [-95, 0, 95]) out.push(rod(x, -Y + 16, 14, 585, 862, WOOD));
  out.push(b(-X + 20, X - 20, Y - 28, Y - 14, 250, 268, WOOD));
  return out;
}

function backdrop(): Part[] {
  const W = 3000, H = 2300, out: Part[] = [];
  for (const s of [-1, 1]) out.push(rod(s * (W / 2 - 20), -45, 38, 0, H, GOLD, gold), soft(s * (W / 2 - 20) - 190 * (s > 0 ? 1 : 0), s * (W / 2 - 20) + 190 * (s > 0 ? 0 : 1), -75, 75, 0, 12, 5, GOLD, gold));
  out.push(b(-W / 2, W / 2, -62, -28, H - 34, H, GOLD, { shape: "cylX", ...gold }));
  // Hung in folds from the pole to just off the floor.
  const n = 50, each = (W - 90) / n;
  for (let i = 0; i < n; i++) { const x = -W / 2 + 45 + each * (i + 0.5), deep = i % 2 ? 34 : 50; out.push(b(x - each * 0.62, x + each * 0.62, -45 - deep / 2, -45 + deep / 2, 15, H - 20, i % 2 ? "#eee5d5" : CLOTH, { shape: "cylZ", rough: 1 })); }
  return out;
}
function fairyLights(): Part[] {
  const out: Part[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) for (let i = 0; i < 12; i++) out.push(bloom(s * (1060 + k * 115), 0, 2200 - i * (150 + k * 12) - (k % 2) * 70, 17, FLAME, { glow: 1 }));
  return out;
}
/** A wooden hoop, 1.9 m across, on a weighted foot: flowers run up its left and over its top right. */
function moonGate(f: Palette): { hoop: Part[]; flowers: Part[] } {
  const R = 950, z = 1060, ring = (r: number) => Array.from({ length: 72 }, (_, i): [number, number] => [r * Math.cos((i * Math.PI) / 36), z + r * Math.sin((i * Math.PI) / 36)]);
  const hoop = [b(-R, R, 0, 40, z - R, z + R, WOOD, { shape: "prismY", outline: ring(R), hole: ring(R - 42), rough: 0.6 }), soft(-430, 430, -60, 130, 0, 36, 12, WOOD, { rough: 0.6 }), b(-120, 120, -5, 45, 30, 150, WOOD)];
  const r = dice(7), flowers: Part[] = [], along = (from: number, to: number, n: number, fat: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), a = ((from + (to - from) * t) * Math.PI) / 180, wide = fat * Math.sin(Math.PI * Math.min(0.95, 0.15 + t * 0.8)), q = R - 20 + r(-wide, wide), leaf = i % 3 === 0;
      flowers.push(bloom(q * Math.cos(a), 45 + r(0, 90), Math.max(60, z + q * Math.sin(a)), leaf ? r(55, 85) : r(70, 150), leaf ? LEAVES[i % 3] : f.blooms[i % f.blooms.length]));
    }
  };
  along(165, 262, 70, 150); along(20, 84, 42, 95);
  return { hoop, flowers };
}
function signingTable(f: Palette): Part[] {
  const X = 750, Y = 300, H = 750;
  return [
    soft(-X, X, -Y, Y, 4, H, 18, CLOTH), b(-260, 260, -Y - 3, Y + 3, 120, H + 3, SAGE, { rough: 1 }),
    // Two certificates, pens, the rings on their dish, and a low line of flowers on the guests' side.
    ...[-1, 1].flatMap((s) => [b(s * 330 - 105, s * 330 + 105, -210, 20, H + 1, H + 5, PAPER), b(s * 330 - 70, s * 330 + 70, -40, -37, H + 5, H + 6, DARK), b(s * 330 + 130, s * 330 + 139, -160, -20, H + 1, H + 10, GOLD, gold)]),
    rod(0, -130, 120, H + 3, H + 15, WHITE, { rough: 0.3 }), ...[-20, 20].map((x) => rod(x, -130, 24, H + 15, H + 20, GOLD, { ...gold, glow: 0.2 })),
    ...mound(f, 21, 34, 0, 190, H + 55, 430, 75, 55, 80),
    ...candle(-620, 180, H, 130), ...candle(620, 180, H, 130),
  ];
}
function aisleRunner(f: Palette, from: number, to: number): Part[] {
  const X = (to - from) / 2, r = dice(33), out = [b(-X, X, -400, 400, 0, 5, "#f6f1e6", { rough: 1 })];
  for (let i = 0; i < 90; i++) { const x = r(-X + 60, X - 60), s = i % 2 ? 1 : -1, y = s * (400 - r(0, 110)), q = r(22, 40); out.push(b(x - q / 2, x + q / 2, y - q / 2, y + q / 2, 5, 10, f.blooms[i % f.blooms.length], { shape: "cylZ", rough: 1 })); }
  return out;
}
const plinth = (f: Palette, seed: number): Part[] => [b(-160, 160, -160, 160, 0, 800, WHITE, { rough: 0.6 }), rod(0, 0, 190, 800, 930, "#e5dccb", { rough: 0.5, taper: 1.15 }), ...mound(f, seed, 62, 0, 0, 1110, 235, 235, 215, 110)];
/** A little bunch tied to a chair's back, with its ribbon. */
const posy = (f: Palette, seed: number): Part[] => [...mound(f, seed, 13, 0, 0, 800, 48, 42, 60, 52), b(-9, 9, -3, 3, 520, 760, f.accent, { rough: 0.9 })];

function welcomeTable(f: Palette): Part[] {
  const X = 500, Y = 175, H = 750;
  return [
    soft(-X, X, -Y, Y, 4, H, 14, CLOTH),
    // The guest book, open, with its pen; the ang bao box; favours; flowers.
    b(-160, -6, -60, 110, H + 1, H + 12, PAPER), b(6, 160, -60, 110, H + 1, H + 12, PAPER), b(-165, 165, -65, 115, H, H + 3, WOOD), b(175, 183, -30, 100, H + 1, H + 10, GOLD, gold),
    soft(-440, -230, -100, 90, H, H + 210, 8, f.id === "red" ? f.accent : WHITE, { rough: 0.5 }), b(-390, -280, -12, 2, H + 209, H + 212, DARK), ...moved(monogram(0.2, 90, 0, GOLD), -335, 0, H + 110),
    ...[0, 1, 2, 3, 4, 5].map((i) => soft(235 + (i % 3) * 72, 292 + (i % 3) * 72, 10 + Math.floor(i / 3) * 72, 67 + Math.floor(i / 3) * 72, H, H + 50, 6, i % 2 ? SAGE : f.accent)),
    ...mound(f, 51, 18, 340, -90, H + 120, 85, 60, 70, 70), rod(340, -90, 90, H, H + 90, "#e5dccb", { rough: 0.5 }),
  ];
}
/** The sign by the way in: a board on the wall with our monogram and a few lines. */
const sign = (f: Palette): Part[] => [
  b(-300, 300, 0, 18, 850, 1700, WOOD, { rough: 0.6 }), b(-280, 280, 18, 22, 870, 1680, PAPER), ...monogram(0.55, 22, 1420, DARK, { metal: 0, glow: 0 }),
  ...[[1190, 190], [1140, 130], [1040, 90], [1000, 120]].map(([z, w]) => b(-w, w, 22, 25, z, z + (z > 1100 ? 14 : 8), DARK)),
  ...mound(f, 61, 22, -245, 45, 1640, 120, 28, 95, 75), ...mound(f, 62, 14, 250, 42, 905, 85, 25, 60, 65),
];
/** Cake, drinks and kueh on a top `h` high, over about 1.3 × 0.6 m. */
function cakeTable(f: Palette, h: number): Part[] {
  const out: Part[] = [rod(0, 20, 320, h, h + 12, GOLD, gold), rod(0, 20, 60, h + 12, h + 70, GOLD, gold), rod(0, 20, 320, h + 70, h + 80, GOLD, gold), rod(0, 20, 260, h + 80, h + 210, "#fffaf0", { rough: 0.55 }), rod(0, 20, 180, h + 210, h + 330, "#fffaf0", { rough: 0.55 }), ...mound(f, 71, 14, 20, 20, h + 345, 60, 60, 28, 55), ...mound(f, 72, 9, -95, 105, h + 215, 42, 30, 26, 46)];
  for (const [x, c] of [[-560, "#e9b45c"], [-400, "#dfe8d6"]] as const) out.push(rod(x, -40, 130, h, h + 90, WOOD), rod(x, -40, 120, h + 92, h + 270, c, { opacity: 0.75, rough: 0.1 }), rod(x, -40, 150, h + 90, h + 310, "#e6efee", { opacity: 0.25, rough: 0.05 }), rod(x, -40, 156, h + 310, h + 325, WOOD));
  for (let i = 0; i < 8; i++) out.push(rod(-600 + (i % 4) * 75, 130 + Math.floor(i / 4) * 75, 58, h, h + 120, "#e6efee", { opacity: 0.35, rough: 0.05 }));
  for (const [x, y] of [[350, -60], [540, 110]]) {
    out.push(rod(x, y, 250, h, h + 10, WHITE, { rough: 0.3 }));
    for (let i = 0; i < 9; i++) { const q = i ? 80 : 0, a = (i * Math.PI) / 4; out.push(soft(x + q * Math.cos(a) - 22, x + q * Math.cos(a) + 22, y + q * Math.sin(a) - 22, y + q * Math.sin(a) + 22, h + 10, h + 42, 9, ["#d98a8a", "#9db87a", "#f0d9a8"][i % 3], { rough: 0.6 })); }
  }
  return out;
}

// ── The layer ──
function piece(id: string, rom: RomGroup, label: string, x: number, y: number, rot: number, parts: Part[], note?: string, more: Partial<Piece> = {}): Piece {
  const far = (lo: "x0" | "y0", hi: "x1" | "y1") => 2 * Math.max(...parts.map((p) => Math.max(Math.abs(p[lo]), Math.abs(p[hi]))));
  return { key: `rom:${id}`, room: L, label, cat: "ROM day", src: "guess", rom, small: true, w: Math.round(far("x0", "x1")), d: Math.round(far("y0", "y1")), h: Math.round(Math.max(...parts.map((p) => p.z1))), x, y, rot, parts, note, start: { room: L, x, y, rot }, ...more };
}

/** Rented or moved for the day; each can be shifted in Arrange (saved with the layout, under its "rom:" key). */
function setup(s: RomSetup, island: Piece | undefined): Piece[] {
  const f = FLOWERS.find((q) => q.id === s.flowers) ?? FLOWERS[0], gate = moonGate(f), out: Piece[] = [], lastRow = FIRST_ROW + ROW * (s.rows - 1);
  out.push(
    piece("backdrop", "Ceremony", "Linen backdrop on a stand", 470, MID, 270, backdrop(), "3.0 m wide × 2.3 m high, free-standing, so no drilling. Covers the 65\" TV"),
    piece("moon-gate", "Ceremony", "Wooden moon gate", 510, MID, 270, gate.hoop, "1.9 m across, on a weighted foot. Photos are taken in front of it"),
    piece("signing-table", "Ceremony", "Signing table", 1500, MID, 270, signingTable(f), "1.5 × 0.6 m, with the certificates, pens and rings. About 0.9 m in front of it for the vows"),
    ...[-1, 1].map((k, i) => piece(`couple-chair-${i + 1}`, "Ceremony", `Our chair ${i + 1}`, 920, MID + k * 290, 270, chair(), "Behind the table, facing the guests", { quiet: true })),
    piece("solemniser-chair", "Ceremony", "Solemniser's chair", 1500, MID - 1010, 0, chair(), "At the window end of the table"),
    piece("aisle-runner", "Ceremony", "Aisle runner with petals", (2150 + 7300) / 2, MID, 0, aisleRunner(f, 2150, 7300), "80 cm wide, from the corridor to the signing table. Tape it down", { passable: true }),
  );
  for (let r = 0; r < s.rows; r++) for (const side of [-1, 1]) for (let i = 0; i < (side < 0 ? WINDOW_SIDE : doorSide(r)); i++) {
    const witness = !r && !i, name = `Guest chair, row ${r + 1}${side < 0 ? " by the window" : " by the door"} ${i + 1}`;
    out.push(piece(`seat-${r + 1}-${side < 0 ? "w" : "d"}${i + 1}`, "Seats", witness ? `Witness ${side < 0 ? 1 : 2}` : name, FIRST_ROW + ROW * r, MID + side * (AISLE / 2 + SEAT * (i + 0.5)), 90, chair(), witness ? "On the aisle in the front row, a step from the table to sign" : undefined, { quiet: !witness }));
  }
  out.push(
    piece("gate-flowers", "Flowers", "Flowers on the moon gate", 510, MID, 270, gate.flowers),
    piece("plinth-window", "Flowers", "Flowers on a plinth (window side)", 560, 2740, 270, plinth(f, 81), undefined, { quiet: true }),
    piece("plinth-door", "Flowers", "Flowers on a plinth (door side)", 640, 6270, 270, plinth(f, 82), undefined, { quiet: true }),
    ...Array.from({ length: s.rows }, (_, r) => [-1, 1].map((k) => piece(`posy-${r + 1}-${k < 0 ? "w" : "d"}`, "Flowers", `Aisle posy, row ${r + 1}`, FIRST_ROW + ROW * r + 200, MID + k * (AISLE / 2 - 10), 0, posy(f, 90 + r * 2 + k), undefined, { quiet: true, passable: true }))).flat(),
    piece("fairy-lights", "Decorations", "Fairy lights on the backdrop", 470, MID, 270, fairyLights(), "Warm white, battery or plug-in", { quiet: true }),
    piece("monogram", "Decorations", "Our monogram in gold", 500, MID, 270, monogram(1, 0, 1180, GOLD), "The same logo as over the dry pantry, 72 × 53 cm, hung inside the moon gate"),
    piece("aisle-candles", "Decorations", "LED candles along the aisle", FIRST_ROW + (ROW * (s.rows - 1)) / 2, MID, 0,
      Array.from({ length: s.rows }, (_, r) => [-1, 1].flatMap((k) => candle(FIRST_ROW + ROW * r - 380 - (FIRST_ROW + lastRow) / 2, k * 450, 0, 170))).flat(), "LED, not flames: they stand by the gown's hem", { quiet: true, passable: true }),
    piece("welcome-sign", "Decorations", "Welcome sign", 4940, 6838, 180, sign(f), "60 × 85 cm, on the wall guests turn past. Removable hooks", { passable: true }),
    piece("welcome-table", "Welcome & food", "Welcome table: guest book, ang bao box, favours", 7240, 6900, 180, welcomeTable(f), "1.0 × 0.35 m, where the island stools stand"),
  );
  const at = island ?? { x: 7240, y: 7490, rot: 0 };
  out.push(piece("cake", "Welcome & food", island ? "Cake, drinks and kueh on the island" : "Cake, drinks and kueh on a rented table", at.x, at.y, at.rot,
    island ? cakeTable(f, island.h) : [soft(-750, 750, -400, 400, 4, 900, 18, CLOTH), ...cakeTable(f, 900)], undefined, { room: "r_kitchen", passable: !!island, z0: island?.h, start: { room: "r_kitchen", x: at.x, y: at.y, rot: at.rot } }));
  return out;
}

const COMMON = [L, "r_entrance", "r_corridor", "r_kitchen"];
const FAN = "m:r_living_dining:shark-turboblade-fan-living-room", ISLAND = /kitchen-island/;
/** What's loose in the rooms the guests use, so it's carried out for the day. */
const loose = (p: Piece) => COMMON.includes(p.room) && (p.cat === "Furniture" || !!p.lib || /\brug\b/i.test(p.label));

/**
 * The flat on the day: our layout as far as `base` shows it, with the ROM's own pieces. `away` is what's been left out.
 * `off` are the pieces switched off in Layers, so the cake doesn't stand on an island that isn't there.
 */
export function romDay(s: RomSetup, placed: Piece[], off: Set<string>, layout: Record<string, Place3D | null>) {
  const keep = (p: Piece) => s.base === "all" || (s.base === "none" ? p.cat === "Doors & screens" : !loose(p));
  // With the sofa out, the floor fan goes by the window, blowing down the rows.
  const ours = placed.filter(keep).map((p) => (s.base === "fixed" && p.key === FAN ? { ...p, x: 1130, y: 2690, rot: 270 } : p));
  const away = placed.filter((p) => !keep(p)), rom: Piece[] = [], removed: Piece[] = [];
  for (const p of setup(s, ours.find((q) => ISLAND.test(q.key) && !off.has(q.key)))) {
    const at = layout[p.key];
    (at?.hidden ? removed : rom).push(at ? { ...p, room: at.room, x: at.x, y: at.y, rot: at.rot } : p);
  }
  return { pieces: [...ours, ...rom], rom, removed, away };
}
