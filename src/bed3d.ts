import type { Part } from "./furniture3d";

/**
 * Woosa adjustable king bed without storage, in the curved upholstered frame, with the Mysa mattress
 * (183 × 190 × 30.5 cm): headboard towards +x, foot towards -x.
 *
 * Frame sizes are the ones Woosa lists for its adjustable base with storage (200 × 211 cm overall, side frame
 * 7 cm thick and 42 cm high, headboard 120 cm high and 10 cm thick), taken as the same without the drawers. The base
 * is at its tallest listed setting (32 cm). The headboard's curve and the foot's thickness are judged from the product photo.
 */
export const WOOSA_KING = { l: 2110, w: 2000, h: 1200 };

const MATTRESS = { l: 1900, w: 1830, h: 305 }, BASE = 320, SIDE = 70, FOOT = 95, HEAD = 100, FRAME = 420;
const FABRIC = "#d9c5a9", SEAM = "#b9a284", QUILT = "#f3eee6", DARK = "#4a4642";

export function woosaBedParts(): Part[] {
  const X = WOOSA_KING.l / 2, Y = WOOSA_KING.w / 2, H = WOOSA_KING.h;
  const fabric = { color: FABRIC, skin: "weave", rough: 1, glow: 0.14 } as const;
  const head = X - HEAD, mx1 = head, mx0 = head - MATTRESS.l, my = MATTRESS.w / 2, top = BASE + MATTRESS.h;
  return [
    { x0: head, x1: X, y0: -Y, y1: Y, z0: 0, z1: H, ...fabric, shape: "headboard", r: 22 },
    { x0: head, x1: X, y0: -Y, y1: Y, z0: 0, z1: H, color: SEAM, rough: 1, shape: "piping", r: 22 },
    // Side frames, tucked in behind the padded foot, all down to the floor.
    { x0: -X + FOOT - 25, x1: head + 5, y0: -Y, y1: -Y + SIDE, z0: 0, z1: FRAME, ...fabric, shape: "round", r: 34 },
    { x0: -X + FOOT - 25, x1: head + 5, y0: Y - SIDE, y1: Y, z0: 0, z1: FRAME, ...fabric, shape: "round", r: 34 },
    { x0: -X, x1: -X + FOOT, y0: -Y, y1: Y, z0: 0, z1: FRAME, ...fabric, shape: "round", r: 47 },
    // The adjustable base inside: head and foot halves of the deck, on legs.
    { x0: mx0 + 10, x1: mx0 + 1090, y0: -my, y1: my, z0: BASE - 120, z1: BASE, color: DARK },
    { x0: mx0 + 1100, x1: mx1 - 10, y0: -my, y1: my, z0: BASE - 120, z1: BASE, color: DARK },
    ...[mx0 + 250, mx1 - 300].flatMap((x) => [-my + 200, my - 250].map((y): Part => ({ x0: x, x1: x + 50, y0: y, y1: y + 50, z0: 0, z1: BASE - 120, color: DARK }))),
    { x0: mx0, x1: mx1, y0: -my, y1: my, z0: BASE, z1: top, color: QUILT, skin: "quilt", rough: 0.95, shape: "round", r: 32 },
    // The grey label at the foot, on the right as you face the headboard.
    { x0: mx0 - 2, x1: mx0 - 2, y0: my - 260, y1: my - 90, z0: FRAME + 8, z1: FRAME + 118, color: "#ffffff", rough: 0.6, shape: "panelX", skin: "mysa" },
  ];
}
