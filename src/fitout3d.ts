import { pebbleBed, shoeCurve } from "./landscape3d";
import { totoroParts } from "./totoro3d";
import { PIPES } from "./pipes3d";
import { MONOGRAM } from "./monogram";
import { COUNTER_KINDS } from "./counter3d";
import { HEATER_LABEL, HEATER_PAGE, heaterColour, heaterParts } from "./heater3d";
import type { Part, Piece } from "./furniture3d";
import { SHOWER_DROP } from "./model3d";
import { smartToiletParts } from "./toilet3d";

/**
 * The fit-out in the 3D view: what's drawn on our marked-up HDB plan (24 Dec 2026), piece by piece, so each can be
 * hidden, moved or taken out by itself.
 *
 * Plan units (mm), same origin as src/model3d.ts. Positions are scaled off the mark-up (1 px ≈ 20.6 mm) and then set
 * against the measured walls; sizes come from the mark-up's own numbers, the ID meeting on 23 Dec, or the usual size
 * of that kind of thing. `src` says which: "plan" = drawn on the mark-up, "meeting" = from the meeting or our notes,
 * "guess" = our own filler, to be decided.
 */

export const CATEGORIES = ["Carpentry", "Kitchen", "Appliances", "Furniture", "Curtains & rugs", "Landscaping", "Bathroom", "Pipes", "Aircon & fans", "Ceiling & lights", "Doors & screens", "Smart home", "ROM day"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Source = "plan" | "meeting" | "guess";
/** Where a placement saved before the mark-up stops counting for pieces the mark-up places (see furnitureOf). */
export const PLAN_VERSION = 2;

const OAK = "#b98d5f", OAK_DARK = "#8f6740", CREAM = "#e9e1d3", STONE = "#f2efea", BLACK = "#232224", STEEL = "#b9bcc0", WHITE = "#f5f4f1", GLASS = "#cfe3ee", FABRIC = "#d9cfbf", LINEN = "#e6dccb", WARM = "#ffe2ad";

type More = Partial<Part>;
type Info = { cat: Category; src: Source; note?: string; approx?: boolean; shop?: string; quiet?: boolean; passable?: boolean; overhead?: boolean; cool?: { spread: number; far: number } };

/** Kitchen tops, drawn in the sintered stone chosen for them. */
const SLAB: More = { rough: 0.3, stone: true };

/** A part by its extents: x0–x1 across the plan, y0–y1 down it, z0–z1 off the floor. */
const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: More = {}): Part => ({ x0, x1, y0, y1, z0, z1, color, ...more });
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A piece from parts in plan coordinates, centred on their footprint. */
function onPlan(room: string, label: string, info: Info, parts: Part[]): Piece {
  const x0 = Math.min(...parts.map((p) => p.x0)), x1 = Math.max(...parts.map((p) => p.x1));
  const y0 = Math.min(...parts.map((p) => p.y0)), y1 = Math.max(...parts.map((p) => p.y1));
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  return piece(room, label, info, x, y, 0, parts.map((p) => ({
    ...p, x0: p.x0 - x, x1: p.x1 - x, y0: p.y0 - y, y1: p.y1 - y,
    outline: p.shape === "prismZ" || p.shape === "pebbles" ? p.outline?.map(([a, c]): [number, number] => [a - x, c - y]) : p.outline,
    hole: p.shape === "prismZ" ? p.hole?.map(([a, c]): [number, number] => [a - x, c - y]) : p.hole,
    door: p.door && { ...p.door, x: p.door.x - x, y: p.door.y - y, on: p.door.on && { ...p.door.on, x: p.door.on.x - x, y: p.door.on.y - y } },
  })));
}
/** A piece from parts round its own centre (back along -y, front facing +y), standing at x, y and turned. */
function piece(room: string, label: string, info: Info, x: number, y: number, rot: number, parts: Part[]): Piece {
  const size = (a: "x0" | "y0", z: "x1" | "y1") => 2 * Math.max(...parts.map((p) => Math.max(Math.abs(p[a]), Math.abs(p[z]))));
  return {
    key: `m:${room}:${slug(label)}`, room, label, approx: true, w: Math.round(size("x0", "x1")), d: Math.round(size("y0", "y1")),
    h: Math.max(...parts.map((p) => p.z1)), z0: Math.min(...parts.map((p) => p.z0)), x, y, rot, parts, start: { room, x, y, rot }, ...info,
  };
}

/** An upright pane of reeded glass across the plan, its middle at y: half-round ribs about 24 wide on both faces, and the shade in the grooves between them. */
function reeded(x0: number, x1: number, y: number, z0: number, z1: number): Part[] {
  const n = Math.round((x1 - x0) / 24), STEPS = 8, CORE = 3, RIB = 8, wide = (x1 - x0) / n;
  const face = Array.from({ length: n * STEPS + 1 }, (_, i): [number, number] => [x0 + (wide * i) / STEPS, CORE + RIB * Math.sin(((i % STEPS) / STEPS) * Math.PI)]);
  const outline = [...face.map(([x, t]): [number, number] => [x, y - t]), ...[...face].reverse().map(([x, t]): [number, number] => [x, y + t])];
  return [
    b(x0, x1, y - CORE - RIB, y + CORE + RIB, z0, z1, "#dbe7e4", { shape: "prismZ", outline, opacity: 0.72, rough: 0.15 }),
    ...Array.from({ length: n - 1 }, (_, i) => b(x0 + wide * (i + 1) - 2, x0 + wide * (i + 1) + 2, y - 8, y + 8, z0, z1, "#8fa39e", { opacity: 0.6, rough: 0.3 })),
  ];
}

type Face = "up" | "down" | "left" | "right";
/** Which way a door on each side turns to open outwards, hinged at its low end (the other end is the opposite). */
const OUTWARDS: Record<Face, 1 | -1> = { down: 1, up: -1, right: -1, left: 1 };
type CabinetLook = {
  rows?: number; color?: string; body?: string;
  /** Glass doors, with lit shelves. */ glass?: boolean;
  /** Drawers instead of doors. */ drawers?: boolean;
  /** Fronts that tilt out from the top (shoe cabinets). */ tilt?: boolean;
  /** One tall pull-out for each column, with trays. */ pull?: boolean;
  /** No shelves inside (for a sink bowl or bin). */ empty?: boolean;
};
/**
 * Hollow cabinets filling a box, with a set-back plinth if they stand on the floor, and `cols` × `rows` handleless
 * fronts on one side. The fronts open when tapped: doors swing (in pairs) or tilt out, drawers and pull-outs slide.
 */
export function cabinet(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, face: Face, cols: number, o: CabinetLook = {}): Part[] {
  const { rows = 1, color = OAK, body = OAK_DARK } = o, T = 20, S = 18, GAP = 4, out: Part[] = [];
  const along = face === "up" || face === "down", l0 = along ? x0 : y0, l1 = along ? x1 : y1, D = along ? y1 - y0 : x1 - x0;
  // l runs along the front, p from the back (0) to the front (D).
  const put = (a: number, c: number, p0: number, p1: number, h0: number, h1: number, col: string, more: More = {}) => out.push(
    face === "down" ? b(a, c, y0 + p0, y0 + p1, h0, h1, col, more) : face === "up" ? b(a, c, y1 - p1, y1 - p0, h0, h1, col, more)
      : face === "right" ? b(x0 + p0, x0 + p1, a, c, h0, h1, col, more) : b(x1 - p1, x1 - p0, a, c, h0, h1, col, more));
  const base = z0 === 0 ? 90 : z0, L = (l1 - l0) / cols, H = (z1 - base) / rows;
  if (z0 === 0) put(l0, l1, 0, D - 50, 0, base, BLACK);
  put(l0, l1, 0, 8, base, z1, body);
  for (let i = 0; i <= cols; i++) { const l = Math.min(l1 - S, Math.max(l0, l0 + i * L - S / 2)); put(l, l + S, 8, D - T, base, z1, body); }
  put(l0 + S, l1 - S, 8, D - T, base, base + S, body); put(l0 + S, l1 - S, 8, D - T, z1 - S, z1, body);
  const slides = o.drawers || o.pull;
  if (!slides && !o.empty) {
    const n = Math.max(rows, Math.round((z1 - base) / 400));
    for (let i = 1; i < n; i++) {
      const z = base + ((z1 - base) * i) / n;
      put(l0 + S, l1 - S, 8, D - T - 10, z - 9, z + 9, body);
      if (o.glass) put(l0 + 30, l1 - 30, 30, D - 50, z - 13, z - 9, WARM, { glow: 1 });
    }
  }
  const front: More = o.glass ? { opacity: 0.35, rough: 0.1 } : { rough: 0.6 }, reach = Math.min(480, D - 60);
  for (let i = 0; i < cols; i++) for (let r = 0; r < rows; r++) {
    const a = l0 + i * L + GAP / 2, c = l0 + (i + 1) * L - GAP / 2, h0 = base + r * H + GAP / 2, h1 = base + (r + 1) * H - GAP / 2;
    const id = `${x0},${y0},${z0},${i},${r}`, at = along ? { x: 0, y: face === "down" ? y1 : y0 } : { x: face === "right" ? x1 : x0, y: 0 };
    if (slides) {
      const way: [number, number] = face === "down" ? [0, reach] : face === "up" ? [0, -reach] : face === "right" ? [reach, 0] : [-reach, 0];
      const door = { id, ...at, swing: 0, slide: way }, m = { rough: 0.7, door };
      put(a, c, D - T, D, h0, h1, color, { ...front, door });
      const trays = o.pull ? Math.max(2, Math.round((h1 - h0) / 380)) : 1;
      for (let t = 0; t < trays; t++) {
        const z = h0 + 22 + (t * (h1 - h0 - 40)) / trays, up = o.pull ? 70 : Math.min(160, (h1 - h0) * 0.6);
        put(a + 24, c - 24, 24, D - T, z, z + 10, "#e4d6bf", m); put(a + 24, c - 24, 24, 36, z + 10, z + up, "#e4d6bf", m);
        put(a + 24, a + 36, 36, D - T, z + 10, z + up, "#e4d6bf", m); put(c - 36, c - 24, 36, D - T, z + 10, z + up, "#e4d6bf", m);
      }
    } else if (o.tilt) {
      const lean = face === "down" || face === "left" ? 40 : -40;
      put(a, c, D - T, D, h0, h1, color, { ...front, door: { id, ...at, swing: lean, tip: h0, ...(along ? {} : { tipY: true as const }) } });
    } else {
      // In pairs, hinged on the outer sides.
      const low = i % 2 === 0, l = low ? a : c;
      put(a, c, D - T, D, h0, h1, color, { ...front, door: { id, ...(along ? { ...at, x: l } : { ...at, y: l }), swing: OUTWARDS[face] * (low ? 100 : -100) } });
    }
  }
  return out;
}
/** A hollow box open towards +y, or towards -y with `up`: an oven's or dishwasher's inside. */
const hollow = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t: number, color: string, more: More = {}, up = false): Part[] => {
  const [a, c] = up ? [y0, y1 - t] : [y0 + t, y1];
  return [
    up ? b(x0, x1, c, y1, z0, z1, color, more) : b(x0, x1, y0, a, z0, z1, color, more), b(x0, x0 + t, a, c, z0, z1, color, more), b(x1 - t, x1, a, c, z0, z1, color, more),
    b(x0 + t, x1 - t, a, c, z0, z0 + t, color, more), b(x0 + t, x1 - t, a, c, z1 - t, z1, color, more),
  ];
};
/** A wire rack: bars from front to back. */
const rack = (x0: number, x1: number, y0: number, y1: number, z: number, n = 9): Part[] => [
  b(x0, x1, y0, y0 + 6, z, z + 6, STEEL), b(x0, x1, y1 - 6, y1, z, z + 6, STEEL), ...Array.from({ length: n }, (_, i) => { const x = x0 + ((x1 - x0 - 5) * i) / (n - 1); return b(x, x + 5, y0, y1, z, z + 6, STEEL); }),
];

