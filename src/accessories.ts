import type { Part, Piece } from "./furniture3d";

/**
 * Everyday things around the flat: toothbrushes, a wok, soaps, towels, dishes. Each stands on (or by) a piece of
 * furniture and goes where that goes, so it moves, hides and turns with it; 🧴 Accessories in the 3D view hides them all.
 * Sizes are typical ones, in mm. Each thing is drawn standing at 0, its front towards +y.
 */
const p = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: Partial<Part> = {}): Part => ({ x0, x1, y0, y1, z0, z1, color, rough: 0.6, ...more });
/** Upright and round: middle, width, from and to. */
const rod = (x: number, y: number, w: number, z0: number, z1: number, color: string, more: Partial<Part> = {}) => p(x - w / 2, x + w / 2, y - w / 2, y + w / 2, z0, z1, color, { shape: "cylZ", ...more });
const soft = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r: number, color: string, more: Partial<Part> = {}) => p(x0, x1, y0, y1, z0, z1, color, { shape: "round", r, rough: 0.95, ...more });
const pipe = (r: number, color: string, ...path: [number, number, number][]): Part => {
  const of = (i: number) => path.map((q) => q[i]);
  return p(Math.min(...of(0)) - r, Math.max(...of(0)) + r, Math.min(...of(1)) - r, Math.max(...of(1)) + r, Math.min(...of(2)), Math.max(...of(2)), color, { shape: "tube", r, path, rough: 0.5 });
};
const WHITE = "#f4f2ed", BLACK = "#1f1d1c", STEEL = "#b9bcbd", WOOD = "#b5834f", LEAF = "#5f7d4a", CLAY = "#b8917a", LINEN = "#d9cbb2", SAGE = "#9aa58c", CREAM = "#efe6d6", GLASS = "#dfe9e8", AMBER = "#8a5426";
const metal = { metal: 0.7, rough: 0.28 };

// ── Bathroom ──
const toothbrush = (color: string): Part[] => [soft(-32, 32, -27, 27, 0, 22, 9, WHITE, { rough: 0.35 }), rod(0, 0, 9, 20, 34, STEEL, metal), rod(0, 0, 28, 28, 158, color, { rough: 0.35, taper: 0.86 }), rod(0, 14, 9, 100, 104, WHITE), rod(0, 0, 9, 158, 218, WHITE), soft(-7, 7, -5, 12, 212, 238, 4, "#cfe3ee")];
const toothpaste = (): Part[] => [rod(0, 0, 72, 0, 95, "#dcd3c4"), rod(-10, 0, 30, 60, 78, "#c0483c"), soft(-28, 8, -9, 9, 70, 178, 7, "#f7f7f5", { rough: 0.4 }), p(-27, 7, -10, 10, 112, 142, "#c0483c")];
const pump = (color: string, h = 150): Part[] => [soft(-32, 32, -32, 32, 0, h, 12, color, { rough: 0.35 }), rod(0, 0, 24, h, h + 14, BLACK), rod(0, 0, 8, h + 14, h + 38, BLACK), soft(-8, 8, -10, 42, h + 36, h + 48, 4, BLACK)];
const bottle = (color: string, w = 48, h = 150, cap = WHITE): Part[] => [rod(0, 0, w, 0, h, color, { rough: 0.35 }), rod(0, 0, w * 0.6, h, h + 24, cap)];
const razor = (): Part[] => [rod(0, 0, 54, 0, 12, BLACK), soft(-9, 9, -9, 9, 10, 130, 7, "#33475b", { rough: 0.35 }), soft(-21, 21, -6, 14, 126, 146, 5, STEEL, metal)];
const toiletBrush = (): Part[] => [rod(0, 0, 100, 0, 130, WHITE), rod(0, 0, 16, 130, 400, STEEL, metal)];
const bin = (color: string, w = 190, h = 280): Part[] => [rod(0, 0, w * 0.92, 0, h, color, { taper: 1.08 }), rod(0, 0, w * 1.02, h, h + 18, BLACK)];
const mat = (w: number, d: number, color: string, h = 14): Part[] => [soft(-w / 2, w / 2, -d / 2, d / 2, 1, h, 6, color, { rough: 1 })];
/** A rail on the wall behind, with two towels over it. */
const towels = (a: string, b: string): Part[] => [p(-300, 300, 30, 48, 1350, 1368, BLACK, { shape: "cylX" }), ...[-290, 290].map((x) => p(x - 8, x + 8, 0, 48, 1350, 1368, BLACK)),
  soft(-265, -15, 22, 58, 800, 1374, 14, a, { rough: 1 }), soft(25, 255, 22, 58, 960, 1374, 14, b, { rough: 1 })];
