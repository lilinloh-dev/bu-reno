import { ROOMS3D, type Pt } from "./model3d";
import type { Piece } from "./furniture3d";
import { roomAt } from "./walk3d";
import { asDrawn, floorPlan, lengthOf, MIN, ownDoors, PACE, SETTLE, turned, type Plan, type Stop } from "./routine3d";
import { allTasks, spotsOf, type SpotKey } from "./maintenance";
import type { MaintenanceTask } from "./types";

/**
 * How to do each maintenance task, acted out in the 3D view: where to go, what's in the hands, how they move, and what
 * to do in a line. The places follow the furniture. Whoever does it is moved by the same plan as the daily routine.
 */

export type Tool = "cloth" | "sponge" | "brush" | "toiletbrush" | "vacuum" | "mop" | "squeegee" | "spray" | "kettle" | "bottle" | "cup" | "torch" | "screwdriver" | "sealant" | "filter" | "phone" | "paper" | "duster" | "battery" | "bag" | "tray";
export type Move = "wipe" | "scrub" | "sweep" | "down" | "press" | "twist" | "pull" | "pour" | "look" | "hold";
/** What the hands are on: a level top, something upright facing you, or something overhead. */
export type Side = "top" | "front" | "up";
/** A job for the hands at a point (plan mm and mm off the floor), reaching `w` mm to each side. */
export type Job = { tool: Tool | null; move: Move; p: [number, number, number]; side: Side; w: number; say: string };

type At3 = [number, number, number];
type Target = {
  /** The piece: the end of its key, or a Buy list item by name. */ at?: string; item?: RegExp;
  /** Where on it, and which way from there to the person, in the piece's own mm. */ p: At3 | ((p: Piece) => At3); n: Pt;
  /** Or a place on the plan, if there's no such piece. */ abs?: { p: At3; n: Pt };
  /** How far in from the front edge it is, so they stand clear of it. */ edge?: number;
  side?: Side; w?: number; /** With its doors open. */ open?: boolean;
};
const on = (at: string, p: Target["p"], n: Pt, more: Partial<Target> = {}): Target => ({ at, p, n, ...more });
const spot = (p: At3, n: Pt, more: Partial<Target> = {}): Target => ({ abs: { p, n }, p, n, ...more });
const front = (z: number, dx = 0): Target["p"] => (p) => [dx, p.d / 2, z];
const UP: Pt = [0, -1], DOWN: Pt = [0, 1];

