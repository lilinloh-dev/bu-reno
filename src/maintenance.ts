import type { Every, MaintenanceTask } from "./types";

/**
 * Looking after the flat: the tasks we start with, how often each comes round, and where on the floor plan
 * each one happens, drawn as closely as we know it (a floor trap, the edge of a worktop) rather than whole rooms.
 */

export const EVERY: { key: Every; label: string }[] = [
  { key: "always", label: "Always" }, { key: "daily", label: "Daily" }, { key: "weekly", label: "Weekly" }, { key: "monthly", label: "Monthly" },
  { key: "quarterly", label: "Every 3 months" }, { key: "halfyearly", label: "Every 6 months" }, { key: "yearly", label: "Yearly" },
];
export const everyLabel = (e: Every) => EVERY.find((x) => x.key === e)?.label ?? e;
export const AREAS = ["Kitchen", "Tiles & grout", "Bathrooms", "General"];
export const KINDS = { maintenance: "Maintenance", prevention: "Prevention" } as const;

/** The day a task is next due (YYYY-MM-DD), or "" for habits and tasks never done yet. */
export function nextDue(t: Pick<MaintenanceTask, "every" | "lastDone">): string {
  if (!t.lastDone || t.every === "always") return "";
  const [y, m, d] = t.lastDone.split("-").map(Number);
  const days = t.every === "daily" ? 1 : t.every === "weekly" ? 7 : 0;
  const months = { monthly: 1, quarterly: 3, halfyearly: 6, yearly: 12 }[t.every as string] ?? 0;
  // The last day of a shorter month, so 31 Jan + 1 month is 28 Feb and not 3 Mar.
  const day = months ? Math.min(d, new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()) : d + days;
  return new Date(Date.UTC(y, m - 1 + months, day)).toISOString().slice(0, 10);
}

type Pt = [number, number];
type Shape = { room: string } & ({ area: Pt[] } | { line: Pt[] } | { dot: Pt; r?: number } | { tiles: Pt[]; size: Pt });

const K = "r_kitchen", Y = "r_service_yard", E = "r_entrance", MB = "r_master_bathroom", CB = "r_common_bathroom", L = "r_living_dining", C = "r_corridor", M = "r_master_bedroom", B2 = "r_bedroom_2", B3 = "r_bedroom_3";
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ring = (p: Pt[]): Pt[] => [...p, p[0]];
const FLOORS = { [K]: rect(4647, 7090, 8600, 9652), [MB]: rect(10991, 5235, 13240, 6979), [CB]: rect(8862, 5235, 10900, 6979), [E]: rect(2600, 6840, 4405, 8322) };
const YARD: Pt[] = [[8699, 7090], [9194, 7090], [9194, 7347], [10072, 7347], [10072, 9508], [9194, 9508], [9194, 9652], [8699, 9652]];
const COMMON_KERB: Pt[] = [[10150, 6979], [10150, 6085], [10900, 6085]], MASTER_KERB: Pt[] = [[12400, 5235], [12400, 6979]];

/**
 * Where things are, in the 3D view's plan millimetres (src/model3d.ts, src/fitout3d.ts). Fixtures follow our
 * marked-up plan, so a trap or tap is as good as that drawing until we measure on site.
 */