const roll = (): Part[] => [rod(0, 0, 105, 0, 98, "#fbfaf7", { rough: 1 }), rod(0, 0, 42, 98, 99, "#cbb79a")];

// ── Kitchen ──
const wok = (): Part[] => [rod(0, 0, 165, 0, 92, "#2b2a2a", { taper: 2.1, rough: 0.35, metal: 0.4 }), rod(0, 0, 326, 92, 94, "#4b4745", { rough: 0.3, metal: 0.4 }), rod(0, 0, 200, 94, 104, "#7f9a4f", { taper: 0.5, rough: 0.9 }), ...[[-40, 30], [45, -20], [10, 55], [-25, -45]].map(([x, y], i) => rod(x, y, 34, 97, 112, ["#d8743a", "#e8d9b5", "#5f8a3c", "#d8743a"][i])),
  pipe(12, WOOD, [0, 165, 88], [0, 250, 112], [0, 360, 130]), pipe(7, STEEL, [30, -30, 108], [110, -120, 190], [165, -190, 285])];
const pot = (): Part[] => [rod(0, 0, 205, 0, 115, STEEL, metal), rod(0, 0, 210, 115, 124, "#8d9294", metal), rod(0, 0, 34, 124, 150, BLACK), ...[-1, 1].map((s) => soft(s * 118 - 22, s * 118 + 22, -36, 36, 88, 100, 5, BLACK))];
const knives = (): Part[] => [soft(-55, 55, -85, 65, 0, 215, 10, WOOD), ...[-34, -10, 14, 36].map((x, i) => p(x - 8, x + 8, -40 + (i % 2) * 45, -14 + (i % 2) * 45, 215, 300, BLACK))];
const crock = (): Part[] => [rod(0, 0, 110, 0, 150, CLAY), pipe(6, WOOD, [-20, 0, 110], [-45, -10, 300]), soft(-66, -28, -16, -4, 280, 350, 6, WOOD), pipe(6, WOOD, [15, 10, 110], [35, 20, 310]), soft(18, 56, 14, 26, 290, 345, 6, WOOD), pipe(5, STEEL, [5, -20, 110], [10, -45, 320]), rod(12, -50, 62, 300, 330, STEEL, metal)];
const oils = (): Part[] => [p(-115, 115, -48, 48, 0, 12, WOOD), rod(-70, 0, 60, 12, 215, "#c9a03c", { rough: 0.15 }), rod(-70, 0, 26, 215, 262, "#40592f"), rod(0, 0, 54, 12, 150, "#38201a", { rough: 0.15 }), rod(0, 0, 28, 150, 185, "#b8332c"), rod(58, -20, 40, 12, 82, WHITE), rod(58, 24, 40, 12, 82, BLACK)];
const board = (): Part[] => [soft(-150, 150, -10, 10, 0, 400, 8, WOOD, { tilt: 7 }), soft(-95, 135, 14, 30, 0, 300, 7, "#d9b98c", { tilt: 8 })];
const kettle = (): Part[] => [rod(0, 0, 160, 0, 22, BLACK), rod(0, 0, 160, 22, 200, WHITE, { taper: 0.72, rough: 0.3 }), rod(0, 0, 108, 200, 214, BLACK), rod(0, 0, 22, 214, 234, BLACK), pipe(9, BLACK, [0, -58, 190], [0, -118, 180], [0, -122, 90], [0, -76, 50]), pipe(10, WHITE, [0, 62, 120], [0, 118, 175], [0, 128, 196])];
const toaster = (): Part[] => [soft(-145, 145, -85, 85, 8, 190, 34, CREAM, { rough: 0.35 }), ...[-32, 32].map((y) => p(-105, 105, y - 14, y + 14, 189, 192, BLACK)), p(145, 160, -12, 12, 110, 128, BLACK), soft(-70, 60, -44, -20, 176, 226, 10, "#c98f52")];
const blender = (): Part[] => [rod(0, 0, 150, 0, 120, BLACK, { taper: 0.82 }), rod(0, 0, 40, 40, 44, STEEL), rod(0, 0, 112, 120, 350, GLASS, { opacity: 0.35, taper: 1.2, rough: 0.05 }), rod(0, 0, 138, 350, 378, BLACK)];
const dishes = (): Part[] => [soft(-215, 215, -160, 160, 0, 14, 6, WHITE), ...[-150, 150].flatMap((y) => [pipe(4, BLACK, [-205, y, 14], [-205, y, 120], [205, y, 120], [205, y, 14])]),
  ...[-150, -110, -70, -30].map((x) => p(x - 5, x + 5, -115, 115, 16, 246, WHITE, { shape: "cylX", rough: 0.25 })), rod(70, -70, 120, 20, 78, SAGE, { taper: 0.6, rough: 0.35 }), rod(70, 70, 120, 20, 78, CREAM, { taper: 0.6, rough: 0.35 }), rod(165, -50, 74, 20, 118, GLASS, { opacity: 0.4, rough: 0.05 }), rod(165, 55, 74, 20, 118, GLASS, { opacity: 0.4, rough: 0.05 })];