const PLACES = {
  // Kitchen
  worktop: on(":worktop-over-the-dishwasher", [0, -60, 900], UP, { edge: 250, side: "top", w: 220 }),
  island: on(":kitchen-island-1-5-0-8-m", [-150, 150, 900], DOWN, { edge: 250, side: "top", w: 240 }),
  hob: on(":hob", [0, -30, 912], UP, { edge: 270, side: "top", w: 160 }),
  hobKnobs: on(":hob", [120, -170, 915], UP, { edge: 130, side: "top", w: 50 }),
  gasHose: on(":drawers-beside-the-hob", [300, -180, 560], UP, { edge: 130, w: 60, open: true }),
  hood: on(":cooker-hood", [0, -80, 1610], UP, { edge: 300, side: "up", w: 160 }),
  sink: on(":kitchen-sink-and-cabinet", [-5, -40, 700], UP, { edge: 270, side: "top", w: 130 }),
  strainer: on(":kitchen-sink-and-cabinet", [-5, 0, 690], UP, { edge: 300, side: "top", w: 40 }),
  tap: on(":kitchen-sink-and-cabinet", [-5, 60, 1120], UP, { edge: 360, w: 40 }),
  sinkEdge: on(":kitchen-sink-and-cabinet", [0, 200, 905], UP, { edge: 480, side: "top", w: 300 }),
  underSink: on(":kitchen-sink-and-cabinet", [-60, -160, 420], UP, { edge: 150, w: 160, open: true }),
  waterFilter: on(":kitchen-sink-and-cabinet", [180, -140, 350], UP, { edge: 170, w: 60, open: true }),
  dishwasher: on(":dishwasher", [120, -380, 380], [1, -0.55], { edge: 200, w: 120, open: true }),
  dishSeal: on(":dishwasher", [240, -320, 560], [1, -0.7], { edge: 160, w: 60, open: true }),
  dishPanel: on(":dishwasher", [0, -300, 800], UP, { w: 60 }),
  fridge: { item: /fridge|refrigerator/i, p: front(1250, -120), n: DOWN, abs: { p: [5440, 7500, 1250], n: [1, 0] }, edge: 120, w: 160, open: true },
  fridgeSeal: { item: /fridge|refrigerator/i, p: front(1100, 20), n: DOWN, abs: { p: [5440, 7650, 1100], n: [1, 0] }, edge: 120, w: 60, open: true },
  fridgeFoot: { item: /fridge|refrigerator/i, p: front(60, 0), n: DOWN, abs: { p: [5440, 7650, 60], n: [1, 0] }, w: 300 },
  oven: on(":built-in-oven", [140, -340, 480], [1, -0.55], { edge: 200, w: 150, open: true }),
  ovenGlass: on(":built-in-oven", [0, -300, 450], UP, { w: 180 }),
  microwave: on(":microwave", [-60, 190, 1290], DOWN, { edge: 60, w: 90, open: true }),
  airFryer: on(":air-fryer", [0, 160, 960], DOWN, { edge: 60, w: 60 }),
  pantryTop: on(":pantry-and-coffee-counter", [-120, 200, 902], [-1, 0], { edge: 190, side: "top", w: 240 }),
  pantryShelf: on(":pantry-fluted-glass-cabinets", [-60, 250, 1560], [-1, 0], { edge: 370, w: 180, open: true }),
  pantryLow: on(":pantry-and-coffee-counter", [-200, 300, 420], [-1, 0], { edge: 110, w: 160, open: true }),
  coffee: on(":coffee-machine", [-150, 0, 1050], [-1, 0], { edge: 200, w: 60 }),
  coffeeTray: on(":coffee-machine", [-170, 0, 945], [-1, 0], { edge: 180, w: 50 }),
  hinge: on(":corner-base-cabinets", [260, -300, 640], [1, 0], { edge: 60, w: 30, open: true }),
  // Floors and walls
  kitchenFloor: spot([6300, 8480, 10], [-1, 0], { side: "top", w: 300 }),
  yardFloor: spot([9450, 8250, 10], UP, { side: "top", w: 260 }),
  livingFloor: spot([3300, 5500, 10], [1, 0], { side: "top", w: 350 }),
  corridorFloor: spot([7300, 4600, 10], [-1, 0], { side: "top", w: 300 }),
  bathFloor: spot([11950, 6350, 10], UP, { side: "top", w: 120 }),
  bathTiles: spot([11950, 6250, 10], UP, { side: "top", w: 220 }),
  commonFloor: spot([9950, 6250, 10], [-1, 0], { side: "top", w: 120 }),
  bathCeiling: spot([11900, 6300, 2350], UP, { side: "up", w: 200 }),
  wall: spot([7700, 5130, 1250], UP, { w: 220 }),
  skirting: spot([7700, 5120, 70], UP, { w: 260 }),
  // Bathrooms
  showerGlass: on(":master-shower-screen-and-kerb", [30, 250, 1250], [1, 0], { w: 260 }),
  showerFoot: on(":master-shower-screen-and-kerb", [30, 250, 90], [1, 0], { w: 260 }),
  showerHinge: on(":master-shower-screen-and-kerb", [30, -600, 1500], [1, 0], { w: 30 }),
  showerHead: on(":master-rain-shower", [0, 300, 2115], DOWN, { side: "up", w: 70 }),
  masterTrap: on(":master-shower-floor-trap", [0, -150, 12], UP, { edge: 60, side: "top", w: 40 }),
  commonTrap: on(":shower-floor-trap", [0, 0, 12], UP, { side: "top", w: 40 }),
  sinkTrap: on(":floor-trap-by-the-sink", [0, 0, 12], UP, { side: "top", w: 40 }),
  bowl: on(":master-smart-toilet", [0, 110, 380], DOWN, { edge: 230, side: "top", w: 60, open: true }),
  seat: on(":master-smart-toilet", [0, -120, 460], DOWN, { edge: 440, side: "top", w: 120, open: true }),
  cistern: on(":master-smart-toilet", [0, -230, 700], DOWN, { edge: 560, side: "top", w: 60 }),
  commonBowl: on(":common-toilet", [0, 110, 380], DOWN, { edge: 230, side: "top", w: 60, open: true }),
  basin: on(":master-vanity-with-integrated-sink", [0, 40, 780], DOWN, { edge: 185, side: "top", w: 150 }),
  basinTap: on(":master-vanity-with-integrated-sink", [0, -120, 960], DOWN, { edge: 340, w: 50 }),
  basinUnder: on(":master-vanity-with-integrated-sink", [0, 150, 480], DOWN, { edge: 80, w: 140, open: true }),
  commonBasin: on(":common-vanity-with-integrated-sink", [0, 40, 780], DOWN, { edge: 185, side: "top", w: 150 }),
  mirror: on(":master-bath-mirror", [0, 25, 1450], DOWN, { edge: 440, w: 230 }),
  exhaust: on(":exhaust-fan-master-bathroom-window", [0, 55, 2090], DOWN, { w: 90 }),
  bathWindow: spot([12000, 6970, 1550], UP, { w: 240 }),
  heater: on(":master-water-heater", [0, 60, 1480], DOWN, { w: 60 }),
  // Living and dining
  table: on(":dining-table-0-9-2-0-m", (p) => [0, p.d / 2 - 260, p.h], DOWN, { edge: 260, side: "top", w: 280 }),
  chairFeet: on(":dining-chair-4", [120, -190, 40], UP, { w: 30 }),
  rug: on(":jute-rug", [-250, 950, 14], DOWN, { side: "top", w: 280 }),
  sofa: { item: /sofa/i, p: (p) => [0, p.d / 2 - 260, 430], n: DOWN, abs: { p: [2300, 3700, 430], n: [-1, 0] }, edge: 260, side: "top", w: 260 },
  tv: on(":65-tv", [22, 300, 1200], [1, 0], { edge: 150, w: 260 }),
  router: on(":wi-fi-router", [0, -20, 935], UP, { edge: 160, side: "top", w: 60 }),
  camera: on(":cctv-facing-the-main-door", [0, 40, 2330], DOWN, { w: 30 }),
  shelves: on(":display-and-storage-cabinet", [0, -100, 1500], UP, { edge: 60, w: 260 }),
  cabTop: on(":full-height-storage-by-the-shelter-wall", [-300, -120, 2350], UP, { side: "front", w: 260 }),
  cabInside: on(":full-height-storage-by-the-shelter-wall", [-300, 0, 1150], UP, { edge: 150, w: 180, open: true }),
  cabBack: on(":full-height-storage-by-the-shelter-wall", [-300, 40, 350], UP, { edge: 190, w: 180, open: true }),
  curtain: on(":blackout-curtain", [300, 45, 1500], DOWN, { w: 260 }),
  curtainRail: on(":blackout-curtain", [300, 45, 2420], DOWN, { w: 260 }),
  // Bedrooms
  bed: { at: ":bed", item: /\bbed\b(?! side| bench)/i, p: (p) => [-100, -(p.d / 2 - 200), 640], n: UP, edge: 200, side: "top", w: 280 },
  pillows: { at: ":bed", item: /\bbed\b(?! side| bench)/i, p: (p) => [p.w / 2 - 480, -(p.d / 2 - 350), 740], n: UP, edge: 350, side: "top", w: 150 },
  underBed: { at: ":bed", item: /\bbed\b(?! side| bench)/i, p: (p) => [-250, -(p.d / 2 - 60), 70], n: UP, side: "top", w: 280 },
  bedFrame: { at: ":bed", item: /\bbed\b(?! side| bench)/i, p: (p) => [-450, -(p.d / 2), 260], n: UP, w: 40 },
  wardrobe: on(":pole-system-wardrobe-outer-wall", [-150, 0, 1250], [-1, 0], { edge: 120, w: 260 }),
  wardrobeLow: on(":pole-system-wardrobe-outer-wall", [-150, 200, 250], [-1, 0], { edge: 120, w: 120 }),
  desk: on(":adjustable-desk-1", [-450, 120, 742], DOWN, { edge: 230, side: "top", w: 220 }),
  screen: on(":adjustable-desk-1", [0, -120, 1050], DOWN, { edge: 470, w: 200 }),
  deskUnder: on(":adjustable-desk-1", [-600, 200, 560], DOWN, { edge: 150, w: 60 }),
  gymMat: on(":gym-floor-mat", [650, 550, 14], [1, 0], { side: "top", w: 200 }),
  bench: on(":weight-bench", [350, 0, 455], DOWN, { edge: 190, side: "top", w: 220 }),
  gymBolt: on(":wall-mounted-gym-rack-and-barbell", [420, -560, 1250], [1, 0], { w: 40 }),
  // Laundry and yard
  washerDoor: { item: /washer|washing/i, p: front(450), n: DOWN, abs: { p: [9761, 8880, 450], n: UP }, edge: 60, w: 130, open: true },
  washerDrawer: { item: /washer|washing/i, p: front(780, -180), n: DOWN, abs: { p: [9600, 8880, 780], n: UP }, w: 60 },
  washerPanel: { item: /washer|washing/i, p: front(780, 150), n: DOWN, abs: { p: [9900, 8880, 780], n: UP }, w: 40 },
  washerFilter: { item: /washer|washing/i, p: front(110, 200), n: DOWN, abs: { p: [9950, 8880, 110], n: UP }, w: 40 },
  robot: on(":dreame-x60-robot-vacuum", [0, 0, 90], [-1, 0], { side: "top", w: 70 }),
  dock: on(":dreame-x60-master-dock-no-water-tank", [0, 190, 180], [-1, 1], { w: 80 }),
  yardSink: on(":yard-sink-above-the-robot-dock", [-45, -20, 740], UP, { edge: 220, side: "top", w: 110 }),
  yardTap: on(":yard-sink-above-the-robot-dock", [-45, 60, 1060], UP, { edge: 300, w: 30 }),
  rack: on(":ceiling-laundry-rack-1-8-m", [0, -450, 2160], UP, { side: "up", w: 200 }),
  // Aircon, fans, lights
  aircon: on(":aircon-dining-wall", [0, 100, 2350], DOWN, { w: 260 }),
  airconVent: on(":aircon-dining-wall", [0, 80, 2215], DOWN, { side: "up", w: 300 }),
  airconUnder: on(":aircon-master-bedroom", [0, 100, 2210], DOWN, { w: 300 }),
  ledge: spot([11800, 6985, 1150], UP, { w: 200 }),
  fan: { at: ":shark-turboblade-fan-living-room", item: /turboblade/i, p: [0, 90, 950], n: DOWN, w: 70 },
  cornerFan: on(":corner-fan", [0, 150, 2200], DOWN, { w: 80 }),
  pendant: on(":dining-pendant", [180, 0, 1660], [1, 0], { edge: 330, w: 120 }),
  // Doors, windows, safety
  window: spot([13500, 350, 1350], DOWN, { edge: 60, w: 300 }),
  windowTrack: spot([13500, 350, 570], DOWN, { edge: 60, w: 300 }),
  windowStay: spot([12800, 350, 1500], DOWN, { edge: 60, w: 30 }),
  lock: spot([3050, 8330, 1050], UP, { w: 30 }),
  mainDoor: spot([3500, 8330, 1200], UP, { w: 260 }),
  gate: on(":charcoal-slatted-gate", [0, -45, 1150], UP, { w: 260 }),
  doorHinge: on(":master-bedroom-door", [-430, 40, 1000], DOWN, { w: 30 }),
  shoeCab: on(":shoe-cabinet-living-end", [-60, 0, 1050], [-1, 0], { edge: 50, w: 140, open: true }),
  shoeLow: on(":shoe-cabinet-living-end", [-60, 0, 400], [-1, 0], { edge: 50, w: 140, open: true }),
  shelterDoor: on(":shelter-door", [40, 300, 1150], [1, 0], { w: 80 }),
  shelterSeal: on(":shelter-door", [40, -380, 1300], [1, 0], { w: 40 }),
  shelterRack: on(":shelter-storage-racks", [350, 180, 1150], DOWN, { edge: 40, w: 220 }),
  ceilingAlarm: spot([3300, 5800, 2560], [1, 0], { side: "up", w: 30 }),
  dbBox: spot([4170, 8180, 1500], [-1, 0], { w: 50 }),
  storage: on(":shoe-cupboard-beside-the-shelter-door", [100, 0, 1000], [1, 0], { edge: 30, w: 80, open: true }),
  socket: spot([9500, 5125, 320], UP, { w: 40 }),
  plant: on(":dining-table-0-9-2-0-m", (p) => [p.w / 2 - 250, 0, p.h + 180], [1, 0], { edge: 250, w: 40 }),
} satisfies Record<string, Target>;
export type Place = keyof typeof PLACES;

