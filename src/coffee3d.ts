import { COUNTER, type Machine } from "./counter3d";
import type { Part } from "./furniture3d";

/**
 * The coffee machines for the dry pantry (the CitiZ Platinum is the one we've decided on), each at its listed size (width × depth × height, mm)
 * and drawn from Nespresso's product photos. There's no straight side view of either, so how the depth is shared out
 * (water tank, body, cup support) is an estimate.
 */
export const COFFEE_MACHINES: Machine[] = [
  { id: "citiz-platinum", brand: "Nespresso", name: "CitiZ Platinum", colour: "Titan", hex: "#9b9da0", w: 130, d: 389, h: 277, about: "Espresso, lungo, two Americanos and hot water · 1 L tank", price: "S$359", page: "https://www.nespresso.com/sg/en/order/machines/original/citiz-platinum-titan", shop: "Nespresso", needs: "Needs a power point; its tank is filled by hand" },
  { id: "essenza-mini", brand: "Nespresso", name: "Essenza Mini", colour: "Pure White", hex: "#f3f2ee", w: 84, d: 330, h: 204, about: "Espresso and lungo · 0.6 L tank", price: "S$219", page: "https://www.nespresso.com/sg/en/order/machines/original/essenza-mini-pure-white", shop: "Nespresso", needs: "Needs a power point; its tank is filled by hand" },
];

type P2 = [number, number];
const arc = (x: number, z: number, r: number, from: number, to: number, n = 8): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + r * Math.cos(t), z + r * Math.sin(t)]; });
/** An upside-down U, `t` thick: the case's two sides and its top, as seen from the front. */
const shell = (half: number, z0: number, z1: number, r: number, t: number): P2[] => [
  [half, z0], ...arc(half - r, z1 - r, r, 0, 90), ...arc(-half + r, z1 - r, r, 90, 180), [-half, z0],
  [-half + t, z0], ...arc(-half + r, z1 - r, r - t, 180, 90), ...arc(half - r, z1 - r, r - t, 90, 0), [half - t, z0],
];
const BLACK = "#1b1b1d", DEEP = "#0c0c0d", CHROME = "#cfd1d3", CLEAR = "#dfe9ec";