const sponge = (): Part[] => [soft(-62, 62, -40, 40, 0, 14, 6, WHITE, { rough: 0.35 }), soft(-48, 48, -30, 30, 14, 34, 5, "#e7c64a", { rough: 1 }), p(-48, 48, -30, 30, 34, 41, "#4f8a55", { rough: 1 })];
const fruit = (): Part[] => [rod(0, 0, 120, 0, 74, WOOD, { taper: 2.2 }), ...([[-60, -20, "#d8843a"], [30, -55, "#c23f33"], [55, 35, "#8fae47"], [-15, 58, "#d8843a"], [-2, -2, "#c23f33"]] as const).map(([x, y, c], i) => soft(x - 37, x + 37, y - 37, y + 37, 58 + (i === 4 ? 34 : 0), 132 + (i === 4 ? 34 : 0), 36, c, { rough: 0.45 })), pipe(16, "#e3c04a", [-95, 55, 90], [-40, 105, 116], [35, 112, 112], [82, 72, 92])];
const mug = (color: string): Part[] => [rod(0, 0, 80, 0, 92, color, { rough: 0.35 }), rod(0, 0, 68, 92, 93, "#4a2f20", { rough: 0.2 }), pipe(6, color, [38, 0, 74], [66, 0, 68], [66, 0, 30], [36, 0, 22])];
const canister = (color: string, h: number): Part[] => [rod(0, 0, 104, 0, h, color, { rough: 0.35 }), rod(0, 0, 108, h, h + 20, WOOD)];
const jug = (): Part[] => [rod(0, 0, 104, 0, 235, GLASS, { opacity: 0.35, taper: 1.12, rough: 0.05 }), rod(0, 0, 98, 4, 160, "#cfe4ea", { opacity: 0.45, rough: 0.05 }), rod(0, 0, 118, 235, 250, WHITE)];
const teaTowel = (): Part[] => [soft(-95, 95, -65, 65, 0, 16, 7, SAGE, { rough: 1 }), p(-95, 95, 28, 40, 15.5, 17, CREAM, { rough: 1 })];

