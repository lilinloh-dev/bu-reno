import { area } from "./plan";

/**
 * The whole flat in 3D, measured from a SketchUp model of HDB's 5-room Type 3 (show-flat layout, mirrored
 * left-right to match our unit, like the tour photos).
 *
 * Plan units (mm). x runs across the plan, y down it, with the same origin as src/plan.ts (0, 0 = the top
 * left of the flat's outline); heights are from the floor. The walls are everything inside FLAT.outer that
 * isn't in one of FLAT.holes (the clear floor of each room, wall face to wall face), FLAT.height tall, with
 * the doors and windows in FLAT.openings cut out of them.
 */

export type Pt = [number, number];
/** A door or window: its footprint in the wall (x0..x1 × y0..y1) and from `bottom` to `top` above the floor. */
export type Opening = { x0: number; y0: number; x1: number; y1: number; bottom: number; top: number; kind: "door" | "window" | "gap"; label: string; approx?: boolean };
/** A box on the floor plan: x0..x1 × y0..y1, from `z0` (default 0) to `z1` above the floor. */
export type Block = { label: string; x0: number; y0: number; x1: number; y1: number; z0?: number; z1: number; color: string; approx?: boolean; /** Leave off the labels in the 3D view. */ quiet?: boolean;
  /** Furniture blocks with the same group move together as one piece (e.g. a bed's frame, mattress and headboard). */
  group?: string;
  /** Drawn as a detailed model (src/bed3d.ts) filling this box, instead of a plain block. */
  model?: "woosa-king" };
export type FloorKind = "vinyl" | "kitchen" | "bath" | "yard" | "entrance";
export type RoomShape = {
  /** The room's floor (mm). Open-plan areas share edges with no wall between them. */
  outline: Pt[];
  floor: FloorKind;
  /** The rectangle whose width and depth are the room's size (default: the outline's extent). */
  size?: { x0: number; y0: number; x1: number; y1: number };
  /** Where you stand for the eye-level view, and which way you look (degrees, 0 = up the plan, 90 = right). */
  eye: { x: number; y: number; look: number };
  /** Built-in things that come with the flat (aircon). */
  fixtures?: Block[];
  /** Rough furniture from the room's ideas, for scale. */
  furniture?: Block[];
  notes?: string[];
  /** The part of its floor that's SHOWER_DROP lower. */ drop?: { x0: number; y0: number; x1: number; y1: number };
};
/** How much lower the shower floors are, mm. */
export const SHOWER_DROP = 50;

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const LINEN = "#efe8da";