/** A worktop with a rectangle cut out of it (for a sink or hob). */
const topWith = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, h: [number, number, number, number], color = STONE): Part[] => { const more = color === STONE ? SLAB : { rough: 0.3 }; return [
  b(x0, h[0], y0, y1, z0, z1, color, more), b(h[1], x1, y0, y1, z0, z1, color, more),
  b(h[0], h[1], y0, h[2], z0, z1, color, more), b(h[0], h[1], h[3], y1, z0, z1, color, more),
]; };
/** A sink bowl under a cut-out, `deep` below z. */
const bowl = ([x0, x1, y0, y1]: [number, number, number, number], z: number, deep: number, color = STEEL): Part[] => {
  const m: More = color === STEEL ? { metal: 0.4, rough: 0.35 } : { rough: 0.25 }, t = 8;
  return [b(x0, x1, y0, y1, z - deep, z - deep + t, color, m), b(x0, x0 + t, y0, y1, z - deep, z, color, m), b(x1 - t, x1, y0, y1, z - deep, z, color, m), b(x0, x1, y0, y0 + t, z - deep, z, color, m), b(x0, x1, y1 - t, y1, z - deep, z, color, m)];
};
/** A swan-neck tap standing at x, y, its spout reaching towards dx, dy. */
const tap = (x: number, y: number, z: number, dx: number, dy: number, h = 300, color = BLACK): Part => {
  const path: [number, number, number][] = [[x, y, z], [x, y, z + h * 0.75], [x + dx * 0.4, y + dy * 0.4, z + h], [x + dx * 0.9, y + dy * 0.9, z + h * 0.85], [x + dx, y + dy, z + h * 0.62]];
  return b(Math.min(x, x + dx) - 11, Math.max(x, x + dx) + 11, Math.min(y, y + dy) - 11, Math.max(y, y + dy) + 11, z, z + h, color, { shape: "tube", r: 11, path, rough: 0.4 });
};

/** One side of a curtain, drawn open: soft folds bunched from `from` towards `to`, which it reaches when tapped. */
function drape(axis: "x" | "y", from: number, to: number, bunch: number, mid: number, z0: number, z1: number, color: string, name: string): Part[] {
  const w = Math.abs(to - from) * bunch, s = Math.sign(to - from), n = Math.max(6, Math.round(w / 45));
  const door = { id: `${from}`, shared: `curtain:${name}`, x: axis === "x" ? from : mid, y: axis === "x" ? mid : from, swing: 0, draw: { axis, by: 1 / bunch } };
  return Array.from({ length: n }, (_, i) => {
    const p = from + (s * w * i) / n, q = from + (s * w * Math.min(n, i + 1.25)) / n, a = Math.min(p, q), c = Math.max(p, q), k = 40 - (i % 2) * 10;
    return axis === "x" ? b(a, c, mid - k, mid + k, z0, z1, color, { shape: "cylZ", rough: 1, door }) : b(mid - k, mid + k, a, c, z0, z1, color, { shape: "cylZ", rough: 1, door });
  });
}
/** A pair of curtains on a track along x at y, bunched at each end; a tap draws them to the middle. */
const curtain = (x0: number, x1: number, y: number, z0: number, z1: number, color: string): Part[] => {
  const mid = (x0 + x1) / 2, name = `${x0},${y}`;
  return [b(x0, x1, y - 15, y + 15, z1, z1 + 25, WHITE), ...drape("x", x0, mid, 0.36, y, z0, z1, color, name), ...drape("x", x1, mid, 0.36, y, z0, z1, color, name)];
};

/** A wall aircon unit, 299 high and 215 deep (Samsung WindFree). */
const fcu = (w = 889, z = 2195): Part[] => [
  b(-w / 2, w / 2, -117, 98, z, z + 299, WHITE, { shape: "round", r: 40, rough: 0.5 }),
  b(-w / 2 + 55, w / 2 - 55, 42, 95, z - 2, z + 20, "#8d8f91"), b(w / 2 - 95, w / 2 - 65, 94, 100, z + 60, z + 68, "#78c28a", { glow: 0.8 }),
];
/** Samsung WindFree indoor units by size. How far their air is felt is an estimate. */
const AIRCON = {
  "9k": { w: 889, far: 5500 }, "12k": { w: 889, far: 6500 }, "18k": { w: 1055, far: 8000 },
};
const aircon = (size: keyof typeof AIRCON, on: "System 3" | "System 2", src: Source, note = "", z?: number): [Info, Part[]] => [
  { cat: "Aircon & fans", src, cool: { spread: 40, far: AIRCON[size].far }, note: `Suggested: Samsung WindFree ${size} BTU, on the ${on} compressor${note}` }, fcu(AIRCON[size].w, z),
];
/** Shark TurboBlade TF200SM, blade upright: 299 mm foot, 802 mm blade blowing from its front edge. */
const turboBlade = (): Part[] => {
  const osc = 45, BRASS = "#b3a08a", PEARL = "#f4f4f2";
  return [
    b(-149, 149, -149, 149, 0, 16, PEARL, { shape: "cylZ", rough: 0.35 }), b(-118, 118, -118, 118, 16, 70, PEARL, { shape: "cylZ", rough: 0.35, taper: 0.97 }), b(-115, 115, -115, 115, 70, 76, BRASS, { shape: "cylZ", metal: 0.4 }),
    b(-114, 114, -114, 114, 76, 330, PEARL, { shape: "cylZ", rough: 0.35, taper: 0.72 }), b(-46, 46, -46, 46, 330, 765, BRASS, { shape: "cylZ", metal: 0.45, rough: 0.35, osc }),
    b(-52, 52, -52, 52, 745, 830, PEARL, { shape: "cylZ", rough: 0.35, osc }), b(-40, 40, 0, 70, 745, 825, PEARL, { shape: "cylY", rough: 0.35, osc }),
    b(-34, 34, 50, 146, 326, 1128, PEARL, { shape: "round", r: 30, rough: 0.35, osc }), b(-35, 35, 49, 142, 724, 728, "#c9c9c6", { osc }),
    ...[[350, 700], [752, 1104]].flatMap(([z0, z1]) => [b(-22, -16, 142, 148, z0, z1, BRASS, { osc }), b(16, 22, 142, 148, z0, z1, BRASS, { osc }), b(-10, 10, 143, 147, z0, z1, "#4a4a4a", { osc })]),
  ];
};
/** A 16" (40 cm) caged fan hung in a ceiling corner, tilted down into the room. */
const cornerFan = (): Part[] => {
  const ring = (r: number, y: number): Part => b(-r, r, y - 4, y + 4, 2300 - r, 2300 + r, BLACK, { shape: "tube", r: 4, tilt: -25, path: Array.from({ length: 25 }, (_, i): [number, number, number] => { const a = (i / 24) * 2 * Math.PI; return [r * Math.cos(a), y, 2300 + r * Math.sin(a)]; }) });
  return [
    b(-55, 55, -190, -80, 2560, 2600, BLACK, { shape: "cylZ" }), b(-14, 14, -149, -121, 2330, 2560, BLACK, { shape: "cylZ" }), b(-60, 60, -170, -20, 2240, 2360, BLACK, { shape: "cylY", tilt: -25 }),
    ring(205, 20), ring(205, 70), ring(140, 85), ring(75, 92), ring(140, 5),
    ...[0, 60, 120].map((deg): Part => { const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), at = (l: number, w: number): [number, number] => [l * c - w * n, 2300 + l * n + w * c]; const outline = [at(-185, -28), at(-60, -16), at(60, -28), at(185, -16), at(185, 28), at(60, 16), at(-60, 28), at(-185, 16)], xs = outline.map((q) => q[0]), zs = outline.map((q) => q[1]); return b(Math.min(...xs), Math.max(...xs), 42 + deg / 60, 46 + deg / 60, Math.min(...zs), Math.max(...zs), "#8d8f91", { shape: "prismY", outline, tilt: -25 }); }),
    b(-32, 32, 40, 96, 2268, 2332, BLACK, { shape: "cylY", tilt: -25 }),
  ];
};

