import { libKind } from "./library";
import { footprint, type Dims, type Piece } from "./furniture3d";
import { FLAT, openingsFor, ROOMS3D, roomSize, type Pt } from "./model3d";
import { asKind, guessKind, SHAPES, type ShapeKind } from "./shapes3d";
import { inside } from "./walk3d";

/**
 * Finds suitable spots for a piece of furniture by rules, not AI: every spot on a 10 cm grid, turned four ways, is
 * tried against the measured room and what already stands in it. A spot must be free and clear of the doors, and must
 * not cut the room in two; the rest is scored: its back to a wall, room to use it in front, windows left clear,
 * other cabinets' doors still opening, and what it goes with (a sofa faces the TV, a coffee table goes before the sofa).
 * Plan units (mm).
 */

export type Spot = {
  room: string; x: number; y: number; rot: number; score: number;
  /** What's good about it, and what to watch for. */ why: string[]; watch: string[];
  /** The piece it takes the place of. */ instead?: Piece;
};

type Rect = { x0: number; y0: number; x1: number; y1: number };
type Need = {
  /** Its back wants a wall: always, preferably, or it can stand free. */ back: "wall" | "rather" | "free";
  /** Room wanted in front, and on each other side (mm). */ front: number; sides?: number;
};
const NEEDS: Record<ShapeKind, Need> = {
  sofa: { back: "rather", front: 800 }, lsofa: { back: "rather", front: 600 }, armchair: { back: "rather", front: 600 }, chair: { back: "free", front: 0 },
  officechair: { back: "free", front: 0 }, stool: { back: "free", front: 300 }, bed: { back: "wall", front: 600, sides: 500 }, bedside: { back: "wall", front: 400 },
  table: { back: "free", front: 700, sides: 700 }, roundtable: { back: "free", front: 700, sides: 700 }, coffee: { back: "free", front: 350 }, desk: { back: "wall", front: 800 },
  tvconsole: { back: "wall", front: 900 }, sideboard: { back: "wall", front: 700 }, drawers: { back: "wall", front: 700 }, wardrobe: { back: "wall", front: 750 },
  shelf: { back: "wall", front: 600 }, fridge: { back: "wall", front: 900 }, mirror: { back: "wall", front: 900 }, rug: { back: "free", front: 0 }, lamp: { back: "rather", front: 0 }, box: { back: "wall", front: 600 },
};
/** Kinds that stand for one another when swapping. */
const FAMILY: ShapeKind[][] = [["sofa", "lsofa"], ["table", "roundtable"], ["chair", "officechair"], ["sideboard", "drawers", "tvconsole"]];
const alike = (a: ShapeKind, b: ShapeKind) => a !== "box" && (a === b || FAMILY.some((f) => f.includes(a) && f.includes(b)));

const POOR = 45; // not worth suggesting below this score
const GAP = 20; // left behind a piece, mm
const STEP = 100;
const DOOR_CLEAR = 900, WALK = 280; // half the width of someone passing, mm
const m1 = (mm: number) => (mm / 1000).toFixed(mm < 1000 ? 2 : 1);
const hits = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const share = (a: Rect, b: Rect) => (Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))) / ((a.x1 - a.x0) * (a.y1 - a.y0));
const grow = (r: Rect, by: number): Rect => ({ x0: r.x0 - by, y0: r.y0 - by, x1: r.x1 + by, y1: r.y1 + by });
const around = (x: number, y: number, f: { w: number; d: number }): Rect => ({ x0: x - f.w / 2, x1: x + f.w / 2, y0: y - f.d / 2, y1: y + f.d / 2 });
/** Which way a turned piece's front faces on the plan: down, left, up or right. */
export const facing = (rot: number): Pt => ([[0, 1], [-1, 0], [0, -1], [1, 0]] as Pt[])[(((Math.round(rot / 90) % 4) + 4) % 4)];
const rotFor = ([x, y]: Pt) => (Math.abs(y) >= Math.abs(x) ? (y > 0 ? 0 : 180) : x < 0 ? 90 : 270);
const onFloor = (p: Pt) => FLAT.holes.some((h) => inside(p, h));