export const SPOTS = {
  tileFloor: { label: "Tiled floors", shapes: [...Object.entries(FLOORS).map(([room, area]) => ({ room, area })), { room: Y, area: YARD }] },
  worktops: { label: "Worktops & cabinets", shapes: [
    { room: K, area: [[4647, 8324], [5267, 8324], [5267, 9032], [8600, 9032], [8600, 9652], [4647, 9652]] }, { room: K, area: rect(6490, 7090, 7990, 7890) }, { room: K, area: rect(7994, 7090, 8600, 7890) },
  ] },
  bathGrout: { label: "Bathroom grout lines", shapes: [
    { room: MB, tiles: FLOORS[MB], size: [600, 300] }, { room: MB, line: ring(FLOORS[MB]) }, { room: MB, line: MASTER_KERB },
    { room: CB, tiles: FLOORS[CB], size: [600, 300] }, { room: CB, line: ring(FLOORS[CB]) }, { room: CB, line: COMMON_KERB },
  ] },
  floorGrout: { label: "Kitchen & yard grout lines", shapes: [
    { room: K, tiles: [[4647, 7090], [8600, 7090], [8600, 9032], [5267, 9032], [5267, 8324], [4647, 8324]], size: [600, 600] }, { room: K, line: [[4647, 7090], [4647, 8324], [5267, 8324], [5267, 9032], [8600, 9032]] },
    { room: Y, tiles: YARD, size: [300, 600] }, { room: Y, line: ring(YARD) },
  ] },
  worktopSeals: { label: "Worktop edges & sink seals", shapes: [
    { room: K, line: [[4647, 8324], [4647, 9652], [8600, 9652]] }, { room: K, line: ring(rect(7820, 9130, 8520, 9530)) },
    { room: Y, line: [[8604, 9508], [10072, 9508], [10072, 8888]] }, { room: Y, line: ring(rect(8760, 9110, 9200, 9440)) },
  ] },
  underSinks: { label: "Under the sinks", shapes: [
    { room: K, area: rect(7750, 9032, 8600, 9652) }, { room: Y, area: rect(8604, 9032, 9450, 9508) }, { room: MB, area: rect(10991, 5260, 11441, 6060) }, { room: CB, area: rect(8900, 6529, 9700, 6979) },
  ] },
  hob: { label: "Hob & gas hose", shapes: [{ room: K, area: rect(6160, 9100, 6940, 9550) }] },
  taps: { label: "Taps & exposed pipes", shapes: [
    { room: K, dot: [7850, 9590] }, { room: Y, dot: [8980, 9470] }, { room: Y, dot: [9762, 9440] }, { room: MB, dot: [11051, 5660] }, { room: MB, dot: [13200, 6420] }, { room: MB, dot: [13195, 5950] },
    { room: CB, dot: [9300, 6919] }, { room: CB, dot: [10860, 6600] }, { room: CB, dot: [10855, 6250] },
  ] },
  floorTraps: { label: "Floor traps", shapes: [{ room: MB, dot: [12980, 6800], r: 130 }, { room: CB, dot: [10630, 6750], r: 130 }, { room: CB, dot: [9840, 6730], r: 130 }] },
  toilets: { label: "Toilet bowls", shapes: [{ room: MB, area: rect(10991, 6330, 11681, 6710) }, { room: CB, area: rect(10210, 5460, 10900, 5840) }] },
  exhaustFans: { label: "Exhaust fans", shapes: [{ room: MB, area: rect(11610, 6900, 11910, 7060) }, { room: CB, area: rect(10350, 6900, 10650, 7060) }] },
  hood: { label: "Cooker hood", shapes: [{ room: K, area: rect(6052, 9170, 6948, 9650) }] },
  bathWindows: { label: "Bathroom windows", shapes: [{ room: MB, line: [[11578, 7035], [12382, 7035]] }, { room: CB, line: [[10200, 7035], [10801, 7035]] }] },
  steel: { label: "Stainless steel", shapes: [
    { room: K, area: rect(7820, 9130, 8520, 9530) }, { room: K, dot: [7850, 9590] }, { room: MB, dot: [13200, 6420] }, { room: MB, dot: [12980, 6800] }, { room: CB, dot: [10860, 6600] }, { room: CB, dot: [10630, 6750] }, { room: CB, dot: [9840, 6730] },
  ] },
  aircon: { label: "Aircon units", shapes: [
    { room: L, area: rect(5416, 2653, 5650, 3708) }, { room: C, area: rect(5806, 3985, 6695, 4219) }, { room: M, area: rect(11667, 2656, 11901, 3545) }, { room: B2, area: rect(8366, 1556, 8600, 2445) }, { room: B3, area: rect(11331, 1656, 11565, 2545) },
  ] },
  washers: { label: "Washer & dishwasher", shapes: [{ room: Y, area: rect(9450, 8888, 10072, 9508) }, { room: K, area: rect(7152, 9025, 7748, 9640) }] },
  windows: { label: "Bedroom, living & yard windows", shapes: [
    { room: L, line: [[432, 1800], [2046, 1800]] }, { room: L, line: [[2673, 1800], [4280, 1800]] }, { room: B2, line: [[6375, 270], [8000, 270]] }, { room: B3, line: [[9654, 270], [11239, 270]] }, { room: M, line: [[12721, 270], [14324, 270]] }, { room: Y, line: [[10136, 7347], [10136, 9508]] },
  ] },
} satisfies Record<string, { label: string; shapes: Shape[] }>;
export type SpotKey = keyof typeof SPOTS;
export const SPOT_KEYS = Object.keys(SPOTS) as SpotKey[]; // floors first, small things last: the order they're drawn in
export const shapesOf = (k: SpotKey): Shape[] => SPOTS[k].shapes;
/** A task's places, leaving out any this version of the app doesn't know. */
export const spotsOf = (t: Pick<MaintenanceTask, "spots">) => (t.spots || []).filter((k): k is SpotKey => k in SPOTS);
export const roomsOf = (t: Pick<MaintenanceTask, "spots">) => new Set(spotsOf(t).flatMap((k) => shapesOf(k).map((s) => s.room)));