const chair = (): Part[] => [
  ...[[-200, -230], [165, -230], [-200, 180], [165, 180]].map(([x, y]) => b(x, x + 35, y, y + 35, 0, y < 0 ? 780 : 430, OAK, { rough: 0.6 })),
  b(-215, 215, -225, 225, 420, 465, FABRIC, { shape: "round", r: 20, rough: 0.95 }), b(-200, 200, -235, -205, 600, 790, OAK, { shape: "round", r: 12, rough: 0.6 }),
];
const deskChair = (): Part[] => [
  ...[0, 1].map((k) => (k ? b(-25, 25, -300, 300, 50, 80, BLACK) : b(-300, 300, -25, 25, 50, 80, BLACK))),
  b(-30, 30, -30, 30, 60, 430, BLACK, { shape: "cylZ" }), b(-250, 250, -230, 240, 430, 500, "#4b4b4d", { shape: "round", r: 30, rough: 0.95 }),
  b(-240, 240, -290, -240, 540, 1050, "#4b4b4d", { shape: "round", r: 24, rough: 0.95, tilt: 8 }),
  b(-320, -270, -150, 120, 660, 690, BLACK, { shape: "round", r: 12 }), b(270, 320, -150, 120, 660, 690, BLACK, { shape: "round", r: 12 }),
];
/** A standing desk with a monitor. */
const desk = (w = 1400, d = 700): Part[] => [
  b(-w / 2, w / 2, -d / 2, d / 2, 715, 740, OAK, { rough: 0.55 }),
  ...[-1, 1].flatMap((s) => [b(s * (w / 2 - 200) - 40, s * (w / 2 - 200) + 40, -30, 30, 30, 715, BLACK), b(s * (w / 2 - 200) - 35, s * (w / 2 - 200) + 35, -d / 2 + 30, d / 2 - 30, 0, 30, BLACK)]),
  b(-307, 307, -190, -165, 860, 1215, BLACK, { rough: 0.3 }), b(-25, 25, -210, -190, 740, 1050, BLACK), b(-110, 110, -270, -100, 740, 750, BLACK),
];
/** A floating vanity with a one-piece basin top, w × d. */
const vanity = (w: number, d: number): Part[] => {
  const hole: [number, number, number, number] = [-w / 2 + 110, w / 2 - 110, -d / 2 + 110, d / 2 - 50];
  return [
    ...cabinet(-w / 2, w / 2, -d / 2, d / 2 - 10, 450, 688, "down", 2, { empty: true }),
    // Hollow round the bowl.
    b(-w / 2, w / 2, d / 2 - 30, d / 2 - 10, 690, 800, OAK, { rough: 0.6 }), ...[-w / 2, w / 2 - 18].map((x) => b(x, x + 18, -d / 2, d / 2 - 30, 688, 800, OAK_DARK)),
    ...topWith(-w / 2, w / 2, -d / 2, d / 2, 800, 850, hole, WHITE), ...bowl(hole, 800, 110, WHITE), tap(0, -d / 2 + 60, 850, 0, 130, 200),
  ];
};
/** A round backlit mirror, back to the wall. */
const mirror = (r: number): Part[] => [b(-r - 12, r + 12, -20, -5, 1500 - r - 12, 1500 + r + 12, WARM, { shape: "cylY", glow: 1 }), b(-r, r, -5, 10, 1500 - r, 1500 + r, "#c9d6da", { shape: "cylY", mirror: 1, rough: 0.05, metal: 0.6 })];
/** Rain shower, hand shower and a mixer on a rail. */
const shower = (): Part[] => [
  b(-12, 12, -60, -36, 1000, 2150, BLACK, { shape: "cylZ" }), b(-10, 10, -60, 330, 2140, 2160, BLACK, { shape: "cylY" }), b(-125, 125, 180, 430, 2120, 2135, BLACK, { shape: "cylZ" }),
  b(-150, 150, -60, 0, 980, 1030, BLACK, { shape: "round", r: 14 }), b(60, 100, -50, 20, 1450, 1690, BLACK, { shape: "round", r: 18 }),
];
/** An instant water heater. */
const heater = (): Part[] => [b(-115, 115, -45, 45, 1250, 1620, WHITE, { shape: "round", r: 20, rough: 0.3 }), b(-22, 22, 42, 52, 1310, 1354, STEEL, { shape: "cylY" })];
const dispensers = (n: number): Part[] => Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * 90; return b(x - 36, x + 36, -45, 45, 1080, 1280, i % 2 ? "#3a393a" : BLACK, { shape: "round", r: 14, rough: 0.5 }); });
const trap = (z = 0): Part[] => [b(-75, 75, -75, 75, z, z + 6, STEEL, { metal: 0.4, rough: 0.4 }), ...[-40, -13, 14, 41].map((x) => b(x - 5, x + 5, -60, 60, z + 6, z + 8, BLACK))];
/** A 1.2 m tiled wall, 100 thick, along the left of a shower from x, with a niche n (plan y) in its shower side and fixed glass on top. */
const halfWall = (x: number, y0: number, y1: number, n: [number, number]): Part[] => {
  const TILE = "#d3d0c9", CAP = "#f0ece4", m: More = { rough: 0.5 }, N0 = 780, N1 = 1080, back = x + 25, side = x + 100;
  return [
    b(x, side, y0, y1, -SHOWER_DROP, N0, TILE, m), b(x, side, y0, y1, N1, 1180, TILE, m), b(x, side, y0, n[0], N0, N1, TILE, m), b(x, side, n[1], y1, N0, N1, TILE, m), b(x, back, n[0], n[1], N0, N1, "#bdb8ae", m),
    b(back, side + 2, n[0], n[1], N0, N0 + 12, CAP, m), b(x - 4, side + 4, y0 - 4, y1, 1180, 1200, CAP, m),
    b(x + 45, x + 55, y0, y1, 1200, 2060, GLASS, { opacity: 0.35, rough: 0.05 }), b(x + 40, x + 60, y0 - 4, y0 + 10, 1200, 2075, BLACK), b(x + 40, x + 60, y0, y1, 2060, 2075, BLACK), b(x + 40, x + 60, y0, y1, 1200, 1212, BLACK),
  ];
};
const halfNote = "1.2 m tiled wall with a niche on the shower side (about 300 high, 75 deep) and fixed glass on top, up to 2.06 m. The niche is in this new wall, so HDB's walls aren't hacked";
/** A switched 13 A point under a clear flip-up cover, its back to the wall at y = 0. */
const wetSocket = (): Part[] => [
  b(-80, 80, 0, 14, 545, 655, "#d7d8d8", { shape: "round", r: 6, rough: 0.4 }), b(-62, 62, 14, 20, 560, 640, WHITE), b(-8, 8, 20, 22, 618, 630, BLACK), ...[-14, 6].map((x) => b(x, x + 8, 20, 22, 592, 598, BLACK)), b(34, 50, 20, 25, 590, 612, "#eceae6"), b(38, 46, 20, 22, 620, 626, "#c0392b", { glow: 0.6 }),
  b(-74, 74, 14, 62, 551, 649, "#dfe9ee", { shape: "round", r: 8, opacity: 0.35, rough: 0.1 }), b(-80, 80, 0, 30, 655, 667, "#8d8f91"),
];
const windowFan = (): Part[] => [b(-150, 150, -40, 40, 1940, 2240, WHITE, { shape: "round", r: 12 }), b(-125, 125, 38, 46, 1965, 2215, "#6f7274", { shape: "cylY" }), ...[0, 1, 2].map((k) => b(-120, 120, 46, 50, 2015 + k * 70, 2025 + k * 70, WHITE))];
/** A row of clothes on hangers under a rail along x. */
const clothes = (x0: number, x1: number, y0: number, y1: number, top: number, drop: number): Part[] => {
  const cols = ["#d8cdbb", "#8b8f86", "#3f4650", "#b9a48a", "#f0ece3", "#6e5a49"], n = Math.floor((x1 - x0) / 62);
  return Array.from({ length: n }, (_, i) => b(x0 + i * 62, x0 + i * 62 + 34, y0, y1, top - drop + ((i * 37) % 90), top, cols[(i * 5) % 6], { shape: "round", r: 14, rough: 1 }));
};
/** The same, along y. */
const clothesDown = (x0: number, x1: number, y0: number, y1: number, top: number, drop: number): Part[] => clothes(y0, y1, x0, x1, top, drop).map((p) => ({ ...p, x0: p.y0, x1: p.y1, y0: p.x0, y1: p.x1 }));

/** An inside door drawn open at its hinge (hx, hy); tap it and it swings shut. `open` is the way the leaf points. */
const leaf = (hx: number, hy: number, w: number, open: Face, swing: number): Part[] => {
  const T = 40, d = { id: "leaf", x: hx, y: hy, swing, drawnOpen: true as const };
  const r: [number, number, number, number] = open === "up" ? [hx - T / 2, hx + T / 2, hy - w, hy] : open === "down" ? [hx - T / 2, hx + T / 2, hy, hy + w] : open === "right" ? [hx, hx + w, hy - T / 2, hy + T / 2] : [hx - w, hx, hy - T / 2, hy + T / 2];
  const far = open === "up" ? [hx, hy - w + 60] : open === "down" ? [hx, hy + w - 60] : open === "right" ? [hx + w - 60, hy] : [hx - w + 60, hy];
  return [b(...r, 10, 2080, "#a87c52", { rough: 0.6, door: d }), b(far[0] - 45, far[0] + 45, far[1] - 45, far[1] + 45, 990, 1010, BLACK, { shape: "round", r: 8, door: d })];
};

/**
 * HDB's folding bathroom door, as in the virtual tour, drawn folded open into the room; tap it and it unfolds shut.
 * Two equal panels fill the doorway x0–x1 in a wall whose room side is at y: one hangs on the frame at the `hinge` side,
 * the other folds back flat against it, with the lever by its free edge and a recessed pull by the fold.
 */
const bifold = (name: string, x0: number, x1: number, y: number, hinge: "left" | "right"): Part[] => {
  const FRAME = 50, T = 36, GAP = 8, w = (x1 - x0) / 2 - FRAME - 2, wood = "#b4926c";
  const s = hinge === "left" ? 1 : -1, hx = hinge === "left" ? x0 + FRAME : x1 - FRAME, swing = -90 * s;
  const first = { id: "hung", shared: `bifold:${name}`, x: hx, y, swing, drawnOpen: true as const };
  const second = { id: "folded", shared: first.shared, x: hx + s * (T + GAP / 2), y: y + w, swing: -swing, on: { x: hx, y, swing }, drawnOpen: true as const };
  /** A part from how far it is off the hinge side (a–c) and into the room (d–e). */
  const p = (a: number, c: number, d: number, e: number, z0: number, z1: number, color: string, more: More) => b(Math.min(hx + s * a, hx + s * c), Math.max(hx + s * a, hx + s * c), y + d, y + e, z0, z1, color, more);
  const back = T + GAP, face = back + T, steel = { metal: 0.4, rough: 0.35, door: second };
  return [
    p(0, T, 0, w, 15, 2075, wood, { rough: 0.6, door: first }), p(back, face, 0, w, 15, 2075, wood, { rough: 0.6, door: second }),
    ...[250, 1050, 1850].map((z) => p(T - 2, back + 2, w - 3, w + 5, z, z + 100, STEEL, { metal: 0.4, rough: 0.35, door: first })),
    p(face, face + 6, 45, 95, 960, 1060, STEEL, steel), p(face + 6, face + 45, 62, 78, 1002, 1018, STEEL, steel), p(face + 37, face + 47, 62, 190, 1000, 1020, STEEL, steel),
    p(face, face + 3, w - 85, w - 35, 940, 1060, STEEL, steel), p(face + 3, face + 4, w - 74, w - 46, 955, 1045, BLACK, { door: second }),
    p(back - 3, back, 45, 95, 940, 1060, STEEL, steel), p(back - 4, back - 3, 56, 84, 955, 1045, BLACK, { door: second }),
  ];
};

const TOP = 900, TH = 30; // worktop height and thickness
const L = "r_living_dining", K = "r_kitchen", Y = "r_service_yard", E = "r_entrance", M = "r_master_bedroom", MB = "r_master_bathroom", CB = "r_common_bathroom", B2 = "r_bedroom_2", B3 = "r_bedroom_3", C = "r_corridor", S = "r_household_shelter";

