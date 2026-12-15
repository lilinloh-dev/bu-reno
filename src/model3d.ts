import { PLAN_ROOMS, type PlanRoom } from "./plan";

/**
 * What the 3D view needs on top of the floor plan (src/plan.ts): wall height, doors and windows, fixtures
 * and rough furniture. The room's outline and sizes come from PLAN_ROOMS, so the 3D room matches the plan.
 *
 * Plan units (mm). x runs across the plan, y down it (as in plan.ts); heights are from the floor.
 * Openings sit on one edge of the room's outline: `edge` is the index of the outline point it starts at
 * (edge i runs from poly[i] to poly[i + 1]), `from`/`to` are mm along that edge from its start.
 * Positions marked approx are read off HDB's tour photos, not measured: check them on site.
 */

export type Opening = { edge: number; from: number; to: number; bottom: number; top: number; kind: "door" | "window" | "opening"; label: string; approx?: boolean };
/** A box on the floor plan: x0..x1 × y0..y1, from `z0` (default 0) to `z1` above the floor. */
export type Block = { label: string; x0: number; y0: number; x1: number; y1: number; z0?: number; z1: number; color: string; approx?: boolean; /** Leave off the labels in the 3D view. */ quiet?: boolean };
export type RoomModel = {
  /** Floor to ceiling, mm. */
  height: number;
  heightApprox?: boolean;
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
  // Outline from PLAN_ROOMS: 0 window wall (top), 1 right wall, 2 back wall (to the master bath),
  // 3 the way in from the corridor, 4 the short wall to Bedroom 3 at the entry, 5 the long wall shared with Bedroom 3.
  r_master_bedroom: {
    height: 2600,
    heightApprox: true,
    openings: [
      { edge: 0, from: 925, to: 2325, bottom: 900, top: 2200, kind: "window", label: "Window", approx: true },
      { edge: 2, from: 1950, to: 2700, bottom: 0, top: 2100, kind: "door", label: "Master bath door", approx: true },
      { edge: 3, from: 150, to: 1000, bottom: 0, top: 2100, kind: "door", label: "Door from the corridor", approx: true },
    ],
    fixtures: [
      { label: "Aircon fan coil", x0: 11615, y0: 2650, x1: 11835, y1: 3550, z0: 2250, z1: 2550, color: "#f4f4f2", approx: true },
    ],
    furniture: [
      // King bed (183 × 190 cm mattress) with the headboard on the right-hand wall, about 80 cm from the window wall.
      { label: "King bed (frame ~1.95 × 2.10 m)", x0: 12665, y0: 1300, x1: 14665, y1: 3250, z1: 300, color: OAK },
      { label: "Mattress 1.83 × 1.90 m", x0: 12725, y0: 1360, x1: 14625, y1: 3190, z0: 300, z1: 560, color: LINEN, quiet: true },
      { label: "Headboard", x0: 14665, y0: 1300, x1: 14765, y1: 3250, z1: 1100, color: OAK, quiet: true },
      { label: "Bedside + vanity", x0: 14315, y0: 850, x1: 14765, y1: 1300, z1: 550, color: WOOD_LIGHT },
      { label: "Bedside", x0: 14315, y0: 3250, x1: 14765, y1: 3700, z1: 550, color: WOOD_LIGHT },
    ],
    eye: { x: 12000, y: 4450, look: 25 },
    notes: [
      "Outline and sizes: HDB's dimensioned plan (centre-line of the walls; the clear room is about 10 cm less each way).",
      "Ceiling height, window and door positions and the aircon are read off the tour photos (≈): check them on site.",
      "Furniture is rough, from the room's ideas, just for scale.",
    ],
  },
};

export const hasModel = (roomId: string) => roomId in MODELS && roomId in PLAN_ROOMS;
export const modelFor = (roomId: string): { plan: PlanRoom; model: RoomModel } | null =>
  hasModel(roomId) ? { plan: PLAN_ROOMS[roomId], model: MODELS[roomId] } : null;
