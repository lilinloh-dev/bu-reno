import type { Part } from "./furniture3d";

/**
 * City Energy's Life gas water heater, L10WFE: 300 wide × 165 deep × 450 high (mm), vent collar included.
 *
 * The overall size is the shop's. Everything on its front is scaled off the straight-on product photo
 * (1 px ≈ 0.81 mm; the photo gives 449 mm for the listed 450). There is no side view, so how the depth is shared
 * out (glass, casing, collar) is an estimate, and the pipes underneath aren't drawn.
 */
export const HEATER = { w: 300, d: 165, h: 450 };
export const HEATER_LABEL = "Life L10WFE gas water heater", HEATER_KEY = "m:r_service_yard:life-l10wfe-gas-water-heater";
export const HEATER_PAGE = "https://www.cityenergylife.com.sg/products/upgrade-your-home-convert-from-electric-to-gas-water-heater-today";

/** Its colours to choose from (Home.heater), named as we call them and as the shop does; `hex` is from its photos. */
export type HeaterColour = { id: string; name: string; shop: string; hex: string; variant: number };
export const HEATER_COLOURS: HeaterColour[] = [
  { id: "blue", name: "Sky blue", shop: "Icy Blue", hex: "#c3d8e2", variant: 47469198213347 },
  { id: "white", name: "White", shop: "Cotton White", hex: "#f1f1f0", variant: 47469198311651 },
  { id: "pink", name: "Pink", shop: "Orchid Pink", hex: "#e2c9d6", variant: 47469198180579 },
  { id: "green", name: "Green", shop: "Cool Green", hex: "#b3c8c1", variant: 47469201621219 },
];
/** The colour chosen, or the first (the one on the page we saved) until one is. */
export const heaterColour = (id?: string | null) => HEATER_COLOURS.find((c) => c.id === id) ?? HEATER_COLOURS[0];
export const heaterPage = (c: HeaterColour) => `${HEATER_PAGE}?variant=${c.variant}`;

type P2 = [number, number];
const rounded = (x0: number, x1: number, z0: number, z1: number, r: number): P2[] =>
  ([[x1 - r, z0 + r, 270], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180]] as const).flatMap(([x, z, from]) =>
    Array.from({ length: 9 }, (_, i): P2 => { const t = ((from + i * 11.25) * Math.PI) / 180; return [x + r * Math.cos(t), z + r * Math.sin(t)]; }));

/** Its parts, back along -y and glass facing +y, hung with its underside `up` mm off the floor. */
export function heaterParts(colour: HeaterColour, up: number): Part[] {
  const out: Part[] = [], f = HEATER.d - 0.3, glass = 138, top = 418, bend = 51;
  // Measured from the front's bottom left: x to the right, y from the back, z up.
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) =>
    out.push({ x0: x0 - 150, x1: x1 - 150, y0: y0 - HEATER.d / 2, y1: y1 - HEATER.d / 2, z0: z0 + up, z1: z1 + up, color, rough: 0.4, ...more });
  const plate = (y0: number, y1: number, outline: P2[], color: string, more: Partial<Part> = {}) => {
    const x = outline.map((p) => p[0]), z = outline.map((p) => p[1]);
    add(Math.min(...x), Math.max(...x), y0, y1, Math.min(...z), Math.max(...z), color, { shape: "prismY", outline: outline.map(([a, h]) => [a - 150, h + up]), ...more });
  };

  // Black casing, the bright line round the glass, and the glass, which curves back along its bottom edge.
  plate(0, glass, rounded(0, 300, 0, top, 25), "#1c1d20", { glow: 0.2 });
  plate(glass, glass + 2, rounded(1.2, 298.8, 0.6, top, 24.5), "#d4d8db", { metal: 0.2 });
  const profile = Array.from({ length: 17 }, (_, i): P2 => { const t = (i / 16) * (Math.PI / 2); return [f - 24 * (1 - Math.sin(t)) - HEATER.d / 2, 1 + (bend - 1) * (1 - Math.cos(t)) + up]; });
  add(2.4, 297.6, glass + 2, f, 1, top, colour.hex, { shape: "bowed", r: 24, outline: [...profile, [f - HEATER.d / 2, top + up]], rough: 0.14, glow: 0.32 });
  // Logo, display and touch buttons, printed under the flat part of the glass.
  add(0, 300, f + 0.3, f + 0.3, 56, 396, "#ffffff", { shape: "panel", skin: "heater", rough: 0.2, glow: 1 });

  // Steel vent collar on top: slots leaning in towards three dots in the middle.
  const front = 122;
  plate(14, front, [[28, top], [272, top], [265, 446], [261, 450], [39, 450], [35, 446]], "#c3c5c8", { rough: 0.32, metal: 0.35, glow: 0.12 });
  for (const x of [59, 78, 96, 115, 134, 167, 185, 204, 223, 242]) {
    const lean = (150 - x) * 0.022, c = 1.8;
    plate(front, front + 0.4, [[x - lean - c, 426], [x - lean, 424.2], [x - lean + c, 426], [x + lean + c, 440], [x + lean, 441.8], [x + lean - c, 440]], "#0c0c0e", { rough: 0.8 });
  }
  for (const [z, r] of [[441, 1.3], [433, 2.4], [425, 1.3]]) add(150 - r, 150 + r, front, front + 0.4, z - r, z + r, "#0c0c0e", { shape: "cylY", rough: 0.8 });
  return out;
}