// ── Living, bedroom, study ──
const vase = (): Part[] => [rod(0, 0, 120, 0, 190, CREAM, { taper: 0.55 }), ...([[-90, 40, 520], [70, 70, 590], [20, -90, 480], [110, -40, 430], [-60, -70, 560]] as const).flatMap(([x, y, z], i) => [pipe(3, "#7a5c3c", [0, 0, 170], [x * 0.4, y * 0.4, z * 0.65], [x, y, z]), ...[0.72, 0.86, 1].map((k) => soft(x * k - 26, x * k + 26, y * k - 14, y * k + 14, z * k - 14, z * k + 22, 13, i % 2 ? LEAF : "#7d9660"))])];
const plant = (h = 260): Part[] => [rod(0, 0, 110, 0, 105, CLAY, { taper: 1.2 }), rod(0, 0, 118, 98, 106, "#4a3627"), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = 40 + (i % 3) * 32, z = h - (i % 3) * 38; return [pipe(3, LEAF, [0, 0, 100], [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, z * 0.75], [Math.cos(a) * r, Math.sin(a) * r, z]), soft(Math.cos(a) * r - 30, Math.cos(a) * r + 30, Math.sin(a) * r - 30, Math.sin(a) * r + 30, z - 8, z + 14, 10, i % 2 ? LEAF : "#7d9660")]; }).flat()];
const tissues = (): Part[] => [soft(-115, 115, -60, 60, 0, 85, 10, LINEN), soft(-34, 34, -10, 10, 80, 132, 9, "#ffffff", { rough: 1 })];
/** A place laid for one: mat, plate, bowl, chopsticks and a glass. */
const setting = (): Part[] => [soft(-215, 215, -150, 150, 0, 5, 2, "#c2a57a", { rough: 1 }), rod(-20, 0, 235, 5, 20, WHITE, { taper: 1.1, rough: 0.25 }), rod(-20, 0, 62, 20, 74, SAGE, { taper: 2, rough: 0.3 }), rod(-20, 0, 112, 73, 76, "#fbf8ef", { rough: 1 }), ...[128, 140].map((x) => p(x, x + 6, -112, 112, 6, 13, WOOD)), rod(165, -92, 66, 5, 105, GLASS, { opacity: 0.4, rough: 0.05 })];
const books = (): Part[] => [p(-105, 105, -140, 140, 0, 24, SAGE), p(-98, 98, -130, 130, 24, 46, CREAM), p(-88, 88, -118, 118, 46, 64, CLAY)];
const remote = (): Part[] => [soft(-22, 22, -82, 82, 0, 18, 8, BLACK, { rough: 0.4 }), rod(0, 40, 20, 18, 20, "#6b6663")];
const candle = (): Part[] => [rod(0, 0, 82, 0, 90, AMBER, { opacity: 0.75, rough: 0.08 }), rod(0, 0, 70, 5, 62, "#f5ead2"), rod(0, 0, 3, 62, 76, BLACK)];
const cushion = (color: string): Part[] => [soft(-215, 215, -65, 65, 0, 420, 62, color, { tilt: 14, rough: 1 })];
const throwOver = (w: number, d: number, color: string): Part[] => [soft(-w / 2, w / 2, -d / 2, d / 2, 0, 26, 12, color, { rough: 1 }), soft(-w / 2 + 12, w / 2 - 12, -d / 2 + 60, d / 2 - 50, 24, 46, 11, color, { rough: 1 })];
const pillow = (color: string): Part[] => [soft(-215, 215, -345, 345, 0, 150, 70, color, { rough: 1 })];
const slippers = (color: string): Part[] => [-62, 62].flatMap((x) => [soft(x - 47, x + 47, -128, 128, 2, 22, 9, "#c9b18c", { rough: 1 }), soft(x - 50, x + 50, -20, 124, 18, 66, 22, color, { rough: 1 })]);
const bag = (): Part[] => [soft(-160, 160, -60, 60, 0, 270, 26, LINEN, { rough: 1 }), ...[-28, 28].map((y) => pipe(7, WOOD, [-85, y, 260], [-65, y, 400], [65, y, 400], [85, y, 260]))];
const keys = (): Part[] => [rod(0, 0, 150, 0, 18, WOOD, { taper: 1.12 }), rod(-20, 10, 34, 18, 22, "#c9a45a", metal), p(-10, 45, -8, 6, 18, 23, STEEL, metal)];
const perfume = (): Part[] => [soft(-30, 30, -18, 18, 0, 72, 5, "#e8c9b4", { opacity: 0.75, rough: 0.05 }), rod(0, 0, 24, 72, 100, "#c9a45a", metal)];
const lipstick = (color: string): Part[] => [rod(0, 0, 21, 0, 48, "#c9a45a", metal), rod(0, 0, 15, 48, 72, color, { taper: 0.7 })];
const hairbrush = (): Part[] => [soft(-32, 32, -10, 110, 4, 26, 11, WOOD), soft(-11, 11, -120, 0, 6, 24, 8, WOOD)];
const hairdryer = (): Part[] => [p(-62, 62, -37, 37, 0, 74, "#d9a7a0", { shape: "cylX", rough: 0.35 }), p(62, 104, -26, 26, 11, 63, BLACK, { shape: "cylX" }), p(-68, -62, -30, 30, 7, 67, BLACK, { shape: "cylX" }), soft(-24, 12, -165, -25, 20, 52, 13, "#d9a7a0", { rough: 0.35 })];
const keyboard = (): Part[] => [soft(-215, 215, -62, 62, 0, 18, 6, WHITE, { rough: 0.45 }), p(-203, 203, -50, 50, 18, 23, "#d9d5cd"), soft(272, 334, -54, 54, 0, 34, 16, WHITE, { rough: 0.35 })];
const laptop = (): Part[] => [soft(-158, 158, -110, 110, 0, 14, 5, STEEL, metal), p(-138, 138, -92, 14, 14, 15.5, BLACK), p(-158, 158, -118, -110, 12, 222, STEEL, { ...metal, tilt: 16 }), p(-148, 148, -109.5, -108.5, 24, 212, "#23303d", { tilt: 16, glow: 0.4 })];
const lamp = (): Part[] => [rod(0, 0, 150, 0, 16, BLACK), pipe(7, BLACK, [0, 0, 16], [0, -30, 260], [0, 120, 420]), rod(0, 140, 130, 350, 430, BLACK, { taper: 0.45 }), rod(0, 140, 104, 345, 350, "#ffe9bd", { glow: 0.9 })];
const notebook = (color: string): Part[] => [p(-78, 78, -108, 108, 0, 16, color), p(92, 100, -70, 70, 0, 8, BLACK)];
const pens = (): Part[] => [rod(0, 0, 76, 0, 100, CLAY), ...([[-16, "#33475b"], [6, "#c0483c"], [20, WOOD]] as const).map(([x, c]) => pipe(4, c, [x * 0.4, 0, 60], [x * 1.5, x * 0.5, 172]))];
const detergent = (color: string, cap: string): Part[] => [soft(-82, 82, -45, 45, 0, 225, 24, color, { rough: 0.35 }), rod(-30, 0, 58, 222, 275, cap)];
const basket = (): Part[] => [rod(0, 0, 330, 0, 230, "#c2a57a", { taper: 1.15, rough: 1 }), soft(-120, 60, -90, 80, 200, 268, 30, "#8fa3b5", { rough: 1 }), soft(-30, 135, -70, 110, 210, 262, 26, WHITE, { rough: 1 })];
const drink = (color: string): Part[] => [rod(0, 0, 74, 0, 215, color, { rough: 0.35 }), rod(0, 0, 50, 215, 250, BLACK)];
const rolledMat = (): Part[] => [p(-305, 305, -58, 58, 0, 116, "#7d8f9c", { shape: "cylX", rough: 1 })];

