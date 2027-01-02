import { FLAT, openingsFor, ROOMS3D, type Pt } from "./model3d";
import { footprint, type Piece } from "./furniture3d";
import { inside, leadsOut, roomAt, standable } from "./walk3d";
import type { Routine, RoutineStep } from "./types";
import type { Job } from "./howto";

/**
 * Daily routines acted out in the 3D view: who does what when, where in the flat that is, how they walk there, and
 * where everyone is at any moment. The places follow the furniture, so a routine keeps working when it's moved.
 * Times are minutes after midnight; places are plan units (mm).
 */

export type Pose = "stand" | "sit" | "lie" | "reach" | "brush" | "shower" | "dress" | "eat" | "type" | "shoes" | "exercise";
type Activity = {
  id: string; icon: string; label: string; pose: Pose;
  /** What it's done at: the end of a piece's key, the first one found (one for each person if they don't share it). */ at?: string[] | [string[], string[]];
  /** Or a piece with a name like this. */ find?: RegExp;
  /** In the piece's own mm, for the first (0) or second (1) person: where to stand first, where the hips end up, and which way they face. */
  spot: (p: Piece, who: number) => { stand: Pt; hips?: Pt; face: Pt };
  /** What they sit or lie on, mm off the floor. */ seat?: number;
  /** Doors by id: turned from how they're drawn while it's going on (a bathroom door shut, a lid up). */ doors?: string[];
  /** Doors on the piece itself do the same: "during", or "until" it's done (curtains drawn overnight). */ own?: "during" | "until";
  /** Only one person at a time. */ single?: boolean;
  /** Dressed for the day from here on. */ dressed?: boolean;
  /** Out of the flat from here on. */ out?: boolean;
  /** With a mug. */ mug?: boolean;
};

const inFront = (gap: number): Activity["spot"] => (p) => ({ stand: [0, p.d / 2 + gap], face: [0, -1] });
/** At a counter along the outside wall, which faces up the plan. */
const atCounter: Activity["spot"] = () => ({ stand: [0, -640], face: [0, 1] });
const side = (who: number) => (who ? 1 : -1);
const onChair: Activity["spot"] = () => ({ stand: [0, -460], hips: [0, 0], face: [0, 1] });
const toilet = (id: string, label: string, bath: string): Activity => ({ id, icon: "🚽", label, pose: "sit", seat: 430, single: true, at: [`:${bath}-smart-toilet`, `:${bath}-toilet`], doors: [`bifold:${bath}`], own: "during", spot: (p) => ({ stand: [0, p.d / 2 + 220], hips: [0, 40], face: [0, 1] }) });
const shower = (id: string, label: string, bath: string): Activity => ({ id, icon: "🚿", label, pose: "shower", single: true, at: [`:${bath}-rain-shower`], doors: [`bifold:${bath}`], spot: () => ({ stand: [0, 340], hips: [0, 340], face: [0, -1] }) });
const basin = (id: string, label: string, bath: string): Activity => ({ id, icon: "🪥", label, pose: "brush", single: true, at: [`:${bath}-vanity-with-integrated-sink`], spot: inFront(280) });

