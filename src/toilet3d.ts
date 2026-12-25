import type { Part } from "./furniture3d";

/**
 * TOTO Washlet S5, TCF34461GSG (382 × 533 × 139 mm, the shops' listed size), on a close-coupled bowl.
 *
 * The Washlet is only the seat, so the bowl under it is one it's sold with in Singapore: TOTO C769CESI, 396 × 700 × 748 mm.
 * The overall sizes are the shops'; the rim's height and the curves are by eye, not from TOTO's drawings.
 */
export const WASHLET_S5 = { w: 382, d: 533, h: 139 };
export const TOILET = { w: 396, d: 700, h: 748 };

const WHITE = "#f5f4f1", SEAT = "#fbfaf8", SHADE = "#dfe0de", STEEL = "#b9bcc0";
const BACK = -TOILET.d / 2, FRONT = TOILET.d / 2, RIM = 385;

type P2 = [number, number];
/** A D from above: straight back and sides, then a rounded front that starts `nose` short of its tip. */
const dee = (half: number, back: number, front: number, nose: number): P2[] => [
  [-half, back], [half, back],
  ...Array.from({ length: 33 }, (_, i): P2 => { const t = (i * Math.PI) / 32; return [half * Math.cos(t), front - nose + nose * Math.sin(t)]; }),
];
const oval = (rx: number, ry: number, cy: number): P2[] => Array.from({ length: 40 }, (_, i) => { const t = (i * Math.PI) / 20; return [rx * Math.cos(t), cy + ry * Math.sin(t)]; });
/** A flat shape from above, z0–z1 off the floor. */
const flat = (outline: P2[], z0: number, z1: number, color: string, more: Partial<Part> = {}): Part => {
  const x = outline.map((p) => p[0]), y = outline.map((p) => p[1]);
  return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), z0, z1, color, rough: 0.2, shape: "prismZ", outline, ...more };
};

/** Its parts, tank against the wall along -y and seat facing +y. The lid lifts when tapped. */
export function washletS5Parts(): Part[] {
  const out: Part[] = [];
  // Bowl: a skirted foot widening to the rim, hollow from 200 up.
  const LAYERS = 28, step = RIM / LAYERS;
  for (let i = 0; i < LAYERS; i++) {
    const t = (i + 0.5) / LAYERS, out1 = t ** 1.8, z = i * step, k = Math.max(0, (z - 200) / (RIM - 200));
    const inside = Math.sqrt(k);
    out.push(flat(dee(122 + 63 * out1, BACK + 10, 215 + 125 * out1, 150 + 40 * out1), z, z + step, WHITE,
      z > 200 ? { hole: oval(55 + 80 * inside, 65 + 100 * inside, 95 + 35 * inside) } : {}));
  }
  out.push(flat(oval(70, 85, 100), 212, 216, "#cfe0e6", { rough: 0.05 }));
  // Tank, its lid and the flush button.
  out.push({ x0: -188, x1: 188, y0: BACK, y1: -190, z0: RIM - 25, z1: 716, color: WHITE, shape: "round", r: 24, rough: 0.2 });
  out.push({ x0: -198, x1: 198, y0: BACK, y1: -184, z0: 714, z1: 745, color: WHITE, shape: "round", r: 12, rough: 0.2 });
  out.push({ x0: -24, x1: 24, y0: -291, y1: -243, z0: 744, z1: TOILET.h, color: STEEL, shape: "cylZ", rough: 0.3, metal: 0.4 });

  // Washlet: the housing at the back with the heater and nozzle, the seat, and the lid sloping down to the front.
  const W = WASHLET_S5.w / 2, back = FRONT - WASHLET_S5.d, hinge = -45, top = RIM + WASHLET_S5.h;
  const side: P2[] = [[back, RIM], [hinge, RIM], [hinge, RIM + 82], [hinge - 45, RIM + 118], [hinge - 85, top], [back + 14, top], [back, top - 14]];
  out.push({ x0: -W, x1: W, y0: back, y1: hinge, z0: RIM, z1: top, color: SEAT, shape: "prismX", outline: side, rough: 0.25 });
  out.push({ x0: W - 1, x1: W + 0.5, y0: hinge - 75, y1: hinge - 25, z0: RIM + 28, z1: RIM + 40, color: SHADE });
  out.push(flat(dee(W - 3, hinge, FRONT - 4, 190), RIM + 6, RIM + 34, SEAT, { hole: oval(118, 150, 125), rough: 0.25 }));
  const lid = { id: "lid", x: 0, y: hinge, tip: RIM + 62, swing: -97 };
  out.push(flat(dee(W, hinge + 2, FRONT, 192), RIM + 44, RIM + 66, SEAT, { tilt: -2.5, rough: 0.25, door: lid }));
  return out;
}
