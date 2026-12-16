import { area, PLAN_ROOMS, type PlanRoom } from "./plan";

type Pt = [number, number];

/**
 * What the 3D view needs on top of the floor plan (src/plan.ts): wall height, doors and windows, fixtures
 * and rough furniture. The room's outline and sizes come from PLAN_ROOMS, so the 3D room matches the plan.
 *
 * Plan units (mm). x runs across the plan, y down it (as in plan.ts); heights are from the floor.
 * Openings sit on one edge of the room's outline: `edge` is the index of the outline point it starts at
 * (edge i runs from poly[i] to poly[i + 1]), `from`/`to` are mm along that edge from its start.
 * Positions marked approx are read off HDB's tour photos, not measured: check them on site.
 * Where a room has `outline`, openings are on its edges and positions are measured, not from the plan.
 */

export type Opening = { edge: number; from: number; to: number; bottom: number; top: number; kind: "door" | "window" | "opening"; label: string; approx?: boolean };
/** A box on the floor plan: x0..x1 × y0..y1, from `z0` (default 0) to `z1` above the floor. */
export type Block = { label: string; x0: number; y0: number; x1: number; y1: number; z0?: number; z1: number; color: string; approx?: boolean; /** Leave off the labels in the 3D view. */ quiet?: boolean };
export type RoomModel = {
  /** Floor to ceiling, mm. */
  height: number;
  heightApprox?: boolean;
  /** The clear floor outline, wall face to wall face (mm, plan axes). Without it the plan's outline is used. */
  outline?: Pt[];
  /** Wall thickness for each edge of `outline` (mm), built outwards from the room. */
  thickness?: number[];
  /** The main room's clear width and depth (mm), where the outline also takes in an entry passage. */
  clear?: { w: number; d: number };
  openings: Opening[];
  /** Built-in things that come with the flat (aircon, bulkheads). */
  fixtures: Block[];
  /** Rough furniture from the room's ideas, for scale. */
  furniture: Block[];
  /** Where you're standing for the eye-level view, and which way you look (degrees, 0 = up the plan, 90 = right). */
  eye: { x: number; y: number; look: number };
  notes: string[];
};

const OAK = "#a87b4f", LINEN = "#efe8da", WOOD_LIGHT = "#c9a77c";

export const MODELS: Record<string, RoomModel> = {
  // Measured from a SketchUp model of HDB's 5-room Type 3 (show-flat layout, mirrored to match our unit).
  // Outline is the clear floor, wall face to wall face: 0 window wall (top), 1 right (outside) wall,
  // 2 back wall (to the master bath), 3 the way in from the corridor, 4 the short wall to Bedroom 3 at
  // the entry, 5 the long wall shared with Bedroom 3.
  r_master_bedroom: {
    height: 2600,
    outline: [[11667, 346], [14565, 346], [14565, 5135], [10319, 5135], [10319, 3985], [11667, 3985]],
    thickness: [152, 250, 100, 119, 98, 102],
    clear: { w: 2898, d: 4789 },
    openings: [
      { edge: 0, from: 1054, to: 2657, bottom: 550, top: 2270, kind: "window", label: "Window" },
      { edge: 2, from: 2163, to: 3075, bottom: 0, top: 2130, kind: "door", label: "Master bath door" },
      { edge: 3, from: 87, to: 1089, bottom: 0, top: 2130, kind: "door", label: "Door from the corridor" },
    ],
    fixtures: [
      { label: "Aircon fan coil", x0: 11667, y0: 2650, x1: 11887, y1: 3550, z0: 2250, z1: 2550, color: "#f4f4f2", approx: true },
    ],
    furniture: [
      // King bed (183 × 190 cm mattress) with the headboard on the right-hand (outside) wall, about 95 cm from
      // the window wall; about 80 cm left at its foot.
      { label: "King bed (frame ~1.95 × 2.10 m)", x0: 12465, y0: 1300, x1: 14465, y1: 3250, z1: 300, color: OAK },
      { label: "Mattress 1.83 × 1.90 m", x0: 12525, y0: 1360, x1: 14425, y1: 3190, z0: 300, z1: 560, color: LINEN, quiet: true },
      { label: "Headboard", x0: 14465, y0: 1300, x1: 14565, y1: 3250, z1: 1100, color: OAK, quiet: true },
      { label: "Bedside + vanity", x0: 14115, y0: 850, x1: 14565, y1: 1300, z1: 550, color: WOOD_LIGHT },
      { label: "Bedside", x0: 14115, y0: 3250, x1: 14565, y1: 3700, z1: 550, color: WOOD_LIGHT },
    ],
    eye: { x: 12000, y: 4600, look: 25 },
    notes: [
      "Walls, window and doors: measured from a SketchUp model of HDB's 5-room Type 3, mirrored to match our unit. Sizes are clear floor, wall face to wall face.",
      "HDB's 3.25 m is to the outside of the 25 cm outer wall; the clear width is 2.90 m.",
      "The aircon is placed from the tour photos (≈). Furniture is rough, from the room's ideas, just for scale.",
    ],
  },
};

export const hasModel = (roomId: string) => roomId in MODELS && roomId in PLAN_ROOMS;
export const modelFor = (roomId: string): { plan: PlanRoom; model: RoomModel } | null =>
  hasModel(roomId) ? { plan: PLAN_ROOMS[roomId], model: MODELS[roomId] } : null;

/** The room's size for the 3D view: clear floor (wall face to wall face) when measured, else the plan's size. */
export function roomSize(plan: PlanRoom, model: RoomModel) {
  if (!model.outline) return { w: plan.w, d: plan.d, approx: !!plan.approx, clear: false, area: area(plan.poly) };
  const xs = model.outline.map((p) => p[0]), ys = model.outline.map((p) => p[1]);
  const w = model.clear?.w ?? Math.max(...xs) - Math.min(...xs), d = model.clear?.d ?? Math.max(...ys) - Math.min(...ys);
  return { w, d, approx: false, clear: true, area: area(model.outline) };
}
