import type { Part, Piece } from "./furniture3d";

/**
 * The fit-out in the 3D view: what's drawn on our marked-up HDB plan (24 Dec 2026), piece by piece, so each can be
 * hidden, moved or taken out by itself.
 *
 * Plan units (mm), same origin as src/model3d.ts. Positions are scaled off the mark-up (1 px ≈ 20.6 mm) and then set
 * against the measured walls; sizes come from the mark-up's own numbers, the ID meeting on 23 Dec, or the usual size
 * of that kind of thing. `src` says which: "plan" = drawn on the mark-up, "meeting" = from the meeting or our notes,
 * "guess" = our own filler, to be decided.
 */

export const CATEGORIES = ["Carpentry", "Kitchen", "Appliances", "Furniture", "Curtains & rugs", "Bathroom", "Aircon & fans", "Ceiling & lights", "Doors & screens", "Smart home"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Source = "plan" | "meeting" | "guess";
/** Where a placement saved before the mark-up stops counting for pieces the mark-up places (see furnitureOf). */
export const PLAN_VERSION = 2;

const OAK = "#b98d5f", OAK_DARK = "#8f6740", CREAM = "#e9e1d3", STONE = "#f2efea", BLACK = "#232224", STEEL = "#b9bcc0", WHITE = "#f5f4f1", GLASS = "#cfe3ee", FABRIC = "#d9cfbf", LINEN = "#e6dccb", WARM = "#ffe2ad";

type More = Partial<Part>;
type Info = { cat: Category; src: Source; note?: string; quiet?: boolean; passable?: boolean };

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
    outline: p.shape === "prismZ" ? p.outline?.map(([a, c]): [number, number] => [a - x, c - y]) : p.outline,
    door: p.door && { ...p.door, x: p.door.x - x, y: p.door.y - y },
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

type Face = "up" | "down" | "left" | "right";
/** Cabinets filling a box: carcass, a set-back plinth if they stand on the floor, and `cols` × `rows` flat doors on one side. */
function cabinet(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, face: Face, cols: number, o: { rows?: number; color?: string; glass?: boolean; body?: string } = {}): Part[] {
  const { rows = 1, color = OAK, glass, body = OAK_DARK } = o, T = 20, GAP = 4, out: Part[] = [];
  const foot = z0 === 0 ? 90 : 0, set = 50;
  const cut = (d: number): [number, number, number, number] => [x0 + (face === "left" ? d : 0), x1 - (face === "right" ? d : 0), y0 + (face === "up" ? d : 0), y1 - (face === "down" ? d : 0)];
  if (foot) out.push(b(...cut(set), 0, foot, BLACK));
  if (glass) {
    // Open at the front, with lit shelves behind the glass.
    const [a, c, e, f] = cut(T), side = 18, back = (d: number): [number, number, number, number] => [face === "right" ? a : face === "left" ? c - d : a, face === "right" ? a + d : c, face === "down" ? e : face === "up" ? f - d : e, face === "down" ? e + d : f];
    out.push(b(...back(18), foot || z0, z1, body), b(a, c, e, f, foot || z0, (foot || z0) + side, body), b(a, c, e, f, z1 - side, z1, body));
    const across = face === "left" || face === "right";
    out.push(across ? b(a, c, e, e + side, foot || z0, z1, body) : b(a, a + side, e, f, foot || z0, z1, body), across ? b(a, c, f - side, f, foot || z0, z1, body) : b(c - side, c, e, f, foot || z0, z1, body));
    const n = Math.max(1, Math.round((z1 - z0) / 400));
    for (let i = 1; i < n; i++) { const z = z0 + ((z1 - z0) * i) / n; out.push(b(a, c, e, f, z - 9, z + 9, body), b(a + 20, c - 20, e + 20, f - 20, z - 13, z - 9, WARM, { glow: 1 })); }
  } else out.push(b(...cut(T), foot || z0, z1, body));
  const along = face === "up" || face === "down", L0 = along ? x0 : y0, L = ((along ? x1 : y1) - L0) / cols, H = (z1 - (foot || z0)) / rows;
  for (let i = 0; i < cols; i++) for (let r = 0; r < rows; r++) {
    const l0 = L0 + i * L + GAP / 2, l1 = L0 + (i + 1) * L - GAP / 2, h0 = (foot || z0) + r * H + GAP / 2, h1 = (foot || z0) + (r + 1) * H - GAP / 2;
    const m: More = glass ? { opacity: 0.35, rough: 0.1 } : { rough: 0.6 }, c = glass ? GLASS : color;
    out.push(along ? b(l0, l1, face === "up" ? y0 : y1 - T, face === "up" ? y0 + T : y1, h0, h1, c, m) : b(face === "left" ? x0 : x1 - T, face === "left" ? x0 + T : x1, l0, l1, h0, h1, c, m));
  }
  return out;
}

/** A worktop with a rectangle cut out of it (for a sink or hob). */
const topWith = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, h: [number, number, number, number], color = STONE): Part[] => [
  b(x0, h[0], y0, y1, z0, z1, color, { rough: 0.3 }), b(h[1], x1, y0, y1, z0, z1, color, { rough: 0.3 }),
  b(h[0], h[1], y0, h[2], z0, z1, color, { rough: 0.3 }), b(h[0], h[1], h[3], y1, z0, z1, color, { rough: 0.3 }),
];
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

/** Curtains across a wall's window: soft folds on a track, hung along x at y. */
const curtain = (x0: number, x1: number, y: number, z0: number, z1: number, color: string, bunch = 0.2): Part[] => {
  // Drawn open: a bunch at each end.
  const out: Part[] = [b(x0, x1, y - 15, y + 15, z1, z1 + 25, WHITE)], w = (x1 - x0) * bunch, n = Math.max(3, Math.round(w / 90));
  for (const from of [x0, x1 - w]) for (let i = 0; i < n; i++) out.push(b(from + (w * i) / n, from + (w * (i + 1)) / n + 6, y - 40, y + 40, z0, z1, color, { shape: "cylZ", rough: 1 }));
  return out;
};

