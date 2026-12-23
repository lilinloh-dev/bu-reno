import type { Dims, Part } from "./furniture3d";

/**
 * Samsung RS90F65D3FSS: 615 L side-by-side fridge with a 9" screen, Black DOI (912 × 716 × 1786 mm).
 *
 * The overall size is the shop's; everything on the front is scaled off its straight-on product photo
 * (1 px ≈ 1.87 mm), and the depths (door thickness, recesses) are estimated from the angled one.
 */
export const RS90F: Dims = { w: 912, d: 716, h: 1786 };

const BLACK = "#17171a", CASE = "#58585c", EDGE = "#7a7a80", STRIP = "#9b9ba0";

/** Its parts, back along -y and doors facing +y, stretched if it's given another size. */
export function rs90fParts(dims: Dims): Part[] {
  const out: Part[] = [];
  const front = RS90F.d, doorBack = front - 92, bottom = 50, top = 1780;
  // Measured from the front's bottom left: x to the right, y from the back, z up.
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) =>
    out.push({ x0, x1, y0, y1, z0, z1, color, rough: 0.5, glow: 0.5, ...more });
  const door = (x0: number, x1: number, z0: number, z1: number) => add(x0, x1, doorBack, front, z0, z1, "#ffffff", { skin: "brushed", rough: 0.42, metal: 0.1, glow: 0.95 });
  /** The thin bright line round a door's front (or the dispenser's opening). */
  const rim = (x0: number, x1: number, z0: number, z1: number, t: number, color: string) => {
    add(x0, x1, front - 3, front + 0.6, z1 - t, z1, color); add(x0, x1, front - 3, front + 0.6, z0, z0 + t, color);
    add(x0, x0 + t, front - 3, front + 0.6, z0, z1, color); add(x1 - t, x1, front - 3, front + 0.6, z0, z1, color);
  };

  // Cabinet, the dark seal behind the doors, the grey sill under them, and the hinge covers on top.
  add(2, 910, 0, doorBack - 14, 40, 1748, CASE, { rough: 0.55, metal: 0.2 });
  add(14, 898, doorBack - 14, doorBack, 60, 1740, BLACK);
  add(6, 906, doorBack - 60, front - 40, 38, 50, STRIP);
  for (const [x0, x1] of [[14, 130], [782, 898]]) add(x0, x1, doorBack - 150, front - 30, 1748, 1786, "#3a3a3e", { shape: "round", r: 8 });
  add(632, 727, front - 60, front - 20, top, 1786, "#3a3a3e");

  // Wheels and levelling feet.
  for (const x of [10, 846]) {
    add(x, x + 56, front - 130, front - 40, 12, 42, BLACK);
    add(x + 6, x + 50, front - 112, front - 62, 0, 14, "#26262a", { shape: "round", r: 6 });
    add(x + 8, x + 48, 40, 90, 0, 42, BLACK, { shape: "cylX" });
  }
  add(88, 108, front - 110, front - 80, 18, 40, BLACK);

  // Freezer door (left), built round the opening for the water and ice dispenser.
  const L = 387, d = { x0: 77, x1: 312, z0: 882, z1: 1198 };
  door(0, L, d.z1, top); door(0, L, bottom, d.z0); door(0, d.x0, d.z0, d.z1); door(d.x1, L, d.z0, d.z1);
  rim(0, L, bottom, top, 2, EDGE);
  rim(d.x0, d.x1, d.z0, d.z1, 2.5, "#77777c");
  // Dispenser: the recess and its side seams, the tray, the control head with its nozzle, and the paddle.
  add(d.x0, d.x1, doorBack, doorBack + 14, d.z0, d.z1, "#36363b", { rough: 0.3 });
  add(d.x0, d.x0 + 3, doorBack, front - 3, d.z0, d.z1, "#0e0e10", { rough: 0.3 });
  add(d.x1 - 3, d.x1, doorBack, front - 3, d.z0, d.z1, "#0e0e10", { rough: 0.3 });
  add(d.x0, d.x1, doorBack, front - 3, d.z1 - 3, d.z1, "#0e0e10");
  for (const x of [113, 273]) add(x, x + 4, doorBack + 14, doorBack + 18, d.z0 + 10, d.z1 - 6, "#8f8f94", { rough: 0.3 });
  add(d.x0, d.x1, doorBack, front - 4, d.z0, d.z0 + 10, "#1b1b1e", { rough: 0.3 });
  add(115, 275, doorBack + 20, front - 12, d.z0 + 10, d.z0 + 12, "#3e3e43");
  add(147, 238, doorBack + 14, front - 6, 1150, 1195, "#1d1d20", { shape: "round", r: 6, rough: 0.25 });
  add(147, 238, front - 6, front - 6, 1152, 1194, "#ffffff", { shape: "panel", skin: "controls", rough: 0.25 });
  add(145, 149, front - 40, front - 5, 1150, 1195, "#a5a5aa"); add(236, 240, front - 40, front - 5, 1150, 1195, "#a5a5aa");
  add(155, 230, doorBack + 14, front - 16, 1138, 1150, "#5b5b60");
  add(163, 222, doorBack + 14, front - 24, 1131, 1138, "#c9c9cd");
  add(153, 238, doorBack + 20, doorBack + 30, 957, 1117, "#0c0c0e", { shape: "round", r: 5 });
  add(155, 236, doorBack + 26, doorBack + 36, 959, 1115, "#4b4b50", { shape: "round", r: 5, rough: 0.35, metal: 0.2 });

  // The channel between the doors that you pull them open by: a light edge, then a dark set-back face.
  add(L, 399, doorBack - 4, front - 46, 55, 1742, STRIP, { rough: 0.35 });
  add(L, 412, doorBack - 4, front - 44, 1716, 1774, "#38383c");
  add(399, 444, doorBack - 4, front - 26, 56, 1774, "#26252a", { rough: 0.4 });
  for (const [z0, z1] of [[1174, 1192], [1131, 1150]]) add(L, 392, front - 46, front - 20, z0, z1, BLACK);
  add(438, 444, front - 26, front - 8, 902, 962, "#6b6b70");

  // Fridge door (right) with the screen and the logo.
  door(444, 912, bottom, top);
  rim(444, 912, bottom, top, 2, EDGE);
  add(446, 664, front - 4, front + 1.5, 1261, 1396, "#050506", { shape: "round", r: 4, rough: 0.2 });
  add(456, 654, front + 1.8, front + 1.8, 1271, 1385, "#ffffff", { shape: "panel", skin: "screen", rough: 0.3, glow: 0.95 });
  add(840, 886, front + 0.8, front + 0.8, 1752, 1764, "#ffffff", { shape: "panel", skin: "samsung" });

  const kx = dims.w / RS90F.w, ky = dims.d / RS90F.d, kz = dims.h / RS90F.h;
  return out.map((p) => ({
    ...p, x0: p.x0 * kx - dims.w / 2, x1: p.x1 * kx - dims.w / 2, y0: p.y0 * ky - dims.d / 2, y1: p.y1 * ky - dims.d / 2, z0: p.z0 * kz, z1: p.z1 * kz,
  }));
}
