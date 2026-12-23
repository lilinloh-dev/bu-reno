import type { Dims, Part } from "./furniture3d";

/**
 * Samsung WD12BB944DGBSP: 12/8 kg Bespoke washer dryer in black (600 × 695 × 850 mm).
 *
 * The overall size is the shop's. Everything on it is scaled off its product photos: the front, side, back and
 * door-open views for the big shapes, and the large angled one for the control panel, handle groove and filter
 * flap. The photos are small, so allow about a centimetre. The drum's depth is a guess.
 */
export const WD12BB: Dims = { w: 600, d: 695, h: 850 };

const CASE = "#36373b", RIDGE = "#46474c", BLACK = "#0d0d0f", PALE = "#d9dadd", STEEL = "#c9ccd0";

type P2 = [number, number];
/** A rounded rectangle as points; `top` rounds the two upper corners differently. */
function rounded(a0: number, a1: number, z0: number, z1: number, r: number, top = r): P2[] {
  const at = (a: number, z: number, q: number, from: number): P2[] =>
    Array.from({ length: 9 }, (_, i) => { const t = ((from + (i * 90) / 8) * Math.PI) / 180; return [a + q * Math.cos(t), z + q * Math.sin(t)]; });
  return [...at(a1 - r, z0 + r, r, 270), ...at(a1 - top, z1 - top, top, 0), ...at(a0 + top, z1 - top, top, 90), ...at(a0 + r, z0 + r, r, 180)];
}
const circle = (x: number, z: number, r: number): P2[] => Array.from({ length: 72 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 36), z + r * Math.sin((i * Math.PI) / 36)]);