type Step = [Place, Tool | null, Move, string];
/** By starter task, without its "mt_". Short enough to read while watching. */
const GUIDES: Record<string, Step[]> = {
  // ── Kitchen
  surfaces: [["worktop", "spray", "press", "Spray a little pH-neutral cleaner, away from the hob."], ["worktop", "cloth", "wipe", "Wipe in overlapping strokes, back edge to front."], ["island", "cloth", "wipe", "Do the island too, then dry it so no marks are left."]],
  waterproofing: [["sinkEdge", null, "wipe", "Run a dry finger along the back edge and round the sink. Feel for gaps or damp."], ["underSink", "torch", "look", "Open the cabinet and light up the back. Look for swelling, stains or drips."], ["sinkEdge", "sealant", "wipe", "Gap found? Scrape out the old silicone, dry it, then run a thin new line. Leave it dry for 24 hours."]],
  gas: [["hobKnobs", null, "twist", "Turn every burner off first."], ["gasHose", "sponge", "wipe", "Brush soapy water along the hose and both ends. Where the hose runs depends on your installer."], ["gasHose", "torch", "look", "Watch for a minute. Growing bubbles mean a leak: shut the valve, open windows, touch no switches, call the gas company from outside."]],
  hobclean: [["hobKnobs", null, "twist", "Burners off, and wait until everything is cold."], ["hob", null, "pull", "Lift off the pan supports and burner caps. Soak them in hot soapy water."], ["hob", "sponge", "scrub", "Scrub round the burners with a soft sponge. Keep water out of the burner holes."], ["hob", "cloth", "wipe", "Dry it all and refit the caps flat. Light each one: the flame should be blue and even."]],
  sinkclean: [["strainer", "tray", "pull", "Lift out the strainer and empty it into the bin."], ["sink", "sponge", "scrub", "Scrub the bowl with dish soap, along the steel's grain."], ["strainer", "kettle", "pour", "Flush with hot, not boiling, water and a little dish soap."]],
  microwave: [["microwave", "cup", "hold", "Heat a bowl of water for 3 minutes, then leave it shut for 2. The steam loosens splatters."], ["microwave", "cloth", "wipe", "Take the hot bowl out with a towel. Wipe the roof, walls and plate."], ["airFryer", "tray", "pull", "Cool and unplugged: pull out the air fryer basket and soak it."], ["sink", "sponge", "scrub", "Wash the basket with a soft sponge so the coating isn't scratched."]],
  bin: [["yardSink", "bag", "hold", "Take the rubbish out first, then bring the bin to the yard sink."], ["yardSink", "sponge", "scrub", "Wash inside and under the lid with soap."], ["yardSink", "cloth", "wipe", "Dry it fully before the new bag goes in."]],
  coffeeweek: [["coffeeTray", "tray", "pull", "Slide out the drip tray and the water tank."], ["sink", "sponge", "scrub", "Wash both, and any milk parts, in warm soapy water. Rinse well."], ["coffee", "cloth", "wipe", "Wipe the spout, put everything back and fill with fresh water."]],
  hoodfilter: [["hood", null, "press", "Hood and hob off and cool. Press the catch under the filter."], ["hood", "filter", "pull", "Lower the filter with both hands; oil may drip."], ["sink", "brush", "scrub", "Soak 15 minutes in hot water and dish soap, then brush gently."], ["hood", "filter", "hold", "Fully dry? Slide it back in until it clicks."]],
  dishwasher: [["dishwasher", "filter", "twist", "Pull out the bottom rack. Turn the round filter and lift it out."], ["sink", "brush", "scrub", "Rinse it under the tap with a soft brush."], ["dishSeal", "cloth", "wipe", "Refit the filter tight. Wipe the door seal, bottom edge too."], ["dishwasher", "bottle", "pour", "Top up salt and rinse aid."], ["dishPanel", null, "press", "Shut it empty and run the hottest cycle."]],
  fridgeclean: [["fridge", "bag", "hold", "Take things out a shelf at a time. Bin what's expired."], ["fridge", "cloth", "wipe", "Wipe each shelf with warm water and a little dish soap, then dry."], ["sink", "sponge", "scrub", "Wash the ice bin and dry it before it goes back."]],
  fridgeseal: [["fridgeSeal", "cloth", "wipe", "Wipe right inside the folds of the rubber."], ["fridgeSeal", "paper", "pull", "Shut the door on a slip of paper and pull. It should grip."], ["fridgeSeal", "paper", "pull", "Try all four sides. If it slides out easily, ask for a new seal."]],
  oven: [["oven", "tray", "pull", "Oven off and cold. Slide the racks out to soak."], ["oven", "sponge", "scrub", "Wipe the inside with oven cleaner made for its coating. Not on the heating bars."], ["ovenGlass", "cloth", "wipe", "Clean the glass, then the door seal, gently."]],
  descale: [["coffee", "bottle", "pour", "Mix the maker's descaler into the tank, as the packet says."], ["coffee", null, "press", "Start the descale programme with a jug under the spout."], ["coffee", "cup", "hold", "Run two full tanks of clean water through. Do the kettle the same way."]],
  pantry: [["pantryShelf", "torch", "look", "Check dates, and look in rice and flour for weevils."], ["pantryLow", "bag", "hold", "Bin what's expired. Seal opened food in tight boxes."], ["pantryShelf", "cloth", "wipe", "Wipe the shelves with a barely damp cloth, then dry."]],
  pests: [["underSink", "torch", "look", "Light up the back corners. Look for droppings and gaps round the pipes."], ["underSink", "sealant", "wipe", "Fill any gap round a pipe with sealant."], ["pantryLow", "paper", "press", "Put a fresh bait at the back, away from food."]],
  filter: [["waterFilter", null, "twist", "Shut the filter's valve, then open the tap to let the pressure out."], ["waterFilter", "bottle", "twist", "Turn the old cartridge out and the new one in, hand-tight. Keep a towel under it."], ["tap", null, "look", "Open the valve and run the tap for as long as the maker says."], ["waterFilter", "torch", "look", "Look again after 10 minutes for drips. Write the date on the cartridge."], ["fridge", "bottle", "twist", "Change the fridge's filter too, if it has one."]],
  fridgeback: [["fridgeFoot", null, "pull", "Unplug it. Ease the fridge out with a second person, on a board, so it doesn't mark the floor."], ["fridgeFoot", "vacuum", "sweep", "Vacuum the vents, the back and the floor behind."], ["fridgeFoot", null, "press", "Push it back, leaving the gap for air. Plug it in."]],
  hinges: [["hinge", null, "press", "Open each door and rock it gently. Feel for play."], ["hinge", "screwdriver", "twist", "Tighten the hinge and handle screws by hand. Snug, not forced."], ["hinge", "duster", "wipe", "Pull the drawers out and clear crumbs from the runners."]],
  // ── Tiles and grout
  grout: [["bathFloor", "torch", "look", "Kneel and shine a light low across the floor. Cracks and holes throw shadows."], ["bathFloor", null, "wipe", "Run a finger along the lines. Soft, missing or crumbly grout needs redoing."], ["kitchenFloor", "torch", "look", "Check the kitchen the same way."], ["yardFloor", "torch", "look", "And the yard. Photograph anything bad."]],
  tilemop: [["kitchenFloor", "vacuum", "sweep", "Vacuum first, so grit isn't dragged about."], ["kitchenFloor", "mop", "sweep", "Mop with pH-neutral cleaner, wrung out well. Work backwards to the door."], ["yardFloor", "mop", "sweep", "Then the yard."], ["bathTiles", "mop", "sweep", "Bathrooms last, with a separate mop head."]],
  hollow: [["kitchenFloor", null, "press", "Tap each tile with a knuckle or coin: middle, then corners."], ["bathFloor", null, "press", "A dull, solid sound is fine. A hollow one may mean it's loose."], ["bathFloor", "phone", "hold", "Mark and photograph hollow or lifted tiles for your ID."]],
  regrout: [["bathFloor", "brush", "scrub", "Clean the grout and let it dry fully, a day or more. Skip all this if it's epoxy grout."], ["bathFloor", "bottle", "wipe", "Windows open. Run the sealer along the lines."], ["bathFloor", "cloth", "wipe", "Wipe extra off the tiles before it dries. Keep dry for as long as the bottle says."]],
  mould: [["bathFloor", "tray", "hold", "Spread a paste of baking soda and water on the lines."], ["bathFloor", "spray", "press", "Spray vinegar on; it fizzes. Never use bleach with it, or on the same day."], ["bathFloor", "brush", "scrub", "Wait 10 minutes, then scrub along the lines."], ["bathTiles", "mop", "sweep", "Rinse well and dry. Go easy on vinegar if the grout looks worn."]],
  // ── Bathrooms
  squeegee: [["showerGlass", "squeegee", "down", "Pull from top to bottom, each stroke overlapping the last."], ["showerFoot", "cloth", "wipe", "Dry the bottom edge, where water sits."], ["masterTrap", "squeegee", "wipe", "Push the water on the floor into the trap. Fan on or window open."]],
  drainage: [["commonTrap", null, "pull", "Lift the cover off the trap."], ["commonTrap", "paper", "pull", "Take out hair and gunk with a tissue. Don't push it down."], ["commonTrap", "kettle", "pour", "Pour a jug of water. It should go straight down, not pool."], ["sinkTrap", "kettle", "pour", "Do the same for the trap by the basin."], ["masterTrap", "kettle", "pour", "And the master shower's, under the ledge."]],
  hairtrap: [["commonTrap", null, "pull", "Lift the cover."], ["commonTrap", "paper", "pull", "Pull the hair out and bin it."], ["commonTrap", "cup", "pour", "Rinse the cover and put it back flat."], ["masterTrap", "paper", "pull", "Same in the master shower, under the ledge."]],
  trapseal: [["sinkTrap", "cup", "pour", "Pour a cup of water in slowly. It fills the bend that blocks smells and roaches."], ["masterTrap", "cup", "pour", "Do any trap that hasn't had water all week."]],
  hotwater: [["commonTrap", "kettle", "pour", "Pour hot, not boiling, water down slowly. Boiling water can harm the pipes."], ["commonTrap", "bottle", "pour", "Still slow? Use a drain cleaner, one kind only, and rinse."], ["sinkTrap", "kettle", "pour", "Then the trap by the basin."], ["masterTrap", "kettle", "pour", "And the master shower's, under the ledge."]],
  toiletclean: [["bowl", "bottle", "pour", "Squeeze cleaner under the rim. Wait 5 minutes."], ["bowl", "toiletbrush", "scrub", "Scrub under the rim, then down to the bend. Flush."], ["seat", "cloth", "wipe", "Wipe the smart seat with a soft damp cloth. No strong cleaner or spray on it."], ["commonBowl", "toiletbrush", "scrub", "Then the common toilet, with its own cloth."]],
  basins: [["basin", "sponge", "scrub", "Clean the basin with a soft sponge, tap base too."], ["basinTap", "cloth", "wipe", "Dry the tap so it doesn't spot."], ["mirror", "cloth", "wipe", "Spray the cloth, not the mirror. Wipe side to side."], ["commonBasin", "sponge", "scrub", "Same in the common bathroom."]],
  bidet: [["seat", null, "press", "Press nozzle clean on the seat's control, so it comes out."], ["seat", "brush", "scrub", "Brush the nozzle softly with water. Don't pull it."], ["seat", null, "press", "Press again to send it back in."]],
  showerhead: [["showerHead", null, "wipe", "Step stool on dry floor. Rub each rubber nozzle with a thumb to break the scale."], ["showerHead", "cloth", "hold", "Stubborn? Hold a cloth wet with mild descaler on it for a few minutes. Not vinegar on black finishes."], ["showerHead", "cloth", "wipe", "Run the water to rinse, then dry it."]],
  bathseal: [["showerFoot", "torch", "look", "Look along the silicone for black spots, gaps or peeling."], ["basinUnder", "torch", "look", "Check under the basin, and where it meets the wall."], ["showerFoot", "sealant", "wipe", "Bad bit? Cut it out, clean, dry fully, then lay new silicone. No showers for 24 hours."]],
  cistern: [["cistern", "bottle", "pour", "Drops of food colouring in the cistern. Don't flush. Smart toilet with no lid to lift? Ask the maker how."], ["bowl", null, "look", "Come back in 15 minutes. Colour in the bowl means a leak."], ["commonBowl", null, "look", "Do the common toilet too."]],
  heater: [["heater", "torch", "look", "Look only, don't open it. Rust, drips or scorch marks?"], ["heater", null, "hold", "Turn it on and listen for odd noises."], ["heater", "phone", "hold", "Anything wrong: switch it off at the wall and call a licensed electrician."]],
  screenhinge: [["showerGlass", null, "press", "Rock the glass gently. It shouldn't move or rattle."], ["showerHinge", "screwdriver", "twist", "Nip up loose bracket screws by hand. Too tight can crack the glass."], ["showerGlass", "torch", "look", "Look along the edges for chips. A chip means call the installer."]],
  // ── Living and dining
  vacuum: [["livingFloor", "vacuum", "sweep", "Vacuum along the planks, with the brush for hard floors."], ["corridorFloor", "vacuum", "sweep", "On through the corridor and the bedrooms."], ["livingFloor", "mop", "sweep", "Then mop barely damp. No puddles; water gets under vinyl."]],
  table: [["table", "cloth", "wipe", "Wipe with a damp cloth, along the grain."], ["table", "cloth", "wipe", "Then a dry one, so no water sits on the wood."]],
  rug: [["rug", "vacuum", "sweep", "Suction only, no spinning brush. Go with the weave."], ["rug", null, "pull", "Now and then fold it back and vacuum underneath and the back."]],
  sofa: [["sofa", null, "pull", "Lift off the loose cushions."], ["sofa", "vacuum", "wipe", "Vacuum the seat and corners with the soft brush."], ["sofa", null, "press", "Plump the cushions and put them back swapped round."]],
  dusttv: [["tv", "cloth", "wipe", "TV off and cool. Dry microfibre cloth, light strokes, no spray."], ["router", "duster", "wipe", "Dust the router and clear its vents."]],
  cabdust: [["cabTop", "duster", "wipe", "Start at the top, on a steady step stool. Hold on with one hand."], ["shelves", "duster", "wipe", "Then the shelves, highest first."], ["livingFloor", "vacuum", "sweep", "Floor last, to catch what fell."]],
  curtains: [["curtainRail", null, "pull", "On a steady stool, unhook one side at a time."], ["washerDoor", "cloth", "hold", "Wash as the care label says: usually cold and gentle, not packed in."], ["curtainRail", "duster", "wipe", "Dust the track while it's bare."], ["curtain", null, "pull", "Hang them slightly damp so creases drop out."]],
  rugturn: [["rug", null, "pull", "Lift the coffee table off with two people. Roll the rug up."], ["rug", "torch", "look", "Check the vinyl underneath for damp or marks."], ["rug", null, "press", "Lay it the other way round and smooth it flat."]],
  cabmould: [["cabInside", "torch", "look", "Open up and light the back and corners."], ["cabBack", "torch", "look", "Low down too. Sniff for a musty smell."], ["cabInside", "cloth", "wipe", "Wipe any spots, dry, and leave the doors open for a few hours."]],
  felt: [["chairFeet", null, "pull", "Tip the chair and peel off the worn pad."], ["chairFeet", "cloth", "wipe", "Wipe the foot clean and dry."], ["chairFeet", null, "press", "Press the new pad on for 10 seconds. Then the table and sofa."]],
  tvwall: [["tv", null, "press", "Press the TV's edges gently. It shouldn't shift."], ["cabTop", null, "press", "Press the tall cabinets near the top. Nothing should lean."], ["shelves", "screwdriver", "twist", "Tighten loose screws you can reach. Call the carpenter for wall fixings."]],
  // ── Bedrooms
  sheets: [["pillows", null, "pull", "Strip the pillowcases, then the sheet, corner by corner."], ["washerDoor", null, "press", "Wash hot if the label allows."], ["bed", null, "press", "Fit the clean sheet, far corners first."], ["bed", null, "wipe", "Smooth it flat and put the pillows back."]],
  protector: [["bed", null, "pull", "Take off the sheet and the protector."], ["bed", "vacuum", "wipe", "Vacuum the bare mattress, seams too."], ["washerDoor", null, "press", "Wash the protector, and dry it right through."], ["bed", null, "press", "Refit it, then the clean sheet."]],
  underbed: [["underBed", "torch", "look", "Kneel and light it up. Look for dust, damp or mould."], ["underBed", "vacuum", "sweep", "Vacuum as far under as you can, from both sides."]],
  damp: [["wardrobeLow", "tray", "pull", "Take out the full moisture box. Keep it level; the liquid is salty and stains."], ["sink", "tray", "pour", "Empty it down the sink with water running."], ["wardrobeLow", "tray", "press", "Put a fresh one in, standing upright."], ["wardrobe", null, "look", "Part the clothes. Sniff, and look at bags and shoes for mould."]],
  gymwipe: [["bench", "spray", "press", "Spray the cloth or the pad lightly with mild cleaner."], ["bench", "cloth", "wipe", "Wipe the bench, then the bar and dumbbells. Dry them so they don't rust."], ["gymMat", "cloth", "wipe", "Wipe the mat and let it dry."]],
  desk: [["screen", "cloth", "wipe", "Screen off. Dry microfibre cloth, light strokes."], ["desk", "cloth", "wipe", "Lift things off, wipe with a damp cloth, then dry."], ["deskUnder", "torch", "look", "Raise the desk and check that no cable pulls or gets pinched."]],
  gymbolts: [["gymBolt", null, "press", "Pull and push the empty rack. It shouldn't move at the wall."], ["gymBolt", "screwdriver", "twist", "Check each bolt is tight with the right spanner."], ["bench", null, "press", "Rock the bench. If anything on the wall moves, stop using it and call the installer."]],
  mattress: [["bed", null, "pull", "Strip the bed. Read the maker's advice: some mattresses aren't meant to turn."], ["bed", null, "press", "One person on each side: turn it head to foot."], ["bed", null, "wipe", "Square it up on the frame and make the bed."]],
  pillows: [["pillows", null, "pull", "Take off the covers. Read the label: some pillows can't be washed."], ["washerDoor", null, "press", "Wash two at a time, to keep the drum balanced."], ["pillows", null, "press", "Dry right through. Fold one in half: if it stays folded, replace it."]],
  bedframe: [["bedFrame", null, "press", "Push the frame at each corner. Listen for creaks."], ["bedFrame", "screwdriver", "twist", "Tighten the bolts, a bit on each side."], ["deskUnder", "torch", "look", "Desk: check its bolts and cables, then run it up and down."]],
  wardrobesort: [["wardrobe", null, "pull", "Take out one section at a time."], ["wardrobe", "bag", "hold", "Not worn in a year? Into the donation bag."], ["wardrobe", null, "press", "Hang the rest back with gaps for air."]],
  // ── Laundry and yard
  lint: [["washerDoor", "cloth", "wipe", "Fold back the rubber seal. Wipe out lint, hair and water."], ["washerDrawer", "tray", "pull", "Slide the detergent drawer out."], ["yardSink", "brush", "scrub", "Rinse and brush it at the yard sink, then slide it back."], ["washerDoor", null, "pull", "Leave the door ajar to dry."]],
  robotweek: [["robot", null, "pull", "Switch it off and turn it over on something soft."], ["robot", "brush", "scrub", "Pull hair off the brush and wheels."], ["dock", "tray", "pull", "Take out the mop pads and the dock tray."], ["yardSink", "sponge", "scrub", "Wash both, let them dry, then refit."]],
  drum: [["washerDoor", null, "look", "Check the drum is empty."], ["washerDrawer", "bottle", "pour", "Drum cleaner if the maker allows it, no laundry."], ["washerPanel", null, "press", "Choose Drum Clean, or the hottest long cycle."]],
  washfilter: [["washerFilter", "cloth", "press", "Machine off. Towel and a shallow tray under the small bottom flap."], ["washerFilter", "bottle", "pour", "Drain the little hose first, until nothing comes out."], ["washerFilter", "filter", "twist", "Unscrew the filter slowly."], ["yardSink", "brush", "scrub", "Rinse it, clear coins and lint, then screw it back tight."]],
  robotparts: [["robot", "brush", "wipe", "Look at the brush, filter and mop pads. Replace what's worn."], ["robot", "cloth", "wipe", "Wipe the sensors and the metal contacts with a dry cloth."], ["dock", "bag", "pull", "Change the dust bag in the dock."]],
  yardsink: [["yardSink", "paper", "pull", "Pick the lint out of the drain first."], ["yardSink", "sponge", "scrub", "Scrub the bowl and rinse."], ["yardFloor", "mop", "sweep", "Mop the floor and leave it dry."]],
  hoses: [["washerFilter", "torch", "look", "Light up the hoses beside and behind the washer. Look for bulges, cracks or rust."], ["underSink", null, "wipe", "The dishwasher's hose is usually under the sink. Run a dry hand along it."], ["underSink", "torch", "look", "Wet hand or a bulge: shut the valve and change the hose."]],
  rack: [["rack", null, "press", "Empty the rack. Tug it gently; the ceiling screws shouldn't move."], ["rack", "torch", "look", "Check the cords for fraying and listen to the motor."], ["rack", "cloth", "wipe", "Wipe the poles."]],
  // ── Aircon and fans
  acfilter: [["aircon", null, "press", "Aircon off at the switch. Steady stool. Lift the front cover up."], ["aircon", "filter", "pull", "Slide the mesh filters out, one at a time."], ["yardSink", "brush", "scrub", "Rinse from the clean side with cool water. Dry in the shade."], ["airconVent", "cloth", "wipe", "Wipe the vents. Leave the inner fins alone."], ["aircon", "filter", "hold", "Fully dry? Slide them back and shut the cover. Then the other units."]],
  acservice: [["aircon", "phone", "hold", "Book the servicing for every unit."], ["airconUnder", null, "look", "Clear the floor under each unit before they come."], ["aircon", null, "look", "Ask them to flush the drain pipes, and run each unit before they leave."]],
  acleak: [["airconVent", "torch", "look", "Run it for 15 minutes. Look along the bottom edge for drops."], ["airconUnder", null, "wipe", "Feel the wall below for damp. Check the other units too."], ["aircon", "phone", "hold", "Damp or stained? Photograph it and book a drain flush."]],
  accompressor: [["ledge", null, "look", "Technician only. Look from inside; never climb or lean out."], ["ledge", "phone", "hold", "Ask for photos of the brackets, coils and gas pressure."]],
  fandust: [["fan", null, "pull", "Switch off and unplug."], ["fan", "duster", "wipe", "Dust the slots, top to bottom."], ["cornerFan", "cloth", "wipe", "Corner fan: steady stool, wipe the blades and guard."]],
  dehumid: [["wardrobeLow", "tray", "pull", "Unplug it. Slide out the water tank."], ["yardSink", "sponge", "scrub", "Empty and scrub the tank. Rinse the filter and dry it."], ["wardrobeLow", "filter", "press", "Refit both, then plug it in."]],
  fans: [["exhaust", null, "press", "Switch off at the wall. Stool on dry floor. Unclip the cover."], ["exhaust", "duster", "wipe", "Brush dust off the blades. Keep water away from the motor."], ["hood", "cloth", "wipe", "Wipe the hood's underside and edges with dish soap."], ["exhaust", "paper", "hold", "Turn it on and hold up a tissue. It should be sucked against the cover."]],
  // ── Doors and windows
  windowclean: [["windowTrack", "vacuum", "wipe", "Vacuum the grit out of the tracks."], ["window", "squeegee", "down", "Clean the inside, top to bottom. Never lean out for the outside."], ["windowTrack", "cloth", "wipe", "Dry the track and sill."], ["bathWindow", "cloth", "wipe", "Then the bathroom windows."]],
  windowsafe: [["windowStay", "torch", "look", "Look at the screws and rivets for rust or gaps. Stay inside."], ["windowStay", null, "press", "Open and shut it. It should move smoothly and stop where it should."], ["windowStay", "phone", "hold", "Loose or rusty? Keep it shut and call an approved window contractor."]],
  rainseal: [["window", null, "wipe", "After heavy rain, run a dry hand round the frame."], ["windowTrack", "torch", "look", "Look for puddles, stains or cracked sealant at the corners."], ["windowTrack", "sealant", "wipe", "Reseal small cracks from the inside. Outside is for a contractor."]],
  lock: [["lock", "battery", "press", "Door open while you do this. Swap all the batteries together."], ["lock", null, "press", "Test the code, card and backup key."], ["lock", "cloth", "wipe", "Wipe the sensor with a dry cloth."]],
  doorhinge: [["doorHinge", "cloth", "wipe", "Wipe old dirt off the hinges."], ["doorHinge", "bottle", "press", "One drop of oil at the top of each hinge. Swing the door a few times."], ["doorHinge", "screwdriver", "twist", "Tighten loose hinge and handle screws."]],
  shoes: [["shoeCab", null, "pull", "Take the shoes out. Leave the doors open for a few hours."], ["shoeCab", "cloth", "wipe", "Wipe the shelves, top to bottom."], ["shoeLow", "tray", "press", "Put in fresh odour absorbers. Only dry shoes go back."]],
  gate: [["mainDoor", "cloth", "wipe", "Wipe the door, handle and edges."], ["gate", "cloth", "wipe", "Open the gate and wipe along the slats."], ["mainDoor", null, "press", "Let the door go from half open. It should shut fully by itself."]],
  // ── Safety
  rccb: [["dbBox", null, "press", "Tell everyone the power will go off. Open the DB box; yours may be somewhere else."], ["dbBox", null, "press", "Press the button marked T or Test. The RCCB should trip at once."], ["dbBox", null, "hold", "Push the switch back up. Didn't trip? Call a licensed electrician."]],
  smoke: [["ceilingAlarm", null, "press", "Hold the test button until it sounds. Where it goes isn't decided yet, so this spot is a guess."], ["ceilingAlarm", "duster", "wipe", "Dust it gently."]],
  smokebatt: [["ceilingAlarm", null, "twist", "Steady stool. Turn the detector off its base."], ["ceilingAlarm", "battery", "press", "Swap the battery and check the replace-by date."], ["ceilingAlarm", null, "press", "Twist it back on and test."]],
  extinguisher: [["storage", "torch", "look", "Needle in the green, pin in, seal unbroken?"], ["storage", null, "look", "Check the date, and that nothing blocks it. Put the blanket where you can grab it."]],
  sockets: [["socket", null, "look", "Look for cracks, brown marks or loose plates."], ["socket", null, "press", "With dry hands, feel the plug after use. Warm isn't right."], ["deskUnder", "torch", "look", "Check the extension cords. Bin any that are cracked or scorched."]],
  lights: [["pendant", null, "hold", "Light off. Let it cool."], ["pendant", "duster", "wipe", "Dust the shade, holding it steady with your other hand."], ["kitchenFloor", null, "look", "Then the kitchen pendants. Replace any that flicker."]],
  shelterdoor: [["shelterSeal", "torch", "look", "Look along the rubber seal for cracks."], ["shelterDoor", null, "press", "Shut it fully and work the handles."], ["shelterDoor", "cloth", "wipe", "Wipe rust spots off. Check that the vent plates are in place."]],
  shelterair: [["shelterDoor", null, "pull", "Open the door and leave it open a while."], ["shelterRack", "torch", "look", "Check boxes and the back wall for damp."]],
  kit: [["storage", "tray", "pull", "Take out the kit."], ["storage", "battery", "press", "Swap expired medicine, torch batteries and water."], ["storage", null, "press", "Put it back where both of you know."]],
  network: [["router", "phone", "hold", "Run the updates in the router and camera apps."], ["camera", "cloth", "wipe", "Stool. Wipe the lens with a soft dry cloth."], ["router", "phone", "look", "Play back a recording to check it works."]],
  // ── General
  leaks: [["tap", null, "wipe", "Shut the tap. Run a dry finger round its base and spout."], ["underSink", "torch", "look", "Light up the pipes and joints under the sink. Look for drips or white crust."], ["basinUnder", "torch", "look", "Then under the basins."], ["yardTap", null, "wipe", "And the yard tap."]],
  rust: [["sink", "cloth", "wipe", "Wipe the sink along the grain, then dry it."], ["tap", "cloth", "wipe", "Dry the tap, base too."], ["showerHead", "cloth", "wipe", "Dry the shower fittings."], ["masterTrap", "cloth", "wipe", "And the trap covers."]],
  dengue: [["plant", null, "pull", "Tip out the water in vases and plant plates. Scrub the rim."], ["yardSink", "tray", "pour", "Empty pails and turn them over."], ["sinkTrap", "torch", "look", "Check no water sits on top of the trap covers."]],
  plants: [["plant", null, "press", "Push a finger 2 cm into the soil. Water only if it's dry."], ["plant", "cup", "pour", "Water slowly at the base."], ["plant", "cloth", "wipe", "Wipe the leaves, and look under them for pests."]],
  aerators: [["tap", null, "twist", "Plug in the sink. Unscrew the tip of the tap."], ["sink", "brush", "scrub", "Brush the grit out of the mesh and rinse."], ["tap", null, "twist", "Screw it back hand-tight and check the flow."], ["basinTap", null, "twist", "Then the basin taps."]],
  meter: [["tap", null, "twist", "Shut every tap and don't use water for an hour."], ["mainDoor", "phone", "hold", "Photograph your water meter, usually in the riser outside."], ["mainDoor", "phone", "look", "An hour later, compare. If it moved, call a plumber."]],
  ceiling: [["bathCeiling", "torch", "look", "Shine the light across the ceiling. Look for stains, bubbles or mould."], ["window", "torch", "look", "Check round the windows too."], ["window", "phone", "hold", "Photograph marks with the date, so you can tell if they grow."]],
  walls: [["wall", "duster", "wipe", "Dust limewash only, never scrub or wet it."], ["wall", "cloth", "press", "Switches: a barely damp cloth, never spray."], ["skirting", "cloth", "wipe", "Wipe along the skirting."]],
  valves: [["underSink", null, "twist", "Turn the valve under the sink off, then on again. Gently."], ["basinUnder", null, "twist", "Same under the basins."], ["basinUnder", "torch", "look", "Look for drips afterwards. Stiff valve? Don't force it; ask a plumber."]],
  deepclean: [["cabTop", "duster", "wipe", "Top to bottom: cabinet tops and lights first."], ["fridgeFoot", "vacuum", "sweep", "Then behind and under the big things."], ["kitchenFloor", "mop", "sweep", "Floors last, working towards the door."]],
  defects: [["wall", "torch", "look", "Go round room by room: cracks, stains, doors that stick."], ["window", "phone", "hold", "Photograph each one with something for scale."], ["bathFloor", "phone", "hold", "Send HDB and your ID the list while the warranty lasts."]],
  insurance: [["desk", "paper", "hold", "Get out the fire and home insurance. Check the end dates."], ["desk", "phone", "hold", "Photograph new receipts and warranty cards, and save them in Reno HQ."]],
};