export const ACTIVITIES: Activity[] = [
  { id: "sleep", icon: "😴", label: "Asleep", pose: "lie", seat: 625, at: [":bed"], find: /\bbed\b(?! side| bench)/i, spot: (p, w) => ({ stand: [-700, side(w) * (p.d / 2 + 260)], hips: [-20, side(w) * 440], face: [-1, 0] }) },
  { id: "wake", icon: "🥱", label: "Wake up", pose: "sit", seat: 560, at: [":bed"], find: /\bbed\b(?! side| bench)/i, spot: (p, w) => ({ stand: [-700, side(w) * (p.d / 2 + 260)], hips: [-700, side(w) * (p.d / 2 - 90)], face: [0, side(w)] }) },
  { id: "curtains", icon: "🌤", label: "Open the bedroom curtains", pose: "reach", at: [":blackout-curtain"], own: "until", spot: inFront(240) },
  toilet("toilet-master", "Toilet, master bath", "master"), toilet("toilet-common", "Toilet, common bath", "common"),
  basin("brush-master", "Brush teeth, master bath", "master"), basin("brush-common", "Brush teeth, common bath", "common"),
  shower("shower-master", "Shower, master bath", "master"), shower("shower-common", "Shower, common bath", "common"),
  { id: "dress", icon: "👕", label: "Get dressed", pose: "dress", dressed: true, at: [":master-wardrobe-outer-wall"], spot: (p, w) => ({ stand: [-p.w / 2 - 420, 150 + side(w) * 220], face: [1, 0] }) },
  { id: "dressing-table", icon: "💄", label: "Get ready at the dressing table", pose: "brush", seat: 450, single: true, at: [":dressing-stool"], spot: () => ({ stand: [0, -430], hips: [0, 0], face: [0, 1] }) },
  { id: "coffee", icon: "☕", label: "Make coffee", pose: "reach", single: true, at: [":coffee-machine"], spot: (p) => ({ stand: [-p.w / 2 - 500, 0], face: [1, 0] }) },
  { id: "cook", icon: "🍳", label: "Cook at the hob", pose: "reach", single: true, at: [":hob"], spot: atCounter },
  { id: "eat-table", icon: "🍽", label: "Eat at the dining table", pose: "eat", seat: 465, mug: true, at: [[":dining-chair-2"], [":dining-chair-6"]], spot: onChair },
  { id: "eat-island", icon: "🥣", label: "Eat at the island", pose: "eat", seat: 660, mug: true, at: [[":island-stool-1"], [":island-stool-2"]], spot: onChair },
  { id: "wash-up", icon: "🧽", label: "Wash up at the kitchen sink", pose: "reach", single: true, at: [":kitchen-sink-and-cabinet"], spot: atCounter },
  { id: "laundry", icon: "🧺", label: "Do the laundry", pose: "reach", single: true, at: [":worktop-over-the-washer"], spot: atCounter },
  { id: "settee", icon: "🛋", label: "Sit on the window settee", pose: "sit", seat: 450, at: [":window-settee-with-storage"], spot: (p, w) => ({ stand: [side(w) * 420, p.d / 2 + 260], hips: [side(w) * 420, 90], face: [0, 1] }) },
  { id: "sofa", icon: "📺", label: "Watch TV on the sofa", pose: "sit", seat: 430, find: /sofa/i, spot: (p, w) => ({ stand: [side(w) * 420, p.d / 2 + 220], hips: [side(w) * 420, 60], face: [0, 1] }) },
  { id: "exercise", icon: "🏋️", label: "Exercise in the gym", pose: "exercise", at: [":gym-floor-mat"], spot: (_, w) => ({ stand: [950, w ? -250 : 450], face: [-1, 0] }) },
  { id: "work", icon: "💻", label: "Work at the desk", pose: "type", seat: 500, at: [[":desk-chair-1"], [":desk-chair-2"]], spot: onChair },
  { id: "shoes", icon: "👟", label: "Put shoes on", pose: "shoes", seat: 460, single: true, at: [":entrance-seat"], spot: () => ({ stand: [130, 480], hips: [130, 40], face: [0, 1] }) },
  { id: "leave", icon: "👋", label: "Leave home", pose: "stand", out: true, doors: ["m:r_entrance:main-door/main", "m:r_entrance:charcoal-slatted-gate/gate"], spot: () => ({ stand: [0, 0], face: [0, 1] }) },
];
const activity = (id: string) => ACTIVITIES.find((a) => a.id === id);