/** A wall aircon unit (about 990 × 235 × 295 mm). */
const fcu = (z = 2195): Part[] => [
  b(-495, 495, -117, 117, z, z + 295, WHITE, { shape: "round", r: 40, rough: 0.5 }),
  b(-440, 440, 60, 114, z - 2, z + 20, "#8d8f91"), b(400, 430, 112, 119, z + 60, z + 68, "#78c28a", { glow: 0.8 }),
];
/** A ceiling fan with a light, `span` across. */
const ceilingFan = (span = 1200): Part[] => {
  const r = span / 2;
  return [
    b(-70, 70, -70, 70, 2540, 2600, BLACK, { shape: "cylZ" }), b(-14, 14, -14, 14, 2330, 2540, BLACK, { shape: "cylZ" }),
    b(-110, 110, -110, 110, 2240, 2330, BLACK, { shape: "cylZ" }), b(-100, 100, -100, 100, 2205, 2240, WARM, { shape: "cylZ", glow: 1 }),
    ...[0, 120, 240].map((deg): Part => {
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), at = (l: number, w: number): [number, number] => [l * c - w * s, l * s + w * c];
      const outline = [at(90, -45), at(r * 0.97, -65), at(r * 0.99, 40), at(90, 45)], xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
      return b(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), 2280, 2292, OAK_DARK, { shape: "prismZ", outline });
    }),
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
/** A back-to-wall smart toilet, 385 wide and 690 deep. */
const toilet = (): Part[] => [
  b(-180, 180, -345, 120, 0, 390, WHITE, { shape: "round", r: 60, rough: 0.2 }), b(-190, 190, -230, 345, 230, 400, WHITE, { shape: "cylZ", rough: 0.2 }),
  b(-190, 190, -345, 100, 390, 430, WHITE, { shape: "round", r: 18, rough: 0.2 }), b(-188, 188, -200, 340, 402, 432, "#ebeae6", { shape: "cylZ", rough: 0.25 }),
  b(-190, 190, -345, -185, 390, 520, WHITE, { shape: "round", r: 25, rough: 0.2 }),
];
/** A floating vanity with a one-piece basin top, w × d. */
const vanity = (w: number, d: number): Part[] => {
  const hole: [number, number, number, number] = [-w / 2 + 110, w / 2 - 110, -d / 2 + 110, d / 2 - 50];
  return [
    ...cabinet(-w / 2, w / 2, -d / 2, d / 2 - 10, 450, 688, "down", 2),
    // Hollow round the bowl.
    b(-w / 2, w / 2, d / 2 - 30, d / 2 - 10, 690, 800, OAK, { rough: 0.6 }), ...[-w / 2, w / 2 - 18].map((x) => b(x, x + 18, -d / 2, d / 2 - 30, 688, 800, OAK_DARK)),
    ...topWith(-w / 2, w / 2, -d / 2, d / 2, 800, 850, hole, WHITE), ...bowl(hole, 800, 110, WHITE), tap(0, -d / 2 + 60, 850, 0, 130, 200),
  ];
};
/** A round backlit mirror, back to the wall. */
const mirror = (r: number): Part[] => [b(-r - 12, r + 12, -20, -5, 1500 - r - 12, 1500 + r + 12, WARM, { shape: "cylY", glow: 1 }), b(-r, r, -5, 10, 1500 - r, 1500 + r, "#c9d6da", { shape: "cylY", rough: 0.05, metal: 0.6 })];
/** Rain shower, hand shower and a mixer on a rail. */
const shower = (): Part[] => [
  b(-12, 12, -60, -36, 1000, 2150, BLACK, { shape: "cylZ" }), b(-10, 10, -60, 330, 2140, 2160, BLACK, { shape: "cylY" }), b(-125, 125, 180, 430, 2120, 2135, BLACK, { shape: "cylZ" }),
  b(-150, 150, -60, 0, 980, 1030, BLACK, { shape: "round", r: 14 }), b(60, 100, -50, 20, 1450, 1690, BLACK, { shape: "round", r: 18 }),
];
/** An instant water heater. */
const heater = (): Part[] => [b(-115, 115, -45, 45, 1250, 1620, WHITE, { shape: "round", r: 20, rough: 0.3 }), b(-22, 22, 42, 52, 1310, 1354, STEEL, { shape: "cylY" })];
const dispensers = (n: number): Part[] => Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * 90; return b(x - 36, x + 36, -45, 45, 1080, 1280, i % 2 ? "#3a393a" : BLACK, { shape: "round", r: 14, rough: 0.5 }); });
const trap = (): Part[] => [b(-75, 75, -75, 75, 0, 6, STEEL, { metal: 0.4, rough: 0.4 }), ...[-40, -13, 14, 41].map((x) => b(x - 5, x + 5, -60, 60, 6, 8, BLACK))];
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
  const T = 40, d = { id: "leaf", x: hx, y: hy, swing };
  const r: [number, number, number, number] = open === "up" ? [hx - T / 2, hx + T / 2, hy - w, hy] : open === "down" ? [hx - T / 2, hx + T / 2, hy, hy + w] : open === "right" ? [hx, hx + w, hy - T / 2, hy + T / 2] : [hx - w, hx, hy - T / 2, hy + T / 2];
  const far = open === "up" ? [hx, hy - w + 60] : open === "down" ? [hx, hy + w - 60] : open === "right" ? [hx + w - 60, hy] : [hx - w + 60, hy];
  return [b(...r, 10, 2080, "#a87c52", { rough: 0.6, door: d }), b(far[0] - 45, far[0] + 45, far[1] - 45, far[1] + 45, 990, 1010, BLACK, { shape: "round", r: 8, door: d })];
};