/** What stands where: [thing, x, y, z from the piece's middle and the floor (as the piece is drawn), quarter turns clockwise]. */
type Spot = [Part[], number, number, number, number?];
const ON: [RegExp, Spot[], /** Stands on its top, so it can stay when a library piece takes its place. */ boolean?][] = [
  [/master-vanity/, [[toothbrush("#2f3437"), 352, -170, 850], [toothbrush("#e6a9a0"), 352, -95, 850], [toothpaste(), 352, 15, 850], [razor(), 352, 110, 850], [pump(SAGE), -345, -60, 850], [bottle("#dfe9ee", 44, 140), -345, -170, 850], [bottle(AMBER, 38, 100, BLACK), -345, 45, 850], [mat(700, 450, "#e6dccb"), 0, 500, 0]]],
  [/common-vanity/, [[toothbrush("#8fa3b5"), 352, -165, 850], [toothpaste(), 352, -60, 850], [pump(CREAM), -345, -60, 850], [candle(), -345, -170, 850], [mat(700, 450, "#c9cdbf"), 0, 490, 0]]],
  [/master-smart-toilet/, [[toiletBrush(), -300, -270, 0], [bin(WHITE), -320, -60, 0], [towels(WHITE, LINEN), 0, -350, 0], [roll(), 130, -290, 512]]],
  [/common-toilet/, [[toiletBrush(), -300, -270, 0], [bin("#c9cdbf"), -310, -70, 0], [towels(SAGE, WHITE), 0, -350, 0], [roll(), 130, -290, 512]]],
  [/shower-sitting-ledge/, [[plant(230), -320, 40, 450]]],
  [/kitchen:hob$/, [[wok(), -220, -100, 910, 2], [pot(), 220, 105, 910]]],
  [/drawers-beside-the-hob/, [[knives(), -335, 205, 900, 2], [crock(), -190, 225, 900, 2], [board(), 40, 262, 900, 2], [oils(), 285, 235, 900, 2]]],
  [/worktop-over-the-dishwasher/, [[dishes(), 0, 90, 900, 2]]],
  [/kitchen-sink-and-cabinet/, [[pump("#b9c9a8", 170), -285, 250, 900, 2], [sponge(), -165, 252, 900, 2], [pump(WHITE, 130), 270, 250, 900, 2]]],
  [/corner-base-cabinets/, [[kettle(), -110, -330, 900, 3], [toaster(), -150, -40, 900, 3], [blender(), -160, 230, 900, 3]]],
  [/kitchen-island/, [[fruit(), 260, 60, 900], [teaTowel(), -120, 130, 900], [mug(SAGE), -330, -120, 900], [mug(CREAM), -210, -150, 900, 1]]],
  [/pantry-and-coffee-counter/, [[canister(CREAM, 170), 190, -160, 900], [canister(SAGE, 140), 190, -40, 900], [canister(CLAY, 115), 190, 80, 900], [jug(), 60, -290, 900], [mug(CREAM), -60, 250, 900], [mug(CLAY), 60, 290, 900, 1]]],
  [/dining-table/, [[vase(), 0, 0, 750], [tissues(), 0, -480, 750, 1], [setting(), -270, -245, 750, 1], [setting(), 270, -245, 750, 3]], true],
  [/coffee-table/, [[books(), -110, -90, 375], [remote(), 120, -120, 375, 1], [candle(), 110, 120, 375]], true],
  [/window-settee/, [[cushion("#c08a66"), -2150, 60, 450], [cushion(SAGE), -1690, 60, 450], [cushion(CREAM), 1500, 60, 450], [cushion("#c08a66"), 1960, 60, 450], [throwOver(420, 480, LINEN), 700, 10, 450]]],
  [/shoe-bench-niche/, [[bag(), -135, 0, 460], [keys(), 195, 0, 460], [slippers("#8d8880"), -115, -300, 0, 2], [slippers("#d9a7a0"), 175, -300, 0, 2]]],
  [/slatted-gate/, [[mat(800, 480, "#6b6257", 16), 0, -330, 0]]],
  [/vanity-and-bedside/, [[perfume(), 60, -150, 750], [bottle(CREAM, 46, 120), 110, -165, 750], [bottle(AMBER, 34, 85, BLACK), 60, -80, 750], [lipstick("#b0383a"), 110, -80, 750], [lipstick("#d0716c"), 140, -60, 750], [hairbrush(), 190, 80, 750], [tissues(), 330, -120, 750], [lamp(), 590, -120, 750, 1], [keys(), 420, 90, 750]]],
  [/(master|common)-shower-half-wall/, [[pump(SAGE, 150), 10, -110, 792], [pump(WHITE, 150), 10, -20, 792], [bottle(CLAY, 50, 140), 10, 70, 792]]],
  [/master_bedroom:bed$/, [[pillow(WHITE), 690, -460, 610], [pillow(WHITE), 690, 460, 610], [pillow(LINEN), 480, -455, 625], [pillow(LINEN), 480, 455, 625], [throwOver(620, 1700, SAGE), -520, 0, 625]]],
  [/adjustable-desk-1/, [[keyboard(), 0, 120, 740], [mug(SAGE), -420, 60, 740], [lamp(), 650, -180, 740], [notebook(CLAY), -620, 120, 740], [pens(), 480, -210, 740]]],
  [/adjustable-desk-2/, [[keyboard(), 0, 130, 740], [laptop(), -560, 20, 740], [mug(CREAM), 470, 60, 740], [lamp(), -690, -230, 740], [pens(), 560, -210, 740], [plant(220), 690, -220, 740]]],
  [/worktop-over-the-washer/, [[detergent("#5d86a8", WHITE), -200, 215, 900, 2], [detergent("#d9a7bd", WHITE), 0, 215, 900, 2], [basket(), 90, -80, 900]]],
  [/weight-bench/, [[throwOver(330, 200, WHITE), -380, 0, 450], [drink("#33475b"), -300, 270, 0], [rolledMat(), 250, 330, 0]]],
];

