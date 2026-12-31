import type { Part } from "./furniture3d";

/**
 * The pebble bed inside the main door, after the photos we saved: pale pebbles, staggered slate stepping stones from
 * the door past the screen wall to the living room, and a warm light strip along its edges. It fills the pink area on our marked-up plan,
 * between the shoe cabinets, with the plan's rounded corner. Plan coordinates, mm.
 *
 * Three doors pass over it (main door, shelter door and the carpentry over that), so nothing stands higher than
 * PEBBLE_TOP; the shelter door and its cover are drawn 20 off the floor.
 */
export const PEBBLE_TOP = 14;
type P2 = [number, number];
const LEFT = 2870, RIGHT = 4175, LIVING = 6540, DOOR = 8318, ROUND = 380;
const quarter = (at: (a: number) => P2): P2[] => Array.from({ length: 13 }, (_, i) => at((i / 12) * (Math.PI / 2)));

/** The rounded corner by the shoe cabinets, and the end and back of the screen wall. */
const CORNER = quarter((a) => [RIGHT - ROUND + ROUND * Math.cos(a), LIVING + ROUND - ROUND * Math.sin(a)]), WALL_END = 3540, WALL_BACK = 6615;
/** Under the seat, down the shelter side, along the door, up the shoe cabinets, round the corner and round the wall's end. */
const BED: P2[] = [[LEFT, WALL_BACK], [LEFT, DOOR], [RIGHT, DOOR], ...CORNER, [WALL_END, LIVING], [WALL_END, WALL_BACK]];
/** Slabs: middle, size and turn (degrees), a comfortable short step apart. */
const SLABS = [[3540, 8085, 620, 290, -5], [3650, 7690, 610, 280, 6], [3740, 7290, 600, 290, -6], [3850, 6885, 540, 290, 3]] as const;
/** Cut slate: straight-ish sides, each corner and the middle of each long side a little out of true. */
const SLAB_SHAPES = SLABS.map(([x, y, w, d, turn], k) => {
  const a = (turn * Math.PI) / 180, off = (i: number) => (((k * 7 + i * 5) % 9) - 4) * 4;
  return ([[-w / 2, -d / 2], [0, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [0, d / 2], [-w / 2, d / 2]] as P2[]).map(([u, v], i): P2 => {
    const p = u + off(i), q = v + off(i + 3) / 2;
    return [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)];
  });
});

const inside = ([x, y]: P2, shape: P2[]) => shape.reduce((is, [x1, y1], i) => { const [x0, y0] = shape[(i + shape.length - 1) % shape.length]; return y1 > y !== y0 > y && x < ((x0 - x1) * (y - y1)) / (y0 - y1) + x1 ? !is : is; }, false);
const near = ([x, y]: P2, shape: P2[]) => Math.min(...shape.map(([x1, y1], i) => {
  const [x0, y0] = shape[(i + shape.length - 1) % shape.length], dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
}));
/** The same scatter every time. */
const chance = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const extents = (o: P2[]) => { const x = o.map((p) => p[0]), y = o.map((p) => p[1]); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; };
const flat = (outline: P2[], z0: number, z1: number, color: string, more: Partial<Part> = {}): Part => ({ ...extents(outline), z0, z1, color, shape: "prismZ", outline, ...more });

export function pebbleBed(): Part[] {
  const STEP = 47, TONES = ["#efe9de", "#e3dacb", "#d6cbba", "#c4bcb0"], piles: P2[][] = TONES.map(() => []), { x0, x1, y0, y1 } = extents(BED);
  let n = 0;
  for (let row = 0, y = y0 + 20; y < y1; row++, y += STEP * 0.87) for (let x = x0 + 20 + (row % 2) * (STEP / 2); x < x1; x += STEP) {
    n++;
    const p: P2 = [x + (chance(n) - 0.5) * 16, y + (chance(n + 0.37) - 0.5) * 16];
    if (!inside(p, BED) || near(p, BED) < 20 || SLAB_SHAPES.some((s) => inside(p, s) || near(p, s) < 17)) continue;
    piles[Math.floor(chance(n + 0.71) ** 1.5 * 4)].push(p);
  }
  const light = { glow: 1, rough: 0.5 }, WARM = "#ffd79a", edge = CORNER;
  return [
    flat(BED, 0, 3, "#bfb5a5", { rough: 1 }),
    ...piles.map((outline, i): Part => ({ ...extents(outline), z0: 2, z1: PEBBLE_TOP, color: TONES[i], shape: "pebbles", outline, rough: 0.75 })),
    ...SLAB_SHAPES.map((s, i) => flat(s, 0, PEBBLE_TOP - 1, ["#7d7a76", "#85827d", "#777470", "#817d78"][i], { rough: 0.95 })),
    // The light strip: along the cabinets on both sides, round the corner and along the living room edge.
    { x0: LEFT, x1: LEFT + 9, y0: WALL_BACK, y1: DOOR, z0: 3, z1: 10, color: WARM, ...light }, { x0: RIGHT - 9, x1: RIGHT, y0: LIVING + ROUND, y1: DOOR, z0: 3, z1: 10, color: WARM, ...light },
    flat([...edge, ...edge.map(([x, y]): P2 => { const cx = RIGHT - ROUND, cy = LIVING + ROUND, k = (ROUND - 9) / ROUND; return [cx + (x - cx) * k, cy + (y - cy) * k]; }).reverse()], 0, 10, WARM, light),
    { x0: WALL_END, x1: RIGHT - ROUND, y0: LIVING, y1: LIVING + 9, z0: 0, z1: 10, color: WARM, ...light },
  ];
}