/** What kind of furniture a piece already in the flat is ("box" for the carpentry, kitchen and so on). */
export function kindOf(p: Piece): ShapeKind {
  if (p.lib) return libKind(p.lib);
  if (p.product?.shape3d) return asKind(p.product.shape3d.kind);
  return p.cat === "Furniture" || p.cat === "Curtains & rugs" || p.product ? guessKind(p.label) : "box";
}

/** A piece's solid parts between two heights, on the plan. */
function solids(p: Piece, from: number, to: number): Rect[] {
  const a = (p.rot * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), out: Rect[] = [];
  for (const q of p.parts) {
    if (q.z1 <= from || q.z0 >= to) continue;
    const pts = [[q.x0, q.y0], [q.x1, q.y0], [q.x1, q.y1], [q.x0, q.y1]].map(([x, y]) => [p.x + x * cos - y * sin, p.y + x * sin + y * cos]);
    const xs = pts.map((c) => c[0]), ys = pts.map((c) => c[1]);
    const r = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    if (out.some((o) => o.x0 <= r.x0 + 1 && o.y0 <= r.y0 + 1 && o.x1 >= r.x1 - 1 && o.y1 >= r.y1 - 1)) continue;
    out.push(r);
  }
  return out;
}

/** The floor in front of a piece's doors and drawers, which they need to open. */
function swings(p: Piece, below: number): Rect[] {
  if (p.rot % 90 || p.passable) return [];
  const out: Rect[] = [], f = (p.rot * Math.PI) / 180, cos = Math.round(Math.cos(f)), sin = Math.round(Math.sin(f));
  for (const q of p.parts) {
    if (!q.door || q.door.draw || q.z0 >= below) continue;
    const w = q.x1 - q.x0, d = q.y1 - q.y0;
    if (Math.min(w, d) > 40 || Math.max(w, d) < 100 || q.z1 - q.z0 < 100) continue;
    const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, X = w < d, s = Math.sign(X ? cx : cy);
    // Only fronts on the outside of the piece, not the trays inside a drawer.
    if (Math.abs(X ? cx : cy) < (X ? p.w : p.d) / 2 - 60) continue;
    const mid = X ? [cx + s * 275, cy] : [cx, cy + s * 275], hw = X ? 275 : w / 2, hd = X ? d / 2 : 275;
    const x = p.x + mid[0] * cos - mid[1] * sin, y = p.y + mid[0] * sin + mid[1] * cos;
    const r = around(x, y, cos ? { w: 2 * hw, d: 2 * hd } : { w: 2 * hd, d: 2 * hw });
    if (!out.some((o) => o.x0 <= r.x0 && o.x1 >= r.x1 && o.y0 <= r.y0 && o.y1 >= r.y1)) out.push(r);
  }
  return out;
}

