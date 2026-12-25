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
export const AREAS = ["Kitchen", "Tiles & grout", "Bathrooms", "Living & dining", "Bedrooms", "Laundry & yard", "Aircon & fans", "Doors & windows", "Electrical & safety", "General"];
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

const K = "r_kitchen", Y = "r_service_yard", E = "r_entrance", MB = "r_master_bathroom", CB = "r_common_bathroom", L = "r_living_dining", C = "r_corridor", M = "r_master_bedroom", B2 = "r_bedroom_2", B3 = "r_bedroom_3", S = "r_household_shelter";
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ring = (p: Pt[]): Pt[] => [...p, p[0]];
const FLOORS = { [K]: rect(4647, 7090, 8600, 9652), [MB]: rect(10991, 5235, 13240, 6979), [CB]: rect(8862, 5235, 10900, 6979), [E]: rect(2600, 6840, 4405, 8322) };
const YARD: Pt[] = [[8699, 7090], [9194, 7090], [9194, 7347], [10072, 7347], [10072, 9508], [9194, 9508], [9194, 9652], [8699, 9652]];
const COMMON_KERB: Pt[] = [[10150, 6979], [10150, 6085], [10900, 6085]], MASTER_KERB: Pt[] = [[12400, 5235], [12400, 6979]];
const DOORS: { room: string; line: Pt[] }[] = [
  { room: B2, line: [[7496, 3936], [8513, 3936]] }, { room: B3, line: [[8804, 3936], [9811, 3936]] }, { room: M, line: [[10260, 4046], [10260, 5048]] },
  { room: CB, line: [[8912, 5185], [9907, 5185]] }, { room: MB, line: [[11490, 5185], [12402, 5185]] },
];

/**
 * Where things are, in the 3D view's plan millimetres (src/model3d.ts, src/fitout3d.ts). Fixtures follow our
 * marked-up plan, so a trap or tap is as good as that drawing until we measure on site.
 * `big` places are left out while many tasks show at once, so the plan stays readable.
 */