/** Its parts, back along -y and door facing +y, stretched if it's given another size. */
export function wd12bbParts(dims: Dims): Part[] {
  const out: Part[] = [];
  let on: Part["door"];
  // Measured from the front's bottom left: x to the right, y from the back, z up.
  const f = WD12BB.d, back = 42, cx = 300, cz = 458;
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) =>
    out.push({ x0, x1, y0, y1, z0, z1, color, rough: 0.5, glow: 0.45, door: on, ...more });
  /** A flat shape in x and z, from y0 to y1. */
  const plate = (y0: number, y1: number, outline: P2[], color: string, more: Partial<Part> = {}) => {
    const a = outline.map((p) => p[0]), z = outline.map((p) => p[1]);
    add(Math.min(...a), Math.max(...a), y0, y1, Math.min(...z), Math.max(...z), color, { shape: "prismY", outline, ...more });
  };
  /** A flat shape in y and z, from x0 to x1. */
  const slab = (x0: number, x1: number, outline: P2[], color: string, more: Partial<Part> = {}) => {
    const a = outline.map((p) => p[0]), z = outline.map((p) => p[1]);
    add(x0, x1, Math.min(...a), Math.max(...a), Math.min(...z), Math.max(...z), color, { shape: "prismX", outline, ...more });
  };
  /** A turned shape round a line along y through (x, z): [radius, y] from one end to the other. */
  const turned = (x: number, z: number, outline: P2[], color: string, more: Partial<Part> = {}) => {
    const r = Math.max(...outline.map((p) => p[0])), y = outline.map((p) => p[1]);
    add(x - r, x + r, Math.min(...y), Math.max(...y), z - r, z + r, color, { shape: "lathe", outline, ...more });
  };

  // Case: its sides follow the handle groove under the control panel, which slopes back out to the front.
  const side: P2[] = [[back, 20], [f - 2, 20], [f - 2, 716], [f - 20, 738], [f - 20, 750], [f - 20, 812], [back, 812]];
  slab(4, 10, side, CASE); slab(590, 596, side, CASE);
  add(10, 590, back, back + 6, 20, 812, CASE);
  add(10, 590, back, f - 4, 20, 26, CASE);
  // Pressed panels on both sides: three rounded frames, one inside the other.
  for (const [y0, y1, z0, z1, r] of [[90, 590, 58, 772, 60], [150, 519, 121, 703, 45], [212, 463, 180, 649, 34]])
    for (const [x0, x1] of [[0.5, 4], [596, 599.5]])
      slab(x0, x1, rounded(y0, y1, z0, z1, r), RIDGE, { hole: rounded(y0 + 16, y1 - 16, z0 + 16, z1 - 16, r - 12) });
  // Lid, sloping in underneath at the back where it runs out over the hoses.
  slab(0, 600, [[28, 812], [f - 30, 812], [f - 30, 838], [f, 838], [f, 847], [f - 3, 850], [3, 850], [0, 847], [0, 838]], "#3c3d42");
  add(26, 574, 40, f - 34, 849, 850.6, "#2c2d31");

  // Front below the groove, with the opening for the drum, and the groove itself.
  plate(f - 8, f, rounded(2, 598, 20, 716, 4), "#ffffff", { hole: circle(cx, cz, 186), skin: "brushed", rough: 0.42, metal: 0.1, glow: 0.9 });
  slab(2, 598, [[f - 24, 716], [f, 716], [f - 20, 738], [f - 24, 738]], "#3b3c40");
  add(2, 598, f - 24, f - 20, 738, 750, BLACK);
  add(36, 168, f - 20, f - 14, 730, 750, "#050506"); // finger hold of the detergent drawer
  slab(214, 215, [[f - 24, 714], [f + 0.5, 716], [f - 19.5, 738.5], [f - 24, 738.5]], "#101012"); // drawer's edge
  // Filter flap: a fine line round it, bottom right.
  plate(f, f + 0.6, rounded(386, 545, 31, 151, 9), "#0c0c0e", { hole: rounded(387.5, 543.5, 32.5, 149.5, 8) });
  plate(f, f + 0.4, rounded(385, 546, 30, 152, 10), "#626368", { hole: rounded(386, 545, 31, 151, 9) });

  // Control panel: one black glass strip, the detergent drawer on its left.
  add(2, 598, f - 40, f - 1, 750, 838, "#151517", { shape: "round", r: 3 });
  add(4, 596, f - 0.5, f - 0.5, 751, 837, "#ffffff", { shape: "panel", skin: "washer", rough: 0.25, glow: 0.9 });
  turned(304, 794, [[33, f - 1], [33, f + 1], [30, f + 2]], "#050506");
  turned(304, 794, [[29, f], [29, f + 14], [27.5, f + 16], [0, f + 16]], "#a9abaf", { rough: 0.3, metal: 0.2 });
  add(276.5, 331.5, f + 16.3, f + 16.3, 766.5, 821.5, "#ffffff", { shape: "panel", skin: "knob", rough: 0.3, glow: 0.7 });

  // Drum, seen with the door open: a dark surround, the grey rubber seal, then the steel drum with its paddles.
  turned(cx, cz, [[242, f + 0.2], [242, f + 0.8], [186, f + 0.8], [186, f - 8]], "#1b1b1e", { rough: 0.4 });
  turned(cx, cz, [[186, f - 2], [180, f + 1], [170, f - 8], [164, f - 30], [178, f - 52], [166, f - 70]], "#5c616b", { rough: 0.8, glow: 0.3 });
  const deep = f - 460;
  turned(cx, cz, [[166, f - 70], [236, f - 90], [240, f - 110], [240, deep]], STEEL, { rough: 0.35, metal: 0.25, glow: 0.18 });
  turned(cx, cz, [[240, deep], [0, deep - 1]], STEEL, { rough: 0.35, metal: 0.2, glow: 0.15 });
  add(cx - 236, cx + 236, deep + 3, deep + 3, cz - 236, cz + 236, "#ffffff", { shape: "panel", skin: "drum", rough: 0.35, glow: 0.35 });
  for (const a of [90, 210, 330]) {
    const x = cx + 214 * Math.cos((a * Math.PI) / 180), z = cz + 214 * Math.sin((a * Math.PI) / 180);
    add(x - 26, x + 26, deep + 10, f - 120, z - 26, z + 26, "#b4b7bc", { shape: "cylY", rough: 0.4, glow: 0.2 });
  }
  add(508, 516, f, f + 2, cz - 22, cz + 22, "#0a0a0b"); // catch the door locks into
  for (const z of [cz - 14, cz + 14]) add(510, 514, f + 2, f + 3, z - 2, z + 2, PALE);

  // Back: the steel cover over the motor, and the drain hose looped round it.
  plate(back - 6, back, rounded(124, 485, 75, 626, 30, 165), "#a3a6aa", { rough: 0.4, metal: 0.2, glow: 0.2 });
  turned(302, 460, [[112, back - 6], [104, back - 12], [76, back - 12], [70, back - 8], [0, back - 8]], "#b2b5b9", { rough: 0.4, metal: 0.2, glow: 0.2 });
  const hose: [number, number, number][] = [[555, 24, 140], [530, 22, 420], [516, 22, 690], [440, 20, 752], [160, 20, 752], [110, 22, 690], [96, 22, 400], [95, 24, 160]];
  add(83, 567, 8, 36, 128, 764, "#8b8e93", { shape: "tube", path: hose, r: 12, glow: 0.2 });
  for (const x of [250, 210]) turned(x, 785, [[0, 14], [13, 14], [13, back]], x === 250 ? PALE : "#4f78b8"); // hot and cold inlets

  // Pale levelling feet.
  for (const x of [32, 532]) for (const y of [80, f - 76]) add(x, x + 36, y, y + 36, 0, 20, PALE, { shape: "round", r: 8, glow: 0.2 });

  // Door, hinged on the left: a glossy black ring dishing in to smoked glass, with the clear bowl behind.
  on = { id: "door", x: 58, y: f + 2, swing: 90 };
  const R = 247;
  turned(cx, cz, [[R - 3, f + 2], [R, f + 6], [R, f + 19]], "#19191c", { rough: 0.3 });
  turned(cx, cz, [[R, f + 19], [R - 1.5, f + 22], [R - 4, f + 23.5]], "#8a8c92", { rough: 0.25, metal: 0.2 }); // bright edge
  turned(cx, cz, [[R - 4, f + 23.5], [R - 12, f + 25], [222, f + 24], [190, f + 18], [160, f + 12]], "#ffffff", { skin: "gloss", rough: 0.18, glow: 0.7 });
  turned(cx, cz + 6, [[156, f + 12], [153, f + 14], [150, f + 14.5]], "#3a3b40", { rough: 0.2 });
  turned(cx, cz + 6, [[152, f + 13], [120, f + 17], [70, f + 20], [0, f + 21]], "#17181b", { rough: 0.08, opacity: 0.8 });
  turned(cx, cz, [[R - 3, f + 2], [138, f + 2], [138, f + 9]], "#5d5d60", { rough: 0.45, glow: 0.25 }); // inner side
  turned(cx, cz, [[139, f + 2], [134, f - 40], [120, f - 85], [90, f - 108], [0, f - 116]], "#dfe4e8", { rough: 0.1, opacity: 0.32 });
  add(504, 520, f - 8, f + 2, cz - 16, cz + 16, "#b9bbc0"); // latch
  add(62, 76, f - 1, f + 2.5, cz - 34, cz + 34, "#8c8e93"); // hinge

  const kx = dims.w / WD12BB.w, ky = dims.d / WD12BB.d, kz = dims.h / WD12BB.h, X = (x: number) => x * kx - dims.w / 2, Y = (y: number) => y * ky - dims.d / 2;
  const flat = (p: Part) => (o?: P2[]) => o?.map(([a, b]): P2 => (p.shape === "lathe" ? [a * Math.min(kx, kz), Y(b)] : p.shape === "prismX" ? [Y(a), b * kz] : [X(a), b * kz]));
  return out.map((p) => ({
    ...p, x0: X(p.x0), x1: X(p.x1), y0: Y(p.y0), y1: Y(p.y1), z0: p.z0 * kz, z1: p.z1 * kz,
    outline: flat(p)(p.outline), hole: flat(p)(p.hole), path: p.path?.map(([x, y, z]) => [X(x), Y(y), z * kz]),
    door: p.door && { ...p.door, x: X(p.door.x), y: Y(p.door.y) },
  }));
}