/** For our own tasks: one place to look at for each spot lit up on the plan. */
const SPOT_PLACE: Partial<Record<SpotKey, Place>> = {
  vinylFloor: "livingFloor", tileFloor: "kitchenFloor", worktops: "worktop", bathGrout: "bathFloor", floorGrout: "kitchenFloor", worktopSeals: "sinkEdge", underSinks: "underSink", hob: "hob", taps: "tap", floorTraps: "masterTrap",
  toilets: "bowl", exhaustFans: "exhaust", hood: "hood", bathWindows: "bathWindow", steel: "sink", aircon: "aircon", washer: "washerDoor", dishwasher: "dishwasher", fridge: "fridge", oven: "oven", microwave: "microwave", pantry: "pantryShelf",
  coffee: "coffee", waterFilter: "waterFilter", sinkBowls: "sink", showerGlass: "showerGlass", showerHeads: "showerHead", heaters: "heater", mirrors: "mirror", yardSink: "yardSink", laundryRack: "rack", robot: "robot", sofa: "sofa", rug: "rug",
  tv: "tv", dining: "table", carpentry: "shelves", bed: "bed", wardrobe: "wardrobe", desks: "desk", gym: "bench", curtains: "curtain", roomFans: "fan", lights: "pendant", compressors: "ledge", doors: "doorHinge", mainDoor: "mainDoor",
  shoes: "shoeCab", shelter: "shelterRack", shelterDoor: "shelterDoor", network: "router", windows: "window",
};
function stepsOf(t: MaintenanceTask): Step[] {
  const ours = GUIDES[t.id.replace(/^mt_/, "")];
  if (ours) return ours;
  const places = spotsOf(t).flatMap((k) => SPOT_PLACE[k] ?? []);
  const lines = (t.notes ?? "").split(/(?<=[.!?])\s+|\n+/).map((l) => l.trim()).filter(Boolean);
  // Our own words, a line at a time, going round the places.
  return places.length ? Array.from({ length: Math.min(12, Math.max(places.length, lines.length)) }, (_, i): Step => [places[i % places.length], null, "look", lines[i] ?? (i ? t.title : lines[0] ?? t.title)]) : [];
}
export const canShow = (t: MaintenanceTask) => t.kind === "maintenance" && stepsOf(t).length > 0;
export const missingGuides = () => allTasks().filter((t) => t.kind === "maintenance" && !GUIDES[t.id.replace(/^mt_/, "")]).map((t) => t.id);