const at = (h: number, m: number, act: string): RoutineStep => ({ at: h * 60 + m, act });
/** An example to start from, until ours is put in. */
export const EXAMPLE: RoutineStep[][] = [
  [at(6, 40, "sleep"), at(6, 45, "wake"), at(6, 48, "curtains"), at(6, 50, "toilet-master"), at(6, 55, "brush-master"), at(7, 0, "shower-master"), at(7, 14, "dress"), at(7, 20, "dressing-table"), at(7, 34, "coffee"), at(7, 40, "eat-table"), at(8, 0, "shoes"), at(8, 4, "leave")],
  [at(6, 40, "sleep"), at(7, 0, "wake"), at(7, 2, "toilet-common"), at(7, 7, "brush-common"), at(7, 11, "shower-common"), at(7, 22, "dress"), at(7, 27, "cook"), at(7, 41, "eat-table"), at(7, 58, "wash-up"), at(8, 6, "shoes"), at(8, 10, "leave")],
];
export const COLOURS = ["#3a3740", "#e8566a"];
/** Their figures, unless they've picked the other one. */
const LOOKS = ["shirt", "dress"] as const;

/** The two people and their steps in order of time: ours, or the example under the names used in the app. */
export function routineOf(saved: Routine | undefined, names: string[]): Routine {
  return {
    people: [0, 1].map((i) => {
      const p = saved?.people?.[i];
      return { name: p?.name || names[i] || `Person ${i + 1}`, look: p?.look ?? LOOKS[i], steps: [...(p?.steps ?? EXAMPLE[i])].filter((s) => activity(s.act)).sort((a, b) => a.at - b.at) };
    }),
  };
}

// ── Finding the way ─────────────────────────────────────────────────────────

const CELL = 100;
const X = FLAT.outer.map((p) => p[0]), Y = FLAT.outer.map((p) => p[1]);
const X0 = Math.min(...X), Y0 = Math.min(...Y), NX = Math.ceil((Math.max(...X) - X0) / CELL), NY = Math.ceil((Math.max(...Y) - Y0) / CELL);
const mid = (c: number): Pt => [X0 + ((c % NX) + 0.5) * CELL, Y0 + (Math.floor(c / NX) + 0.5) * CELL];
const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** The floor as squares you can stand on, and ways between them. Everything counted is reachable from the living room. */
export function floorPlan(pieces: Piece[], yardOpen: boolean) {
  const free = standable(pieces, yardOpen), ok = new Uint8Array(NX * NY), linked = new Uint8Array(NX * NY);
  for (let c = 0; c < ok.length; c++) ok[c] = free(mid(c)) ? 1 : 0;
  const step = (c: number, dx: number, dy: number) => {
    const x = (c % NX) + dx, y = Math.floor(c / NX) + dy;
    if (x < 0 || y < 0 || x >= NX || y >= NY) return -1;
    const to = y * NX + x;
    return ok[to] && (!dx || !dy || (ok[c + dx] && ok[c + dy * NX])) ? to : -1;
  };
  const nearest = (p: Pt, room: string | null, among: Uint8Array) => {
    let best = -1, far = Infinity;
    for (let c = 0; c < ok.length; c++) {
      if (!among[c]) continue;
      const q = mid(c), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < far && (!room || inside(q, ROOMS3D[room].outline))) { best = c; far = d; }
    }
    return best;
  };
  const { eye } = ROOMS3D.r_living_dining, start = nearest([eye.x, eye.y], null, ok), queue = start < 0 ? [] : [start];
  if (start >= 0) linked[start] = 1;
  for (let i = 0; i < queue.length; i++) for (const [dx, dy] of near) {
    const to = step(queue[i], dx, dy);
    if (to >= 0 && !linked[to]) { linked[to] = 1; queue.push(to); }
  }
  const sees = (a: Pt, b: Pt) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 50);
    for (let i = 1; i < n; i++) if (!free([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])) return false;
    return true;
  };
  return {
    /** The closest place to stand, in the same room if there is one. */
    stand(p: Pt): Pt {
      const room = roomAt(p);
      let c = room ? nearest(p, room, linked) : -1;
      if (c < 0) c = nearest(p, null, linked);
      return c < 0 ? p : mid(c);
    },
    path(a: Pt, b: Pt): Pt[] {
      const from = nearest(a, null, linked), to = nearest(b, null, linked);
      if (from < 0 || to < 0 || from === to) return [a, b];
      const cost = new Float64Array(ok.length).fill(Infinity), back = new Int32Array(ok.length).fill(-1), done = new Uint8Array(ok.length);
      const goal = mid(to), left = (c: number) => { const q = mid(c); return Math.hypot(q[0] - goal[0], q[1] - goal[1]) / CELL; };
      // Squares to look at next, by whole steps of distance so far plus what's left at best.
      const next: number[][] = [];
      const push = (c: number) => { (next[Math.floor(cost[c] + left(c))] ??= []).push(c); };
      cost[from] = 0; push(from);
      search: for (let k = 0; k < next.length; k++) {
        for (const c of next[k] ?? []) {
          if (done[c]) continue;
          done[c] = 1;
          if (c === to) break search;
          for (const [dx, dy] of near) {
            const n = step(c, dx, dy), d = cost[c] + (dx && dy ? Math.SQRT2 : 1);
            if (n >= 0 && d < cost[n]) { cost[n] = d; back[n] = c; push(n); }
          }
        }
      }
      const cells: Pt[] = [];
      for (let c = to; c >= 0; c = back[c]) cells.unshift(mid(c));
      // Straightened: on to the furthest point in plain sight each time.
      const out: Pt[] = [cells[0]];
      for (let i = 0; i < cells.length - 1;) {
        let j = cells.length - 1;
        while (j > i + 1 && !sees(cells[i], cells[j])) j--;
        out.push(cells[(i = j)]);
      }
      return out;
    },
  };
}