const TOP = 900, TH = 30; // worktop height and thickness
const L = "r_living_dining", K = "r_kitchen", Y = "r_service_yard", E = "r_entrance", M = "r_master_bedroom", MB = "r_master_bathroom", CB = "r_common_bathroom", B2 = "r_bedroom_2", B3 = "r_bedroom_3", C = "r_corridor", S = "r_household_shelter";

/** A quarter-round shelf end, radius r, on the corner (x, y) with its curve towards +x, -y. */
const roundEnd = (x: number, y: number, r: number, z0: number, z1: number, color: string): Part => ({
  ...b(x, x + r, y - r, y, z0, z1, color, { rough: 0.6 }), shape: "prismZ",
  outline: [[x, y], ...Array.from({ length: 13 }, (_, i): [number, number] => { const a = (i / 12) * (Math.PI / 2); return [x + r * Math.cos(a), y - r * Math.sin(a)]; })],
});

function build(): Piece[] {
  const out: Piece[] = [];
  const plan = (room: string, label: string, info: Info, parts: Part[]) => { out.push(onPlan(room, label, info, parts)); };
  const at = (room: string, label: string, info: Info, x: number, y: number, rot: number, parts: Part[]) => { out.push(piece(room, label, info, x, y, rot, parts)); };

  // ── Living and dining ──────────────────────────────────────────────────────
  plan(L, "Window settee with storage", { cat: "Carpentry", src: "plan", note: "600 deep (from the meeting), wall to wall under the windows; the seat stays below the 550 sill" }, [
    ...cabinet(255, 5650, 1870, 2470, 0, 420, "down", 8), b(260, 5645, 1950, 2465, 420, 480, FABRIC, { shape: "round", r: 22, rough: 0.95 }),
    ...[700, 1500, 3000, 4200].map((x, i) => b(x, x + 420, 1955, 2075, 480, 840, i % 2 ? "#b9ab93" : LINEN, { shape: "round", r: 50, rough: 1, tilt: 10 })),
  ]);
  plan(L, "Limewash TV wall", { cat: "Carpentry", src: "meeting", quiet: true }, [b(255, 263, 2470, 6540, 0, 2600, "#bdb2a2", { rough: 1 })]);
  plan(L, "TV console (floating)", { cat: "Carpentry", src: "plan", note: "2.6 m long, 300 deep" }, [...cabinet(255, 555, 2470, 5070, 200, 470, "right", 4), b(255, 560, 2468, 5072, 470, 490, OAK)]);
  plan(L, "65\" TV", { cat: "Appliances", src: "plan", note: "1449 × 830 mm, flush to the wall; about 2.3 m from your eyes on the sofa" }, [
    b(263, 300, 3045, 4495, 640, 1470, BLACK, { rough: 0.3 }), b(300, 303, 3057, 4483, 655, 1460, "#1f2b33", { rough: 0.15, glow: 0.3 }),
  ]);
  plan(L, "Full-height storage by the shelter wall", { cat: "Carpentry", src: "plan", note: "300 deep" }, cabinet(255, 1950, 6540, 6840, 0, 2400, "up", 4, { color: CREAM }));
  plan(L, "Shoe bench with rounded end", { cat: "Carpentry", src: "meeting", note: "300 deep perch at the entrance, cupboards above" }, [
    ...cabinet(1950, 2300, 6540, 6840, 0, 420, "up", 1), roundEnd(2300, 6840, 300, 0, 420, OAK), b(1950, 2300, 6540, 6840, 420, 460, FABRIC, { rough: 0.95 }), roundEnd(2300, 6840, 300, 420, 460, FABRIC),
    ...cabinet(1950, 2300, 6540, 6840, 1500, 2400, "up", 1, { color: CREAM }), roundEnd(2300, 6840, 300, 1500, 2400, CREAM),
  ]);
  plan(L, "Display and storage cabinet", { cat: "Carpentry", src: "plan", note: "300 deep, on the wall behind the fridge" }, [
    ...cabinet(4175, 5470, 6540, 6840, 0, 900, "up", 3), ...cabinet(4175, 5470, 6540, 6840, 1300, 2400, "up", 3, { glass: true }), b(4175, 5470, 6820, 6840, 900, 1300, OAK), b(4175, 4193, 6540, 6840, 900, 1300, OAK), b(5452, 5470, 6540, 6840, 900, 1300, OAK),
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
  plan(L, "Living room curtains", { cat: "Curtains & rugs", src: "guess", quiet: true }, [...curtain(420, 2060, 1920, 490, 2400, LINEN), ...curtain(2540, 4420, 1920, 490, 2400, LINEN)]);
  at(L, "Aircon: dining wall", { cat: "Aircon & fans", src: "plan" }, 5533, 3180, 90, fcu());
  at(C, "Aircon: corridor wall", { cat: "Aircon & fans", src: "plan" }, 6250, 4102, 0, fcu());
  plan(C, "Aircon trunking (route is a guess)", { cat: "Aircon & fans", src: "guess", quiet: true, note: "The aircon vendor decides the real route" }, [b(5650, 10200, 3985, 4085, 2500, 2600, WHITE), b(5550, 5650, 2700, 4085, 2500, 2600, WHITE)]);
  at(L, "Ceiling fan: living", { cat: "Aircon & fans", src: "meeting" }, 1900, 4300, 0, ceilingFan(1400));
  at(L, "Dining pendant", { cat: "Ceiling & lights", src: "guess", quiet: true }, 4400, 3550, 0, [b(-6, 6, -6, 6, 1800, 2600, BLACK, { shape: "cylZ" }), b(-230, 230, -230, 230, 1560, 1800, LINEN, { shape: "round", r: 110, glow: 0.5 })]);
  plan(L, "Living downlights", { cat: "Ceiling & lights", src: "guess", quiet: true }, [900, 2100, 3300].flatMap((x) => [2900, 5600].map((y) => b(x - 45, x + 45, y - 45, y + 45, 2592, 2600, WARM, { shape: "cylZ", glow: 1 }))));
  plan(C, "Corridor downlights", { cat: "Ceiling & lights", src: "guess", quiet: true }, [7200, 8600, 9900].map((x) => b(x - 45, x + 45, 4515, 4605, 2592, 2600, WARM, { shape: "cylZ", glow: 1 })));
  at(L, "CCTV facing the main door", { cat: "Smart home", src: "meeting", quiet: true }, 330, 1945, 315, [b(-35, 35, -45, 45, 2290, 2360, WHITE, { shape: "round", r: 20 }), b(-16, 16, 40, 50, 2309, 2341, BLACK, { shape: "cylY" }), b(-10, 10, -45, -20, 2360, 2400, WHITE)]);
  plan(L, "Wi-Fi router", { cat: "Smart home", src: "meeting", quiet: true }, [b(5150, 5330, 6620, 6740, 900, 935, WHITE, { shape: "round", r: 12 }), b(5160, 5168, 6735, 6741, 935, 1080, BLACK), b(5312, 5320, 6735, 6741, 935, 1080, BLACK)]);

  // ── Entrance and shelter ───────────────────────────────────────────────────
  plan(E, "Shoe cabinet (living end)", { cat: "Carpentry", src: "plan", note: "230 deep tilt-out, so the main door clears it" }, cabinet(4175, 4405, 6840, 7510, 0, 2400, "left", 1, { rows: 4, color: CREAM }));
  plan(E, "Shoe cabinet (door end)", { cat: "Carpentry", src: "plan", note: "230 deep tilt-out; the wall juts out between the two" }, cabinet(4175, 4405, 7625, 8320, 0, 2400, "left", 1, { rows: 4, color: CREAM }));
  const hs = { id: "shelter", shared: "shelter", x: 2600, y: 7228, swing: -95 };
  plan(E, "Shelter door", { cat: "Doors & screens", src: "plan", passable: true, quiet: true, note: "HDB's own steel door, opening outwards; tap to open" }, [b(2560, 2600, 7238, 8121, 20, 2080, "#cfd1cf", { rough: 0.5, door: hs }), b(2600, 2625, 8020, 8050, 950, 1150, STEEL, { door: hs })]);
  plan(E, "Storage on the shelter door", { cat: "Carpentry", src: "plan", passable: true, note: "120 deep and magnetic: no drilling, and the door notice, bolts and seal stay clear" }, [350, 750, 1150, 1550].flatMap((z) => [
    b(2604, 2724, 7330, 7960, z, z + 12, OAK, { door: hs }), b(2712, 2724, 7330, 7960, z + 12, z + 80, OAK, { door: hs }), ...[7360, 7520, 7680, 7830].map((y, i) => b(2612, 2700, y, y + 100, z + 12, z + 130 + ((i * 41 + z) % 90), ["#d8cdbb", "#8b8f86", "#a65f3f", "#f0ece3"][(i + z) % 4], { door: hs })),
  ]));
  plan(S, "Shelter storage racks", { cat: "Carpentry", src: "guess", note: "Free-standing: nothing drilled into shelter walls" }, [100, 700, 1300, 1900].flatMap((z) => [b(300, 1900, 7100, 7550, z, z + 25, STEEL), ...(z < 1900 ? [360, 860, 1360].map((x, i) => b(x, x + 420, 7140, 7520, z + 25, z + 330 + i * 30, ["#c9a77c", "#e6e6e3", "#8f9aa0"][(i + z / 100) % 3])) : [])]).concat([[300, 7100], [1865, 7100], [300, 7515], [1865, 7515]].map(([x, y]) => b(x, x + 35, y, y + 35, 0, 1925, "#7d8083"))));
  const gate = { id: "gate", x: 2905, y: 8735, swing: 90 };
  plan(E, "Charcoal slatted gate", { cat: "Doors & screens", src: "meeting", passable: true, quiet: true }, [
    b(2880, 4156, 8715, 8755, 2070, 2110, "#4a4744", { door: gate }), b(2880, 4156, 8715, 8755, 20, 60, "#4a4744", { door: gate }), ...Array.from({ length: 21 }, (_, i) => b(2880 + i * 61.8, 2920 + i * 61.8, 8720, 8750, 60, 2070, "#4a4744", { door: gate })), b(4070, 4140, 8755, 8790, 950, 1250, BLACK, { door: gate }),
  ]);

  // ── Kitchen ────────────────────────────────────────────────────────────────
  plan(K, "Side pull-out by the fridge", { cat: "Kitchen", src: "meeting", note: "200 wide; helps the fridge door open" }, cabinet(4647, 5297, 8120, 8320, 0, 2100, "right", 1, { rows: 2, color: CREAM }));
  plan(K, "Corner base cabinets", { cat: "Kitchen", src: "plan" }, [...cabinet(4647, 5247, 8324, 9032, 0, TOP - TH, "right", 1, { rows: 3 }), b(4647, 5227, 9032, 9652, 90, TOP - TH, OAK_DARK), b(4647, 5267, 8324, 9652, TOP - TH, TOP, STONE, { rough: 0.3 })]);
  plan(K, "Drawers beside the hob", { cat: "Kitchen", src: "plan" }, [...cabinet(5270, 6100, 9052, 9652, 0, TOP - TH, "down", 1).slice(0, 2).map((p) => ({ ...p, y0: 9072, y1: 9652 })), ...[0, 1, 2].map((r) => b(5272, 6098, 9052, 9072, 92 + r * 259, 347 + r * 259, OAK, { rough: 0.6 })), b(5267, 6100, 9032, 9652, TOP - TH, TOP, STONE, { rough: 0.3 })]);
  plan(K, "Hob", { cat: "Appliances", src: "plan", note: "780 wide, over the oven" }, [
    b(6160, 6940, 9100, 9550, TOP, TOP + 8, BLACK, { rough: 0.15 }), ...[[6330, 9225], [6770, 9225], [6330, 9430], [6770, 9430]].map(([x, y], i) => b(x - (i % 3 ? 85 : 105), x + (i % 3 ? 85 : 105), y - (i % 3 ? 85 : 105), y + (i % 3 ? 85 : 105), TOP + 8, TOP + 10, "#55565a", { shape: "cylZ" })),
  ]);
  plan(K, "Oven cabinet", { cat: "Kitchen", src: "plan" }, [b(6100, 7000, 9102, 9652, 0, 90, BLACK), b(6100, 6245, 9052, 9652, 90, TOP - TH, OAK), b(6855, 7000, 9052, 9652, 90, TOP - TH, OAK), b(6245, 6855, 9070, 9652, 90, 250, OAK), b(6100, 7000, 9032, 9652, TOP - TH, TOP, STONE, { rough: 0.3 })]);
  plan(K, "Built-in oven", { cat: "Appliances", src: "plan", note: "595 × 595, under the hob" }, [b(6252, 6848, 9075, 9620, 256, 852, "#2d2d30"), b(6252, 6848, 9050, 9072, 256, 750, BLACK, { rough: 0.15 }), b(6300, 6800, 9025, 9040, 700, 715, STEEL, { shape: "cylX", metal: 0.4 }), b(6252, 6848, 9050, 9075, 755, 852, "#3a3a3d", { rough: 0.3 }), b(6480, 6620, 9047, 9050, 785, 825, "#8fd0e0", { glow: 0.8 })]);
  plan(K, "Spice pull-out", { cat: "Kitchen", src: "meeting", quiet: true, note: "Keeps the dishwasher clear of the hob" }, [...cabinet(7000, 7150, 9052, 9652, 0, TOP - TH, "down", 1), b(7000, 7150, 9032, 9652, TOP - TH, TOP, STONE, { rough: 0.3 })]);
  plan(K, "Dishwasher", { cat: "Appliances", src: "plan", note: "600 wide, between the hob and sink" }, [b(7152, 7748, 9075, 9640, 60, 865, STEEL, { metal: 0.3, rough: 0.4 }), b(7152, 7748, 9050, 9075, 100, 865, "#5b5d61", { metal: 0.3, rough: 0.35 }), b(7220, 7680, 9025, 9040, 790, 805, STEEL, { shape: "cylX", metal: 0.4 })]);
  plan(K, "Worktop over the dishwasher", { cat: "Kitchen", src: "plan", quiet: true }, [b(7150, 7750, 9032, 9652, TOP - TH, TOP, STONE, { rough: 0.3 })]);
  const kSink: [number, number, number, number] = [7820, 8520, 9130, 9530];
  plan(K, "Kitchen sink and cabinet", { cat: "Kitchen", src: "plan", note: "700 × 400 bowl" }, [...cabinet(7750, 8600, 9052, 9652, 0, 640, "down", 2), b(7750, 8600, 9052, 9072, 640, TOP - TH, OAK), ...topWith(7750, 8600, 9032, 9652, TOP - TH, TOP, kSink), ...bowl(kSink, TOP - TH, 200), tap(8170, 9585, TOP, 0, -210, 360)]);
  plan(K, "Hot and cold water tap", { cat: "Appliances", src: "meeting", quiet: true, note: "Heater and filter in the cabinet below" }, [tap(7850, 9590, TOP, 0, -130, 280, STEEL), b(8230, 8480, 9400, 9640, 110, 480, WHITE, { shape: "round", r: 16 })]);
  plan(K, "Upper cabinets left of the hood", { cat: "Kitchen", src: "meeting" }, cabinet(4647, 6050, 9302, 9652, 1500, 2350, "down", 3, { color: CREAM }));
  plan(K, "Upper cabinets over the sink", { cat: "Kitchen", src: "meeting" }, [...cabinet(6950, 8600, 9302, 9652, 1500, 1940, "down", 4, { color: CREAM }), b(6960, 8590, 9320, 9340, 1492, 1500, WARM, { glow: 1 })]);
  plan(K, "Cooker hood", { cat: "Appliances", src: "meeting", note: "900 wide, ducted outside" }, [b(6052, 6948, 9170, 9650, 1600, 1680, "#3a3a3d", { rough: 0.3 }), b(6300, 6700, 9350, 9650, 1680, 2350, "#3a3a3d", { rough: 0.3 }), b(6150, 6850, 9230, 9560, 1594, 1600, STEEL, { metal: 0.4 })]);
  plan(K, "Hood duct to the yard window", { cat: "Aircon & fans", src: "meeting", quiet: true, note: "Boxed above the cabinets and under the beam, then out at the top of the louvred window" }, [b(6700, 8700, 9302, 9652, 1944, 2126, CREAM), b(8700, 10110, 9310, 9470, 1960, 2120, STEEL, { shape: "cylX", metal: 0.4, rough: 0.4 })]);

  // The island: 1.5 m, 800 deep, rounded at the free end, with a 250 overhang for the stools.
  const isl = (x0: number, r: number, y0: number, y1: number): [number, number][] => [
    [7990, y0], [7990, y1], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * (Math.PI / 2); return [x0 + r - r * Math.sin(a), y1 - r + r * Math.cos(a)]; }),
    ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * (Math.PI / 2); return [x0 + r - r * Math.cos(a), y0 + r - r * Math.sin(a)]; }),
  ];
  plan(K, "Kitchen island (1.5 × 0.8 m)", { cat: "Kitchen", src: "plan", note: "250 overhang on the stool side" }, [
    { ...b(6490, 7990, 7090, 7890, TOP - 40, TOP, STONE, { rough: 0.3 }), shape: "prismZ", outline: isl(6490, 250, 7090, 7890) },
    ...cabinet(6760, 7990, 7340, 7870, 0, TOP - 40, "down", 3), { ...b(6530, 6760, 7340, 7870, 0, TOP - 40, OAK, { rough: 0.6 }), shape: "prismZ", outline: [[6760, 7340], [6760, 7870], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * Math.PI; return [6760 - 230 * Math.sin(a), 7605 + 265 * Math.cos(a)]; })] },
    b(7900, 7985, 7336, 7340, 700, 785, WHITE),
  ]);
  for (const [i, x] of [6950, 7520].entries()) at(K, `Island stool ${i + 1}`, { cat: "Furniture", src: "plan", quiet: true }, x, 6900, 0, [b(-180, 180, -180, 180, 620, 660, OAK, { shape: "cylZ", rough: 0.5 }), b(-20, 20, -20, 20, 20, 620, BLACK, { shape: "cylZ" }), b(-190, 190, -190, 190, 0, 20, BLACK, { shape: "cylZ" }), b(-140, 140, -140, 140, 250, 265, BLACK, { shape: "cylZ" })]);
  plan(K, "Island pendants", { cat: "Ceiling & lights", src: "guess", quiet: true }, [6950, 7520].flatMap((x) => [b(x - 5, x + 5, 7485, 7495, 1850, 2600, BLACK, { shape: "cylZ" }), b(x - 90, x + 90, 7400, 7580, 1680, 1850, WARM, { shape: "round", r: 80, glow: 0.8 })]));
  plan(K, "Tall cabinet for the microwave", { cat: "Kitchen", src: "plan", note: "610 wide, 800 deep, up to the beam" }, [
    b(7994, 8600, 7090, 7840, 0, 90, BLACK), ...[7994, 8582].map((x) => b(x, x + 18, 7090, 7890, 90, 2126, OAK)), b(8012, 8582, 7090, 7108, 90, 2126, OAK), ...[90, 760, 1140, 1560, 2108].map((z) => b(8012, 8582, 7108, 7888, z, z + 18, OAK)),
    b(8014, 8580, 7870, 7890, 110, 430, OAK, { rough: 0.6 }), b(8014, 8580, 7870, 7890, 434, 758, OAK, { rough: 0.6 }), b(8014, 8580, 7870, 7890, 1580, 2106, OAK, { rough: 0.6 }),
  ]);
  plan(K, "Microwave", { cat: "Appliances", src: "plan" }, [b(8040, 8555, 7480, 7870, 1158, 1450, "#2b2b2e", { rough: 0.3 }), b(8050, 8420, 7870, 7876, 1175, 1435, "#101113", { rough: 0.1 }), b(8435, 8545, 7870, 7874, 1380, 1425, "#8fd0e0", { glow: 0.8 })]);
  plan(K, "Air fryer", { cat: "Appliances", src: "meeting", quiet: true }, [b(8130, 8460, 7480, 7850, 778, 1090, "#333336", { shape: "round", r: 50, rough: 0.4 }), b(8240, 8350, 7845, 7900, 880, 910, STEEL)]);
  plan(L, "Pantry and coffee counter", { cat: "Carpentry", src: "plan", note: "600 deep along the bathroom wall" }, [...cabinet(8000, 8600, 5185, 7050, 0, TOP - TH, "left", 4), b(7980, 8600, 5183, 7052, TOP - TH, TOP, STONE, { rough: 0.3 }), b(8592, 8600, 5185, 7050, TOP, 1450, "#d9d2c4", { rough: 0.2 })]);
  plan(L, "Pantry fluted-glass cabinets", { cat: "Carpentry", src: "plan", note: "350 deep, lit inside" }, cabinet(8250, 8600, 5185, 7050, 1450, 2400, "left", 4, { glass: true }));
  plan(L, "Coffee machine", { cat: "Appliances", src: "meeting", quiet: true, note: "Water in only; a drain is harder here" }, [b(8180, 8540, 6480, 6780, TOP, 1290, "#c9cacb", { shape: "round", r: 16, metal: 0.3, rough: 0.35 }), b(8130, 8200, 6500, 6760, TOP, 950, BLACK), b(8130, 8190, 6595, 6665, 1120, 1160, BLACK, { shape: "cylX" })]);
  plan(L, "Rice cooker", { cat: "Appliances", src: "meeting", quiet: true }, [b(8210, 8500, 5480, 5740, TOP, 1120, WHITE, { shape: "round", r: 60, rough: 0.35 }), b(8208, 8212, 5570, 5650, 980, 1030, "#8fd0e0", { glow: 0.8 })]);

  // ── Service yard ───────────────────────────────────────────────────────────
  plan(Y, "Tall utility cabinet", { cat: "Carpentry", src: "plan", note: "Backs onto the microwave cabinet, through the opened wall" }, cabinet(8604, 9190, 7094, 7890, 0, 2126, "down", 1, { rows: 2, color: CREAM }));
  const ySink: [number, number, number, number] = [8760, 9200, 9110, 9440];
  plan(Y, "Yard sink above the robot dock", { cat: "Carpentry", src: "plan", note: "Dock bay 600 wide × 480 high under a deep sink for shoes" }, [
    b(8604, 8674, 9052, 9508, 0, TOP - TH, OAK), b(9276, 9294, 9052, 9508, 0, TOP - TH, OAK), b(8674, 9276, 9072, 9508, 480, 498, OAK), b(8674, 9276, 9052, 9072, 480, TOP - TH, OAK), ...cabinet(9294, 9450, 9052, 9508, 0, TOP - TH, "down", 1),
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
  plan(Y, "Worktop over the washer", { cat: "Carpentry", src: "plan", quiet: true }, [b(9450, 10072, 8888, 9508, TOP - TH, TOP, STONE, { rough: 0.3 })]);
  plan(Y, "Ceiling laundry rack (1.8 m)", { cat: "Appliances", src: "meeting", note: "Steigen-type, for king-size bedding" }, [
    b(9500, 9760, 7950, 8950, 2520, 2600, WHITE, { shape: "round", r: 20 }), ...[0, 1, 2, 3].map((k) => b(9320 + k * 195, 9345 + k * 195, 7480, 9280, 2150, 2175, WHITE, { shape: "cylY" })), ...[7700, 9050].map((y) => b(9320, 9930, y, y + 25, 2175, 2200, WHITE)), ...[[9500, 8050], [9745, 8050], [9500, 8830], [9745, 8830]].map(([x, y]) => b(x, x + 8, y, y + 8, 2190, 2520, STEEL)),
  ]);

  // ── Master bedroom ─────────────────────────────────────────────────────────
  plan(M, "Pole-system wardrobe (outer wall)", { cat: "Carpentry", src: "plan", note: "560 deep, open frame on poles" }, [
    ...[3060, 3750, 4500, 5095].map((y) => b(14040, 14070, y, y + 30, 0, 2600, BLACK)), ...[2050, 1050].map((z) => b(14290, 14315, 3070, 4550, z, z + 25, BLACK, { shape: "cylY" })), b(14020, 14560, 3060, 5125, 2150, 2175, OAK), b(14020, 14560, 3060, 5125, 250, 275, OAK),
    ...clothesDown(14080, 14520, 3100, 3730, 2040, 850), ...clothesDown(14080, 14520, 3790, 4480, 1040, 650), ...clothesDown(14080, 14520, 3790, 4480, 2040, 750), b(14040, 14560, 4530, 5125, 700, 725, OAK), b(14040, 14560, 4530, 5125, 1400, 1425, OAK),
  ]);
  plan(M, "Pole-system wardrobe (bath wall)", { cat: "Carpentry", src: "plan", note: "560 deep, turning the corner" }, [
    ...[13130, 13960].map((x) => b(x, x + 30, 4600, 4630, 0, 2600, BLACK)), b(13120, 14010, 4580, 5130, 2150, 2175, OAK), ...cabinet(13120, 14010, 4590, 5130, 0, 760, "up", 2, { rows: 3 }), b(13130, 14000, 4850, 4875, 2050, 2075, BLACK, { shape: "cylX" }), ...clothes(13180, 13950, 4640, 5090, 2060, 1100),
  ]);
  plan(M, "Wardrobe curtain", { cat: "Curtains & rugs", src: "meeting", quiet: true, note: "A curtain instead of wardrobe doors" }, [b(13970, 14000, 3060, 4560, 2560, 2585, WHITE), ...Array.from({ length: 6 }, (_, i) => b(13945, 14025, 3060 + i * 70, 3136 + i * 70, 20, 2560, LINEN, { shape: "cylZ", rough: 1 }))]);
  plan(M, "Dressing table (0.7 m)", { cat: "Furniture", src: "plan", note: "Beside the bathroom door, 450 deep" }, [
    b(12410, 13110, 4685, 5135, 720, 750, OAK, { rough: 0.5 }), b(12420, 13100, 4695, 5130, 600, 720, CREAM), b(12420, 12450, 4695, 4725, 0, 600, OAK), b(13070, 13100, 4695, 4725, 0, 600, OAK), b(12420, 12450, 5100, 5130, 0, 600, OAK), b(13070, 13100, 5100, 5130, 0, 600, OAK),
  ]);
  plan(M, "Dressing mirror", { cat: "Furniture", src: "guess", quiet: true, note: "Faces up the room: check it doesn't reflect the bed" }, [b(12510, 13010, 5105, 5120, 950, 1550, WARM, { shape: "round", r: 7, glow: 0.8 }), b(12520, 13000, 5095, 5106, 960, 1540, "#c9d6da", { shape: "round", r: 5, metal: 0.6, rough: 0.05 })]);
  at(M, "Dressing stool", { cat: "Furniture", src: "plan", quiet: true }, 12760, 4480, 0, [b(-170, 170, -170, 170, 380, 450, FABRIC, { shape: "cylZ", rough: 0.95 }), b(-130, 130, -130, 130, 0, 380, OAK, { shape: "cylZ" })]);
  plan(M, "Blackout curtain", { cat: "Curtains & rugs", src: "plan", quiet: true, note: "Takes 50 of the 650 between the window and the bed" }, curtain(12620, 14430, 396, 20, 2450, "#a89f92"));
  at(M, "Aircon: master bedroom", { cat: "Aircon & fans", src: "meeting", note: "Where the tour photos show it (≈)" }, 11784, 3100, 270, fcu());

  // ── Bathrooms ──────────────────────────────────────────────────────────────
  at(MB, "Master vanity with integrated sink", { cat: "Bathroom", src: "plan", note: "800 × 450" }, 11216, 5660, 270, vanity(800, 450));
  at(MB, "Master bath mirror", { cat: "Bathroom", src: "meeting", quiet: true }, 11012, 5660, 270, mirror(330));
  at(MB, "Master smart toilet", { cat: "Bathroom", src: "plan", note: "About 460 from its middle to the wall, 460 to the vanity" }, 11336, 6520, 270, toilet());
  plan(MB, "Master shower screen and kerb", { cat: "Doors & screens", src: "plan", passable: true, note: "Fixed 1.1 m glass; the shower is about 840 wide" }, [b(12395, 12405, 5880, 6979, 60, 2060, GLASS, { opacity: 0.35, rough: 0.05 }), b(12390, 12410, 5870, 5885, 60, 2060, BLACK), b(12390, 12410, 5880, 6979, 2060, 2075, BLACK), b(12365, 12435, 5240, 6979, 0, 60, "#c4c3bf")]);
  at(MB, "Master rain shower", { cat: "Bathroom", src: "meeting" }, 13180, 6420, 90, shower());
  at(MB, "Master water heater", { cat: "Appliances", src: "meeting", quiet: true }, 13195, 5950, 90, heater());
  at(MB, "Master soap dispensers", { cat: "Bathroom", src: "meeting", quiet: true }, 13195, 6750, 90, dispensers(4));
  at(MB, "Master bath fan", { cat: "Aircon & fans", src: "plan", note: "In the top of the window" }, 11760, 6975, 180, windowFan());
  at(MB, "Master shower floor trap", { cat: "Bathroom", src: "guess", quiet: true, passable: true }, 12980, 6800, 0, trap());

  at(CB, "Common vanity with integrated sink", { cat: "Bathroom", src: "plan", note: "800 × 450" }, 9300, 6754, 180, vanity(800, 450));
  at(CB, "Common bath mirror", { cat: "Bathroom", src: "meeting", quiet: true }, 9300, 6958, 180, mirror(330));
  at(CB, "Common toilet", { cat: "Bathroom", src: "plan", note: "Kept at HDB's position" }, 10555, 5650, 90, toilet());
  plan(CB, "Common shower screen and kerb", { cat: "Doors & screens", src: "plan", passable: true, note: "The shower is about 740 wide, with its floor trap inside the glass" }, [b(10145, 10155, 6060, 6979, 60, 2060, GLASS, { opacity: 0.35, rough: 0.05 }), b(10140, 10160, 6050, 6065, 60, 2060, BLACK), b(10140, 10160, 6060, 6979, 2060, 2075, BLACK), b(10115, 10185, 6060, 6979, 0, 60, "#c4c3bf"), b(10185, 10900, 6060, 6130, 0, 60, "#c4c3bf")]);
  at(CB, "Common rain shower", { cat: "Bathroom", src: "meeting" }, 10840, 6600, 90, shower());
  at(CB, "Common water heater", { cat: "Appliances", src: "meeting", quiet: true }, 10855, 6250, 90, heater());
  at(CB, "Common soap dispensers", { cat: "Bathroom", src: "meeting", quiet: true }, 10855, 6850, 90, dispensers(2));
  at(CB, "Shower floor trap", { cat: "Bathroom", src: "plan", quiet: true, passable: true }, 10630, 6750, 0, trap());
  at(CB, "Floor trap by the sink", { cat: "Bathroom", src: "plan", quiet: true, passable: true }, 9840, 6730, 0, trap());

  // ── Spare bedrooms: loose furniture and standing desks for now ─────────────
  at(B2, "Standing desk (bedroom 2)", { cat: "Furniture", src: "meeting", note: "1.4 × 0.7 m, height-adjustable, facing the window" }, 7190, 830, 0, desk());
  at(B2, "Desk chair (bedroom 2)", { cat: "Furniture", src: "meeting", quiet: true }, 7190, 1400, 180, deskChair());
  plan(B2, "Wardrobe (bedroom 2)", { cat: "Furniture", src: "meeting", note: "6 ft, swing doors" }, cabinet(5755, 6355, 2050, 3880, 0, 2400, "right", 4, { color: CREAM }));
  plan(B2, "Curtains (bedroom 2)", { cat: "Curtains & rugs", src: "guess", quiet: true }, curtain(6270, 8105, 396, 20, 2450, LINEN));
  at(B2, "Aircon: bedroom 2", { cat: "Aircon & fans", src: "meeting" }, 8483, 2000, 90, fcu());
  at(B2, "Ceiling fan: bedroom 2", { cat: "Aircon & fans", src: "meeting", quiet: true }, 7180, 2150, 0, ceilingFan());
  at(B3, "Standing desk (bedroom 3)", { cat: "Furniture", src: "meeting", note: "1.4 × 0.7 m, height-adjustable, facing the window" }, 9900, 830, 0, desk());
  at(B3, "Desk chair (bedroom 3)", { cat: "Furniture", src: "meeting", quiet: true }, 9900, 1400, 180, deskChair());
  plan(B3, "Wardrobe with lit display (bedroom 3)", { cat: "Furniture", src: "meeting", note: "5 ft of doors and 3 ft of lit glass" }, [...cabinet(10965, 11565, 1440, 2960, 0, 2400, "left", 3, { color: CREAM }), ...cabinet(10965, 11565, 2960, 3880, 0, 2400, "left", 2, { glass: true })]);
  plan(B3, "Curtains (bedroom 3)", { cat: "Curtains & rugs", src: "guess", quiet: true }, curtain(9550, 11310, 396, 20, 2450, LINEN));
  at(B3, "Aircon: bedroom 3", { cat: "Aircon & fans", src: "meeting" }, 11448, 900, 90, fcu());
  at(B3, "Ceiling fan: bedroom 3", { cat: "Aircon & fans", src: "meeting", quiet: true }, 9850, 2150, 0, ceilingFan());

  // ── Inside doors, as HDB draws them, and the ledge ─────────────────────────
  const door: Info = { cat: "Doors & screens", src: "plan", passable: true, quiet: true, note: "Drawn open; tap to swing it" };
  plan(B2, "Bedroom 2 door", door, leaf(8485, 3900, 930, "up", -90));
  plan(B3, "Bedroom 3 door", door, leaf(8832, 3900, 930, "up", 90));
  plan(M, "Master bedroom door", door, leaf(10305, 4075, 930, "right", 90));
  plan(MB, "Master bath door", door, leaf(11515, 5220, 840, "down", -90));
  plan(CB, "Common bath door", door, leaf(8937, 5220, 930, "down", -90));
  plan("outside", "Aircon outdoor unit (System 5)", { cat: "Aircon & fans", src: "meeting", note: "On the air-con ledge" }, [
    b(10920, 13500, 7100, 7900, -120, -20, "#b9b5ad"), b(12300, 13240, 7330, 7660, 40, 1380, "#e4e3de", { shape: "round", r: 20 }), ...[380, 1020].map((z) => b(12370, 12950, 7655, 7668, z - 270, z + 270, "#6f7274", { shape: "cylY" })), b(12340, 12440, 7340, 7650, -20, 40, BLACK), b(13100, 13200, 7340, 7650, -20, 40, BLACK),
  ]);
  return out;
}

export const FITOUT = build();
