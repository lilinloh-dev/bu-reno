import type { Part } from "./furniture3d";

const TOILET = { d: 700 };
const WHITE = "#f5f4f1", SEAT = "#fbfaf8";
const BACK = -TOILET.d / 2, FRONT = TOILET.d / 2;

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

/** An electric one-piece bowl with no tank (400 × 700, about 510 high): a stand-in, not a shop's model. Back to the wall along -y; the lid lifts when tapped. */
export function smartToiletParts(): Part[] {
  const out: Part[] = [], HALF = 200, R = 400, LAYERS = 28, step = R / LAYERS, hinge = -95;
  // A straight skirted body, hollow from 200 up.
  for (let i = 0; i < LAYERS; i++) {
    const t = (i + 0.5) / LAYERS, wide = Math.sqrt(t), z = i * step, k = Math.sqrt(Math.max(0, (z - 200) / (R - 200)));
    out.push(flat(dee(150 + 46 * wide, BACK, 255 + 90 * wide, 190), z, z + step, WHITE, z > 200 ? { hole: oval(55 + 80 * k, 65 + 100 * k, 95 + 35 * k) } : {}));
  }
  out.push(flat(oval(70, 85, 100), 212, 216, "#cfe0e6", { rough: 0.05 }));
  // The housing with the heater, pump and nozzle, its display, and the side buttons.
  const top = 512, side: P2[] = [[BACK, R], [hinge, R], [hinge, R + 62], [hinge - 40, top - 8], [hinge - 60, top], [BACK + 14, top], [BACK, top - 14]];
  out.push({ x0: -HALF, x1: HALF, y0: BACK, y1: hinge, z0: R, z1: top, color: SEAT, shape: "prismX", outline: side, rough: 0.2 });
  out.push({ x0: -45, x1: 45, y0: -250, y1: -222, z0: top, z1: top + 1, color: "#8fd0e0", glow: 0.8 });
  out.push({ x0: HALF, x1: HALF + 2, y0: -230, y1: -130, z0: R + 30, z1: R + 62, color: "#2b2b2e", rough: 0.2 });
  out.push(flat(dee(HALF - 6, hinge, FRONT - 6, 200), R + 4, R + 28, SEAT, { hole: oval(118, 150, 120), rough: 0.25 }));
  out.push(flat(dee(HALF - 2, hinge + 2, FRONT, 202), R + 34, R + 56, SEAT, { rough: 0.25, door: { id: "lid", x: 0, y: hinge, tip: R + 56, swing: -97 } }));
  return out;
}