/** Rooms in the order they're gone round, so a whole round doesn't zigzag through the flat. */
const ROUND = ["r_master_bathroom", "r_master_bedroom", "r_bedroom_3", "r_bedroom_2", "r_corridor", "r_common_bathroom", "r_living_dining", "r_household_shelter", "r_entrance", "r_kitchen", "r_service_yard"];

/** Where a place is, with the furniture as it stands now; null if its piece is hidden or gone. */
function find(place: Place, pieces: Piece[]) {
  const t: Target = PLACES[place];
  const piece = (t.at && pieces.find((p) => p.key.endsWith(t.at!))) || (t.item && (pieces.find((p) => p.key.startsWith("p:") && t.item!.test(p.label)) ?? pieces.find((p) => !!p.lib && t.item!.test(p.label)))) || undefined;
  if (piece) {
    const as = asDrawn(piece, t.at === ":bed" ? [":bed"] : []), p = typeof t.p === "function" ? t.p(as) : t.p, [x, y] = turned(as, [p[0], p[1]]);
    return { t, piece, p: [piece.x + x, piece.y + y, p[2]] as At3, n: turned(as, t.n) };
  }
  return t.abs ? { t, piece: undefined, p: t.abs.p, n: t.abs.n } : null;
}

const STICKS: (Tool | null)[] = ["mop", "vacuum"];
/** Long handles only for floors: the same vacuum is held close for a mattress. */
export const isLong = (j: Pick<Job, "tool" | "p">) => STICKS.includes(j.tool) && j.p[2] < 150;
/** How far the hips are from what the hands are on, mm. */
const standOff = (j: Job, edge: number) => (isLong(j) ? 850 : Math.max(edge + 190, j.move === "look" ? 560 : j.p[2] < 620 ? 540 : j.p[2] > 1720 ? 420 : 470));
/** Time to read a line and see it done, seconds. */
const secsFor = (say: string) => Math.min(11, Math.max(5, 2.6 + say.split(" ").length * 0.36));