type Setting = ReturnType<typeof lookAt>;
/** Everything about a room that matters to a piece this tall, with some pieces left out. */
function lookAt(room: string, h: number, pieces: Piece[], yardOpen: boolean, skip: Set<string>) {
  const outline = ROOMS3D[room].outline, box = roomSize(room), xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const all: Rect = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const near = pieces.filter((p) => { const f = footprint(p), r = Math.max(f.w, f.d); return !skip.has(p.key) && hits(grow(all, 900), around(p.x, p.y, { w: r, d: r })); });
  const stands = near.filter((p) => !p.passable && p.cat !== "Curtains & rugs");
  const edges = outline.map((a, i) => { const b = outline[(i + 1) % outline.length]; return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) }; });
  // The stretches of its edges with a wall behind them, and the ones open to the next room.
  const walls: Rect[] = [], open: Pt[] = [];
  for (const e of edges) {
    const X = e.x1 > e.x0, lo = X ? e.x0 : e.y0, hi = X ? e.x1 : e.y1, at = X ? e.y0 : e.x0;
    for (let v = lo; v < hi - 1; v += 100) {
      const w = Math.min(hi, v + 100), mid = (v + w) / 2, pt = (k: number): Pt => (X ? [mid, at + k] : [at + k, mid]);
      const out = inside(pt(20), outline) ? -60 : 60;
      if (!onFloor(pt(out))) walls.push(X ? { x0: v, x1: w, y0: at, y1: at } : { x0: at, x1: at, y0: v, y1: w });
      else open.push(pt(-Math.sign(out) * 120));
    }
  }
  const doors: Rect[] = [], ways: Pt[] = [], windows: { r: Rect; bottom: number }[] = [];
  for (const o of openingsFor(yardOpen)) {
    const X = o.x1 - o.x0 >= o.y1 - o.y0, deep = o.kind === "gap" ? 600 : DOOR_CLEAR;
    const cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2;
    for (const s of [-1, 1]) {
      const front: Rect = X ? { x0: o.x0, x1: o.x1, y0: s < 0 ? o.y0 - deep : o.y1, y1: s < 0 ? o.y0 : o.y1 + deep } : { y0: o.y0, y1: o.y1, x0: s < 0 ? o.x0 - deep : o.x1, x1: s < 0 ? o.x0 : o.x1 + deep };
      const step: Pt = X ? [cx, (s < 0 ? o.y0 : o.y1) + s * 330] : [(s < 0 ? o.x0 : o.x1) + s * 330, cy];
      if (!inside(X ? [cx, step[1] - s * 280] : [step[0] - s * 280, cy], outline)) continue;
      if (o.kind === "window") windows.push({ r: front, bottom: o.bottom });
      else { doors.push(front); ways.push(step); }
    }
  }
  if (open.length) for (let i = 4; i < open.length; i += 9) ways.push(open[i]);

  // Where you can walk: 10 cm cells far enough from everything standing below head height.
  const nx = Math.ceil((all.x1 - all.x0) / 100), ny = Math.ceil((all.y1 - all.y0) / 100);
  const cell = (i: number, j: number): Pt => [all.x0 + i * 100 + 50, all.y0 + j * 100 + 50];
  const wide = [...stands.flatMap((p) => solids(p, 100, 1900)), ...walls].map((r) => grow(r, WALK));
  const free = Array.from({ length: nx * ny }, (_, k) => { const p = cell(k % nx, Math.floor(k / nx)); return inside(p, outline) && !wide.some((r) => p[0] > r.x0 && p[0] < r.x1 && p[1] > r.y0 && p[1] < r.y1); });
  return {
    room, outline, edges, all, box, near, walls, doors, windows, nx, ny, cell, free,
    solid: stands.flatMap((p) => solids(p, 60, h)), swing: stands.flatMap((p) => swings(p, h)),
    ways: ways.map(([x, y]) => {
      // The nearest free cell to each way in.
      let best = -1, far = 500;
      free.forEach((ok, k) => { if (!ok) return; const [cx, cy] = cell(k % nx, Math.floor(k / nx)), r = Math.hypot(cx - x, cy - y); if (r < far) { far = r; best = k; } });
      return best;
    }).filter((k) => k >= 0),
  };
}

/** Which walkable cells are reached from each way in: a number for each separate patch, 0 where you can't get to. */
function patches(s: Setting, block?: Rect) {
  const b = block && grow(block, WALK), seen = new Int16Array(s.free.length);
  const ok = (k: number) => { if (!s.free[k] || seen[k]) return false; if (!b) return true; const [x, y] = s.cell(k % s.nx, Math.floor(k / s.nx)); return !(x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1); };
  let n = 0;
  for (const way of s.ways) {
    if (!ok(way)) continue;
    const todo = [way]; seen[way] = ++n;
    while (todo.length) {
      const k = todo.pop()!, i = k % s.nx;
      for (const [q, fine] of [[k - 1, i > 0], [k + 1, i < s.nx - 1], [k - s.nx, k >= s.nx], [k + s.nx, k + s.nx < s.free.length]] as [number, boolean][]) if (fine && ok(q)) { seen[q] = n; todo.push(q); }
    }
  }
  return seen;
}