// ── Who is where when ───────────────────────────────────────────────────────

export type Stop = { /** Maintenance (src/howto.ts): what the hands do there, and whether they just shift over instead of getting up and walking. */ job?: Job; slide?: boolean; act: Activity; at: number; piece?: Piece; stand: Pt; hips: Pt; yaw: number; path: Pt[]; long: number; /** Setting off, sat up or stood; off walking; there; and settled. */ go: number; walk: number; there: number; settled: number };
export type Plan = { people: { name: string; stops: Stop[] }[]; from: number; to: number; doors: string[]; moving: [number, number][]; clashes: string[]; /** Waits play at their real length. */ real?: boolean };

export const PACE = 1100; // walking, mm a second
export const SETTLE = 1.3 / 60; // sitting down or getting up, minutes
export const MIN = 1 / 60;

export const turned = (p: Piece, [x, y]: Pt): Pt => {
  const r = (p.rot * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return [x * c - y * s, x * s + y * c];
};
/** A replaced piece as the one it stands in for was drawn, which the spots go by; a bed of ours has its head on +x. */
export const asDrawn = (p: Piece, at: Activity["at"]): Piece => {
  const turn = p.turn ?? (p.key.startsWith("m:") || !at?.includes(":bed" as never) ? 0 : 90);
  return turn ? { ...p, rot: (p.rot - turn + 360) % 360, ...(turn % 180 ? { w: p.d, d: p.w } : {}) } : p;
};
export const lengthOf = (path: Pt[]) => path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
export const ownDoors = (p?: Piece) => [...new Set((p?.parts ?? []).flatMap((q) => (q.door ? [q.door.shared ?? `${p!.key}/${q.door.id}`] : [])))];

export function planRoutine(routine: Routine, pieces: Piece[], yardOpen: boolean): Plan {
  const floor = floorPlan(pieces, yardOpen);
  const door = openingsFor(yardOpen).find((o) => o.kind === "door" && leadsOut(o));
  const people = routine.people.map(({ name, steps }, who) => {
    const stops: Stop[] = [];
    for (const s of steps) {
      const act = activity(s.act)!;
      const ends = (Array.isArray(act.at?.[0]) ? act.at![who] : act.at ?? []) as string[];
      const piece = ends.map((e) => pieces.find((p) => p.key.endsWith(e))).find(Boolean) ?? (act.find && pieces.find((p) => act.find!.test(p.label)));
      let to: Pt, hips: Pt, face: Pt;
      if (act.out && door) {
        to = [(door.x0 + door.x1) / 2, door.y0 - 350]; hips = to; face = [0, 1];
      } else if (piece) {
        const as = asDrawn(piece, act.at), spot = act.spot(as, who), here = (q: Pt): Pt => { const [x, y] = turned(as, q); return [piece.x + x, piece.y + y]; };
        to = here(spot.stand); hips = here(spot.hips ?? spot.stand); face = turned(as, spot.face);
      } else continue; // its furniture is hidden or gone
      const stand = floor.stand(to), last = stops.at(-1);
      const settles = !!act.spot && !!piece && !!act.spot(piece, who).hips;
      if (!settles) hips = stand;
      // From where they ended up, towards what they came for.
      const yaw = Math.atan2(face[0], -face[1]);
      const path = last ? (Math.hypot(last.stand[0] - stand[0], last.stand[1] - stand[1]) < 1 ? [stand] : floor.path(last.stand, stand)) : [stand];
      const long = lengthOf(path), go = last ? Math.max(s.at, last.settled) : s.at, walk = last ? go + SETTLE : go, there = walk + (long / PACE) * MIN;
      stops.push({ act, at: s.at, piece, stand, hips, yaw, path, long, go, walk, there, settled: last ? there + SETTLE : there });
    }
    return { name, stops };
  });
  const all = people.flatMap((p) => p.stops), times = all.flatMap((s) => [s.at, s.settled]);
  const moving: [number, number][] = [];
  for (const s of all.filter((q) => q.settled > q.go).sort((a, b) => a.go - b.go)) {
    const last = moving.at(-1);
    if (last && s.go <= last[1]) last[1] = Math.max(last[1], s.settled); else moving.push([s.go, s.settled]);
  }
  const clashes: string[] = [];
  people[0]?.stops.forEach((a, i) => people[1]?.stops.forEach((b, j) => {
    if (!a.act.single || !a.piece || a.piece !== b.piece) return;
    const from = Math.max(a.there, b.there), to = Math.min(people[0].stops[i + 1]?.go ?? Infinity, people[1].stops[j + 1]?.go ?? Infinity);
    if (to > from) clashes.push(`${clockOf(from)}: both need the ${a.piece.label.toLowerCase()}`);
  }));
  return {
    people, moving, clashes, from: times.length ? Math.min(...times) : 0, to: times.length ? Math.max(...times) + 1 : 1,
    doors: [...new Set(all.flatMap((s) => [...(s.act.doors ?? []), ...(s.act.own ? ownDoors(s.piece) : [])]))],
  };
}
const clockOf = (min: number) => `${(Math.floor(min / 60) + 11) % 12 + 1}:${String(Math.floor(min) % 60).padStart(2, "0")}`;

/** The clock `secs` later while playing: walks at an easy pace, long waits skipped through in a few seconds. */
export function playOn(plan: Plan, t: number, secs: number) {
  for (let i = 0; i < 20 && secs > 0 && t < plan.to; i++) {
    const now = plan.moving.find(([a, b]) => t >= a && t < b);
    const from = now?.[0] ?? Math.max(plan.from, ...plan.moving.filter((m) => m[1] <= t).map((m) => m[1]));
    const end = now?.[1] ?? Math.min(plan.to, ...plan.moving.filter((m) => m[0] > t).map((m) => m[0]));
    const rate = now ? 2 * MIN : plan.real ? MIN : (end - from) / Math.max(1.2, Math.min(3.5, (end - from) * 0.3));
    const need = (end - t) / rate;
    if (need > secs) return t + rate * secs;
    secs -= need; t = end;
  }
  return Math.min(t, plan.to);
}

export type Person = { x: number; y: number; yaw: number; /** How far into the pose (0 = standing or walking). */ k: number; /** How far they've walked, mm; null when not walking. */ walked: number | null; act: Activity; pose: Pose; seat?: number; walkingTo: boolean; dressed: boolean; out: boolean; /** The clear floor by where they are. */ stand: Pt; job?: Job };

const turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);
function along(path: Pt[], far: number): Pt {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (far <= d) return d ? [a[0] + ((b[0] - a[0]) * far) / d, a[1] + ((b[1] - a[1]) * far) / d] : a;
    far -= d;
  }
  return path[path.length - 1];
}
/** Which way they're heading, looking a little ahead so they turn into corners. */
function heading(s: Stop, far: number) {
  const a = along(s.path, Math.max(0, Math.min(s.long - 300, far - 100))), b = along(s.path, Math.min(s.long, far + 200));
  return s.long < 50 ? s.yaw : Math.atan2(b[0] - a[0], -(b[1] - a[1]));
}

