import type { Pt } from "./model3d";

/**
 * The common corridor from the lifts to our main door, measured from HDB's floor plan of the 3rd to 13th storeys of
 * our block (sales brochure, May 2023, page 40; good to about 5 cm). Same plan units and origin as src/model3d.ts:
 * the corridor runs along plan x outside the kitchen wall, and the lift lobby is about 40 m up it.
 */
type Rect = { x0: number; y0: number; x1: number; y1: number };
const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });

/** The floor you can walk on. The pieces touch, so you can cross from one to the next. */
export const CORRIDOR: Rect[] = [
  r(1810, 8690, 4405, 9790), r(255, 9230, 1810, 9790), // the recess outside our door
  r(0, 9790, 48400, 11355), // the corridor
  r(20810, 8900, 36150, 9790), // wider past the two 2-room flats
  r(19230, 11355, 21720, 12450), r(25260, 11355, 27780, 12450), // the doors opposite
  r(42450, 4650, 45530, 9790), r(43060, 2140, 45530, 4650), // lift lobby
  r(46830, 11355, 48400, 24000), // on to the next flats
  r(0, 11355, 1390, 17750), // round the corner to the stairs
];
/** The ceiling also covers the ledge beside our door. */
export const CORRIDOR_ROOF: Rect[] = [...CORRIDOR, r(0, 8690, 1810, 9230)];

/** A wall up to the ceiling or a parapet, along the edge of the floor from a to b. */
export type Side = { a: Pt; b: Pt; rail?: boolean };
const line = (rail: boolean, ...p: number[]): Side[] => Array.from({ length: p.length / 2 - 1 }, (_, i) => ({ a: [p[i * 2], p[i * 2 + 1]], b: [p[i * 2 + 2], p[i * 2 + 3]], rail }));
export const SIDES: Side[] = [
  ...line(true, 255, 9230, 1810, 9230, 1810, 8690),
  ...line(true, 10200, 9790, 20810, 9790, 20810, 8900), ...line(false, 20810, 8900, 36150, 8900), ...line(true, 36150, 8900, 36150, 9790, 39600, 9790),
  ...line(false, 39600, 9790, 42450, 9790, 42450, 4650, 43060, 4650, 43060, 2140), ...line(true, 43060, 2140, 45530, 2140),
  ...line(false, 45530, 2140, 45530, 9790, 48400, 9790, 48400, 24000), ...line(true, 48400, 24000, 46830, 24000, 46830, 11355, 33570, 11355),
  ...line(false, 33570, 11355, 27780, 11355, 27780, 12450, 25260, 12450, 25260, 11355, 21720, 11355, 21720, 12450, 19230, 12450, 19230, 11355, 13440, 11355),
  ...line(true, 13440, 11355, 1390, 11355, 1390, 17750), ...line(false, 1390, 17750, 0, 17750, 0, 9790),
];

/** Doors on those walls: the middle of each, and which way it faces. */
export type CommonDoor = { kind: "lift" | "flat" | "stairs"; at: Pt; out: Pt; stack?: number };
export const COMMON_DOORS: CommonDoor[] = [
  { kind: "lift", at: [42450, 8510], out: [1, 0] }, { kind: "lift", at: [42450, 5930], out: [1, 0] }, { kind: "lift", at: [45530, 8510], out: [-1, 0] },
  { kind: "stairs", at: [45530, 6530], out: [-1, 0] }, { kind: "stairs", at: [700, 17750], out: [0, -1] },
  { kind: "flat", stack: 782, at: [25220, 8900], out: [0, 1] }, { kind: "flat", stack: 784, at: [31720, 8900], out: [0, 1] },
  { kind: "flat", stack: 774, at: [20100, 12450], out: [0, -1] }, { kind: "flat", stack: 772, at: [26900, 12450], out: [0, -1] },
  { kind: "flat", stack: 758, at: [48400, 10600], out: [-1, 0] }, { kind: "flat", stack: 760, at: [48400, 16000], out: [-1, 0] },
  { kind: "flat", stack: 778, at: [0, 10570], out: [1, 0] }, { kind: "flat", stack: 776, at: [0, 16900], out: [1, 0] },
];

/** Picked like a room, but not one of the flat's. */
export const LIFT = "x_lift";
/** Just out of the lift nearest the corridor, facing it. */
export const LIFT_START = { x: 44100, y: 8700, look: 222 };

export const inCorridor = ([x, y]: Pt) => CORRIDOR.some((c) => x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1);