export const FLAT = {
  height: 2600,
  /** The outside of the flat's walls (with the fins either side of the bedroom windows). */
  outer: [
    [255, 8690], [255, 9790], [0, 9790], [0, 1513], [255, 1513], [255, 1725], [4471, 1725], [4471, 1529], [5493, 1529],
    [5493, -16], [5755, -16], [5755, 195], [8600, 195], [8600, 0], [9492, 0], [9492, 195], [11565, 195], [11565, 0],
    [12461, 0], [12461, 195], [14565, 195], [14565, 0], [14815, 0], [14815, 5393], [14565, 5393], [14565, 5292],
    [13502, 5292], [13502, 7090], [10200, 7090], [10200, 9790], [4405, 9790], [4405, 8690],
  ] as Pt[],
  /** Clear floor inside the walls: each room, and the open-plan living, dining, kitchen, corridor and entrance. */
  holes: [
    rect(5755, 346, 8600, 3887), // Bedroom 2
    rect(8711, 346, 11565, 3887), // Bedroom 3
    [[11667, 346], [14565, 346], [14565, 5135], [10319, 5135], [10319, 3985], [11667, 3985]], // Master bedroom
    rect(10991, 5235, 13240, 6979), // Master bath
    rect(8862, 5235, 10900, 6979), // Common bath
    rect(255, 7090, 2329, 8431), // Household shelter
    [[8699, 7090], [9194, 7090], [9194, 7347], [10072, 7347], [10072, 9508], [9194, 9508], [9194, 9652], [8699, 9652]], // Service yard
    [
      [255, 1870], [5650, 1870], [5650, 3985], [10200, 3985], [10200, 5135], [8600, 5135], [8600, 9652], [4647, 9652],
      [4647, 7090], [5470, 7090], [5470, 6840], [4405, 6840], [4405, 7516], [4201, 7516], [4201, 7620], [4405, 7620],
      [4405, 8322], [2600, 8322], [2600, 6840], [255, 6840],
    ], // Living, dining, kitchen, corridor and entrance
  ] as Pt[][],
  openings: [
    { x0: 7496, y0: 3887, x1: 8513, y1: 3985, bottom: 0, top: 2130, kind: "door", label: "Bedroom 2 door" },
    { x0: 8804, y0: 3887, x1: 9811, y1: 3985, bottom: 0, top: 2130, kind: "door", label: "Bedroom 3 door" },
    { x0: 10200, y0: 4046, x1: 10319, y1: 5048, bottom: 0, top: 2130, kind: "door", label: "Master bedroom door" },
    { x0: 8912, y0: 5135, x1: 9907, y1: 5235, bottom: 0, top: 2130, kind: "door", label: "Common bath door" },
    { x0: 11490, y0: 5135, x1: 12402, y1: 5235, bottom: 0, top: 2130, kind: "door", label: "Master bath door" },
    { x0: 2879, y0: 8322, x1: 4157, y1: 8690, bottom: 0, top: 2130, kind: "door", label: "Main door" },
    { x0: 2329, y0: 7228, x1: 2600, y1: 8131, bottom: 0, top: 2130, kind: "door", label: "Shelter door" },
    { x0: 8600, y0: 7815, x1: 8699, y1: 8825, bottom: 0, top: 2130, kind: "door", label: "Service yard door" },
    { x0: 8600, y0: 7203, x1: 8699, y1: 7815, bottom: 1000, top: 2130, kind: "window", label: "Yard window" },
    { x0: 8600, y0: 8825, x1: 8699, y1: 9519, bottom: 1000, top: 2130, kind: "window", label: "Yard window" },
    { x0: 10072, y0: 7347, x1: 10200, y1: 9508, bottom: 1000, top: 2270, kind: "window", label: "Louvred window" },
    { x0: 10200, y0: 6979, x1: 10801, y1: 7090, bottom: 1690, top: 2270, kind: "window", label: "Window" },
    { x0: 11578, y0: 6979, x1: 12382, y1: 7090, bottom: 1000, top: 2270, kind: "window", label: "Window" },
    { x0: 432, y0: 1725, x1: 2046, y1: 1870, bottom: 550, top: 2270, kind: "window", label: "Window" },
    { x0: 2673, y0: 1725, x1: 4280, y1: 1870, bottom: 550, top: 2270, kind: "window", label: "Window" },
    { x0: 6375, y0: 195, x1: 8000, y1: 346, bottom: 550, top: 2270, kind: "window", label: "Window" },
    { x0: 9654, y0: 195, x1: 11239, y1: 346, bottom: 550, top: 2270, kind: "window", label: "Window" },
    { x0: 12721, y0: 195, x1: 14324, y1: 346, bottom: 550, top: 2270, kind: "window", label: "Window" },
  ] as Opening[],
};

/**
 * The doors and windows with the wall between the kitchen and service yard as HDB built it, or with both its sides
 * and the door taken out, as marked on our plan. The beam over it (from door height up) stays either way.
 */
const YARD_WALL = 8600;
const YARD_OPEN: Opening[] = [
  ...FLAT.openings.filter((o) => o.x0 !== YARD_WALL),
  { x0: YARD_WALL, y0: 7090, x1: 8699, y1: 9652, bottom: 0, top: 2130, kind: "gap", label: "Kitchen to yard opening" },
];
export const openingsFor = (yardOpen: boolean) => (yardOpen ? YARD_OPEN : FLAT.openings);