export const SPOTS = {
  vinylFloor: { label: "Vinyl floors", big: true, shapes: [
    { room: L, area: [[255, 1870], [5650, 1870], [5650, 5135], [8600, 5135], [8600, 7090], [5470, 7090], [5470, 6840], [255, 6840]] }, { room: C, area: rect(5650, 3985, 10200, 5135) },
    { room: B2, area: rect(5755, 346, 8600, 3887) }, { room: B3, area: rect(8711, 346, 11565, 3887) }, { room: M, area: [[11667, 346], [14565, 346], [14565, 5135], [10319, 5135], [10319, 3985], [11667, 3985]] },
  ] },
  tileFloor: { label: "Tiled floors", big: true, shapes: [...Object.entries(FLOORS).map(([room, area]) => ({ room, area })), { room: Y, area: YARD }] },
  worktops: { label: "Worktops & cabinets", big: true, shapes: [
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
  washer: { label: "Washer-dryer", shapes: [{ room: Y, area: rect(9450, 8888, 10072, 9508) }] },
  dishwasher: { label: "Dishwasher", shapes: [{ room: K, area: rect(7152, 9025, 7748, 9640) }] },
  fridge: { label: "Fridge", shapes: [{ room: K, area: rect(4702, 7194, 5418, 8106) }] },
  oven: { label: "Oven", shapes: [{ room: K, area: rect(6252, 9025, 6848, 9620) }] },
  microwave: { label: "Microwave & air fryer", shapes: [{ room: K, area: rect(8040, 7480, 8555, 7890) }] },
  pantry: { label: "Pantry & coffee counter", shapes: [{ room: L, area: rect(7980, 5183, 8600, 7052) }] },
  coffee: { label: "Coffee machine", shapes: [{ room: L, area: rect(8130, 6480, 8540, 6780) }] },
  waterFilter: { label: "Water filter", shapes: [{ room: K, area: rect(8230, 9400, 8480, 9640) }] },
  sinkBowls: { label: "Sinks & basins", shapes: [{ room: K, area: rect(7820, 9130, 8520, 9530) }, { room: Y, area: rect(8760, 9110, 9200, 9440) }, { room: MB, area: rect(11041, 5370, 11331, 5950) }, { room: CB, area: rect(9010, 6579, 9590, 6869) }] },
  showerGlass: { label: "Shower screens", shapes: [{ room: MB, line: MASTER_KERB }, { room: CB, line: COMMON_KERB }] },
  showerHeads: { label: "Shower heads", shapes: [{ room: MB, dot: [12930, 6420] }, { room: CB, dot: [10590, 6600] }] },
  heaters: { label: "Water heaters", shapes: [{ room: MB, area: rect(13120, 5835, 13247, 6065) }, { room: CB, area: rect(10780, 6135, 10907, 6365) }] },
  mirrors: { label: "Mirrors", shapes: [{ room: MB, line: [[11015, 5318], [11015, 6002]] }, { room: CB, line: [[8958, 6955], [9642, 6955]] }, { room: M, line: [[12510, 5110], [13010, 5110]] }, { room: B2, line: [[5900, 3870], [7400, 3870]] }] },
  yardSink: { label: "Yard sink", shapes: [{ room: Y, area: rect(8760, 9110, 9200, 9440) }] },
  laundryRack: { label: "Laundry rack", shapes: [{ room: Y, area: rect(9320, 7480, 9930, 9280) }] },
  robot: { label: "Robot vacuum & dock", shapes: [{ room: Y, area: rect(8767, 8605, 9183, 9500) }] },
  sofa: { label: "Sofa", shapes: [{ room: L, area: rect(1900, 2670, 2800, 4870) }] },
  rug: { label: "Rug", shapes: [{ room: L, area: rect(650, 2520, 2350, 5020) }] },
  tv: { label: "TV", shapes: [{ room: L, area: rect(480, 3045, 580, 4495) }] },
  dining: { label: "Dining table", shapes: [{ room: L, area: rect(3950, 2550, 4850, 4550) }] },
  carpentry: { label: "Built-in cabinets", shapes: [
    { room: L, area: rect(255, 1870, 5650, 2470) }, { room: L, area: rect(255, 2470, 560, 6536) }, { room: L, area: rect(255, 6540, 2870, 6840) }, { room: L, area: rect(4175, 6540, 5470, 6840) }, { room: B3, area: rect(8711, 500, 9011, 2800) },
  ] },
  bed: { label: "Bed & mattress", shapes: [{ room: M, area: rect(12455, 996, 14565, 2996) }] },
  wardrobe: { label: "Wardrobe", shapes: [{ room: M, area: [[14020, 3060], [14560, 3060], [14560, 5125], [13120, 5125], [13120, 4580], [14020, 4580]] }] },
  desks: { label: "Desks & chairs", shapes: [{ room: B3, area: rect(10320, 500, 11565, 3720) }] },
  gym: { label: "Gym corner", shapes: [{ room: B2, area: rect(5760, 2080, 7450, 3870) }, { room: B2, area: rect(5760, 950, 6120, 2000) }] },
  curtains: { label: "Curtains", shapes: [{ room: L, line: [[420, 1930], [4420, 1930]] }, { room: B2, line: [[6270, 400], [8105, 400]] }, { room: B3, line: [[9550, 400], [11310, 400]] }, { room: M, line: [[12620, 400], [14430, 400]] }] },
  roomFans: { label: "Standing & corner fans", shapes: [{ room: L, dot: [2650, 5450], r: 150 }, { room: M, dot: [11880, 3620], r: 150 }, { room: K, dot: [4895, 7338], r: 150 }] },
  lights: { label: "Pendants", shapes: [{ room: L, dot: [4400, 3550] }, { room: K, dot: [6950, 7490] }, { room: K, dot: [7520, 7490] }] },
  compressors: { label: "Aircon ledge & compressors", shapes: [{ room: "", area: rect(11050, 7340, 11930, 7658) }, { room: "", area: rect(12330, 7365, 13120, 7658) }] },
  doors: { label: "Room & bathroom doors", shapes: DOORS },
  mainDoor: { label: "Main door, lock & gate", shapes: [{ room: E, line: [[2879, 8510], [4157, 8510]] }] },
  shoes: { label: "Shoe cabinets", shapes: [{ room: E, area: rect(4175, 6840, 4405, 8320) }, { room: E, area: rect(2600, 6840, 2870, 7166) }] },
  shelter: { label: "Household shelter", shapes: [{ room: S, area: rect(255, 7090, 2329, 8431) }] },
  shelterDoor: { label: "Shelter door", shapes: [{ room: S, line: [[2465, 7228], [2465, 8131]] }] },
  network: { label: "Router & camera", shapes: [{ room: L, dot: [5240, 6680] }, { room: L, dot: [330, 1945] }] },
  windows: { label: "Bedroom, living & yard windows", shapes: [
    { room: L, line: [[432, 1800], [2046, 1800]] }, { room: L, line: [[2673, 1800], [4280, 1800]] }, { room: B2, line: [[6375, 270], [8000, 270]] }, { room: B3, line: [[9654, 270], [11239, 270]] }, { room: M, line: [[12721, 270], [14324, 270]] }, { room: M, line: [[14700, 1060], [14700, 4140]] }, { room: Y, line: [[10136, 7347], [10136, 9508]] },
  ] },
} satisfies Record<string, { label: string; big?: boolean; shapes: Shape[] }>;
export type SpotKey = keyof typeof SPOTS;
export const SPOT_KEYS = Object.keys(SPOTS) as SpotKey[]; // floors first, small things last: the order they're drawn in
export const isBig = (k: SpotKey) => "big" in SPOTS[k];
export const shapesOf = (k: SpotKey): Shape[] => SPOTS[k].shapes;
/** A task's places, leaving out any this version of the app doesn't know. */
export const spotsOf = (t: Pick<MaintenanceTask, "spots">) => (t.spots || []).flatMap((k) => (k === "washers" ? ["washer", "dishwasher"] : [k])).filter((k): k is SpotKey => k in SPOTS);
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

  // Kitchen
  task("hobclean", "maintenance", "Kitchen", "weekly", "Deep-clean the hob", "Lift off the burners, wash and dry them. Check the flame is blue and even.", ["hob"]),
  task("sinkclean", "maintenance", "Kitchen", "weekly", "Scrub the sink & strainer", "Empty the strainer, scrub the bowl, flush with hot water and dish soap.", ["sinkBowls"]),
  task("microwave", "maintenance", "Kitchen", "weekly", "Microwave & air fryer", "Steam a bowl of water to loosen splatters, then wipe. Degrease the air fryer basket.", ["microwave"]),
  task("bin", "maintenance", "Kitchen", "weekly", "Wash the bins", "Rinse with soap and dry well before a new bag. Keeps ants and roaches away.", []),
  task("coffeeweek", "maintenance", "Kitchen", "weekly", "Clean the coffee machine", "Wash the tray, water tank and any milk parts.", ["coffee"]),
  task("hoodfilter", "maintenance", "Kitchen", "monthly", "Degrease the cooker hood filters", "Soak in hot water and dish soap, dry, refit.", ["hood"]),
  task("dishwasher", "maintenance", "Kitchen", "monthly", "Dishwasher filter & cleaning cycle", "Rinse the filter, wipe the door seal, run an empty hot cycle. Top up salt and rinse aid.", ["dishwasher"]),
  task("fridgeclean", "maintenance", "Kitchen", "monthly", "Clear & wipe the fridge", "Bin expired food, wipe shelves, empty and wash the ice bin.", ["fridge"]),
  task("fridgeseal", "maintenance", "Kitchen", "quarterly", "Fridge door seals", "Wipe the folds. If a slip of paper slides out easily with the door shut, the seal is worn.", ["fridge"]),
  task("oven", "maintenance", "Kitchen", "quarterly", "Clean the oven", "Cool first. Wash racks, clean the glass and door seal.", ["oven"]),
  task("descale", "maintenance", "Kitchen", "quarterly", "Descale coffee machine & kettle", "Use the maker's descaler, then rinse through twice.", ["coffee"]),
  task("pantry", "maintenance", "Kitchen", "quarterly", "Pantry check", "Bin expired food, look for weevils, wipe the shelves.", ["pantry"]),
  task("pests", "maintenance", "Kitchen", "quarterly", "Pest check", "Look for droppings and gaps round pipes. Replace baits, seal gaps.", ["underSinks", "pantry"]),
  task("filter", "maintenance", "Kitchen", "halfyearly", "Change the water filter", "Follow the cartridge's own date. Check for drips after. Fridge ice maker filter too.", ["waterFilter", "fridge"]),
  task("fridgeback", "maintenance", "Kitchen", "halfyearly", "Dust behind the fridge", "Unplug, vacuum the vents and floor, leave the gap for air.", ["fridge"]),
  task("hinges", "maintenance", "Kitchen", "yearly", "Tighten cabinet hinges & runners", "Tighten loose screws and handles, vacuum the drawer runners.", ["worktops"]),
  task("grease", "prevention", "Kitchen", "always", "No oil or food down the sink", "Wipe oily pans with a paper towel first. Always keep the strainer in.", ["sinkBowls"]),
  task("trivet", "prevention", "Kitchen", "always", "Trivets & chopping boards", "No hot pots or knives straight on the worktop. Wipe spills quickly.", ["worktops"]),
  task("hoodon", "prevention", "Kitchen", "always", "Hood on when cooking", "Leave it on a few minutes after to clear grease and steam.", ["hood"]),
  task("gasoff", "prevention", "Kitchen", "always", "Never leave the hob unattended", "Turn the gas valve off before trips.", ["hob"]),
  // Tiles & grout
  task("tilemop", "maintenance", "Tiles & grout", "weekly", "Mop the tiled floors", "pH-neutral cleaner, well-wrung mop.", ["tileFloor"]),
  task("hollow", "maintenance", "Tiles & grout", "yearly", "Tap-test the tiles", "A hollow sound, lifting or cracks means the tile may be coming loose.", ["tileFloor"]),
  task("regrout", "maintenance", "Tiles & grout", "yearly", "Reseal the grout", "Clean, dry fully, then reapply sealer. Skip if we used epoxy grout.", ["bathGrout", "floorGrout"]),
  task("acid", "prevention", "Tiles & grout", "always", "No strong acid or bleach mixes", "Acid eats grout. Never mix bleach with vinegar or other cleaners; it gives off toxic gas.", ["bathGrout", "floorGrout"]),
  // Bathrooms
  task("squeegee", "maintenance", "Bathrooms", "daily", "Squeegee after showers", "Glass, walls, then floor. Cuts water stains and mould.", ["showerGlass"]),
  task("toiletclean", "maintenance", "Bathrooms", "weekly", "Clean the toilets", "Scrub the bowl and under the rim. Soft damp cloth on the smart seat.", ["toilets"]),
  task("basins", "maintenance", "Bathrooms", "weekly", "Basins & mirrors", "Wipe basins, taps and mirrors dry. Spray the cloth, not the mirror's lights.", ["sinkBowls", "mirrors"]),
  task("bidet", "maintenance", "Bathrooms", "monthly", "Smart toilet nozzle", "Run its nozzle clean, wipe with a soft brush.", ["toilets"]),
  task("hairtrap", "maintenance", "Bathrooms", "weekly", "Clear hair from the shower traps", "Lift the cover, remove hair, rinse.", ["floorTraps"]),
  task("trapseal", "maintenance", "Bathrooms", "weekly", "Water down little-used traps", "A cup of water keeps the seal that blocks smells and roaches.", ["floorTraps"]),
  task("showerhead", "maintenance", "Bathrooms", "quarterly", "Descale shower heads", "Rub the nozzles. Soak off limescale and rinse; go gentle on black finishes.", ["showerHeads"]),
  task("bathseal", "maintenance", "Bathrooms", "quarterly", "Silicone round basins & screens", "Look for gaps or black mould. Cut out and redo if it won't clean.", ["showerGlass", "underSinks"]),
  task("cistern", "maintenance", "Bathrooms", "halfyearly", "Test toilets for a silent leak", "Food colouring in the cistern: colour in the bowl after 15 minutes means a leak.", ["toilets"]),
  task("heater", "maintenance", "Bathrooms", "yearly", "Check the water heaters", "Look for rust, drips, scorch marks or odd noises. Call an electrician if you find any.", ["heaters"]),
  task("screenhinge", "maintenance", "Bathrooms", "halfyearly", "Shower screen hardware", "Check hinges, brackets and glass edges for looseness or chips.", ["showerGlass"]),
  task("heateroff", "prevention", "Bathrooms", "always", "Switch heaters off after use", "Saves power and wear.", ["heaters"]),
  task("wetmat", "prevention", "Bathrooms", "always", "Hang bath mats & towels to dry", "Wet cloth on the floor breeds mould.", []),
  // Living & dining
  task("vacuum", "maintenance", "Living & dining", "weekly", "Vacuum & damp-mop the vinyl", "Grit scratches, so vacuum first. Mop barely damp.", ["vinylFloor"]),
  task("table", "maintenance", "Living & dining", "daily", "Wipe the dining table", "Damp cloth, then dry.", ["dining"]),
  task("rug", "maintenance", "Living & dining", "weekly", "Vacuum the rug", "Both sides now and then. Suction only on jute, no beater brush.", ["rug"]),
  task("sofa", "maintenance", "Living & dining", "monthly", "Vacuum & turn the sofa cushions", "Soft brush only on bouclé; it snags. Fluff and swap the cushions.", ["sofa"]),
  task("dusttv", "maintenance", "Living & dining", "monthly", "Dust the TV & electronics", "Dry microfibre cloth, no spray on the screen. Clear the vents.", ["tv", "network"]),
  task("cabdust", "maintenance", "Living & dining", "monthly", "Dust shelves & cabinet tops", "Top down, so dust falls before the floor is done.", ["carpentry"]),
  task("curtains", "maintenance", "Living & dining", "halfyearly", "Wash the curtains", "Follow the care label. Vacuum them and the tracks in between.", ["curtains"]),
  task("rugturn", "maintenance", "Living & dining", "halfyearly", "Turn the rug round", "Evens out wear and sun fading. Check for damp underneath.", ["rug"]),
  task("cabmould", "maintenance", "Living & dining", "quarterly", "Look for mould in the cabinets", "Check the backs and corners. Air them with the doors open.", ["carpentry"]),
  task("felt", "maintenance", "Living & dining", "halfyearly", "Replace furniture felt pads", "Check every chair, table and sofa leg.", ["dining", "sofa"]),
  task("tvwall", "maintenance", "Living & dining", "yearly", "TV mount & tall cabinets", "Check brackets and screws are tight, nothing leaning.", ["tv", "carpentry"]),
  task("vinylwet", "prevention", "Living & dining", "always", "Keep the vinyl dry", "Wipe spills at once. No steam mops or soaking; water gets under the planks.", ["vinylFloor"]),
  task("lift", "prevention", "Living & dining", "always", "Lift furniture, don't drag", "Felt pads on all legs. No rubber-backed mats; they can stain vinyl.", ["vinylFloor"]),
  task("sun", "prevention", "Living & dining", "always", "Draw curtains in the afternoon sun", "Slows fading of floors, sofa and wood, and keeps the flat cooler.", ["curtains"]),
  task("jutedry", "prevention", "Living & dining", "always", "Keep the jute rug dry", "Blot spills, never soak. Wet jute goes brown and mouldy.", ["rug"]),
  // Bedrooms
  task("sheets", "maintenance", "Bedrooms", "weekly", "Change the bedsheets", "Hot wash if the label allows; it kills dust mites.", ["bed"]),
  task("protector", "maintenance", "Bedrooms", "monthly", "Wash the mattress protector", "And vacuum the mattress while it's off.", ["bed"]),
  task("underbed", "maintenance", "Bedrooms", "monthly", "Clean under the bed", "Vacuum dust, check for damp or mould.", ["bed"]),
  task("damp", "maintenance", "Bedrooms", "monthly", "Wardrobe moisture absorbers", "Empty or replace them. Sniff for mustiness, check clothes and bags for mould.", ["wardrobe"]),
  task("gymwipe", "maintenance", "Bedrooms", "weekly", "Wipe the gym mat & bench", "Wipe sweat off the bar and dumbbells too so they don't rust.", ["gym"]),
  task("desk", "maintenance", "Bedrooms", "monthly", "Clean the desks", "Wipe screens, keyboards and chairs. Check cables aren't pinched as the desk moves.", ["desks"]),
  task("gymbolts", "maintenance", "Bedrooms", "quarterly", "Check the gym rack's fixings", "Wall bolts, safety catches and bench tight. Stop using it if anything moves.", ["gym"]),
  task("mattress", "maintenance", "Bedrooms", "halfyearly", "Rotate the mattress", "Head to foot. Check the maker's advice first.", ["bed"]),
  task("pillows", "maintenance", "Bedrooms", "halfyearly", "Wash pillows & duvet", "Dry right through. Replace pillows that stay flat when folded.", ["bed"]),
  task("bedframe", "maintenance", "Bedrooms", "yearly", "Tighten bed & desk frames", "Bolts, motors and cables on the adjustable bed and desks.", ["bed", "desks"]),
  task("wardrobesort", "maintenance", "Bedrooms", "halfyearly", "Sort the wardrobe", "Donate what we don't wear. Leave gaps so air moves.", ["wardrobe"]),
  task("weights", "prevention", "Bedrooms", "always", "Don't drop weights", "Keep them on the mat; it protects the floor and the neighbours below.", ["gym"]),
  task("dryclothes", "prevention", "Bedrooms", "always", "Only put away fully dry clothes", "Damp clothes bring mould into the wardrobe.", ["wardrobe"]),
  // Laundry & yard
  task("lint", "maintenance", "Laundry & yard", "weekly", "Wipe the washer's door seal & drawer", "Dry the rubber folds, clear lint and hair, rinse the detergent drawer.", ["washer"]),
  task("robotweek", "maintenance", "Laundry & yard", "weekly", "Robot vacuum & dock", "Clear hair from the brush and wheels, wash the mop pads, clean the dock tray.", ["robot"]),
  task("drum", "maintenance", "Laundry & yard", "monthly", "Drum clean cycle", "Run it empty and hot.", ["washer"]),
  task("washfilter", "maintenance", "Laundry & yard", "monthly", "Washer drain filter", "Put a towel down, drain, rinse the filter.", ["washer"]),
  task("robotparts", "maintenance", "Laundry & yard", "quarterly", "Robot bags, filter & brushes", "Replace what's worn. Wipe the sensors and charging contacts.", ["robot"]),
  task("yardsink", "maintenance", "Laundry & yard", "weekly", "Rinse the yard sink & floor", "Clear lint and dirt so the drain runs free.", ["yardSink"]),
  task("hoses", "maintenance", "Laundry & yard", "halfyearly", "Washer & dishwasher hoses", "Feel for drips, bulges or cracks. Replace an old hose before it bursts.", ["washer", "dishwasher"]),
  task("rack", "maintenance", "Laundry & yard", "halfyearly", "Laundry rack fixings", "Check ceiling screws, cords and motor. Wipe the poles.", ["laundryRack"]),
  task("dooropen", "prevention", "Laundry & yard", "always", "Leave the washer door ajar", "Lets the drum dry so it doesn't smell.", ["washer"]),
  task("pockets", "prevention", "Laundry & yard", "always", "Empty pockets, don't overload", "Coins and tissue block the filter. Use only as much detergent as the load needs.", ["washer"]),
  task("rackload", "prevention", "Laundry & yard", "always", "Don't overload the laundry rack", "Stay under its weight limit; spread wet clothes out.", ["laundryRack"]),
  // Aircon & fans
  task("acfilter", "maintenance", "Aircon & fans", "monthly", "Wash the aircon filters", "Rinse, dry in the shade, refit. Wipe the vents.", ["aircon"]),
  task("acservice", "maintenance", "Aircon & fans", "quarterly", "Aircon servicing", "General service for every unit. Ask them to flush the drain pipes.", ["aircon"]),
  task("acleak", "maintenance", "Aircon & fans", "monthly", "Look for aircon drips", "Water stains under units or trunking mean a choked drain.", ["aircon"]),
  task("accompressor", "maintenance", "Aircon & fans", "yearly", "Compressor & gas check", "Technician only: brackets, rust, coils and gas pressure. Ask if a chemical wash is needed.", ["compressors"]),
  task("fandust", "maintenance", "Aircon & fans", "monthly", "Dust the fans", "Switch off and unplug first.", ["roomFans"]),
  task("dehumid", "maintenance", "Aircon & fans", "monthly", "Dehumidifier filter & tank", "Rinse the filter, scrub the tank. Empty the tank whenever it's full.", []),
  task("ac25", "prevention", "Aircon & fans", "always", "Aircon at 25°C with a fan", "Doors and windows shut. Easier on the compressor and the bill.", ["aircon", "roomFans"]),
  task("ledge", "prevention", "Aircon & fans", "always", "Keep the aircon ledge clear", "Never store things or climb out there.", ["compressors"]),
  // Doors & windows
  task("windowclean", "maintenance", "Doors & windows", "monthly", "Clean windows & tracks", "Vacuum the tracks, wipe the inside. Don't lean out for the outside.", ["windows", "bathWindows"]),
  task("windowsafe", "maintenance", "Doors & windows", "halfyearly", "Window safety check", "Screws, rivets, stays and safety stoppers tight and rust-free. A falling window is the owner's responsibility.", ["windows", "bathWindows"]),
  task("rainseal", "maintenance", "Doors & windows", "halfyearly", "Window seals & rain leaks", "After heavy rain, feel round the frames for damp. Redo cracked sealant.", ["windows", "bathWindows"]),
  task("lock", "maintenance", "Doors & windows", "halfyearly", "Digital lock batteries", "Change before they die. Test the backup key and wipe the sensor.", ["mainDoor"]),
  task("doorhinge", "maintenance", "Doors & windows", "yearly", "Oil hinges & door tracks", "Clean first. Tighten loose handles.", ["doors", "mainDoor"]),
  task("shoes", "maintenance", "Doors & windows", "monthly", "Air the shoe cabinets", "Doors open for a few hours, wipe the shelves, change the odour absorbers.", ["shoes"]),
  task("gate", "maintenance", "Doors & windows", "quarterly", "Wipe the gate & main door", "Clear dust from slats and the door gap. Check it closes itself fully.", ["mainDoor"]),
  task("slam", "prevention", "Doors & windows", "always", "Shut windows before storms", "And use door stoppers so wind can't slam doors.", ["windows", "doors"]),
  // Electrical & safety
  task("rccb", "maintenance", "Electrical & safety", "monthly", "Test the RCCB", "Press the test button in the DB box; it should trip at once. If not, call a licensed electrician.", []),
  task("smoke", "maintenance", "Electrical & safety", "monthly", "Test the smoke detectors", "Hold the test button until it sounds. Dust gently.", []),
  task("smokebatt", "maintenance", "Electrical & safety", "yearly", "Smoke detector batteries", "Replace yearly unless sealed. Check the replace-by date on the unit.", []),
  task("extinguisher", "maintenance", "Electrical & safety", "monthly", "Fire extinguisher & blanket", "Needle in the green, pin in, not expired, easy to reach.", []),
  task("sockets", "maintenance", "Electrical & safety", "quarterly", "Sockets, plugs & extension cords", "Bin anything loose, cracked, warm or scorched.", []),
  task("lights", "maintenance", "Electrical & safety", "halfyearly", "Dust lights & pendants", "Power off, let them cool. Replace flickering ones.", ["lights"]),
  task("shelterdoor", "maintenance", "Electrical & safety", "yearly", "Household shelter door & vents", "Door closes fully, rubber seal intact, vent plates in place, handles free of rust.", ["shelterDoor"]),
  task("shelterair", "maintenance", "Electrical & safety", "monthly", "Air out the household shelter", "Leave the door open a while, check stored things for damp.", ["shelter"]),
  task("kit", "maintenance", "Electrical & safety", "yearly", "First-aid & emergency kit", "Replace expired medicine, torch batteries and water.", []),
  task("network", "maintenance", "Electrical & safety", "quarterly", "Update router & cameras", "Install updates, wipe the lens, check recordings work.", ["network"]),
  task("overload", "prevention", "Electrical & safety", "always", "Don't overload sockets", "No plugging one extension into another. High-power appliances go straight to the wall.", []),
  task("charging", "prevention", "Electrical & safety", "always", "Don't charge batteries overnight", "Vacuums, power banks, scooters: use the right charger, away from exits.", []),
  task("sheltercare", "prevention", "Electrical & safety", "always", "Never alter the household shelter", "No hacking, and keep its door, vents and walls as built. Keep it easy to clear.", ["shelter"]),
  task("exits", "prevention", "Electrical & safety", "always", "Keep the way out clear", "Nothing blocking the main door or corridor.", ["mainDoor"]),
  // General
  task("dengue", "maintenance", "General", "weekly", "Clear stagnant water", "Tip out plant plates, vases, pails and dish trays. Stops mosquitoes breeding.", ["yardSink", "floorTraps"]),
  task("plants", "maintenance", "General", "weekly", "Water & dust the plants", "Check the soil first. Wipe the leaves, look for pests.", []),
  task("aerators", "maintenance", "General", "halfyearly", "Clean the tap filters", "Unscrew the tip, rinse out grit, refit.", ["taps"]),
  task("meter", "maintenance", "General", "halfyearly", "Water meter leak test", "All taps off for an hour. If the meter moved, there's a hidden leak.", []),
  task("ceiling", "maintenance", "General", "halfyearly", "Ceilings & walls", "Look for stains, bubbling paint, cracks or mould, above all in bathrooms and by windows.", ["bathWindows", "windows"]),
  task("walls", "maintenance", "General", "quarterly", "Wipe walls, switches & skirting", "Dab marks gently; only dust the limewash, never scrub it.", []),
  task("valves", "maintenance", "General", "yearly", "Exercise the water valves", "Turn the main and under-sink valves off and on so they don't seize.", ["underSinks"]),
  task("deepclean", "maintenance", "General", "yearly", "Whole-flat deep clean", "Behind furniture, cabinet tops, vents. Good to do before CNY.", []),
  task("defects", "maintenance", "General", "halfyearly", "Walk round for defects", "Photograph anything. HDB fixes defects within 1 year of key collection; check the ID's warranty too.", []),
  task("insurance", "maintenance", "General", "yearly", "Insurance & warranties", "Check fire and home insurance dates. File receipts and warranty cards.", []),
  task("holiday", "prevention", "General", "always", "Before a trip", "Water main and gas off, unplug, empty the bins, windows shut.", []),
  task("indoorshoes", "prevention", "General", "always", "Shoes off at the door", "Grit is what scratches vinyl and tiles.", ["shoes"]),
  task("hdbpermit", "prevention", "General", "always", "Ask HDB before hacking or drilling", "PPVC walls: check what's allowed, and where pipes and wires run.", []),
];

/** Every task: the starters with our changes on top, then our own. */
export function allTasks(saved: MaintenanceTask[] = []): MaintenanceTask[] {
  const mine = new Map(saved.map((t) => [t.id, t]));
  const own = saved.filter((t) => !STARTERS.some((s) => s.id === t.id)).sort((a, b) => a.createdAt - b.createdAt);
  const rank = (t: MaintenanceTask) => EVERY.findIndex((e) => e.key === t.every);
  return [...STARTERS.map((s) => ({ ...s, ...mine.get(s.id) })), ...own].filter((t) => !t.hidden).sort((a, b) => rank(a) - rank(b));
}
export const isLate = (t: MaintenanceTask, today: string) => { const due = nextDue(t); return !!due && due <= today; };
