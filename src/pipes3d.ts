import type { Part } from "./furniture3d";

/**
 * The gas water heater's pipes, in the order the water runs: gas and cold water into the heater, then one hot water
 * main with a branch to each basin and shower, nearest first (common bathroom, then master). Plan coordinates, mm.
 *
 * A proposal, not HDB's or City Energy's drawing. The main stays under the louvred window's sill, climbs the end of
 * the yard and crosses into the bathrooms at ceiling height, so it's clear of the hood's trunking, the louvres and the
 * laundry rack, and only goes through the two bathroom walls. Hot is on the left at each shower.
 * Where HDB's gas and cold water points are is a guess.
 */
type P3 = [number, number, number];
const GAS = "#e3b21c", COLD = "#2f74c4", HOT = "#cf3f2e", BRASS = "#b8923f";
/** Radii: the main with its insulation on, branches, and gas. */
const MAIN = 16, BRANCH = 11, HIGH = 2480, SILL = 950, UNDER = 620, MIXER = 1030;

/** Straight lengths along the plan's lines, each run on by its radius so the corners close. */
function run(path: P3[], r: number, color: string): Part[] {
  return path.slice(1).map((to, i) => {
    const from = path[i], axis = from.findIndex((v, k) => v !== to[k]);
    const lo = from.map((v, k) => Math.min(v, to[k]) - r), hi = from.map((v, k) => Math.max(v, to[k]) + r);
    return { x0: lo[0], y0: lo[1], z0: lo[2], x1: hi[0], y1: hi[1], z1: hi[2], color, shape: (["cylX", "cylY", "cylZ"] as const)[axis], rough: 0.45, glow: 0.25 };
  });
}
/** A shut-off valve on a pipe along x: a brass body with a lever in front. */
const valve = (x: number, y: number, z: number, color: string): Part[] => [
  { x0: x - 26, x1: x + 26, y0: y - 17, y1: y + 17, z0: z - 17, z1: z + 17, color: BRASS, metal: 0.4, rough: 0.35, shape: "cylX" },
  { x0: x - 8, x1: x + 62, y0: y - 34, y1: y - 26, z0: z - 7, z1: z + 7, color }, { x0: x - 6, x1: x + 6, y0: y - 28, y1: y, z0: z - 6, z1: z + 6, color: BRASS },
];

export type PipeRun = { room: string; label: string; note: string; parts: Part[] };
const Y = "r_service_yard", CB = "r_common_bathroom", MB = "r_master_bathroom";
export const PIPES: PipeRun[] = [
  { room: Y, label: "Pipe 1: gas to the water heater", note: "Yellow. From HDB's gas point, through a shut-off valve, to the heater. The gas point's position is a guess; only a licensed gas worker may do this one", parts: [
    ...run([[9560, 9500, 1190], [9560, 9465, 1190], [9800, 9465, 1190], [9800, 9465, 1350]], BRANCH, GAS), ...valve(9650, 9465, 1190, GAS)] },
  { room: Y, label: "Pipe 2: cold water to the water heater", note: "Blue. From the cold water supply, through a shut-off valve, to the heater. The supply's position is a guess", parts: [
    ...run([[9560, 9500, 1090], [9560, 9465, 1090], [9870, 9465, 1090], [9870, 9465, 1350]], BRANCH, COLD), ...valve(9650, 9465, 1090, COLD)] },
  { room: Y, label: "Pipe 3: hot water main, yard to common bathroom", note: "Red, insulated. Down from the heater, along under the louvred window, up the end wall, then through the common bathroom wall at ceiling height", parts:
    run([[9940, 9465, 1350], [9940, 9465, SILL], [10050, 9465, SILL], [10050, 7367, SILL], [10050, 7367, HIGH], [9120, 7367, HIGH], [9120, 6995, HIGH]], MAIN, HOT) },
  { room: CB, label: "Pipe 4: hot water main, common to master bathroom", note: "Red, insulated. Above the false ceiling, round two walls, then through into the master bathroom", parts:
    run([[9120, 6979, HIGH], [9120, 6961, HIGH], [10882, 6961, HIGH], [10882, 6525, HIGH], [10975, 6525, HIGH]], MAIN, HOT) },
  { room: CB, label: "Pipe 5: hot water to the common basin", note: "First branch. Drops beside the mirror into the vanity; hide it in the wall before tiling", parts:
    run([[9662, 6961, HIGH], [9662, 6961, UNDER], [9662, 6880, UNDER]], BRANCH, HOT) },
  { room: CB, label: "Pipe 6: hot water to the common shower", note: "Second branch. Drops to the left side of the mixer; hide it in the wall before tiling", parts:
    run([[10882, 6525, HIGH], [10882, 6525, MIXER]], BRANCH, HOT) },
  { room: MB, label: "Pipe 7: hot water to the master basin", note: "Third branch. Drops beside the mirror into the vanity; hide it in the wall before tiling", parts:
    run([[11009, 6525, HIGH], [11009, 6030, HIGH], [11009, 6030, UNDER], [11090, 6030, UNDER]], BRANCH, HOT) },
  { room: MB, label: "Pipe 8: hot water to the master shower", note: "End of the main, so the longest wait for hot water. Above the false ceiling, then down to the left side of the mixer", parts: [
    ...run([[10991, 6525, HIGH], [13222, 6525, HIGH], [13222, 6345, HIGH]], MAIN, HOT), ...run([[13222, 6345, HIGH], [13222, 6345, MIXER]], BRANCH, HOT)] },
];