function fits(s: Setting, r: Rect, flat: boolean) {
  if (r.x0 < s.all.x0 || r.x1 > s.all.x1 || r.y0 < s.all.y0 || r.y1 > s.all.y1) return false;
  if (!inside([(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], s.outline)) return false;
  // None of the room's edges runs through it.
  if (s.edges.some((e) => (e.x0 === e.x1 ? e.x0 > r.x0 && e.x0 < r.x1 && e.y0 < r.y1 && e.y1 > r.y0 : e.y0 > r.y0 && e.y0 < r.y1 && e.x0 < r.x1 && e.x1 > r.x0))) return false;
  if (flat) return true;
  return !s.doors.some((d) => hits(d, r)) && !s.solid.some((o) => hits(o, r));
}

/** How far it is from this side of `r` to the first wall, and to the first thing standing in the way. */
function clear(s: Setting, r: Rect, [dx, dy]: Pt, skirt = 20) {
  const to = (list: Rect[]) => {
    let far = 9999;
    for (const o of list) {
      const beside = dx ? o.y0 < r.y1 - skirt && o.y1 > r.y0 + skirt : o.x0 < r.x1 - skirt && o.x1 > r.x0 + skirt;
      if (!beside) continue;
      const g = dx > 0 ? o.x0 - r.x1 : dx < 0 ? r.x0 - o.x1 : dy > 0 ? o.y0 - r.y1 : r.y0 - o.y1;
      if (g > -5) far = Math.min(far, Math.max(0, g));
    }
    return far;
  };
  const wall = to(s.walls), thing = to(s.solid);
  return { wall, thing, any: Math.min(wall, thing) };
}

/** The side of a bed its headboard is on: whichever end is nearer a wall. */
function headOf(s: Setting, bed: Piece): Pt {
  const f = footprint(bed), r = around(bed.x, bed.y, f), ends: Pt[] = bed.label.startsWith("Woosa") || f.w > f.d ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]];
  return clear(s, r, ends[0]).wall <= clear(s, r, ends[1]).wall ? ends[0] : ends[1];
}

type Try = { x: number; y: number; rot: number; bonus: number; why: string[] };
/** Spots beside the thing it goes with, tried exactly as well as on the grid. */
function companions(s: Setting, kind: ShapeKind, d: Dims): Try[] {
  const out: Try[] = [], add = (x: number, y: number, rot: number, bonus: number, ...why: string[]) => out.push({ x: Math.round(x), y: Math.round(y), rot, bonus, why });
  for (const p of s.near) {
    if (p.room !== s.room || p.rot % 90) continue;
    const k = kindOf(p), f = footprint(p), front = facing(p.rot);
    const along = (v: Pt, a: number): Pt => [p.x + v[0] * a, p.y + v[1] * a];
    if ((k === "sofa" || k === "lsofa") && (kind === "coffee" || kind === "rug")) {
      const [x, y] = along(front, p.d / 2 + (kind === "rug" ? d.d / 2 - 250 : 400 + d.d / 2));
      add(x, y, p.rot, 55, kind === "rug" ? `Under the coffee table, tucked 25 cm under ${p.label}` : `0.40 m in front of ${p.label}`);
    }
    if (k === "bed" && kind === "bedside") {
      const head = headOf(s, p), side: Pt = [head[1], head[0]], half = (head[0] ? f.w : f.d) / 2, wide = (head[0] ? f.d : f.w) / 2, rot = rotFor([-head[0], -head[1]]);
      for (const q of [-1, 1]) add(p.x + head[0] * (half - d.d / 2) + side[0] * q * (wide + d.w / 2 + 30), p.y + head[1] * (half - d.d / 2) + side[1] * q * (wide + d.w / 2 + 30), rot, 55, "Beside the bed, by the headboard");
    }
    if (k === "bed" && kind === "rug") { const head = headOf(s, p); add(p.x - head[0] * 500, p.y - head[1] * 500, rotFor([-head[0], -head[1]]), 40, "Under the foot of the bed"); }
    if ((k === "table" || k === "roundtable" || k === "desk") && (kind === "chair" || kind === "officechair" || kind === "stool")) {
      const sides: Pt[] = k === "desk" ? [front] : [[0, 1], [0, -1], [1, 0], [-1, 0]];
      for (const v of sides) { const [x, y] = along(v, (v[0] ? f.w : f.d) / 2 + d.d / 2 + 30); add(x, y, rotFor([-v[0], -v[1]]), 50, `At ${p.label}`); }
    }
  }
  if (kind === "rug") add((s.box.x0 + s.box.x1) / 2, (s.box.y0 + s.box.y1) / 2, s.box.w > s.box.d === d.w > d.d ? 0 : 90, 10, "In the middle of the room");
  return out;
}