/** Turns a point a quarter at a time, clockwise from above. */
const turned = (x: number, y: number, q: number): [number, number] => (q === 1 ? [-y, x] : q === 2 ? [-x, -y] : q === 3 ? [y, -x] : [x, y]);

/** A thing stood at a spot. */
function stood(parts: Part[], x: number, y: number, z: number, q: number): Part[] {
  return parts.map((b) => {
    const [ax, ay] = turned(b.x0, b.y0, q), [bx, by] = turned(b.x1, b.y1, q), side = q % 2 === 1;
    return {
      ...b, x0: Math.min(ax, bx) + x, x1: Math.max(ax, bx) + x, y0: Math.min(ay, by) + y, y1: Math.max(ay, by) + y, z0: b.z0 + z, z1: b.z1 + z,
      shape: side && b.shape === "cylX" ? "cylY" : side && b.shape === "cylY" ? "cylX" : b.shape,
      // Leaning only works along the piece's depth: turned half round it leans the other way, turned aside it stands up.
      tilt: b.tilt && (side ? undefined : q === 2 ? -b.tilt : b.tilt),
      path: b.path?.map(([px, py, pz]): [number, number, number] => { const [tx, ty] = turned(px, py, q); return [tx + x, ty + y, pz + z]; }),
    };
  });
}

