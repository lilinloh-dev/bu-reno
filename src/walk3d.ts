import { FLAT, openingsFor, ROOMS3D, type Opening, type Pt } from "./model3d";
import { footprint, type Piece } from "./furniture3d";

/**
 * Walking through the 3D model: where you can stand and how you move, in plan units (mm).
 * You can go anywhere on the clear floor and through the inside doors, but not through walls or furniture.
 */

const BODY = 200; // how close you get to a wall, mm (from the middle of you)
const BODY_FURNITURE = 150;
const FLAT_ENOUGH = 100; // rugs and mats lower than this don't stop you, mm
const HEAD = 1900; // things hung higher than this don't either, mm

export function inside([x, y]: Pt, poly: Pt[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const onFloor = (p: Pt) => FLAT.holes.some((h) => inside(p, h));

/** A door with the flat's floor on one side only (the main door): it stays shut. */
export function leadsOut(o: Opening) {
  const cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2, out = 50;
  const sides: Pt[] = o.x1 - o.x0 >= o.y1 - o.y0 ? [[cx, o.y0 - out], [cx, o.y1 + out]] : [[o.x0 - out, cy], [o.x1 + out, cy]];
  return !sides.every(onFloor);
}

const doorways = (yardOpen: boolean) => openingsFor(yardOpen).filter((o) => o.bottom === 0 && !leadsOut(o))
  .map((o): Pt[] => [[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1]]);
const AROUND = Array.from({ length: 16 }, (_, i): Pt => [Math.cos((i * Math.PI) / 8) * BODY, Math.sin((i * Math.PI) / 8) * BODY]);

const DOORWAYS = { hdb: doorways(false), open: doorways(true) };

const clearOfWalls = ([x, y]: Pt, ways: Pt[][]) => AROUND.every(([dx, dy]) => {
  const p: Pt = [x + dx, y + dy];
  return onFloor(p) || ways.some((d) => inside(p, d));
});

function bumps(piece: Piece, [x, y]: Pt) {
  if (piece.h < FLAT_ENOUGH || piece.passable || (piece.z0 ?? 0) > HEAD) return false;
  const f = footprint(piece);
  return Math.hypot(Math.max(0, Math.abs(x - piece.x) - f.w / 2), Math.max(0, Math.abs(y - piece.y) - f.d / 2)) < BODY_FURNITURE;
}

/** Where a step from `from` ends up: all of it, sliding along whatever is in the way, or nowhere. */
export function walkStep(from: Pt, dx: number, dy: number, furniture: Piece[], yardOpen: boolean): Pt {
  const ways = yardOpen ? DOORWAYS.open : DOORWAYS.hdb;
  // Furniture you're already standing in (moved onto you, say) doesn't hold you there.
  const solid = furniture.filter((p) => !bumps(p, from));
  for (const [sx, sy] of [[dx, dy], [dx, 0], [0, dy]]) {
    if (!sx && !sy) continue;
    const to: Pt = [from[0] + sx, from[1] + sy];
    if (clearOfWalls(to, ways) && !solid.some((p) => bumps(p, to))) return to;
  }
  return from;
}

const DOOR_TOP = 2130; // the wall carries on above this, mm
/** Whether air can blow through here at this height (mm): over the floor, or through an inside doorway below its top. */
export const airAt = (p: Pt, z: number, yardOpen: boolean) => onFloor(p) || (z < DOOR_TOP && (yardOpen ? DOORWAYS.open : DOORWAYS.hdb).some((d) => inside(p, d)));

/** The room you're standing in (null in a doorway). */
export const roomAt = (p: Pt) => Object.keys(ROOMS3D).find((id) => inside(p, ROOMS3D[id].outline)) ?? null;
