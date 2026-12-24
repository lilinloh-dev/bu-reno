import { FLAT, openingsFor, type Opening, type Pt } from "./model3d";
import { inside, leadsOut, roomAt } from "./walk3d";

/**
 * Where the sun is over Singapore on any day and time, and which of the flat's windows it shines into.
 * Our own walls and the fins beside the windows are taken into account (carried up, as the floors above have
 * the same ones); the blocks around us aren't.
 */

const LAT = 1.35, LON = 103.82, ZONE = 8; // Singapore
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;

/** Day of the year (1–365) for a month (0–11) and date, in an ordinary year, and back. */
export const dayOf = (month: number, date: number) => Math.round((Date.UTC(2027, month, date) - Date.UTC(2027, 0, 1)) / 86400000) + 1;
export const dateOf = (day: number) => new Date(Date.UTC(2027, 0, day)).toLocaleDateString("en-SG", { day: "numeric", month: "short", timeZone: "UTC" });
export const clock = (min: number) => `${Math.floor((min + 720 - 60) / 60) % 12 + 1}:${String(Math.round(min) % 60).padStart(2, "0")} ${min < 720 ? "am" : "pm"}`;

export type Sun = { /** Compass bearing, degrees clockwise from north. */ azimuth: number; /** Degrees above the horizon. */ altitude: number };

/** The sun at `min` minutes after midnight, Singapore time (NOAA's formulas; good to well under a degree). */
export function sunAt(day: number, min: number): Sun {
  const g = ((2 * Math.PI) / 365) * (day - 1 + (min / 60 - ZONE) / 24 - 0.5);
  const drift = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const hour = rad((min + drift + 4 * LON - 60 * ZONE) / 4 - 180), lat = rad(LAT);
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hour);
  const east = -Math.cos(dec) * Math.sin(hour), north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(hour);
  return { azimuth: (deg(Math.atan2(east, north)) + 360) % 360, altitude: deg(Math.asin(up)) };
}

/** Towards the sun: plan x, plan y and up, a unit long. `north` is where north points, clockwise from the top of the plan. */
export function sunDir({ azimuth, altitude }: Sun, north: number): [number, number, number] {
  const a = rad(azimuth + north), h = Math.cos(rad(altitude));
  return [h * Math.sin(a), -h * Math.cos(a), Math.sin(rad(altitude))];
}

export type SunWindow = { o: Opening; room: string; name: string; /** Out of the flat. */ out: Pt };

/** The windows on the outside of the flat, named by room. */
export function sunWindows(yardOpen: boolean, names: (id: string) => string): SunWindow[] {
  const found = openingsFor(yardOpen).filter((o) => o.kind === "window" && leadsOut(o)).flatMap((o) => {
    const cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2, alongX = o.x1 - o.x0 >= o.y1 - o.y0;
    const [a, b]: Pt[] = alongX ? [[cx, o.y0 - 50], [cx, o.y1 + 50]] : [[o.x0 - 50, cy], [o.x1 + 50, cy]];
    const inA = roomAt(a), room = inA ?? roomAt(b);
    const out: Pt = alongX ? [0, inA ? 1 : -1] : [inA ? 1 : -1, 0];
    return room ? [{ o, room, name: names(room), out }] : [];
  });
  return found.map((w) => {
    const same = found.filter((v) => v.room === w.room);
    return same.length > 1 ? { ...w, name: `${w.name}, ${same.length === 2 ? ["left", "right"][same.indexOf(w)] : same.indexOf(w) + 1}` } : w;
  });
}

const OUT = FLAT.outer, X = OUT.map((p) => p[0]), Y = OUT.map((p) => p[1]);
const BOX = { x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) };

/** Spots spread over a window's opening, in the middle of its wall: plan x, y and height. */
export function spots({ o }: SunWindow, n = 4): [number, number, number][] {
  const alongX = o.x1 - o.x0 >= o.y1 - o.y0;
  return Array.from({ length: n * 2 }, (_, i) => {
    const f = ((i % n) + 0.5) / n, z = o.bottom + (o.top - o.bottom) * (i < n ? 0.3 : 0.7);
    return alongX ? [o.x0 + (o.x1 - o.x0) * f, (o.y0 + o.y1) / 2, z] : [(o.x0 + o.x1) / 2, o.y0 + (o.y1 - o.y0) * f, z];
  });
}

/** How much of a window the sun shines through from direction `dir` (0–1). */
export function litShare(w: SunWindow, dir: [number, number, number]): number {
  const [dx, dy, dz] = dir;
  if (dz <= 0.01 || dx * w.out[0] + dy * w.out[1] <= 0.02) return 0;
  const step = 50 / Math.hypot(dx, dy), all = spots(w), { o } = w;
  const clear = all.filter(([x, y, z]) => {
    for (;;) {
      x += dx * step; y += dy * step; z += dz * step;
      if (x < BOX.x0 || x > BOX.x1 || y < BOX.y0 || y > BOX.y1) return true;
      if (!inside([x, y], OUT)) continue;
      // In a wall (or under the floors above), unless it's still in the window's own opening.
      if (!(x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1 && z <= o.top)) return false;
    }
  });
  return clear.length / all.length;
}

const LIT = 0.25; // counts as sunny when at least this much of the window is in the sun
export const isLit = (share: number) => share >= LIT;

/** When the sun shines into a window on a day: [from, to] in minutes after midnight. */
export function sunnyTimes(w: SunWindow, day: number, north: number, step = 5): [number, number][] {
  const out: [number, number][] = [];
  for (let t = 390; t <= 1170; t += step) {
    if (!isLit(litShare(w, sunDir(sunAt(day, t), north)))) continue;
    const last = out[out.length - 1];
    if (last && last[1] === t) last[1] = t + step; else out.push([t, t + step]);
  }
  return out;
}
export const sunnyHours = (w: SunWindow, day: number, north: number, step = 5) => sunnyTimes(w, day, north, step).reduce((s, [a, b]) => s + b - a, 0) / 60;
