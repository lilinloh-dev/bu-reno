/**
 * The flat's floor plan with dimensions, from HDB's 5-room Type 3 plan for Blk 328B (Parc Meadow @ Tengah).
 *
 * Everything is in millimetres, measured from the centre-line of the walls as HDB draws it, so the clear
 * space inside a room is roughly a wall's thickness (about 100 mm) less. x runs left to right across the
 * plan (0 = the left outer wall), y runs top to bottom (0 = the top of the bedrooms).
 *
 * Sizes HDB labels on the plan are exact; those marked `approx` are scaled off the drawing.
 * HDB's plan names the two smaller bedrooms "Bedroom 2" (left) and "Bedroom 1" (middle). The tour calls
 * them Bedroom 2 and Bedroom 3; from the corridor's doorway directions, Bedroom 3 is the middle one.
 */
export const PLAN_SOURCE = "HDB floor plan, 5 Room Type 3 (Blk 328B #02–#13-780)";
export const PLAN_SIZE = { w: 14815, h: 9595 };

type Pt = [number, number];
export type PlanRoom = {
  label: string;
  poly: Pt[];
  /** Width (across the plan) × depth (down the plan), mm. */
  w: number; d: number;
  approx?: boolean;
  note?: string;
};

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Rooms in the 360° tour, by tour room id. */
export const PLAN_ROOMS: Record<string, PlanRoom> = {
  r_living_dining: {
    label: "Living / dining",
    poly: [[0, 1530], [5755, 1530], [5755, 4795], [8600, 4795], [8600, 6895], [4405, 6895], [4405, 6645], [0, 6645]],
    w: 5755, d: 5115,
    note: "Living 5755 × 5115. The dining area runs on to the kitchen, about 8600 wide in all. Includes the suggested study corner.",
  },
  r_corridor: { label: "Corridor", poly: rect(5755, 3645, 10900, 4795), w: 5145, d: 1150, approx: true, note: "1150 deep; length scaled from the plan." },
  r_bedroom_2: { label: "Bedroom 2", poly: rect(5755, 0, 8600, 3645), w: 2845, d: 3645, note: "HDB's Bedroom 2. Depth is 1530 + 2115 from the plan." },
  r_bedroom_3: { label: "Bedroom 3", poly: rect(8600, 0, 11565, 3645), w: 2965, d: 3645, note: "HDB calls this Bedroom 1. Depth is 1530 + 2115 from the plan." },
  r_master_bedroom: {
    label: "Master bedroom",
    poly: [[11565, 0], [14815, 0], [14815, 4795], [10900, 4795], [10900, 3645], [11565, 3645]],
    w: 3250, d: 4795,
    note: "3250 wide; 4795 deep from the window to the master bath door (the sleeping area alone is 3995).",
  },
  r_master_bathroom: { label: "Master bath", poly: rect(10900, 4795, 13240, 6895), w: 2340, d: 2100, approx: true, note: "Width 2340 from the plan; depth scaled." },
  r_common_bathroom: { label: "Common bath", poly: rect(8600, 4795, 10900, 6895), w: 2300, d: 2100, approx: true, note: "Width 2300 from the plan; depth scaled." },
  r_kitchen: { label: "Kitchen", poly: rect(4405, 6895, 8600, 9595), w: 4195, d: 2700, approx: true, note: "Kitchen and service yard together are 5795 wide; the kitchen's share is scaled. Open to the dining area." },
  r_service_yard: { label: "Service yard", poly: rect(8600, 6895, 10200, 9595), w: 1600, d: 2700, approx: true, note: "Kitchen and service yard together are 5795 wide; the yard's share is scaled." },
  r_entrance: { label: "Entrance", poly: rect(2600, 6645, 4405, 8495), w: 1805, d: 1850, approx: true, note: "1805 wide; depth scaled (beside the 1850 shelter)." },
};

/** Parts of the flat that aren't in the tour, drawn for context. */
export const PLAN_OTHER: { label: string; poly: Pt[]; w: number; d: number; dashed?: boolean }[] = [
  { label: "Shelter", poly: rect(0, 6645, 2600, 8495), w: 2600, d: 1850 },
  { label: "A/C ledge", poly: rect(10900, 6895, 13540, 7750), w: 2640, d: 850 },
];

/**
 * HDB's floor plan drawing (public/plan), placed in plan millimetres so the rooms above sit on it:
 * its dimension ticks put x = 0 at pixel 141 and 14815 at 1053.75, y = 0 at pixel 128 and 9595 at 719.
 */
export const PLAN_IMAGE = (() => {
  const px = { w: 1204, h: 796 }, sx = (1053.75 - 141) / 14815, sy = (719 - 128) / 9595;
  return { src: "/plan/hdb-floor-plan.png", x: -141 / sx, y: -128 / sy, w: px.w / sx, h: px.h / sy };
})();

/** "2.97 × 3.65 m". */
export const m = (mm: number) => (Math.round(mm / 10) / 100).toFixed(2);
export const metres = (w: number, d: number) => `${m(w)} × ${m(d)} m`;
/** Floor area in m² of a room's outline (centre-line, so a little more than the clear floor). */
export function area(poly: Pt[]) {
  let a = 0;
  poly.forEach(([x, y], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; a += x * y2 - x2 * y; });
  return (Math.abs(a) / 2 / 1e6).toFixed(1);
}

/** Windows on the outside walls, traced from HDB's plan drawing. Used for the sun and wind overlay. */
export const PLAN_WINDOWS: { roomId: string; a: Pt; b: Pt }[] = [
  { roomId: "r_living_dining", a: [230, 1530], b: [4450, 1530] },
  { roomId: "r_bedroom_2", a: [6400, 0], b: [8540, 0] },
  { roomId: "r_bedroom_3", a: [9510, 0], b: [11510, 0] },
  { roomId: "r_master_bedroom", a: [12480, 0], b: [14510, 0] },
  { roomId: "r_master_bedroom", a: [14815, 850], b: [14815, 3850] },
  { roomId: "r_common_bathroom", a: [8910, 6895], b: [10860, 6895] },
  { roomId: "r_master_bathroom", a: [11020, 6895], b: [13240, 6895] },
  { roomId: "r_kitchen", a: [4700, 9595], b: [8550, 9595] },
  { roomId: "r_service_yard", a: [8650, 9595], b: [9150, 9595] },
];