function judge(s: Setting, kind: ShapeKind, d: Dims, t: Try, tv: Piece[]): Spot | null {
  const flat = d.h <= 60, f = footprint({ ...d, rot: t.rot });
  let { x, y } = t, r = around(x, y, f);
  if (!fits(s, r, flat)) return null;
  const front = facing(t.rot), back: Pt = [-front[0], -front[1]], side: Pt = [front[1], front[0]], need = NEEDS[kind];
  const made = { room: s.room, rot: t.rot, why: [...t.why], watch: [] as string[] };
  if (flat) return { ...made, x, y, score: 60 + t.bonus };

  // Slid back against what's behind it, and into a corner it's nearly in.
  if (!t.bonus && need.back !== "free") {
    const slide = (v: Pt, max: number) => {
      const g = clear(s, r, v).any;
      if (g <= GAP || g > max) return;
      const nx = Math.round(x + v[0] * (g - GAP)), ny = Math.round(y + v[1] * (g - GAP)), q = around(nx, ny, f);
      if (fits(s, q, false)) { x = nx; y = ny; r = q; }
    };
    slide(back, 350); slide(side, 180); slide([-side[0], -side[1]], 180);
  }
  let score = 100 + t.bonus;
  const behind = clear(s, r, back), ahead = clear(s, r, front).any, left = clear(s, r, side).any, right = clear(s, r, [-side[0], -side[1]]).any;
  if (need.back !== "free" && !t.bonus) {
    if (behind.wall <= 60) made.why.push("Back against the wall");
    else if (behind.thing <= 60 && need.back === "rather") { score -= 12; made.why.push("Backs onto what's behind it"); }
    else { score -= need.back === "wall" ? 70 : 18; if (need.back === "wall") made.watch.push("Not against a wall"); }
  }
  const short = (have: number, want: number) => (want ? Math.max(0, want - have) / want : 0);
  if (need.front) {
    if (ahead < need.front * 0.4) return null;
    score -= 55 * short(ahead, need.front);
    if (ahead >= need.front) made.why.push(ahead > 3000 ? "Plenty of room in front" : `${m1(ahead)} m clear in front`);
    else made.watch.push(`Only ${m1(ahead)} m in front (${m1(need.front)} m is comfortable)`);
  }
  if (need.sides && kind === "bed") {
    const [a, c] = [Math.max(left, right), Math.min(left, right)];
    score -= 35 * short(a, need.sides) + 15 * short(c, need.sides);
    if (c >= need.sides) made.why.push("Room to get in on both sides");
    else if (a >= need.sides) made.watch.push("You can get in from one side only");
    else made.watch.push(`Tight on both sides (${m1(left)} and ${m1(right)} m)`);
  } else if (need.sides) {
    const all = [left, right, behind.any];
    score -= all.reduce((n, g) => n + 18 * short(g, need.sides!), 0) - Math.min(20, Math.min(...all, ahead) / 100);
    const tight = all.filter((g) => g < need.sides!).length;
    if (tight) made.watch.push(`Less than ${m1(need.sides)} m for chairs on ${tight} side${tight > 1 ? "s" : ""}`); else made.why.push(`At least ${m1(need.sides)} m for chairs all round`);
  }
  for (const w of s.windows) {
    if (d.h <= w.bottom) continue;
    const cover = share(w.r, r), across = Math.min(1, cover * 3);
    if (!across) continue;
    score -= (d.h > 1200 ? 60 : 12) * across;
    if (d.h > 1200) made.watch.push("Stands in front of part of a window");
  }
  if (s.swing.some((o) => hits(o, r))) { score -= 30; made.watch.push("In the way of a cabinet's doors or drawers"); }
  const corner = Math.min(left, right);
  if (["wardrobe", "shelf", "lamp", "fridge", "drawers"].includes(kind) && corner <= 60) { score += 7; made.why.push("Tucked into the corner"); }
  if (kind === "desk") {
    const by = s.windows.some((w) => hits(w.r, grow(r, 500)));
    if (by) { score += 10; made.why.push("Daylight from the window"); }
  }
  // A sofa looks at the TV, and a TV console sits under it.
  for (const v of tv) {
    const off = Math.abs(front[0] ? y - v.y : x - v.x), away = front[0] ? (v.x - x) * front[0] : (v.y - y) * front[1];
    // Which way the TV on our plan faces isn't in its turn, so its thin side tells.
    const vf = footprint(v), thin = vf.w < vf.d;
    if ((kind === "sofa" || kind === "lsofa" || kind === "armchair") && (thin ? front[0] : front[1]) && away > 1200 && away < 5000) {
      const near = Math.max(0, 1 - off / 1200), dist = away >= 1800 && away <= 3600 ? 1 : 0.6;
      score += 45 * near * dist;
      if (off < 500) made.why.push(`Faces the TV, ${m1(away)} m away`);
    }
  }
  return { ...made, x, y, score };
}