export type Chore = Plan & { task: MaintenanceTask; who: number };

/** One after another without zigzagging through the flat. */
export function roundOf(tasks: MaintenanceTask[], pieces: Piece[]) {
  const order = (t: MaintenanceTask) => {
    const f = stepsOf(t).map(([place]) => find(place, pieces)).find((x) => x);
    if (!f) return 99;
    const k = ROUND.indexOf(roomAt([f.p[0], f.p[1]]) ?? roomAt([f.p[0] + f.n[0] * 400, f.p[1] + f.n[1] * 400]) ?? "");
    return k < 0 ? 98 : k;
  };
  return tasks.filter(canShow).map((t) => ({ t, k: order(t) })).filter((x) => x.k < 99).sort((a, b) => a.k - b.k).map((x) => x.t);
}

/** One person doing one task, a step at a time, coming from `from` (or the room's way in). Times are as the routine's: minutes. */
export function planChore(task: MaintenanceTask, who: number, names: string[], floor: ReturnType<typeof floorPlan>, pieces: Piece[], from?: Pt | null): Chore | null {
  const stops: Stop[] = [], doors = new Set<string>();
  for (const [place, tool, move, say] of stepsOf(task)) {
    const s = find(place, pieces);
    if (!s) continue;
    const job: Job = { tool, move, p: s.p, side: s.t.side ?? "front", w: s.t.w ?? 100, say }, far = standOff(job, s.t.edge ?? 0);
    // Square on if there's room, or else from the side that has.
    let best: { hips: Pt; stand: Pt; cost: number } | null = null;
    for (const turn of [0, 25, -25, 50, -50, 80, -80, 120, -120, 180]) {
      const r = (turn * Math.PI) / 180, l = Math.hypot(...s.n), [nx, ny] = [s.n[0] / l, s.n[1] / l], cost = Math.abs(turn) * (s.t.edge ? 12 : 4);
      if (best && cost >= best.cost) continue;
      const hips: Pt = [s.p[0] + (nx * Math.cos(r) - ny * Math.sin(r)) * far, s.p[1] + (nx * Math.sin(r) + ny * Math.cos(r)) * far], stand = floor.stand(hips);
      const total = cost + Math.hypot(stand[0] - hips[0], stand[1] - hips[1]);
      if (!best || total < best.cost) best = { hips, stand, cost: total };
    }
    const { hips, stand } = best!, yaw = Math.atan2(s.p[0] - hips[0], -(s.p[1] - hips[1]));
    if (!stops.length) {
      const { eye } = ROOMS3D[roomAt(stand) ?? "r_living_dining"], at = floor.stand(from ?? [eye.x, eye.y]);
      stops.push({ act: { id: "start", icon: "🧽", label: "Starting", pose: "stand", dressed: true, spot: () => ({ stand: [0, 0], face: [0, 1] }) }, at: 0, stand: at, hips: at, yaw: Math.atan2(hips[0] - at[0], -(hips[1] - at[1])), path: [at], long: 0, go: 0, walk: 0, there: 0, settled: 0 });
    }
    const last = stops[stops.length - 1], held = last.job ? secsFor(last.job.say) : 0.8, go = last.settled + held * MIN;
    const slide = !!last.job && Math.hypot(last.hips[0] - hips[0], last.hips[1] - hips[1]) < 650 && roomAt(last.stand) === roomAt(stand);
    const path = slide ? [stand] : floor.path(last.stand, stand), long = slide ? 0 : lengthOf(path), walk = slide ? go : go + SETTLE, there = walk + (long / PACE) * MIN;
    const open = s.t.open && s.piece ? ownDoors(s.piece) : [];
    open.forEach((d) => doors.add(d));
    stops.push({ act: { id: `${task.id}/${stops.length}`, icon: "🧽", label: task.title, pose: "stand", ...(open.length ? { own: "during" as const } : {}), spot: () => ({ stand: [0, 0], face: [0, 1] }) }, at: go, piece: s.piece, stand, hips, yaw, path, long, go, walk, there, settled: there + SETTLE, job, slide });
  }
  const end = stops.at(-1);
  if (!end) return null;
  return {
    task, who, people: names.map((name, i) => ({ name, stops: i === who ? stops : [] })), clashes: [], doors: [...doors], real: true,
    moving: stops.filter((s) => s.settled > s.go).map((s) => [s.go, s.settled]), from: 0, to: end.settled + secsFor(end.job!.say) * MIN,
  };
}
/** Which step it's at (from 1), its line, and whether they're still on their way to it. */
export function choreAt(c: Chore, t: number) {
  const { stops } = c.people[c.who], i = Math.max(1, stops.filter((s) => s.go <= t + 1e-9).length - 1);
  return { i, of: stops.length - 1, say: stops[i].job!.say, walking: t < stops[i].there, from: stops[i].go, stops };
}