/** The things on and around a piece, in its own place and turn; any that would stand where something `beside` does (the coffee machine and dispenser, on their counter) are put away. */
export function accessoriesOn(piece: Piece, beside: Pick<Piece, "x" | "y" | "w" | "d" | "rot">[] = []): Part[] {
  const found = ON.find(([re]) => re.test(piece.key));
  if (!found) return [];
  const [, spots, top] = found;
  const clear = (b: Part[]) => piece.rot !== 0 || !beside.some((m) => {
    const hw = (m.rot % 180 ? m.d : m.w) / 2, hd = (m.rot % 180 ? m.w : m.d) / 2;
    return b.some((q) => piece.x + q.x1 > m.x - hw && piece.x + q.x0 < m.x + hw && piece.y + q.y1 > m.y - hd && piece.y + q.y0 < m.y + hd);
  });
  if (!piece.lib) return spots.flatMap(([parts, x, y, z, q = 0]) => { const on = stood(parts, x, y, z, q); return clear(on) ? on : []; });
  if (!top) return [];
  // On the top of what stands in its place, if there's room; that may be drawn turned another way.
  const back = (((-(piece.turn ?? 0) / 90) % 4) + 4) % 4;
  return spots.flatMap(([parts, x, y, , q = 0]) => {
    const [tx, ty] = turned(x, y, back);
    const on = stood(parts, tx, ty, piece.h, (q + back) % 4), fits = piece.lib?.type === "table" || piece.lib?.type === "coffee";
    return fits && on.every((b) => b.x0 >= -piece.w / 2 && b.x1 <= piece.w / 2 && b.y0 >= -piece.d / 2 && b.y1 <= piece.d / 2) ? on : [];
  });
}
