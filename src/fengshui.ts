import { PLAN_OTHER, PLAN_ROOMS, PLAN_SIZE, PLAN_WINDOWS } from "./plan";

/**
 * Feng shui on the floor plan: the eight-direction bagua laid over the flat from its centre, the way it's
 * usually done for HDB flats (find the centre, take a compass reading, split into eight 45° sectors).
 *
 * `north` is where north points on the plan, in degrees clockwise from the top of the plan; it's saved on
 * the home (`northDeg`) because the plan alone doesn't say which way the block faces.
 */

type Pt = [number, number];
export type Element = "water" | "wood" | "fire" | "earth" | "metal";

export const ELEMENTS: Record<Element, { icon: string; color: string; name: string }> = {
  water: { icon: "💧", color: "#3b7dd8", name: "Water" },
  wood: { icon: "🌳", color: "#3f9d4b", name: "Wood" },
  fire: { icon: "🔥", color: "#e0533d", name: "Fire" },
  earth: { icon: "⛰️", color: "#c9a23a", name: "Earth" },
  metal: { icon: "⚙️", color: "#8e98a3", name: "Metal" },
};

/** The eight sectors clockwise from north: element and the part of life it stands for. */
export const SECTORS: { dir: string; el: Element; icon: string; area: string }[] = [
  { dir: "N", el: "water", icon: "💼", area: "Career" },
  { dir: "NE", el: "earth", icon: "📚", area: "Knowledge" },
  { dir: "E", el: "wood", icon: "👪", area: "Family & health" },
  { dir: "SE", el: "wood", icon: "💰", area: "Wealth" },
  { dir: "S", el: "fire", icon: "⭐", area: "Fame" },
  { dir: "SW", el: "earth", icon: "❤️", area: "Love" },
  { dir: "W", el: "metal", icon: "🎨", area: "Children & creativity" },
  { dir: "NW", el: "metal", icon: "🤝", area: "Helpful people & travel" },
];