/** Rooms in 3D, by the app's room id. */
export const ROOMS3D: Record<string, RoomShape> = {
  r_living_dining: {
    outline: [[255, 1870], [5650, 1870], [5650, 5135], [8600, 5135], [8600, 7090], [5470, 7090], [5470, 6840], [255, 6840]],
    floor: "vinyl",
    size: { x0: 255, y0: 1870, x1: 5650, y1: 6840 },
    eye: { x: 7900, y: 6600, look: 300 },
    notes: ["The size is the living area, wall to wall. Dining runs on to the right, open to the corridor and kitchen."],
  },
  r_corridor: { outline: rect(5650, 3985, 10200, 5135), floor: "vinyl", eye: { x: 5900, y: 4560, look: 90 } },
  r_kitchen: {
    outline: rect(4647, 7090, 8600, 9652), floor: "kitchen", eye: { x: 5800, y: 8450, look: 90 },
    notes: ["Open to the dining area along the top."],
  },
  r_entrance: { outline: rect(2600, 6840, 4405, 8322), floor: "entrance", eye: { x: 3500, y: 8100, look: 0 }, notes: ["Open to the living room along the top."] },
  r_household_shelter: { outline: rect(255, 7090, 2329, 8431), floor: "yard", eye: { x: 2150, y: 7700, look: 270 } },
  r_service_yard: { outline: FLAT.holes[6], floor: "yard", size: { x0: 8699, y0: 7090, x1: 10072, y1: 9652 }, eye: { x: 8800, y: 8300, look: 90 } },
  r_bedroom_2: { outline: FLAT.holes[0], floor: "vinyl", eye: { x: 8100, y: 3600, look: 320 } },
  r_bedroom_3: { outline: FLAT.holes[1], floor: "vinyl", eye: { x: 9300, y: 3600, look: 35 } },
  r_common_bathroom: { outline: FLAT.holes[4], floor: "bath", drop: { x0: 10185, y0: 6060, x1: 10900, y1: 6979 }, eye: { x: 9400, y: 5420, look: 160 } },
  r_master_bathroom: { outline: FLAT.holes[3], floor: "bath", drop: { x0: 12485, y0: 5235, x1: 13240, y1: 6979 }, eye: { x: 11950, y: 5420, look: 200 } },
  r_master_bedroom: {
    outline: FLAT.holes[2],
    floor: "vinyl",
    size: { x0: 11667, y0: 346, x1: 14565, y1: 5135 },
    eye: { x: 12000, y: 4600, look: 25 },
    furniture: [
      // Woosa adjustable king (src/bed3d.ts) with the headboard on the right-hand (outside) wall, 65 cm from
      // the window wall as marked on our plan; about 79 cm left at its foot.
      { label: "Woosa adjustable king bed (2.00 × 2.11 m)", group: "bed", model: "woosa-king", x0: 12455, y0: 996, x1: 14565, y1: 2996, z1: 1200, color: LINEN },
    ],
    notes: [
      "HDB's 3.25 m is to the outside of the 25 cm outer wall; the clear width is 2.90 m. The size leaves out the entry passage.",
      "The aircon is placed from the tour photos (≈).",
      "The bed is Woosa's adjustable king, no storage, with a 183 × 190 × 30.5 cm mattress. Frame sizes are from Woosa's adjustable base with storage and the headboard curve from its photo (≈): check with Woosa.",
    ],
  },
};

export const NOTES = [
  "Walls, doors and windows: measured from a SketchUp model of HDB's 5-room Type 3, mirrored to match our unit. Sizes are clear floor, wall face to wall face.",
  "Carpentry, appliances and furniture are from our marked-up plan (24 Dec 2026) and the ID meeting; ≈ means scaled off the drawing, so measure on site. Confirmed Buy list items can be placed with their real sizes, and Arrange moves things around (saved for both of you).",
];

export const hasModel = (roomId: string) => roomId in ROOMS3D;

/** A room's clear width and depth (mm) and floor area (m²). */
export function roomSize(roomId: string) {
  const r = ROOMS3D[roomId];
  const xs = r.outline.map((p) => p[0]), ys = r.outline.map((p) => p[1]);
  const s = r.size ?? { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  return { ...s, w: s.x1 - s.x0, d: s.y1 - s.y0, area: area(r.outline) };
}