/** Pieces that can be swapped out for one of this kind, in a room. */
export const swapsFor = (room: string, kind: ShapeKind, pieces: Piece[]) => pieces.filter((p) => p.room === room && alike(kindOf(p), kind));

function search(room: string, kind: ShapeKind, d: Dims, pieces: Piece[], yardOpen: boolean, instead?: Piece): Spot[] {
  const skip = new Set(instead ? [instead.key] : []);
  // Chairs drawn up to a table being swapped move with it.
  const chairs = instead && ["table", "roundtable", "desk"].includes(kind)
    ? pieces.filter((p) => p.room === room && ["chair", "stool", "officechair"].includes(kindOf(p)) && hits(grow(around(instead.x, instead.y, footprint(instead)), 350), around(p.x, p.y, footprint(p)))) : [];
  chairs.forEach((c) => skip.add(c.key));
  const s = lookAt(room, d.h, pieces, yardOpen, skip), flat = d.h <= 60;
  const tv = s.near.filter((p) => p.room === room && /^\d+" TV$|^TV( ·|$)/.test(p.label));
  const rots = [0, 90, 180, 270], found = new Map<string, Spot>();
  const go = (t: Try) => {
    const spot = judge(s, kind, d, t, tv);
    if (!spot) return;
    // In the old one's place, and lying the same way.
    if (instead) {
      const f = footprint({ ...d, rot: spot.rot }), g = footprint(instead);
      spot.score += 60 * Math.max(0, 1 - Math.hypot(spot.x - instead.x, spot.y - instead.y) / 1500) + (Math.sign(f.w - f.d) === Math.sign(g.w - g.d) ? 15 : 0);
    }
    const k = `${spot.x},${spot.y},${spot.rot}`;
    if (!found.has(k) || found.get(k)!.score < spot.score) found.set(k, spot);
  };
  companions(s, kind, d).forEach(go);
  if (instead) for (const rot of rots) go({ x: instead.x, y: instead.y, rot, bonus: 0, why: [] });
  if (!flat) for (const rot of rots) {
    const f = footprint({ ...d, rot });
    for (let x = s.all.x0 + f.w / 2 + GAP; x <= s.all.x1 - f.w / 2; x += STEP) for (let y = s.all.y0 + f.d / 2 + GAP; y <= s.all.y1 - f.d / 2; y += STEP) go({ x: Math.round(x), y: Math.round(y), rot, bonus: 0, why: [] });
  }

  // The best ones, far enough apart to be a choice, that leave a way through.
  const before = patches(s), reach = before.reduce((n, v) => n + (v ? 1 : 0), 0) || 1, out: Spot[] = [];
  let looked = 0;
  for (const spot of [...found.values()].sort((a, b) => b.score - a.score)) {
    if (++looked > 400 || spot.score < POOR) break;
    if (out.some((o) => Math.hypot(o.x - spot.x, o.y - spot.y) < 500 && (o.rot === spot.rot || d.w === d.d || (NEEDS[kind].sides && kind !== "bed" && (o.rot - spot.rot) % 180 === 0)))) continue;
    if (!flat) {
      const r = around(spot.x, spot.y, footprint({ ...d, rot: spot.rot })), after = patches(s, r);
      // Two ways in that could be walked between must still be.
      const cut = s.ways.some((a) => s.ways.some((b) => before[a] && before[a] === before[b] && after[a] !== after[b] && after[a] && after[b]));
      const shut = s.ways.some((a) => before[a] && !after[a]);
      if (cut || (shut && s.ways.length > 1 && s.ways.filter((a) => !after[a]).length > s.ways.length / 3)) continue;
      const own = grow(r, WALK), lost = before.reduce((n, v, k) => { if (!v || after[k]) return n; const [x, y] = s.cell(k % s.nx, Math.floor(k / s.nx)); return x > own.x0 && x < own.x1 && y > own.y0 && y < own.y1 ? n : n + 1; }, 0) / reach;
      if (lost > 0.25) continue;
      spot.score -= 80 * lost;
      if (lost > 0.04) spot.watch.push("Leaves a narrow way past it"); else spot.why.push("Doors and a walkway kept clear");
    }
    if (instead) {
      spot.instead = instead;
      const r = around(spot.x, spot.y, footprint({ ...d, rot: spot.rot })), touched = chairs.filter((c) => { const q = around(c.x, c.y, footprint(c)); return hits(r, q) && share(q, r) > 0.35; });
      if (touched.length) spot.watch.push(`${touched.length} chair${touched.length > 1 ? "s" : ""} need${touched.length > 1 ? "" : "s"} pulling out to fit round it`);
    }
    out.push(spot);
    if (out.length >= 5) break;
  }
  return out.sort((a, b) => b.score - a.score);
}

/**
 * Suitable spots in a room, best first. When something of the same kind stands there already (a sofa for a sofa),
 * the best spots in its place come first, then any beside it.
 */
export function findSpots(room: string, kind: ShapeKind, dims: Dims, pieces: Piece[], yardOpen: boolean): Spot[] {
  if (!ROOMS3D[room]) return [];
  const free = search(room, kind, dims, pieces, yardOpen);
  if ((kind === "chair" || kind === "stool") && free.length) return free;
  // One of several alike (dining chairs) stands for them all.
  const seen = new Set<string>(), swaps = swapsFor(room, kind, pieces).filter((p) => { const n = p.label.replace(/\s*\d+$/, ""); return !seen.has(n) && seen.add(n); });
  const taken = new Set<string>();
  return [...swaps.flatMap((p) => search(room, kind, dims, pieces, yardOpen, p).slice(0, 2)), ...free]
    .filter((s) => { const k = `${s.x},${s.y},${s.rot}`; return !taken.has(k) && taken.add(k); }).slice(0, 8);
}

/** Where to try first for this kind of thing. */
export const usualRoom = (kind: ShapeKind) => SHAPES[kind].rooms[0];