const polyArea = (p: Pt[]) => p.reduce((a, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return a + x * y2 - x2 * y; }, 0) / 2;
function centroid(p: Pt[]): Pt {
  const A = polyArea(p);
  let cx = 0, cy = 0;
  p.forEach(([x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; const f = x * y2 - x2 * y; cx += (x + x2) * f; cy += (y + y2) * f; });
  return [cx / (6 * A), cy / (6 * A)];
}

/** The flat's outline for the bagua: the rooms plus the shelter (not the A/C ledge). */
export const FLAT_POLYS: Pt[][] = [...Object.values(PLAN_ROOMS).map((r) => r.poly), ...PLAN_OTHER.filter((o) => o.label === "Shelter").map((o) => o.poly)];

/** The centre of the flat (area-weighted), the "tai chi" point. */
export const CENTRE: Pt = (() => {
  let a = 0, x = 0, y = 0;
  for (const p of FLAT_POLYS) { const w = Math.abs(polyArea(p)); const [cx, cy] = centroid(p); a += w; x += cx * w; y += cy * w; }
  return [x / a, y / a];
})();

const rad = (d: number) => (d * Math.PI) / 180;
/** A point `r` mm from the centre, at compass bearing `bearing`, with north `north`° clockwise from plan-up. */
export const at = (bearing: number, r: number, north: number): Pt => {
  const a = rad(bearing + north);
  return [CENTRE[0] + r * Math.sin(a), CENTRE[1] - r * Math.cos(a)];
};

/** Compass sector (0 = N … 7 = NW) of a point on the plan, or -1 for the centre zone. */
export function sectorOf([x, y]: Pt, north: number) {
  const dx = x - CENTRE[0], dy = y - CENTRE[1];
  if (Math.hypot(dx, dy) < CENTRE_R) return -1;
  const bearing = (Math.atan2(dx, -dy) * 180) / Math.PI - north;
  return ((Math.round(bearing / 45) % 8) + 8) % 8;
}

/** Radius of the centre zone, mm. */
export const CENTRE_R = 1100;
/** Long enough to reach past every corner of the plan. */
export const WEDGE_R = Math.hypot(PLAN_SIZE.w, PLAN_SIZE.h);

/** Wedge polygon of sector `i`. */
export const wedge = (i: number, north: number): Pt[] => [CENTRE, at(i * 45 - 22.5, WEDGE_R, north), at(i * 45, WEDGE_R, north), at(i * 45 + 22.5, WEDGE_R, north)];

/** Where a sector's icons go: along its middle, as far out as stays inside the plan. */
export function iconSpot(i: number, north: number): Pt {
  const inset = 900;
  for (let r = 4500; r > 1500; r -= 150) {
    const [x, y] = at(i * 45, r, north);
    if (x > inset && x < PLAN_SIZE.w - inset && y > inset && y < PLAN_SIZE.h - inset) return [x, y];
  }
  return at(i * 45, 1500, north);
}

/** ok: true good, false a worry, null just where it is. */
export type Flag = { roomId: string; icon: string; ok: boolean | null; why: string };

/** Quick checks on where the kitchen, bathrooms, master bedroom and entrance fall. */
export function flags(north: number): Flag[] {
  const out: Flag[] = [];
  const sec = (id: string) => sectorOf(centroid(PLAN_ROOMS[id].poly), north);
  const dir = (s: number) => (s < 0 ? "centre" : SECTORS[s].dir);
  const k = sec("r_kitchen");
  if (k === -1 || k === 7) out.push({ roomId: "r_kitchen", icon: "🔥", ok: false, why: k === 7 ? "Kitchen NW: fire at heaven's gate" : "Kitchen in centre" });
  else if (k === 2 || k === 3 || k === 4) out.push({ roomId: "r_kitchen", icon: "🔥", ok: true, why: `Kitchen ${dir(k)}: wood feeds fire` });
  else if (k === 0) out.push({ roomId: "r_kitchen", icon: "🔥", ok: false, why: "Kitchen N: fire meets water" });
  for (const id of ["r_common_bathroom", "r_master_bathroom"]) {
    const s = sec(id);
    if (s === -1 || s === 3 || s === 5) out.push({ roomId: id, icon: "🚽", ok: false, why: `Toilet ${dir(s)}${s === 3 ? " (wealth)" : s === 5 ? " (love)" : ""}: keep lid down, door shut` });
  }
  const mb = sec("r_master_bedroom");
  if (mb === 5 || mb === 7) out.push({ roomId: "r_master_bedroom", icon: "🛏️", ok: true, why: `Master bedroom ${dir(mb)}: suits the heads of the home` });
  const e = sec("r_entrance");
  out.push({ roomId: "r_entrance", icon: "🚪", ok: null, why: `Main door ${dir(e)}` });
  return out;
}

/** Room centre for a flag badge. */
export const roomCentre = (id: string) => centroid(PLAN_ROOMS[id].poly);

/** Where a ray from the centre at `bearing` leaves the plan's bounding box, plus `extra` mm. */
export function edgeAt(bearing: number, extra: number, north: number): Pt {
  const a = rad(bearing + north), sx = Math.sin(a), sy = -Math.cos(a);
  const tx = sx > 0 ? (PLAN_SIZE.w - CENTRE[0]) / sx : sx < 0 ? -CENTRE[0] / sx : Infinity;
  const ty = sy > 0 ? (PLAN_SIZE.h - CENTRE[1]) / sy : sy < 0 ? -CENTRE[1] / sy : Infinity;
  const t = Math.min(tx, ty) + extra;
  return [CENTRE[0] + sx * t, CENTRE[1] + sy * t];
}

/** Singapore's monsoons: the direction the wind comes from. */
export const WINDS = [
  { from: 45, months: "Dec–Mar", name: "Northeast monsoon" },
  { from: 225, months: "Jun–Sep", name: "Southwest monsoon" },
];

const angDiff = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

export type Sun = "am" | "pm" | "shade";
export type WindowMark = { roomId: string; a: Pt; b: Pt; facing: number; sun: Sun; breeze: boolean; out: Pt };

/**
 * Each window wall with the compass direction it faces. Near the equator the sun rises in the east and
 * sets in the west most of the year, so east windows get the gentle morning sun, west ones the hot
 * afternoon sun, and north and south ones little direct sun.
 */
export function windows(north: number): WindowMark[] {
  return PLAN_WINDOWS.map(({ roomId, a, b }) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const len = Math.hypot(nx, ny);
    nx /= len; ny /= len;
    if (nx * (mx - CENTRE[0]) + ny * (my - CENTRE[1]) < 0) { nx = -nx; ny = -ny; }
    const facing = (((Math.atan2(nx, -ny) * 180) / Math.PI - north) % 360 + 360) % 360;
    const sun: Sun = angDiff(facing, 90) <= 60 ? "am" : angDiff(facing, 270) <= 60 ? "pm" : "shade";
    const breeze = WINDS.some((w) => angDiff(facing, w.from) < 40);
    return { roomId, a, b, facing, sun, breeze, out: [mx + nx * 420, my + ny * 420] as Pt };
  });
}

export const SUN_ICON: Record<Sun, string> = { am: "🌅", pm: "🌇", shade: "⛅" };
export const SUN_COLOR: Record<Sun, string> = { am: "#f2b632", pm: "#e2572f", shade: "#7fb2d9" };
export const dirName = (bearing: number) => SECTORS[((Math.round(bearing / 45) % 8) + 8) % 8].dir;