/**
 * From the 3D view's y to the floor plan's. HDB's drawing (`photo`) sits about 185 mm higher than the measured
 * model; the simple plan is drawn to wall centre-lines, so it's matched wall by wall. x agrees in both.
 */
const WALLS: Pt[] = [[346, 50], [3887, 3595], [3985, 3700], [5135, 4745], [5235, 4850], [6979, 6840], [7090, 6950], [9652, 9540]];
export function planY(y: number, photo: boolean) {
  if (photo) return y - 185;
  const i = Math.min(WALLS.length - 2, Math.max(0, WALLS.findIndex((w) => w[0] >= y) - 1));
  const [a, b] = [WALLS[i], WALLS[i + 1]];
  return y > WALLS[WALLS.length - 1][0] ? y - 112 : a[1] + ((y - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
}

const task = (id: string, kind: MaintenanceTask["kind"], area: string, every: Every, title: string, notes: string, spots: SpotKey[]): MaintenanceTask =>
  ({ id: `mt_${id}`, kind, area, every, title, notes, spots, createdAt: 0 });

/** The list we start with. Saved only once changed, ticked or removed; until then it comes from here. */
export const STARTERS: MaintenanceTask[] = [
  task("surfaces", "maintenance", "Kitchen", "daily", "Surface care", "Wipe surfaces with a pH-neutral cleaner to protect the material.", ["worktops"]),
  task("waterproofing", "maintenance", "Kitchen", "quarterly", "Waterproofing", "Look for water seeping under the sinks and along the worktop edges. Reapply silicone sealant where needed.", ["worktopSeals", "underSinks"]),
  task("gas", "maintenance", "Kitchen", "monthly", "Gas stove safety", "If using gas: brush soapy water on the gas hose. Bubbles mean a leak; get it fixed immediately.", ["hob"]),
  task("dragging", "prevention", "Tiles & grout", "always", "Floor tile care", "Don't drag heavy furniture or appliances across tiles; it can crack them.", ["tileFloor"]),
  task("grout", "maintenance", "Tiles & grout", "quarterly", "Grout check", "Check the grout lines. Regrout or reseal any cracked or missing grout so water can't get in.", ["bathGrout", "floorGrout"]),
  task("mould", "maintenance", "Bathrooms", "weekly", "Clean grout against mould", "Clean the grout lines with a mixture of vinegar and baking soda.", ["bathGrout"]),
  task("ventilate", "prevention", "Bathrooms", "always", "Keep bathrooms ventilated", "Keep the windows open or the exhaust fan on so mould can't start.", ["bathWindows", "exhaustFans"]),
  task("drainage", "maintenance", "Bathrooms", "monthly", "Drainage check", "Clear and inspect the floor traps so water doesn't pool. Make sure the covers aren't clogged.", ["floorTraps"]),
  task("leaks", "maintenance", "General", "monthly", "Leak detection", "Inspect taps, exposed pipes and the plumbing under the sinks for leaks.", ["taps", "underSinks"]),
  task("fans", "maintenance", "General", "quarterly", "Exhaust fans", "Clean them so they keep ventilating well and moisture doesn't build up.", ["exhaustFans", "hood"]),
  task("flush", "prevention", "General", "always", "Flush only toilet paper", "Anything else down the toilet can clog it.", ["toilets"]),
  task("hotwater", "maintenance", "General", "monthly", "Hot water down the floor traps", "Pour hot water or a suitable cleaner down to dissolve soap scum and hair.", ["floorTraps"]),
  task("rust", "maintenance", "General", "weekly", "Wipe stainless steel", "Wipe down stainless steel fixtures so they don't rust, especially where it's damp.", ["steel"]),
];

/** Every task: the starters with our changes on top, then our own. */
export function allTasks(saved: MaintenanceTask[] = []): MaintenanceTask[] {
  const mine = new Map(saved.map((t) => [t.id, t]));
  const own = saved.filter((t) => !STARTERS.some((s) => s.id === t.id)).sort((a, b) => a.createdAt - b.createdAt);
  const rank = (t: MaintenanceTask) => EVERY.findIndex((e) => e.key === t.every);
  return [...STARTERS.map((s) => ({ ...s, ...mine.get(s.id) })), ...own].filter((t) => !t.hidden).sort((a, b) => rank(a) - rank(b));
}
