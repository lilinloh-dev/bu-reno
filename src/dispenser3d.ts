import { COUNTER, type Machine } from "./counter3d";
import type { Part } from "./furniture3d";

/**
 * The countertop water dispensers we're choosing between for the dry pantry, each at its listed size (width × depth ×
 * height, mm) and drawn from its shop's photos, so allow a centimetre or two on the spout, tray and how the depth is shared out.
 */
const PLUMBED = "Needs a cold water inlet with a shut-off valve and its own power point; the pipe and plug aren't drawn";
export const DISPENSERS: Machine[] = [
  { id: "wellno-flo", brand: "Wellno", name: "Wellno Flo", colour: "White", hex: "#f2f2f0", w: 130, d: 440, h: 370, about: "5, 25, 45, 70, 95°C · 28 cm under the spout", price: "S$999", page: "https://wellno.sg/products/flo-tankless-hot-cold-water-dispenser", shop: "Wellno", needs: PLUMBED },
  { id: "wells-slim-one", brand: "Wells", name: "Wells Slim One", colour: "Marble White", hex: "#e8e4de", w: 160, d: 450, h: 360, about: "Cold, mild cold, 27, 40, 50, 60, 70, 85°C · spout looks about 21 cm up", price: "S$2,080", page: "https://www.wellssingapore.com/water-dispenser/wells-slim-one-water-purifier/", shop: "Wells", needs: PLUMBED },
  { id: "happie-joy", brand: "Happie", name: "Happie Joy", colour: "Snow White", hex: "#f1f1f2", w: 168, d: 517, h: 419, about: "Two cold levels (to 4°C), 27, 45, 75, 85°C · spout adjusts", price: "S$2,488", page: "https://megafurniture.sg/products/happie-joy-water-purifier", shop: "Megafurniture", needs: PLUMBED },
];

type P2 = [number, number];
const arc = (x: number, y: number, r: number, from: number, to: number, n = 8): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
const STEEL = "#b4b6b8", DARK = "#2b2c2e";