/** Its parts, back along -y and spout facing +y, standing on the counter. */
export function coffeeParts(m: Machine): Part[] {
  const out: Part[] = [], up = COUNTER.top;
  // x from its middle, y from its back, z from the counter.
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) =>
    out.push({ x0, x1, y0: y0 - m.d / 2, y1: y1 - m.d / 2, z0: z0 + up, z1: z1 + up, color, rough: 0.35, ...(color === BLACK ? { glow: 0.15 } : {}), ...more });
  /** A flat shape seen from the front, from y0 to y1. */
  const plate = (y0: number, y1: number, o: P2[], color: string, more: Partial<Part> = {}) =>
    add(Math.min(...o.map((p) => p[0])), Math.max(...o.map((p) => p[0])), y0, y1, Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[1])), color, { shape: "prismY", outline: o.map(([x, z]): P2 => [x, z + up]), ...more });
  /** A shape seen from above, from z0 to z1. */
  const slab = (z0: number, z1: number, o: P2[], color: string, more: Partial<Part> = {}) =>
    add(Math.min(...o.map((p) => p[0])), Math.max(...o.map((p) => p[0])), Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[1])), z0, z1, color, { shape: "prismZ", outline: o.map(([x, y]): P2 => [x, y - m.d / 2]), ...more });
  const disc = (x: number, y: number, r: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) => add(x - r, x + r, y - r, y + r, z0, z1, color, { shape: "cylZ", ...more });
  /** Rows of round dimples on the black panel behind the cup. */
  const dimples = (y: number, half: number, z0: number, z1: number, step: number) => {
    const across = Math.floor((2 * half) / step), down = Math.floor((z1 - z0) / step);
    for (let i = 0; i < across; i++) for (let k = 0; k < down; k++) { const x = (i - (across - 1) / 2) * step, z = z0 + (k + 0.5) * step, r = step * 0.36; add(x - r, x + r, y, y + 0.6, z - r, z + r, "#050506", { shape: "cylY", rough: 0.9 }); }
  };
  /** A cup stand: a bright disc with dark rings cut in it. */
  const stand = (y: number, r: number, z: number, color: string) => { for (const [k, c] of [[0.84, DEEP], [0.74, color], [0.58, DEEP], [0.48, color], [0.32, DEEP], [0.22, color]] .entries()) disc(0, y, r * (c[0] as number), z, z + 0.6 * (k + 1), c[1] as string); };

  if (m.id === "essenza-mini") {
    // Water tank behind, a little lower than the case.
    slab(6, 172, [...arc(0, 34, 34, 180, 360).map(([x, y]): P2 => [x, y]), [34, 62], [-34, 62]], CLEAR, { opacity: 0.35, rough: 0.05 });
    slab(8, 130, [...arc(0, 34, 31, 180, 360), [31, 60], [-31, 60]], "#cfe4ea", { opacity: 0.4, rough: 0.05 });
    slab(172, 184, [...arc(0, 34, 34, 180, 360), [34, 62], [-34, 62]], BLACK);
    // White case over a black core.
    plate(60, 272, shell(42, 4, 200, 11, 3.5), m.hex, { rough: 0.28, glow: 0.12 });
    add(-38, 38, 62, 218, 2, 195, BLACK);
    add(-38.5, 38.5, 216, 269, 122, 196, BLACK, { shape: "round", r: 5, rough: 0.16 });
    dimples(218, 37, 44, 120, 8.2);
    add(-9, 9, 236, 256, 112, 124, DEEP);
    // Black strip, lever and its two cup buttons on top.
    add(-25, 25, 140, 268, 199, 201.5, BLACK);
    add(-25, 25, 205, 276, 199, 204, BLACK, { shape: "round", r: 2.4, rough: 0.2 });
    disc(0, 168, 16, 201.5, 202, DEEP);
    for (const [x, r] of [[-13, 4], [13, 5.5]]) { disc(x, 104, 8, 200, 201, BLACK); disc(x, 104, r, 201, 201.4, "#e9e9e7"); disc(x, 104, r - 1.3, 201.4, 201.7, BLACK); }
    // Drip tray, rounded at the front.
    slab(0, 40, [[-41, 214], ...arc(-29, 318, 12, 180, 90), ...arc(29, 318, 12, 90, 0), [41, 214]], BLACK, { rough: 0.5 });
    slab(40, 41, [[-36, 220], ...arc(-26, 314, 10, 180, 90), ...arc(26, 314, 10, 90, 0), [36, 220]], DEEP, { rough: 0.7 });
    for (const x of [-27, -18, -9, 0, 9, 18, 27]) add(x - 1.8, x + 1.8, 224, 320, 41, 43, "#2a2a2c");
    return out;
  }

  // CitiZ Platinum. The black base runs the whole depth, round at both ends.
  slab(0, 26, [...arc(0, 65, 65, 180, 360, 16), ...arc(0, 324, 65, 0, 180, 16)], BLACK, { rough: 0.55 });
  // Water tank, its lid nearly level with the case.
  const tank = (g: number): P2[] => [...arc(0, 66 - g / 2, 58 - g, 180, 360, 16), [58 - g, 90 - g], [-58 + g, 90 - g]];
  slab(26, 246, tank(0), CLEAR, { opacity: 0.35, rough: 0.05 });
  slab(28, 180, tank(3), "#cfe4ea", { opacity: 0.4, rough: 0.05 });
  slab(246, 258, tank(0), BLACK);
  // Brushed steel sides over a black core.
  plate(92, 314, shell(52, 22, 260, 17, 3), m.hex, { rough: 0.3, metal: 0.35, glow: 0.12 });
  add(-48.5, 48.5, 94, 262, 24, 250, BLACK);
  plate(260, 310, [...arc(33, 241, 15, 0, 90), ...arc(-33, 241, 15, 90, 180), [-48.5, 164], [48.5, 164]], BLACK);
  dimples(262, 47, 30, 162, 9.4);
  // The round brewing head, its nose and the spout.
  add(-40, 40, 308, 334, 170, 250, BLACK, { shape: "lathe", outline: ([[0, 334], [16, 333], [30, 328], [38, 320], [40, 308]] as P2[]).map(([r, y]): P2 => [r, y - m.d / 2]), rough: 0.14 });
  add(-10, 10, 318, 356, 180, 240, BLACK, { shape: "round", r: 9, rough: 0.14 });
  disc(0, 338, 7, 166, 184, BLACK);
  // Black strip down the middle of the top, running on into the lever's loop.
  add(-27, 27, 92, 228, 259, 261.5, BLACK);
  add(-27, 27, 229.5, 326, 259, 263, BLACK, { shape: "round", r: 2 });
  out.push({ x0: -27, x1: 27, y0: 322 - m.d / 2 - 4, y1: 340 - m.d / 2 + 4, z0: up + 254, z1: up + 277, color: BLACK, rough: 0.2, glow: 0.15, shape: "tube", r: 4.5, path: [[-22, 322, 259], [-19, 334, 268], [-8, 340, 272.5], [8, 340, 272.5], [19, 334, 268], [22, 322, 259]].map(([x, y, z]): [number, number, number] => [x, y - m.d / 2, z + up]) });
  // Five buttons, tank to lever: Americano XL, Americano, hot water (the drop), lungo, espresso.
  disc(0, 106, 1.3, 261.5, 262, "#8d8f92");
  for (const [y, k] of [[122, 1], [141, 0.92], [162, 0], [184, 0.78], [202, 0.6]]) {
    disc(0, y, k ? 7 : 5.4, 261.5, 262.6, "#343437");
    const cup = (s: number): P2[] => [[-3.6 * s, y - 3.4 * s], [3.6 * s, y - 3.4 * s], [2.8 * s, y + 3.4 * s], [-2.8 * s, y + 3.4 * s]];
    const drop: P2[] = [[0, y - 3.2], ...arc(0, y + 0.8, 1.9, -20, 200, 10)];
    slab(262.6, 263, k ? cup(k) : drop, "#f4f4f2", { glow: 0.5 });
    if (k) slab(263, 263.3, cup(k * 0.68), "#343437");
  }
  // The fold-down cup support, and the tray in the base.
  disc(0, 326, 50, 63, 71, CHROME, { metal: 0.3, rough: 0.25 });
  stand(326, 50, 71, CHROME);
  for (const s of [-1, 1]) add(s * 44 - 4, s * 44 + 4, 262, 300, 52, 70, BLACK);
  disc(0, 326, 54, 26, 28, DEEP);
  return out;
}