function build(): Piece[] {
  const out: Piece[] = [];
  const plan = (room: string, label: string, info: Info, parts: Part[]) => { out.push(onPlan(room, label, info, parts)); };
  const at = (room: string, label: string, info: Info, x: number, y: number, rot: number, parts: Part[]) => { out.push(piece(room, label, info, x, y, rot, parts)); };
  const acAt = (room: string, label: string, x: number, y: number, rot: number, [info, parts]: [Info, Part[]]) => at(room, label, info, x, y, rot, parts);

  // ── Living and dining ──────────────────────────────────────────────────────
  plan(L, "Window settee with storage", { cat: "Carpentry", src: "plan", note: "600 deep (from the meeting), wall to wall under the windows; the seat is 450 high, below the 550 sill" }, [
    ...cabinet(255, 5650, 1870, 2470, 0, 390, "down", 8, { drawers: true }), b(260, 5645, 1950, 2465, 390, 450, FABRIC, { shape: "round", r: 22, rough: 0.95 }),
    ...[700, 1500, 3000, 4200].map((x, i) => b(x, x + 420, 1955, 2075, 450, 810, i % 2 ? "#b9ab93" : LINEN, { shape: "round", r: 50, rough: 1, tilt: 10 })),
  ]);
  // One flat false wall along the whole TV side, window to corner (over the settee by the window), then carpentry along the shelter wall and round to the main door.
  plan(L, "TV false wall", { cat: "Carpentry", src: "plan", note: "100 thick, the whole wall from the window to the corner (4.97 m), up to the ceiling, limewashed, with the TV recessed flush and its cables hidden inside. Only about 45 deep behind the TV's opening, so check the TV and bracket fit; needs backing to hold the TV's weight" }, [
    b(255, 309, 2470, 6840, 0, 2600, "#bdb2a2", { rough: 1 }), b(255, 355, 1870, 2470, 450, 2600, "#bdb2a2", { rough: 1 }),
    ...([[2470, 3035, 0, 2600], [4505, 6840, 0, 2600], [3035, 4505, 0, 630], [3035, 4505, 1480, 2600]] as const).map(([y0, y1, z0, z1]) => b(309, 355, y0, y1, z0, z1, "#bdb2a2", { rough: 1 })),
  ]);
  plan(L, "65\" TV", { cat: "Appliances", src: "plan", note: "1449 × 830 mm, flush in the false wall; about 2.2 m from your eyes on the sofa" }, [
    b(314, 352, 3045, 4495, 640, 1470, BLACK, { rough: 0.3 }), b(352, 355, 3057, 4483, 655, 1460, "#1f2b33", { rough: 0.15, glow: 0.3 }),
  ]);
  plan(L, "Full-height storage by the shelter wall", { cat: "Carpentry", src: "plan", note: "300 deep" }, cabinet(355, 1950, 6540, 6840, 0, 2400, "up", 4, { color: CREAM }));
  plan(L, "Shoe bench niche", { cat: "Carpentry", src: "meeting", note: "On the shelter wall, facing the living room: 650 wide, 300 deep, with a drawer below and cupboards above" }, [
    ...cabinet(1950, 2600, 6540, 6840, 0, 420, "up", 1, { drawers: true }), b(1955, 2596, 6540, 6840, 420, 460, FABRIC, { rough: 0.95 }),
    b(1950, 2600, 6830, 6840, 460, 1500, OAK), ...cabinet(1950, 2600, 6540, 6840, 1500, 2400, "up", 2, { color: CREAM }),
  ]);
  plan(L, "Dining table (0.9 × 2.0 m)", { cat: "Furniture", src: "plan", note: "8 chairs plus one on the settee; 800 mm from the wall as marked" }, [
    b(3950, 4850, 2550, 4550, 710, 750, OAK, { shape: "round", r: 18, rough: 0.5 }), ...[3010, 4030].map((y) => b(4260, 4540, y, y + 60, 0, 710, OAK, { rough: 0.6 })), b(4370, 4430, 3070, 4030, 300, 360, OAK, { rough: 0.6 }),
  ]);
  [2815, 3305, 3795, 4285].forEach((y, i) => {
    at(L, `Dining chair ${i + 1}`, { cat: "Furniture", src: "plan", quiet: true }, 3930, y, 270, chair());
    at(L, `Dining chair ${i + 5}`, { cat: "Furniture", src: "plan", quiet: true }, 4870, y, 90, chair());
  });
  at(L, "Coffee table", { cat: "Furniture", src: "guess", quiet: true }, 1230, 3770, 0, [b(-300, 300, -300, 300, 340, 375, OAK, { shape: "cylZ", rough: 0.5 }), b(-150, 150, -150, 150, 0, 340, OAK_DARK, { shape: "cylZ" })]);
  at(L, "Jute rug", { cat: "Curtains & rugs", src: "meeting", quiet: true }, 1500, 3770, 0, [b(-850, 850, -1250, 1250, 0, 10, "#c2a57a", { skin: "weave", rough: 1 })]);
  plan(L, "Living room curtains", { cat: "Curtains & rugs", src: "guess", quiet: true }, [...curtain(420, 2060, 1920, 460, 2400, LINEN), ...curtain(2540, 4420, 1920, 460, 2400, LINEN)]);
  const shark = { cat: "Aircon & fans" as const, src: "plan" as const, wind: { sweep: 45 }, note: "TF200SM, 299 mm foot, 802 mm blade, sweeping 90°; 1.5 m cord" };
  at(L, "Shark TurboBlade fan: living room", shark, 2650, 5450, 185, turboBlade());
  at(M, "Shark TurboBlade fan: master bedroom", shark, 11880, 3620, 225, turboBlade());
  acAt(L, "Aircon: dining wall", 5533, 3180, 90, aircon("18k", "System 3", "plan", "; hung 80 below the cove ceiling for air", 2110));
  acAt(C, "Aircon: corridor wall", 6250, 4102, 0, aircon("12k", "System 3", "plan"));
  plan(C, "Aircon trunking (route is a guess)", { cat: "Aircon & fans", src: "guess", quiet: true, note: "The aircon vendor decides the real route" }, [b(5650, 10200, 3985, 4085, 2500, 2600, WHITE), b(5550, 5650, 2700, 4085, 2500, 2600, WHITE)]);
  at(L, "Dining pendant", { cat: "Ceiling & lights", src: "guess", quiet: true }, 4400, 3550, 0, [b(-6, 6, -6, 6, 1800, 2600, BLACK, { shape: "cylZ" }), b(-230, 230, -230, 230, 1560, 1800, LINEN, { shape: "round", r: 110, glow: 0.5 })]);
  // Cove ceiling over the living and dining area: a border dropped 110 with a pocket for the curtains, and a lip round its middle
  // that hides a light strip shining up. The board is drawn only from inside the room, so it never covers the view from above.
  const ring = (o: number, z0: number, z1: number, color: string, wide: number, more: More = {}): Part => {
    const box = (d: number): [number, number][] => [[COVE.x0 - d, COVE.y0 - d], [COVE.x1 + d, COVE.y0 - d], [COVE.x1 + d, COVE.y1 + d], [COVE.x0 - d, COVE.y1 + d]];
    return b(COVE.x0 - o - wide, COVE.x1 + o + wide, COVE.y0 - o - wide, COVE.y1 + o + wide, z0, z1, color, { shape: "prismZ", outline: box(o + wide), hole: box(o), ...more });
  };
  const COVE = { x0: 805, x1: 5200, y0: 2470, y1: 6090 }, BOARD = "#fbfaf7", DROP = 2490, board: More = { rough: 0.95, glow: 0.35 };
  plan(L, "Living cove ceiling", { cat: "Ceiling & lights", src: "guess", quiet: true, passable: true, overhead: true, note: "False ceiling border, 110 lower than the rest (2.49 m under it), about 450 wide, with a gap by the window for the curtains. It hides the aircon trunking. Sizes are a guess: check the height with your ID" }, [
    b(355, 5650, 2020, 6840, DROP, 2598, BOARD, { ...board, shape: "prismZ", outline: [[355, 2020], [5650, 2020], [5650, 6840], [355, 6840]], hole: [[COVE.x0 - 130, COVE.y0 - 130], [COVE.x1 + 130, COVE.y0 - 130], [COVE.x1 + 130, COVE.y1 + 130], [COVE.x0 - 130, COVE.y1 + 130]] }),
    ring(0, DROP, DROP + 12, BOARD, 130, board), ring(0, DROP + 12, DROP + 50, BOARD, 12, board), ring(12, 2590, 2597, WARM, 118, { glow: 1 }),
    // The glow on the ceiling, fading towards the middle.
    ...Array.from({ length: 8 }, (_, i) => ring(-60 * (i + 1), 2594, 2597, WARM, 60, { glow: 1, opacity: 0.8 * (1 - i / 8) ** 1.6 })),
  ]);
  plan(L, "Living cove light strip", { cat: "Ceiling & lights", src: "guess", quiet: true, passable: true, note: "Warm white LED strip hidden behind the cove's lip, shining up; on its own switch or a dimmer" }, [ring(40, DROP + 14, DROP + 24, WARM, 14, { glow: 1 })]);
  plan(L, "Living downlights", { cat: "Ceiling & lights", src: "guess", quiet: true, note: "Recessed in the cove's border: 4 by the window, 4 by the entrance side, 2 washing the TV wall and 1 by the corridor" }, ([[1300, 2245], [2500, 2245], [3700, 2245], [4900, 2245], [1300, 6320], [2500, 6320], [3700, 6320], [4900, 6320], [580, 2750], [580, 4900], [5425, 5000]] as const).flatMap(([x, y]) => [
    b(x - 48, x + 48, y - 48, y + 48, DROP - 4, DROP, WHITE, { shape: "cylZ" }), b(x - 36, x + 36, y - 36, y + 36, DROP - 6, DROP, WARM, { shape: "cylZ", glow: 1 }),
  ]));
  plan(C, "Corridor downlights", { cat: "Ceiling & lights", src: "guess", quiet: true }, [7200, 8600, 9900].map((x) => b(x - 45, x + 45, 4515, 4605, 2592, 2600, WARM, { shape: "cylZ", glow: 1 })));
  at(L, "CCTV facing the main door", { cat: "Smart home", src: "meeting", quiet: true }, 415, 2080, 315, [b(-35, 35, -45, 45, 2290, 2360, WHITE, { shape: "round", r: 20 }), b(-16, 16, 40, 50, 2309, 2341, BLACK, { shape: "cylY" }), b(-10, 10, -45, -20, 2360, 2400, WHITE)]);

  // ── Entrance and shelter ───────────────────────────────────────────────────
  // As marked on a 3D view: its living room end sweeps back in a curve to the corner of the wall.
  const sweep = (front: number): [number, number][] => [[4405, 7010], ...shoeCurve(front), [4405, 6840]];
  plan(E, "Shoe cabinet (living end)", { cat: "Carpentry", src: "plan", note: "230 deep tilt-out, so the main door clears it; 500 of fronts, then a closed end curving back to the wall" }, [
    ...cabinet(4175, 4405, 7010, 7510, 0, 2400, "left", 1, { rows: 4, tilt: true, color: CREAM }),
    b(4175, 4405, 6840, 7010, 90, 2400, CREAM, { shape: "prismZ", outline: sweep(4175), rough: 0.6 }), b(4225, 4405, 6840, 7010, 0, 90, BLACK, { shape: "prismZ", outline: sweep(4225) }),
  ]);
  plan(E, "Shoe cabinet (door end)", { cat: "Carpentry", src: "guess", note: "230 deep tilt-out, 915 high, under HDB's DB cupboard; the wall juts out between it and the living end. HDB has a panel here too: check what's behind it at key collection before building over it" }, cabinet(4175, 4405, 7625, 8320, 0, 915, "left", 1, { rows: 2, tilt: true, color: CREAM }));
  // On the right as you come in. Its panels (one wide, one narrow by the door) and heights are scaled off HDB's virtual tour photo.
  const dbWide = { id: "wide", x: 4175, y: 7627, swing: 100 }, dbSlim = { id: "slim", x: 4175, y: 8318, swing: -100 };
  plan(E, "DB box cupboard", { cat: "Doors & screens", src: "guess", note: "HDB's own cupboard on the right as you come in, for the DB box, with the router inside. Sizes are scaled off HDB's tour photo and the inside is a guess: measure it. Opens with the main door shut. Keep the breakers easy to reach" }, [
    ...[7625, 8302].map((y) => b(4195, 4397, y, y + 18, 920, 2200, WHITE)), ...[920, 1482, 2182].map((z) => b(4195, 4397, 7643, 8302, z, z + 18, WHITE)), b(4397, 4405, 7625, 8320, 920, 2200, WHITE), b(4175, 4405, 7625, 8320, 2200, 2400, CREAM, { rough: 0.6 }),
    b(4175, 4193, 7627, 8105, 922, 2198, CREAM, { rough: 0.6, door: dbWide }), b(4175, 4193, 8109, 8318, 922, 2198, CREAM, { rough: 0.6, door: dbSlim }),
    b(4325, 4397, 7690, 8060, 1760, 2040, "#e3e4e4", { shape: "round", r: 10 }), b(4321, 4325, 7720, 8030, 1850, 1950, "#55565a"), ...Array.from({ length: 10 }, (_, i) => b(4313, 4321, 7728 + i * 30, 7750 + i * 30, 1870, 1925, BLACK)),
    b(4365, 4397, 7690, 7800, 1230, 1380, WHITE, { shape: "round", r: 8 }), b(4388, 4397, 7900, 8046, 1260, 1346, "#e3e4e4"),
  ]);
  plan(E, "Wi-Fi router", { cat: "Smart home", src: "plan", quiet: true, note: "On a shelf in the DB box cupboard, right of the main door as you come in. It needs a power point and the fibre point inside, and gaps for air. A closed cupboard weakens Wi-Fi, so plan a mesh unit or wired access point for the bedrooms" }, [
    b(4225, 4345, 7770, 7950, 1500, 1535, WHITE, { shape: "round", r: 12 }), ...[7780, 7932].map((y) => b(4339, 4345, y, y + 8, 1535, 1680, BLACK)), ...[7800, 7815, 7830].map((y) => b(4223, 4225, y, y + 5, 1515, 1520, "#8fd0e0", { glow: 1 })),
  ]);
  // The reeded glass window in the screen wall: across, sill and head.
  const G0 = 2950, G1 = 3420, SILL = 1000, HEAD = 2200;
  // The wall marked on our plan: on from the living room carpentry, so the front door doesn't look straight at the window, with a seat behind it.
  plan(E, "Entrance screen wall", { cat: "Carpentry", src: "plan", note: "940 long, 75 thick, up to the ceiling, in line with the living room carpentry. Leaves 635 between the seat and the shoe cabinet: check the fridge and sofa can still get in. Reeded glass window over the seat, 470 × 1200 from 1000 up (size is a guess): daylight but no clear view in. Ask for tempered or laminated glass" }, [
    ...[[2600, G0, 0, 2600], [G1, 3502, 0, 2600], [G0, G1, 0, SILL], [G0, G1, HEAD, 2600]].map(([x0, x1, z0, z1]) => b(x0, x1, 6540, 6615, z0, z1, "#e6dfd3", { rough: 0.9 })),
    ...[[G0, G0 + 15, SILL, HEAD], [G1 - 15, G1, SILL, HEAD], [G0 + 15, G1 - 15, SILL, SILL + 15], [G0 + 15, G1 - 15, HEAD - 15, HEAD]].map(([x0, x1, z0, z1]) => b(x0, x1, 6534, 6621, z0, z1, BLACK, { rough: 0.35 })),
    ...reeded(G0 + 15, G1 - 15, 6577, SILL + 15, HEAD - 15), b(3465, 3540, 6540, 6615, 0, 2600, "#e6dfd3", { shape: "cylZ", rough: 0.9 }),
  ]);
  const seat = (x1: number, y1: number, z0: number, z1: number, color: string, more: More = {}): Part => ({
    ...b(2870, x1, 6615, y1, z0, z1, color, { rough: 0.6, ...more }), shape: "prismZ",
    outline: [[2870, y1], [2870, 6615], [x1, 6615], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * (Math.PI / 2); return [x1 - 80 + 80 * Math.cos(a), y1 - 80 + 80 * Math.sin(a)]; })],
  });
  plan(E, "Entrance seat", { cat: "Carpentry", src: "plan", note: "670 wide, 370 deep, 460 high, facing the door. Open below, so the pebbles run under it and shoes tuck in" }, [
    seat(3540, 6985, 370, 420, OAK), seat(3534, 6979, 420, 460, FABRIC, { rough: 0.95 }), b(2880, 3500, 6615, 6640, 520, 900, FABRIC, { shape: "round", r: 12, rough: 0.95 }), b(2880, 3440, 6950, 6960, 364, 370, WARM, { glow: 1 }),
  ]);
  plan(E, "Shoe cupboard beside the shelter door", { cat: "Carpentry", src: "plan", note: "270 deep, clear of the main door: a pull-out beside the seat and a cupboard over it" }, [
    b(2600, 2870, 6615, 6985, 0, 480, CREAM, { rough: 0.6 }), ...cabinet(2600, 2870, 6615, 6985, 480, 2400, "right", 1, { color: CREAM }), ...cabinet(2600, 2870, 6985, 7166, 0, 2400, "right", 1, { pull: true, color: CREAM }),
  ]);
  // Hinged in line with its own front but turning by the same angle as the steel door, so the two never touch (past 90° the handle would).
  const hs = { id: "shelter", shared: "shelter", x: 2600, y: 7228, swing: -90 }, cover = { ...hs, id: "cover", x: 2870, y: 7170 };
  plan(E, "Carpentry over the shelter door", { cat: "Carpentry", src: "plan", passable: true, note: "One 1020 wide leaf linked to the steel door: tap either and both open together. Hollow, no shelves; slats above for air. Must be removable, with nothing drilled into the steel door; check the link with HDB and SCDF" }, [
    b(2850, 2870, 7170, 8190, 20, 2150, CREAM, { rough: 0.6, door: cover }), b(2870, 2888, 8130, 8150, 900, 1200, OAK_DARK, { door: cover }),
    b(2600, 2870, 8192, 8318, 0, 2400, CREAM, { rough: 0.6 }), b(2600, 2870, 7166, 8192, 2385, 2400, OAK_DARK), ...Array.from({ length: 6 }, (_, i) => b(2850, 2868, 7170, 8190, 2165 + i * 37, 2183 + i * 37, CREAM, { rough: 0.6 })),
  ]);
  plan(S, "Shelter door", { cat: "Doors & screens", src: "plan", passable: true, quiet: true, note: "HDB's own steel door, opening outwards together with the carpentry over it; tap to open" }, [b(2560, 2600, 7238, 8121, 20, 2080, "#cfd1cf", { rough: 0.5, door: hs }), b(2600, 2625, 8020, 8050, 950, 1150, STEEL, { door: hs })]);
  plan(S, "Storage inside the shelter door", { cat: "Carpentry", src: "plan", passable: true, note: "120 deep, on the side facing into the shelter; magnetic, so no drilling, with the notice, bolts and seal left clear" }, [350, 750, 1150, 1550].flatMap((z) => [
    b(2436, 2556, 7340, 7950, z, z + 12, OAK, { door: hs }), b(2436, 2448, 7340, 7950, z + 12, z + 80, OAK, { door: hs }), ...[7365, 7520, 7675, 7825].map((y, i) => b(2456, 2548, y, y + 100, z + 12, z + 130 + ((i * 41 + z) % 90), ["#d8cdbb", "#8b8f86", "#a65f3f", "#f0ece3"][(i + z) % 4], { door: hs })),
  ]));
  plan(S, "Shelter storage racks", { cat: "Carpentry", src: "guess", note: "Free-standing: nothing drilled into shelter walls" }, [100, 700, 1300, 1900].flatMap((z) => [b(300, 1900, 7100, 7550, z, z + 25, STEEL), ...(z < 1900 ? [360, 860, 1360].map((x, i) => b(x, x + 420, 7140, 7520, z + 25, z + 330 + i * 30, ["#c9a77c", "#e6e6e3", "#8f9aa0"][(i + z / 100) % 3])) : [])]).concat([[300, 7100], [1865, 7100], [300, 7515], [1865, 7515]].map(([x, y]) => b(x, x + 35, y, y + 35, 0, 1925, "#7d8083"))));
  plan(E, "Pebble landscaping with stepping stones", { cat: "Landscaping", src: "plan", passable: true, note: "About 1.3 × 1.8 m, widening round the shoe cabinet's curved end. Pebbles set in clear resin, no more than 14 mm high, because the main door and the shelter door swing over them: measure the gap under both first. The shelter door must still open fully" }, pebbleBed());
  // In front of the seat's left end, just clear of the shelter door when it opens.
  at(E, "Totoro", { cat: "Landscaping", src: "guess", passable: true, note: "Garden figure, 23 × 33 cm, on the pebbles by the seat, just clear of the shelter door. Loose, so shift it to use the pull-out behind" }, 3000, 7045, 0, totoroParts(8));
  // As in the virtual tour: a wide leaf hinged on the shoe cabinets' side and a narrow one on the shelter's, flush with the inside of the wall.
  const mainLeaf = { id: "main", x: 4107, y: 8330, swing: 90 }, sideLeaf = { id: "side", name: "Main door's side leaf", x: 2929, y: 8330, swing: -90 }, ply = "#8a5a33";
  plan(E, "Main door", { cat: "Doors & screens", src: "guess", passable: true, quiet: true, note: "A wide leaf and a narrow side leaf, both opening inwards, as in HDB's virtual tour. The split between them (890 and 285) is by eye: measure it" }, [
    b(3217, 4107, 8330, 8375, 20, 2100, ply, { rough: 0.6, door: mainLeaf }), b(3262, 3302, 8290, 8330, 960, 1180, BLACK, { rough: 0.4, door: mainLeaf }),
    b(2929, 3214, 8330, 8375, 20, 2100, ply, { rough: 0.6, door: sideLeaf }),
  ]);
  const gate = { id: "gate", x: 2905, y: 8735, swing: 90 };
  plan(E, "Charcoal slatted gate", { cat: "Doors & screens", src: "meeting", passable: true, quiet: true }, [
    b(2880, 4156, 8715, 8755, 2070, 2110, "#4a4744", { door: gate }), b(2880, 4156, 8715, 8755, 20, 60, "#4a4744", { door: gate }), ...Array.from({ length: 21 }, (_, i) => b(2880 + i * 61.8, 2920 + i * 61.8, 8720, 8750, 60, 2070, "#4a4744", { door: gate })), b(4070, 4140, 8755, 8790, 950, 1250, BLACK, { door: gate }),
  ]);

  // ── Kitchen ────────────────────────────────────────────────────────────────
  // Drawn facing down the plan, x along its front from the middle and y out from the wall, then turned to face the kitchen.
  const inTall = (label: string, info: Info, parts: Part[]) => {
    const p = onPlan(K, label, info, parts), spot = { x: 4647 + p.y, y: 7397 - p.x, rot: 270 };
    out.push({ ...p, ...spot, start: { room: K, ...spot } });
  };
  // From the bottom: a drawer, the oven, the microwave, the air fryer and a cupboard.
  inTall("Tall unit at the kitchen entrance", { cat: "Kitchen", src: "plan", note: "606 wide, 650 deep, 2 m high, for the oven, microwave and air fryer, with the fridge after it. About 60 is left each side of the fridge: check its doors and drawers still open fully. The oven needs its own power point and air gaps behind and above: check its manual" }, [
    ...cabinet(-303, 303, 0, 650, 0, 380, "down", 1, { drawers: true, color: CREAM }), ...[-303, 285].map((x) => b(x, x + 18, 0, 626, 380, 1700, CREAM)), b(-285, 285, 0, 18, 380, 1700, OAK), ...[982, 1332].map((z) => b(-285, 285, 18, 648, z, z + 18, OAK)),
    ...[-303, 285].map((x) => b(x, x + 18, 626, 650, 982, 1700, CREAM)), ...cabinet(-303, 303, 0, 650, 1700, 2000, "down", 1, { color: CREAM }),
  ]);
  const ovenDoor = { id: "oven", x: 0, y: 650, swing: 85, tip: 384 };
  inTall("Built-in oven", { cat: "Appliances", src: "plan", note: "595 × 595, in the tall unit beside the fridge, under the microwave; tap its door" }, [
    ...hollow(-281, 281, 80, 625, 384, 880, 30, "#2d2d30"), ...rack(-247, 247, 140, 615, 598), b(-227, 227, 160, 600, 508, 518, "#18181a"), b(-281, 281, 80, 625, 880, 980, "#2d2d30"),
    b(-298, 298, 628, 650, 384, 878, BLACK, { rough: 0.15, door: ovenDoor }), b(-250, 250, 660, 675, 828, 843, STEEL, { shape: "cylX", metal: 0.4, door: ovenDoor }), b(-298, 298, 627, 650, 883, 980, "#3a3a3d", { rough: 0.3 }), b(-70, 70, 650, 653, 913, 953, "#8fd0e0", { glow: 0.8 }),
  ]);
  const micro = { id: "microwave", x: -255, y: 630, swing: 100 };
  inTall("Microwave", { cat: "Appliances", src: "plan", note: "Over the oven, about 1 m off the floor" }, [
    ...hollow(-257, 143, 240, 628, 1000, 1292, 14, "#c9cacb"), b(143, 258, 240, 630, 1000, 1292, "#2b2b2e", { rough: 0.3 }), b(-147, 33, 360, 540, 1016, 1022, "#e8eef0", { shape: "cylZ" }), b(-255, 139, 630, 644, 1004, 1288, "#101113", { rough: 0.1, door: micro }), b(153, 248, 630, 634, 1222, 1267, "#8fd0e0", { glow: 0.8 }),
  ]);
  inTall("Air fryer", { cat: "Appliances", src: "meeting", quiet: true, note: "On the shelf over the microwave, about 1.35 m off the floor; pull it forward when it's on, for air" }, [b(-165, 165, 240, 610, 1350, 1662, "#333336", { shape: "round", r: 50, rough: 0.4 }), b(-55, 55, 605, 660, 1452, 1482, STEEL)]);
  plan(K, "Corner base cabinets", { cat: "Kitchen", src: "plan" }, [...cabinet(4647, 5247, 8730, 9032, 0, TOP - TH, "right", 1, { rows: 3, drawers: true }), b(4647, 5227, 9032, 9652, 90, TOP - TH, OAK_DARK), b(4647, 5267, 8730, 9652, TOP - TH, TOP, STONE, SLAB)]);
  plan(K, "Drawers beside the hob", { cat: "Kitchen", src: "plan", note: "670 wide, with a 160 filler at the corner so the drawers slide out clear of the fridge" }, [b(5270, 5430, 9052, 9652, 0, TOP - TH, OAK, { rough: 0.6 }), ...cabinet(5430, 6100, 9052, 9652, 0, TOP - TH, "up", 1, { rows: 3, drawers: true }), b(5267, 6100, 9032, 9652, TOP - TH, TOP, STONE, SLAB)]);
  plan(K, "Hob", { cat: "Appliances", src: "plan", note: "780 wide, over the pot drawers" }, [
    b(6160, 6940, 9100, 9550, TOP, TOP + 8, BLACK, { rough: 0.15 }), ...[[6330, 9225], [6770, 9225], [6330, 9430], [6770, 9430]].map(([x, y], i) => b(x - (i % 3 ? 85 : 105), x + (i % 3 ? 85 : 105), y - (i % 3 ? 85 : 105), y + (i % 3 ? 85 : 105), TOP + 8, TOP + 10, "#55565a", { shape: "cylZ" })),
  ]);
  plan(K, "Drawers under the hob", { cat: "Kitchen", src: "guess", note: "900 wide, two deep drawers for pots and pans. Leave the top clear for the hob's body and gas hose" }, [...cabinet(6100, 7000, 9052, 9652, 0, TOP - TH, "up", 1, { rows: 2, drawers: true }), b(6100, 7000, 9032, 9652, TOP - TH, TOP, STONE, SLAB)]);
  plan(K, "Spice pull-out", { cat: "Kitchen", src: "meeting", quiet: true, note: "Keeps the dishwasher clear of the hob" }, [...cabinet(7000, 7150, 9052, 9652, 0, TOP - TH, "up", 1, { pull: true }), b(7000, 7150, 9032, 9652, TOP - TH, TOP, STONE, SLAB)]);
  const washDoor = { id: "dishwasher", x: 0, y: 9075, swing: -85, tip: 100 };
  plan(K, "Dishwasher", { cat: "Appliances", src: "plan", note: "600 wide, between the hob and sink; tap its door" }, [
    ...hollow(7152, 7748, 9075, 9640, 90, 865, 25, STEEL, { metal: 0.3, rough: 0.4 }, true), b(7170, 7730, 9120, 9640, 10, 90, BLACK), ...rack(7190, 7710, 9085, 9600, 230), ...rack(7190, 7710, 9085, 9600, 520), ...[0, 1, 2, 3, 4, 5].map((i) => b(7240 + i * 60, 7248 + i * 60, 9200, 9440, 240, 460, WHITE, { shape: "cylX" })),
    b(7152, 7748, 9050, 9075, 100, 865, "#5b5d61", { metal: 0.3, rough: 0.35, door: washDoor }), b(7220, 7680, 9025, 9040, 790, 805, STEEL, { shape: "cylX", metal: 0.4, door: washDoor }),
  ]);
  plan(K, "Worktop over the dishwasher", { cat: "Kitchen", src: "plan", quiet: true }, [b(7150, 7750, 9032, 9652, TOP - TH, TOP, STONE, SLAB)]);
  const kSink: [number, number, number, number] = [7820, 8520, 9130, 9530];
  plan(K, "Kitchen sink and cabinet", { cat: "Kitchen", src: "plan", note: "700 × 400 bowl" }, [...cabinet(7750, 8600, 9052, 9652, 0, 640, "up", 2, { empty: true }), b(7750, 8600, 9052, 9072, 640, TOP - TH, OAK), ...topWith(7750, 8600, 9032, 9652, TOP - TH, TOP, kSink), ...bowl(kSink, TOP - TH, 200), tap(8170, 9585, TOP, 0, -210, 360)]);
  plan(K, "Hot and cold water tap", { cat: "Appliances", src: "meeting", quiet: true, note: "Heater and filter in the cabinet below" }, [tap(7850, 9590, TOP, 0, -130, 280, STEEL), b(8230, 8480, 9400, 9640, 110, 480, WHITE, { shape: "round", r: 16 })]);
  plan(K, "Upper cabinets left of the hood", { cat: "Kitchen", src: "meeting" }, cabinet(4647, 6050, 9302, 9652, 1500, 2350, "up", 3, { color: CREAM }));
  plan(K, "Upper cabinets over the sink", { cat: "Kitchen", src: "meeting" }, [...cabinet(6950, 8600, 9302, 9652, 1500, 1940, "up", 4, { color: CREAM }), b(6960, 8590, 9320, 9340, 1492, 1500, WARM, { glow: 1 })]);
  plan(K, "Cooker hood", { cat: "Appliances", src: "meeting", note: "900 wide, ducted outside" }, [b(6052, 6948, 9170, 9650, 1600, 1680, "#3a3a3d", { rough: 0.3 }), b(6300, 6700, 9320, 9650, 1680, 2140, "#3a3a3d", { rough: 0.3 }), b(6150, 6850, 9230, 9560, 1594, 1600, STEEL, { metal: 0.4 })]);
  plan(K, "Exhaust trunking from the hood", { cat: "Aircon & fans", src: "plan", note: "170 × 180, out of the hood's side, over the sink cabinets, under the beam and out at the top of the yard window" }, [
    b(6700, 10072, 9320, 9500, 1950, 2120, "#d9dadb", { metal: 0.25, rough: 0.45 }), ...[6700, 7550, 8400, 9250, 10040].map((x) => b(x, x + 32, 9310, 9508, 1942, 2128, "#a9acaf", { metal: 0.3, rough: 0.4 })),
    b(10072, 10200, 9320, 9500, 1950, 2120, "#a9acaf"), ...[0, 1, 2, 3].map((i) => b(10200, 10235, 9310, 9505, 1955 + i * 42, 1965 + i * 42, "#8d8f91")),
  ]);
  // The worktop's stone carried up the wall, to the upper cabinets and the hood. In two pieces, so the veins run along each wall.
  const splash = { cat: "Kitchen", src: "guess", quiet: true, note: "12 mm sintered stone to match the worktop, from it up to the upper cabinets and hood. Plan the power points before it's cut; ask if it can go over HDB's wall tiles" } as const;
  plan(K, "Stone wall behind the hob and sink", splash, [b(4647, 8600, 9640, 9652, TOP, 1500, STONE, SLAB), b(6050, 6950, 9640, 9652, 1500, 1680, STONE, SLAB)]);
  plan(K, "Stone wall at the corner counter", splash, [b(4647, 4659, 8730, 9640, TOP, 1500, STONE, SLAB)]);
  at(K, "Corner fan", { cat: "Aircon & fans", src: "plan", note: "16 inch, in the ceiling corner over the tall unit, blowing across the kitchen" }, 4895, 7338, 315, cornerFan());

  // The island: 1.5 m, 800 deep, rounded at the free end, with a 250 overhang for the stools.
  const isl = (x0: number, r: number, y0: number, y1: number): [number, number][] => [
    [7990, y0], [7990, y1], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * (Math.PI / 2); return [x0 + r - r * Math.sin(a), y1 - r + r * Math.cos(a)]; }),
    ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * (Math.PI / 2); return [x0 + r - r * Math.cos(a), y0 + r - r * Math.sin(a)]; }),
  ];
  plan(K, "Kitchen island (1.5 × 0.8 m)", { cat: "Kitchen", src: "plan", note: "250 overhang on the stool side" }, [
    { ...b(6490, 7990, 7090, 7890, TOP - 40, TOP, STONE, SLAB), shape: "prismZ", outline: isl(6490, 250, 7090, 7890) },
    ...cabinet(6760, 7990, 7340, 7870, 0, TOP - 40, "down", 3, { rows: 3, drawers: true }), { ...b(6530, 6760, 7340, 7870, 0, TOP - 40, OAK, { rough: 0.6 }), shape: "prismZ", outline: [[6760, 7340], [6760, 7870], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * Math.PI; return [6760 - 230 * Math.sin(a), 7605 + 265 * Math.cos(a)]; })] },
    b(7900, 7985, 7336, 7340, 700, 785, WHITE),
  ]);
  for (const [i, x] of [6950, 7520].entries()) at(K, `Island stool ${i + 1}`, { cat: "Furniture", src: "plan", quiet: true }, x, 6900, 0, [b(-180, 180, -180, 180, 620, 660, OAK, { shape: "cylZ", rough: 0.5 }), b(-20, 20, -20, 20, 20, 620, BLACK, { shape: "cylZ" }), b(-190, 190, -190, 190, 0, 20, BLACK, { shape: "cylZ" }), b(-140, 140, -140, 140, 250, 265, BLACK, { shape: "cylZ" })]);
  plan(K, "Island pendants", { cat: "Ceiling & lights", src: "guess", quiet: true }, [6950, 7520].flatMap((x) => [b(x - 5, x + 5, 7485, 7495, 1850, 2600, BLACK, { shape: "cylZ" }), b(x - 90, x + 90, 7400, 7580, 1680, 1850, WARM, { shape: "round", r: 80, glow: 0.8 })]));
  // The pantry's top carried round into the island's as one L, with drawers below that open into the kitchen.
  plan(K, "Counter joining the pantry and island", { cat: "Kitchen", src: "plan", note: "One top from the dry pantry round to the island, 900 high. Ask where the stone will be joined. This closes the gap between them, so you walk into the kitchen on the fridge side" }, [
    { ...b(7980, 8600, 7052, 7890, TOP - 40, TOP, STONE, SLAB), shape: "prismZ", outline: [[7980, 7052], [8600, 7052], [8600, 7890], [7990, 7890], [7990, 7090], [7980, 7090]] },
    ...cabinet(7994, 8600, 7052, 7870, 0, TOP - 40, "down", 1, { rows: 3, drawers: true }), b(7982, 7994, 7052, 7340, 0, TOP - 40, OAK, { rough: 0.6 }), b(8588, 8600, 7050, 7890, TOP, 1000, STONE, SLAB),
  ]);
  plan(L, "Pantry and coffee counter", { cat: "Carpentry", src: "plan", note: "600 deep along the bathroom wall" }, [...cabinet(8000, 8600, 5185, 7050, 0, TOP - TH, "left", 4), b(7980, 8600, 5183, 7052, TOP - TH, TOP, STONE, SLAB), b(8588, 8600, 5185, 7050, TOP, 1000, STONE, SLAB)]);
  // Our monogram raised in plaster, a shade deeper than the wall so it still reads in flat light.
  at(L, "Pantry plaster monogram", { cat: "Carpentry", src: "guess", quiet: true, note: "Our logo in raised plaster, 720 wide × 530 high and about 18 mm proud, painted a shade deeper than the wall. Its thinnest lines are about 8 mm: ask the plasterer if they can be that fine" }, 8600, 6117, 0, MONOGRAM.map(({ outline, holes }) => {
    const up = ([a, z]: [number, number]): [number, number] => [a, z + 1405], o = outline.map(up), y = o.map((q) => q[0]), z = o.map((q) => q[1]);
    return b(-18, 0, Math.min(...y), Math.max(...y), Math.min(...z), Math.max(...z), "#bdb2a2", { shape: "prismX", outline: o, holes: holes?.map((h) => h.map(up)), rough: 0.95 });
  }));
  // An opal globe on an oak plate, mid-counter, its glow fading out over the wall.
  plan(L, "Pantry wall light", { cat: "Ceiling & lights", src: "guess", quiet: true, note: "Warm white, about 1.8 m up, in the middle of the counter. Needs a lighting point in the wall and its own switch" }, [
    b(8588, 8600, 6062, 6172, 1700, 1900, OAK, { rough: 0.6 }), b(8530, 8590, 6110, 6124, 1793, 1807, OAK, { shape: "cylX" }), b(8425, 8565, 6047, 6187, 1730, 1870, WARM, { shape: "round", r: 69, glow: 1 }),
    ...Array.from({ length: 18 }, (_, i) => { const r = 110 + i * 25; return b(8597 - i * 0.4, 8597.3 - i * 0.4, 6117 - r, 6117 + r, 1800 - r, 1800 + r, WARM, { shape: "cylX", glow: 1, opacity: 0.035 }); })]);
  // Which ones these are comes from Home.coffee and Home.dispenser (see furnitureOf). Their fronts face the room.
  for (const k of COUNTER_KINDS) at(L, k.label, { cat: "Appliances", src: k.id === "dispenser" ? "meeting" : "guess", quiet: true }, k.id === "dispenser" ? 8320 : 8370, k.id === "dispenser" ? 6880 : 6630, 90, k.parts(k.list[0]));
  plan(L, "Rice cooker", { cat: "Appliances", src: "meeting", quiet: true }, [b(8210, 8500, 5480, 5740, TOP, 1120, WHITE, { shape: "round", r: 60, rough: 0.35 }), b(8208, 8212, 5570, 5650, 980, 1030, "#8fd0e0", { glow: 0.8 })]);

  // ── Service yard ───────────────────────────────────────────────────────────
  plan(Y, "Tall utility cabinet", { cat: "Carpentry", src: "plan", note: "Backs onto the end of the pantry and island counter, through the opened wall, with a finished side panel above it" }, [...cabinet(8604, 9190, 7094, 7890, 0, 2126, "down", 1, { rows: 2, color: CREAM }), b(8600, 8604, 7094, 7890, TOP, 2126, CREAM, { rough: 0.6 })]);
  const ySink: [number, number, number, number] = [8760, 9200, 9110, 9440];
  plan(Y, "Yard sink above the robot dock", { cat: "Carpentry", src: "plan", note: "Dock bay 600 wide × 480 high under a deep sink for shoes" }, [
    b(8604, 8674, 9052, 9508, 0, TOP - TH, OAK), b(9276, 9294, 9052, 9508, 0, TOP - TH, OAK), b(8674, 9276, 9072, 9508, 480, 498, OAK), b(8674, 9276, 9052, 9072, 480, TOP - TH, OAK), ...cabinet(9294, 9450, 9052, 9508, 0, TOP - TH, "up", 1, { pull: true }),
    ...topWith(8604, 9450, 9032, 9508, TOP - TH, TOP, ySink), ...bowl(ySink, TOP - TH, 300, WHITE), tap(8980, 9470, TOP, 0, -190, 300),
  ]);
  // Dreame X60 Master: the tankless one, plumbed in. Listed sizes 415–416 wide, 443–445 deep, 249–250 high.
  at(Y, "Dreame X60 Master dock (no water tank)", { cat: "Appliances", src: "plan", note: "416 × 443 × 249 mm, plumbed to water and drain; 92 mm spare each side" }, 8975, 9285, 180, [
    b(-208, 208, -221, 60, 60, 249, "#26262a", { shape: "round", r: 24, rough: 0.3 }), b(-208, -180, -221, 60, 0, 80, "#26262a"), b(180, 208, -221, 60, 0, 80, "#26262a"), b(-208, 208, -221, -190, 0, 80, "#26262a"), b(-200, 200, -190, 221, 0, 14, "#3a3a3e", { rough: 0.6 }),
    b(-60, 60, 58, 61, 195, 200, "#9fd8e8", { glow: 1 }), b(-150, -132, -235, -221, 90, 108, "#4a78b0", { shape: "cylY" }), b(-115, -97, -235, -221, 90, 108, "#8d8f91", { shape: "cylY" }),
  ]);
  at(Y, "Dreame X60 robot vacuum", { cat: "Appliances", src: "plan", quiet: true, passable: true, note: "About 350 across, 80 high; needs about 600 mm clear in front of the dock" }, 8975, 8780, 180, [
    b(-175, 175, -175, 175, 12, 78, "#2c2c30", { shape: "cylZ", rough: 0.35 }), b(-165, 165, -165, 165, 78, 80, "#3a3a3f", { shape: "cylZ", rough: 0.2 }), b(-45, 45, -80, 10, 80, 82, "#55555b", { shape: "cylZ" }), b(-60, 60, 160, 174, 32, 58, "#0f0f12", { rough: 0.1 }),
  ]);
  plan(Y, "Worktop over the washer", { cat: "Carpentry", src: "plan", quiet: true }, [b(9450, 10072, 8888, 9508, TOP - TH, TOP, STONE, SLAB)]);
  // On the end wall over the washer: under the hood's trunking (from 1942 up), clear of the laundry rack, by the louvred window.
  at(Y, HEATER_LABEL, { cat: "Appliances", src: "guess", approx: false, shop: HEATER_PAGE, note: "Hung 1350 off the floor, 140 below the hood's trunking and beside the louvred window. City Energy must confirm the spot, exhaust and pipes" }, 9870, 9425, 180, heaterParts(heaterColour(), 1350));
  for (const p of PIPES) plan(p.room, p.label, { cat: "Pipes", src: "guess", quiet: true, passable: true, note: p.note }, p.parts);
  plan(Y, "Ceiling laundry rack (1.8 m)", { cat: "Appliances", src: "meeting", note: "Steigen-type, for king-size bedding" }, [
    b(9500, 9760, 7950, 8950, 2520, 2600, WHITE, { shape: "round", r: 20 }), ...[0, 1, 2, 3].map((k) => b(9320 + k * 195, 9345 + k * 195, 7480, 9280, 2150, 2175, WHITE, { shape: "cylY" })), ...[7700, 9050].map((y) => b(9320, 9930, y, y + 25, 2175, 2200, WHITE)), ...[[9500, 8050], [9745, 8050], [9500, 8830], [9745, 8830]].map(([x, y]) => b(x, x + 8, y, y + 8, 2190, 2520, STEEL)),
  ]);

  // ── Master bedroom ─────────────────────────────────────────────────────────
  // A U beside the bed, open towards the foot: the vanity along the bed, wardrobes on the outer wall and along the bathroom wall.
  const rail = (x0: number, x1: number, y0: number, y1: number, z: number, down: boolean) => b(x0, x1, y0, y1, z, z + 25, BLACK, { shape: down ? "cylY" : "cylX" });
  plan(M, "Master wardrobe (outer wall)", { cat: "Carpentry", src: "guess", note: "540 deep, full height to the false ceiling, two carpentry swing doors; hanging inside. 1.09 m clear between it, the vanity and the other wardrobe" }, [
    ...cabinet(14020, 14560, 3510, 4585, 0, 2400, "left", 2, { empty: true }), b(14040, 14560, 3510, 4585, 2400, 2500, CREAM), b(14050, 14550, 3530, 4565, 2100, 2118, OAK_DARK),
    rail(14290, 14315, 3530, 4565, 2040, true), ...clothesDown(14090, 14510, 3550, 4030, 2040, 1100), ...clothesDown(14090, 14510, 4070, 4550, 2040, 850),
  ]);
  plan(M, "Master wardrobe (bath wall)", { cat: "Carpentry", src: "guess", note: "540 deep, full height, four carpentry swing doors, turning the corner; the corner is reached from the last door" }, [
    ...cabinet(12450, 14010, 4590, 5130, 0, 2400, "up", 4, { empty: true }), b(14010, 14560, 4590, 5130, 0, 2400, OAK), b(12450, 14560, 4610, 5130, 2400, 2500, CREAM), b(12470, 13990, 4620, 5110, 2100, 2118, OAK_DARK),
    rail(12470, 13220, 4850, 4875, 2040, false), ...clothes(12490, 13190, 4650, 5090, 2040, 1100), ...[500, 900, 1300, 1700].map((z) => b(13240, 13990, 4620, 5110, z, z + 18, OAK_DARK)),
  ]);
  plan(M, "Vanity and bedside table", { cat: "Carpentry", src: "guess", note: "One 1.46 m top beside the bed: bedside table with drawers at the headboard end, dressing table at the other. Its mirror is under the flip-up lid (tap it), so it never faces the bed when shut. It blocks the top half of this side of the bed, so you get out nearer the foot" }, [
    b(13100, 14560, 3050, 3500, 720, 750, OAK, { rough: 0.5 }), b(13100, 13120, 3050, 3490, 0, 720, OAK), b(13120, 13940, 3050, 3062, 250, 720, OAK_DARK), ...cabinet(13940, 14560, 3050, 3490, 0, 720, "left", 1, { rows: 3, drawers: true }),
    b(13220, 13840, 3075, 3460, 752, 766, CREAM, { door: { id: "mirror", x: 0, y: 3075, tip: 752, swing: -95 } }), b(13240, 13820, 3095, 3440, 750, 752, "#c9d6da", { metal: 0.6, rough: 0.05, door: { id: "mirror", x: 0, y: 3075, tip: 752, swing: -95 } }),
  ]);
  at(M, "Dressing stool", { cat: "Furniture", src: "plan", quiet: true }, 13530, 3600, 180, [b(-170, 170, -170, 170, 380, 450, FABRIC, { shape: "cylZ", rough: 0.95 }), b(-130, 130, -130, 130, 0, 380, OAK, { shape: "cylZ" })]);
  plan(M, "Bedroom false ceiling", { cat: "Ceiling & lights", src: "guess", quiet: true, passable: true, overhead: true, note: "Flat plasterboard, 100 lower than the slab (2.5 m under it), with a gap by the window that hides the curtain track. Check the height with your ID: the aircon needs its air gap under it" }, [
    b(10319, 14565, 520, 5135, 2500, 2598, BOARD, { ...board, shape: "prismZ", outline: [[11667, 520], [14565, 520], [14565, 5135], [10319, 5135], [10319, 3985], [11667, 3985]] }),
  ]);
  plan(M, "Bedroom downlights", { cat: "Ceiling & lights", src: "guess", quiet: true, note: "Warm white, recessed in the false ceiling; none over the pillows. Put them on a dimmer" }, ([[12100, 1000], [12100, 2500], [13300, 850], [13300, 4050], [12100, 4050], [10950, 4560]] as const).flatMap(([x, y]) => [
    b(x - 48, x + 48, y - 48, y + 48, 2496, 2500, WHITE, { shape: "cylZ" }), b(x - 36, x + 36, y - 36, y + 36, 2494, 2500, WARM, { shape: "cylZ", glow: 1 }),
  ]));
  plan(M, "Blackout curtain", { cat: "Curtains & rugs", src: "plan", quiet: true, note: "Takes 50 of the 650 between the window and the bed" }, curtain(12620, 14430, 396, 20, 2450, "#a89f92"));
  acAt(M, "Aircon: master bedroom", 11784, 3100, 270, aircon("12k", "System 2", "meeting", "; where the tour photos show it (≈), lowered to leave about 90 under the false ceiling", 2110));

  // ── Bathrooms ──────────────────────────────────────────────────────────────
  at(MB, "Master vanity with integrated sink", { cat: "Bathroom", src: "plan", note: "800 × 450" }, 11216, 5660, 270, vanity(800, 450));
  at(MB, "Master bath mirror", { cat: "Bathroom", src: "meeting", quiet: true }, 11012, 5660, 270, mirror(330));
  const bowlNote = "One-piece tankless smart toilet, 400 × 700 mm, a stand-in until you pick a model: heated seat, wash, dryer and auto flush. Check its pipe gap (set-out) and the water pressure it needs", powerNote = "Switched 13 A point under a flip-up waterproof cover, beside the bowl and about 600 up. A licensed electrician must confirm the spot and its RCD protection";
  at(MB, "Master smart toilet", { cat: "Bathroom", src: "plan", note: `${bowlNote}. About 460 from its middle to the wall, 460 to the vanity` }, 11341, 6520, 270, smartToiletParts());
  at(MB, "Master toilet power point", { cat: "Bathroom", src: "guess", quiet: true, note: powerNote }, 10991, 6240, 270, wetSocket());
  plan(MB, "Master shower half wall and glass", { cat: "Doors & screens", src: "guess", note: `${halfNote}; the shower is about 755 wide inside` }, halfWall(12385, 5880, 6979, [6080, 6580]));
  at(MB, "Master rain shower", { cat: "Bathroom", src: "meeting" }, 13180, 6420, 90, shower());
  // Open underneath: HDB's floor trap is in this corner (it's in the tour photos).
  plan(MB, "Shower sitting ledge", { cat: "Bathroom", src: "guess", note: "755 wide, 350 deep, seat 450 above the bathroom floor (500 above the shower's), at the far end where the hand shower reaches. Open below so the floor trap still drains and can be cleaned; slope the top slightly to the front" }, [
    b(12485, 13240, 6629, 6979, 400, 450, "#cfcac0", { shape: "round", r: 10, rough: 0.5 }), b(12510, 12550, 6650, 6979, -SHOWER_DROP, 400, "#cfcac0", { rough: 0.5 }), b(13215, 13240, 6660, 6979, 360, 400, BLACK),
  ]);
  at(MB, "Master water heater", { cat: "Appliances", src: "meeting", quiet: true }, 13195, 5950, 90, heater());
  at(MB, "Master soap dispensers", { cat: "Bathroom", src: "meeting", quiet: true }, 13195, 6750, 90, dispensers(4));
  at(MB, "Exhaust fan: master bathroom window", { cat: "Aircon & fans", src: "plan", note: "300 × 300, in the top of the window" }, 11760, 6975, 180, windowFan());
  at(MB, "Master shower floor trap", { cat: "Bathroom", src: "guess", quiet: true, passable: true }, 12980, 6800, 0, trap(-SHOWER_DROP));

  at(CB, "Common vanity with integrated sink", { cat: "Bathroom", src: "plan", note: "800 × 450" }, 9300, 6754, 180, vanity(800, 450));
  at(CB, "Common bath mirror", { cat: "Bathroom", src: "meeting", quiet: true }, 9300, 6958, 180, mirror(330));
  at(CB, "Common toilet", { cat: "Bathroom", src: "plan", note: `${bowlNote}. Kept at HDB's position` }, 10550, 5650, 90, smartToiletParts());
  at(CB, "Common toilet power point", { cat: "Bathroom", src: "guess", quiet: true, note: `${powerNote}. On the side away from the shower` }, 10900, 5370, 90, wetSocket());
  plan(CB, "Common shower half wall and glass", { cat: "Doors & screens", src: "guess", note: `${halfNote}; the shower is about 715 wide inside. Shorter than the old glass, for a 450 way in past the toilet` }, halfWall(10085, 6300, 6979, [6400, 6800]));
  at(CB, "Exhaust fan: common bathroom window", { cat: "Aircon & fans", src: "plan", note: "300 × 300, in the high window over the shower" }, 10500, 6975, 180, windowFan());
  at(CB, "Common rain shower", { cat: "Bathroom", src: "meeting" }, 10840, 6600, 90, shower());
  at(CB, "Common water heater", { cat: "Appliances", src: "meeting", quiet: true }, 10855, 6250, 90, heater());
  at(CB, "Common soap dispensers", { cat: "Bathroom", src: "meeting", quiet: true }, 10855, 6850, 90, dispensers(2));
  at(CB, "Shower floor trap", { cat: "Bathroom", src: "plan", quiet: true, passable: true }, 10630, 6750, 0, trap(-SHOWER_DROP));
  at(CB, "Floor trap by the sink", { cat: "Bathroom", src: "plan", quiet: true, passable: true }, 9840, 6730, 0, trap());

  // ── Bedroom 2: mahjong by the window, gym by the left wall, a clear way in ──
  at(B2, "Mahjong table", { cat: "Furniture", src: "meeting", note: "0.9 × 0.9 m, slim automatic; about 55 cm behind each chair on the window side" }, 7350, 1660, 0, [
    b(-450, 450, -450, 450, 700, 745, OAK, { shape: "round", r: 20, rough: 0.5 }), b(-400, 400, -400, 400, 745, 749, "#3f6b57", { rough: 1 }), b(-90, 90, -90, 90, 749, 756, BLACK, { shape: "cylZ" }),
    b(-300, 300, -300, 300, 560, 700, "#3a3a3d", { shape: "round", r: 30 }), b(-70, 70, -70, 70, 40, 560, "#3a3a3d"), b(-280, 280, -50, 50, 0, 40, "#3a3a3d"), b(-50, 50, -280, 280, 0, 40, "#3a3a3d"),
    ...[-1, 1].flatMap((s) => [b(-220, 220, s * 270 - 14, s * 270 + 14, 749, 767, "#f4f1e6"), b(-220, 220, s * 270 - 14, s * 270 + 14, 767, 785, "#4f8a6b"), b(s * 270 - 14, s * 270 + 14, -220, 220, 749, 767, "#f4f1e6"), b(s * 270 - 14, s * 270 + 14, -220, 220, 767, 785, "#4f8a6b")]),
  ]);
  ([[7350, 1040, 0], [7970, 1660, 90], [7350, 2280, 180], [6730, 1660, 270]] as const).forEach(([x, y, rot], i) => at(B2, `Mahjong chair ${i + 1}`, { cat: "Furniture", src: "guess", quiet: true }, x, y, rot, chair()));
  plan(B2, "Mahjong tile shelf", { cat: "Furniture", src: "guess", quiet: true }, [...[1300, 1650].map((z) => b(8380, 8600, 1000, 2200, z, z + 25, OAK)), ...[1080, 1420, 1780].map((y, i) => b(8410, 8590, y, y + 260, 1325, 1440 + i * 20, ["#4f8a6b", "#8a5a33", "#d8cdbb"][i]))]);
  plan(B2, "Gym floor mat", { cat: "Curtains & rugs", src: "guess", quiet: true, note: "Rubber, 12 mm, to protect the vinyl floor" }, [b(5760, 7450, 2560, 3880, 0, 12, "#3b3d40", { rough: 1 }), b(5760, 6420, 2080, 2560, 0, 12, "#3b3d40", { rough: 1 })]);
  plan(B2, "Wall-mounted gym rack and barbell", { cat: "Furniture", src: "meeting", note: "Folding type, 1.2 m wide, with a short 1.7 m bar; check the wall can take the fixings" }, [
    ...[2350, 3480].flatMap((y) => [b(6310, 6380, y, y + 70, 12, 2150, BLACK), b(5757, 5790, y, y + 70, 12, 2150, BLACK), b(5790, 6310, y + 10, y + 60, 2050, 2110, BLACK), b(5790, 6310, y + 10, y + 60, 700, 760, BLACK), b(6380, 6470, y + 10, y + 60, 1010, 1040, "#c0392b")]),
    b(6330, 6362, 2420, 3480, 2085, 2117, STEEL, { shape: "cylY" }), b(6410, 6438, 2100, 3800, 1040, 1068, STEEL, { shape: "cylY", metal: 0.4 }), ...[2150, 3710].map((y) => b(6199, 6649, y, y + 40, 829, 1279, "#2b2b2e", { shape: "cylY" })),
  ]);
  plan(B2, "Weight bench", { cat: "Furniture", src: "meeting", quiet: true }, [b(6120, 7320, 2810, 3090, 390, 450, "#2b2b2e", { shape: "round", r: 20 }), b(6150, 7290, 2925, 2975, 330, 390, "#6f7274"), ...[6200, 7200].flatMap((x) => [b(x, x + 50, 2925, 2975, 40, 330, "#6f7274"), b(x, x + 50, 2760, 3140, 12, 40, "#6f7274")])]);
  plan(B2, "Dumbbell rack", { cat: "Furniture", src: "guess", quiet: true }, [
    ...[950, 1960].map((y) => b(5760, 6120, y, y + 40, 0, 800, BLACK)), ...[300, 680].flatMap((z, k) => [b(5780, 6100, 990, 1960, z, z + 30, "#4b4b4d"), ...Array.from({ length: 5 }, (_, i) => { const y = 1020 + i * 190, r = 75 - k * 15; return [b(5840, 5910, y, y + 2 * r, z + 30, z + 30 + 2 * r, "#2b2b2e", { shape: "cylX" as const }), b(5910, 5990, y + r - 14, y + r + 14, z + 16 + r, z + 44 + r, STEEL, { shape: "cylX" as const }), b(5990, 6060, y, y + 2 * r, z + 30, z + 30 + 2 * r, "#2b2b2e", { shape: "cylX" as const })]; }).flat()]),
  ]);
  plan(B2, "Gym wall mirror", { cat: "Furniture", src: "guess", quiet: true }, [b(5900, 7400, 3877, 3885, 250, 2050, "#c9d6da", { mirror: -1, metal: 0.6, rough: 0.05 })]);
  plan(B2, "Curtains (bedroom 2)", { cat: "Curtains & rugs", src: "guess", quiet: true }, curtain(6270, 8105, 396, 20, 2450, LINEN));
  acAt(B2, "Aircon: bedroom 2", 8483, 2000, 90, aircon("9k", "System 2", "meeting"));

  // ── Bedroom 3: the study, two standing desks flush to the right wall ───────
  [1300, 2920].forEach((y, i) => {
    at(B3, `Adjustable desk ${i + 1}`, { cat: "Furniture", src: "plan", note: "1.6 × 0.7 m, height-adjustable, flush to the right wall" }, 11215, y, 90, desk(1600));
    at(B3, `Desk chair ${i + 1}`, { cat: "Furniture", src: "plan", quiet: true }, 10620, y, 270, deskChair());
  });
  plan(B3, "Study shelves with lit display", { cat: "Furniture", src: "meeting", note: "300 deep, clear of the door: cupboards below, glass above" }, [...cabinet(8711, 9011, 500, 2800, 0, 800, "right", 4, { color: CREAM }), ...cabinet(8711, 9011, 500, 2800, 800, 2300, "right", 4, { glass: true })]);
  plan(B3, "Curtains (bedroom 3)", { cat: "Curtains & rugs", src: "guess", quiet: true }, curtain(9550, 11310, 396, 20, 2450, LINEN));
  acAt(B3, "Aircon: bedroom 3", 11448, 2100, 90, aircon("9k", "System 3", "meeting"));

  // ── Inside doors, as HDB draws them, and the ledge ─────────────────────────
  const door: Info = { cat: "Doors & screens", src: "plan", passable: true, quiet: true, note: "Drawn open; tap to swing it" };
  plan(B2, "Bedroom 2 door", door, leaf(8485, 3900, 930, "up", -90));
  plan(B3, "Bedroom 3 door", door, leaf(8832, 3900, 930, "up", 90));
  plan(M, "Master bedroom door", door, leaf(10305, 4075, 930, "right", 90));
  const folding: Info = { ...door, note: "HDB's two-panel folding door, as in the virtual tour. Drawn folded open; tap to close it" };
  plan(MB, "Master bath door", { ...folding, note: `${folding.note}. It folds to the shower side, so it covers part of the way into the shower while open` }, bifold("master", 11490, 12402, 5235, "right"));
  plan(CB, "Common bath door", folding, bifold("common", 8912, 9907, 5235, "left"));
  plan("outside", "Aircon ledge", { cat: "Aircon & fans", src: "meeting", quiet: true }, [b(10920, 13500, 7100, 7900, -120, -20, "#b9b5ad")]);
  ([["System 3", "living, corridor and bedroom 3", 11050, 880, 310, 638], ["System 2", "master bedroom and bedroom 2", 12330, 790, 285, 548]] as const).forEach(([name, serves, x, w, d, h]) =>
    plan("outside", `Aircon compressor: ${name}`, { cat: "Aircon & fans", src: "guess", note: `For the ${serves}. The installer decides if the two sit side by side or stack` }, [
      b(x, x + w, 7650 - d, 7650, 40, 40 + h, "#e4e3de", { shape: "round", r: 20 }), b(x + 60, x + 10 + h, 7645, 7658, 65, 15 + h, "#6f7274", { shape: "cylY" }),
      ...[x + 90, x + w - 190].map((at) => b(at, at + 100, 7660 - d, 7640, -20, 40, BLACK)),
    ]));
  return out;
}

export const FITOUT = build();