/** Its parts, back along -y and spout facing +y, standing on the counter. */
export function dispenserParts(m: Machine): Part[] {
  const out: Part[] = [], up = COUNTER.top, W = m.w / 2;
  // x from its middle, y from its back, z from the counter.
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) =>
    out.push({ x0, x1, y0: y0 - m.d / 2, y1: y1 - m.d / 2, z0: z0 + up, z1: z1 + up, color, rough: 0.35, ...(color === m.hex ? { glow: 0.1 } : {}), ...more });
  const plate = (y0: number, y1: number, o: P2[], color: string, more: Partial<Part> = {}) =>
    add(Math.min(...o.map((p) => p[0])), Math.max(...o.map((p) => p[0])), y0, y1, Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[1])), color, { shape: "prismY", outline: o.map(([x, z]): P2 => [x, z + up]), ...more });
  const slab = (z0: number, z1: number, o: P2[], color: string, more: Partial<Part> = {}) =>
    add(Math.min(...o.map((p) => p[0])), Math.max(...o.map((p) => p[0])), Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[1])), z0, z1, color, { shape: "prismZ", outline: o.map(([x, y]): P2 => [x, y - m.d / 2]), ...more });
  const rod = (x: number, y: number, r: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) => add(x - r, x + r, y - r, y + r, z0, z1, color, { shape: "cylZ", ...more });
  /** A water drop, drawn on a front at y. */
  const drop = (x: number, z: number, s: number, y: number, color: string) => plate(y, y + 0.5, [[x, z + 1.9 * s], ...arc(x, z, s, 150, 390, 14)], color, { glow: 0.9 });
  const mark = (x: number, z: number, w: number, h: number, y: number) => add(x - w / 2, x + w / 2, y, y + 0.4, z - h / 2, z + h / 2, "#ffffff", { glow: 0.7 });

  if (m.id === "wellno-flo") {
    // Body, with the line under its lid and the vents low on each side.
    add(-W, W, 0, 300, 4, 370, m.hex, { shape: "round", r: 4 });
    for (const s of [-1, 1]) {
      add(s < 0 ? -W - 0.3 : W - 0.1, s < 0 ? -W + 0.1 : W + 0.3, 2, 298, 302, 303.2, "#c4c4c2");
      for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) add(s < 0 ? -W - 0.4 : W - 0.1, s < 0 ? -W + 0.1 : W + 0.4, 14 + k * 5, 17 + k * 5, 62 + i * 42, 98 + i * 42, "#a9aaaa");
    }
    add(-W, W, 2, 298, 0, 5, DARK);
    // Frame either side of the recessed front.
    for (const s of [-1, 1]) add(s * (W - 4) - 4, s * (W - 4) + 4, 298, 308, 4, 296, m.hex);
    // Head with its touch panel, and the spout.
    add(-W, W, 296, 432, 290, 370, m.hex, { shape: "round", r: 4 });
    add(-W + 3, W - 3, 431, 433.5, 293, 367, "#d6d7d7", { rough: 0.08, glow: 0.25 });
    for (const x of [-42, 0, 42]) { mark(x, 360, 24, 2, 433.5); mark(x, 341, 6, 9, 433.5); if (x) mark(x, 314, 7, 8, 433.5); }
    drop(0, 312, 5, 433.5, "#2f3df0");
    rod(0, 372, 13, 281, 291, m.hex); rod(0, 372, 8, 272, 282, STEEL, { metal: 0.4 });
    // Drip tray with its steel grille.
    add(-59, 59, 300, 440, 3, 38, m.hex, { shape: "round", r: 4 });
    add(-53, 53, 308, 433, 38, 40, STEEL, { metal: 0.3, rough: 0.3 });
    for (let i = 0; i < 12; i++) add(-47, 47, 314 + i * 10, 318.5 + i * 10, 40, 40.5, "#5b5d60");
    rod(0, 371, 12, 40, 41, DARK);
    return out;
  }

  if (m.id === "wells-slim-one") {
    // A plain slab of a body with one line across its front.
    add(-W + 1.5, W - 1.5, 0, 352, 4, 360, m.hex, { shape: "round", r: 6, rough: 0.55 });
    add(-W + 4, W - 4, 4, 348, 0, 6, DARK);
    add(-W + 2, W - 2, 351.6, 352.4, 222.5, 223.8, "#aaa39a");
    // Its faint display, and the brushed champagne spout.
    for (const [x, w] of [[-60, 4], [-34, 24], [2, 12], [34, 6], [58, 7]]) mark(x, 332, w, w > 10 ? 9 : 7, 352);
    rod(0, 372, 23, 224, 305, "#b8aa9b", { metal: 0.25, rough: 0.3, glow: 0.3 });
    add(-23, 23, 346, 372, 224, 305, "#b8aa9b", { metal: 0.25, rough: 0.3, glow: 0.3 });
    rod(0, 372, 23.2, 304, 306, "#8f8376"); rod(0, 374, 11, 213, 225, "#e6e6e4", { opacity: 0.8 });
    add(-16, 16, 352, 352.5, 50, 55, "#b3a99c");
    // Tray along the front.
    add(-W, W, 346, 450, 0, 26, m.hex, { shape: "round", r: 7, rough: 0.55 });
    add(-62, 62, 360, 440, 26, 26.8, "#cfc9c0"); add(-10, 10, 394, 406, 26.8, 27.3, "#8f887e");
    return out;
  }

  // Happie Joy: a rounded body with a narrower, taller spine that carries the head forward over the tray.
  add(-W, W, 0, 392, 6, 372, m.hex, { shape: "round", r: 24 });
  for (const s of [-1, 1]) for (let k = 0; k < 11; k++) add(s < 0 ? -W - 0.3 : W - 0.3, s < 0 ? -W + 0.3 : W + 0.3, 34, 46, 130 + k * 14, 135 + k * 14, "#b3b4b6");
  add(-65, 65, 6, 482, 292, 419, m.hex, { shape: "round", r: 18 });
  add(-58, 58, 380, 474, 284, 294, "#dcdde0", { shape: "round", r: 4 });
  add(-60, 60, 390, 394, 36, 290, "#f6f6f7");
  // Its lit buttons and steel spout.
  for (const x of [-30, 0]) mark(x, 372, 8, 8, 482);
  drop(30, 371, 3.2, 482, "#cfe6f7"); drop(0, 332, 6.5, 482, "#bfe0f7"); mark(0, 402, 24, 4, 482);
  rod(0, 428, 13, 260, 286, STEEL, { metal: 0.4, rough: 0.22 });
  // Base and tray, rounded at the front.
  const tray = (g: number): P2[] => [[-W + g, 380], ...arc(-W + 50, 467, 50 - g, 180, 90), ...arc(W - 50, 467, 50 - g, 90, 0), [W - g, 380]];
  slab(0, 32, tray(0), m.hex); slab(32, 33, tray(12), "#dcdde0"); slab(33, 33.6, tray(40), "#c3c5c8");
  return out;
}