/** Where someone is and what they're doing at a time; null if they have nothing to do. */
export function personAt(plan: Plan, who: number, t: number): Person | null {
  const { stops } = plan.people[who];
  if (!stops.length) return null;
  const i = Math.max(0, stops.filter((q) => q.go <= t).length - 1), s = stops[i], was = stops[i - 1];
  const dressed = stops.slice(0, i + 1).some((q) => q.act.dressed && t >= q.settled), base = { act: s.act, pose: s.act.pose, seat: s.act.seat, dressed, out: false, stand: s.stand };
  if (was && s.slide) {
    const k = smooth(Math.min(1, (t - s.go) / SETTLE));
    return { ...base, job: s.job, x: was.hips[0] + (s.hips[0] - was.hips[0]) * k, y: was.hips[1] + (s.hips[1] - was.hips[1]) * k, yaw: turnTo(was.yaw, s.yaw, k), k: 1, walked: null, walkingTo: false };
  }
  if (was && t < s.walk) {
    const k = smooth((s.walk - t) / SETTLE);
    return { ...base, job: was.job, stand: was.stand, act: s.act, pose: was.act.pose, seat: was.act.seat, x: was.stand[0] + (was.hips[0] - was.stand[0]) * k, y: was.stand[1] + (was.hips[1] - was.stand[1]) * k, yaw: turnTo(heading(s, 0), was.yaw, k), k, walked: null, walkingTo: true };
  }
  if (was && t < s.there) {
    const far = ((t - s.walk) / MIN) * PACE, [x, y] = along(s.path, far);
    return { ...base, stand: [x, y], x, y, yaw: heading(s, far), k: 0, walked: far, walkingTo: true };
  }
  const k = was ? smooth(Math.min(1, (t - s.there) / SETTLE)) : 1;
  return { ...base, job: s.job, x: s.stand[0] + (s.hips[0] - s.stand[0]) * k, y: s.stand[1] + (s.hips[1] - s.stand[1]) * k, yaw: was ? turnTo(heading(s, s.long), s.yaw, k) : s.yaw, k, walked: null, walkingTo: false, out: !!s.act.out && t > s.settled + SETTLE };
}

/** The doors turned from how they're drawn at a time. */
export function doorsAt(plan: Plan, t: number): Set<string> {
  const on = new Set<string>();
  for (const { stops } of plan.people) stops.forEach((s, i) => {
    const during = t >= s.there && t < (stops[i + 1]?.go ?? s.settled + 6 * MIN);
    if (during) for (const d of s.act.doors ?? []) on.add(d);
    if (s.act.own && (s.act.own === "during" ? during : t < s.settled)) for (const d of ownDoors(s.piece)) on.add(d);
  });
  return on;
}
