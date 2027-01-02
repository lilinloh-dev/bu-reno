import * as THREE from "three";
import type { Part, Piece } from "./furniture3d";
import { FLAT, openingsFor, type Pt } from "./model3d";
import { inside } from "./walk3d";

/**
 * The Doors layer of the 3D view: the floor each door and drawer needs to open (the arcs on a plan), and which ones hit
 * something on the way: a wall, a piece, or another door. Plan units (mm).
 *
 * Every door is turned through its swing in steps, as the view itself turns it (turnDoor in Room3D), and its boxes are
 * checked against everything else's at the same height.
 */

type Hinge = NonNullable<Part["door"]>;
type Box = Pick<Part, "x0" | "x1" | "y0" | "y1" | "z0" | "z1">;
/** An upright block: its outline on the plan (convex) from z0 to z1. */
type Solid = { pts: Pt[]; z0: number; z1: number };
type Extent = { x0: number; y0: number; x1: number; y1: number; z0: number; z1: number };

export type DoorWay = {
  /** The same id the view opens it by. */ id: string;
  label: string; room: string; drawer: boolean;
  /** Drawn open, so "open" for the view means shut (the inside doors). */ drawnOpen: boolean;
  /** The area it passes over, for each leaf, and the height to mark it at. */ marks: { pts: Pt[]; z: number }[];
  /** Full travel: degrees, or mm for a drawer. */ travel: number;
  steps: Solid[][]; extent: Extent;
};
/** `stop`: it can't open fully, whatever the others do. `both`: an open one is in another's way. `cross`: they only meet while both are moving. */
export type Clash = { key: string; kind: "stop" | "both" | "cross"; ids: string[]; rooms: string[]; title: string; text: string };

const STEPS = 15;
const TOUCH = 6; // overlaps smaller than this are only touching, mm
const SQUARE = 90; // cabinet hinges open a little further, but back-to-back doors are only checked up to square, degrees
const FLOOR_MARK = 400; // doors starting lower than this are marked on the floor, higher ones at their own bottom edge, mm
const ON_FLOOR = 20; // just over the pebbles and rugs, mm

const extentOf = (list: Solid[]): Extent => {
  const e = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const s of list) {
    for (const [x, y] of s.pts) { e.x0 = Math.min(e.x0, x); e.x1 = Math.max(e.x1, x); e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y); }
    e.z0 = Math.min(e.z0, s.z0); e.z1 = Math.max(e.z1, s.z1);
  }
  return e;
};
const near = (a: Extent, b: Extent) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0 && a.z0 < b.z1 && a.z1 > b.z0;

/** Whether two blocks overlap by more than a touch (separating axes: both outlines are convex). */
function overlaps(a: Solid, b: Solid) {
  if (Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) <= TOUCH) return false;
  for (const { pts } of [a, b]) for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], [x2, y2] = pts[(i + 1) % pts.length], long = Math.hypot(x2 - x, y2 - y);
    if (long < 0.01) continue;
    const nx = (y2 - y) / long, ny = (x - x2) / long;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [px, py] of a.pts) { const d = px * nx + py * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const [px, py] of b.pts) { const d = px * nx + py * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (Math.min(a1, b1) - Math.max(a0, b0) <= TOUCH) return false;
  }
  return true;
}
const meet = (a: Solid[], b: Solid[]) => a.some((p) => b.some((q) => overlaps(p, q)));

const turned = ([x, y]: Pt, deg: number, [cx, cy]: Pt = [0, 0]): Pt => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy;
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
};
const onPlan = (p: Piece) => (q: Pt): Pt => { const [x, y] = turned(q, p.rot); return [p.x + x, p.y + y]; };
const corners = (b: Omit<Box, "z0" | "z1">): Pt[] => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];

/** A point on a door once it's `k` of the way from how it's drawn (0–1), in its piece's own mm. */
function carried(q: Pt, h: Hinge, k: number): Pt {
  if (h.slide) return [q[0] + h.slide[0] * k, q[1] + h.slide[1] * k];
  const [x, y] = turned(q, h.swing * k, [h.x, h.y]);
  if (!h.on) return [x, y];
  const at = turned([h.x, h.y], h.on.swing * k, [h.on.x, h.on.y]); // its hinge rides on the other panel
  return [x + at[0] - h.x, y + at[1] - h.y];
}
/** A box of a door, `k` of the way. */
function moved(b: Box, h: Hinge, k: number, place: (q: Pt) => Pt): Solid[] {
  if (h.tip === undefined) return [{ pts: corners(b).map((q) => place(carried(q, h, k))), z0: b.z0, z1: b.z1 }];
  // Drops forward about its bottom edge: in slices, to follow the slope. Turned on its side if that edge runs along plan y.
  if (h.tipY) { const flip = ([x, y]: Pt): Pt => [y, x]; return moved({ ...b, x0: b.y0, x1: b.y1, y0: b.x0, y1: b.x1 }, { ...h, tipY: undefined, x: h.y, y: h.x, swing: -h.swing }, k, (q) => place(flip(q))); }
  const a = (h.swing * k * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), n = 5, out: Solid[] = [];
  for (let i = 0; i < n; i++) {
    const z0 = b.z0 + ((b.z1 - b.z0) * i) / n - h.tip, z1 = b.z0 + ((b.z1 - b.z0) * (i + 1)) / n - h.tip;
    const at = [[b.y0, z0], [b.y1, z0], [b.y1, z1], [b.y0, z1]].map(([y, z]) => [h.y + (y - h.y) * c + z * s, h.tip! + z * c - (y - h.y) * s]);
    const ys = at.map((q) => q[0]), zs = at.map((q) => q[1]);
    out.push({ pts: corners({ x0: b.x0, x1: b.x1, y0: Math.min(...ys), y1: Math.max(...ys) }).map(place), z0: Math.min(...zs), z1: Math.max(...zs) });
  }
  return out;
}

const around = (list: Box[]): Box => ({
  x0: Math.min(...list.map((b) => b.x0)), x1: Math.max(...list.map((b) => b.x1)), y0: Math.min(...list.map((b) => b.y0)),
  y1: Math.max(...list.map((b) => b.y1)), z0: Math.min(...list.map((b) => b.z0)), z1: Math.max(...list.map((b) => b.z1)),
});
/** A door as few boxes: the leaf itself (with its bins or trays), and what sticks out of it (a handle). */
function boxesOf(parts: Part[]): Box[] {
  const all = around(parts), long = Math.max(all.x1 - all.x0, all.y1 - all.y0);
  // A bar handle is long too, but only 15 or so thick both ways: counted in, it would make the whole leaf as thick as it stands proud.
  const bar = (b: Box) => [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0].sort((p, q) => p - q)[1] < 30;
  const main = around(parts.filter((b) => !bar(b) && Math.max(b.x1 - b.x0, b.y1 - b.y0) >= long * 0.5));
  const out = parts.filter((b) => b.x0 < main.x0 - 1 || b.x1 > main.x1 + 1 || b.y0 < main.y0 - 1 || b.y1 > main.y1 + 1 || b.z0 < main.z0 - 1 || b.z1 > main.z1 + 1);
  return [main, ...out];
}

/** The area a leaf passes over, in its piece's own mm. */
function sweep(b: Box, h: Hinge): Pt[] {
  if (h.slide) {
    // In front of the drawer: from its front, as far as it slides.
    const [dx, dy] = h.slide;
    return corners(dx ? { ...b, x0: dx > 0 ? b.x1 : b.x0 + dx, x1: dx > 0 ? b.x1 + dx : b.x0 } : { ...b, y0: dy > 0 ? b.y1 : b.y0 + dy, y1: dy > 0 ? b.y1 + dy : b.y0 });
  }
  if (h.tip !== undefined) {
    const reach = Math.sin((h.swing * Math.PI) / 180) * (b.z1 - h.tip);
    if (h.tipY) return corners({ ...b, x0: Math.min(h.x, h.x - reach), x1: Math.max(h.x, h.x - reach) });
    return corners({ ...b, y0: Math.min(h.y, h.y + reach), y1: Math.max(h.y, h.y + reach) });
  }
  if (h.on) return corners(b); // the folding door's second panel, where it stands folded
  const tip = corners(b).sort((p, q) => Math.hypot(q[0] - h.x, q[1] - h.y) - Math.hypot(p[0] - h.x, p[1] - h.y))[0];
  return [[h.x, h.y], ...Array.from({ length: 25 }, (_, i) => turned(tip, (h.swing * i) / 24, [h.x, h.y]))];
}

const opens = (b: Part) => b.door && !b.door.draw;
/** Every door, drawer and pull-out on these pieces (not curtains or toilet lids). */
export function doorsOf(pieces: Piece[]): DoorWay[] {
  const leaves = new Map<string, { piece: Piece; hinge: Hinge; boxes: Box[] }[]>();
  for (const p of pieces) {
    if (p.cad) continue; // its own model file doesn't open
    const mine = new Map<string, Part[]>();
    for (const b of p.parts) if (opens(b)) mine.set(b.door!.id, [...(mine.get(b.door!.id) ?? []), b]);
    for (const [name, parts] of mine) {
      const all = around(parts);
      if (all.z1 - all.z0 < 60) continue; // a lid, lying flat
      const hinge = parts[0].door!, id = hinge.shared ?? `${p.key}/${name}`;
      leaves.set(id, [...(leaves.get(id) ?? []), { piece: p, hinge, boxes: boxesOf(parts) }]);
    }
  }
  return [...leaves].map(([id, list]) => {
    // Linked doors go by the actual door's name.
    const main = list.find((l) => l.piece.cat === "Doors & screens") ?? list[0], { hinge } = main, drawnOpen = !!hinge.drawnOpen;
    const most = hinge.slide || hinge.tip !== undefined ? 1 : Math.min(1, SQUARE / Math.abs(hinge.swing || SQUARE));
    const steps = Array.from({ length: STEPS + 1 }, (_, i) => { const u = (i / STEPS) * most; return list.flatMap((l) => l.boxes.flatMap((b) => moved(b, l.hinge, drawnOpen ? 1 - u : u, onPlan(l.piece)))); });
    return {
      id, label: hinge.name ?? main.piece.label, room: main.piece.room, drawer: !!hinge.slide, drawnOpen, steps, extent: extentOf(steps.flat()),
      travel: hinge.slide ? Math.hypot(...hinge.slide) : Math.abs(hinge.swing) * most,
      marks: list.map((l) => ({ pts: sweep(l.boxes[0], l.hinge).map(onPlan(l.piece)), z: l.boxes[0].z0 < FLOOR_MARK ? ON_FLOOR : l.boxes[0].z0 })),
    };
  });
}

/** What stands still: every part that isn't on a door, as an upright block. */
function still(pieces: Piece[]) {
  return pieces.filter((p) => p.cat !== "Curtains & rugs").flatMap((p) => p.parts.filter((b) => !b.door && b.shape !== "pebbles").map((b) => {
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const pts: Pt[] = b.shape === "prismZ" && b.outline ? hull(b.outline)
      : b.shape === "cylZ" ? Array.from({ length: 16 }, (_, i): Pt => [cx + ((b.x1 - b.x0) / 2) * Math.cos((i * Math.PI) / 8), cy + ((b.y1 - b.y0) / 2) * Math.sin((i * Math.PI) / 8)]) : corners(b);
    const solid = { pts: pts.map(onPlan(p)), z0: b.z0, z1: b.z1 };
    return { piece: p, solid, extent: extentOf([solid]) };
  }));
}
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = (list: Pt[]) => { const out: Pt[] = []; for (const q of list) { while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop(); out.push(q); } return out.slice(0, -1); };
  return [...half(p), ...half(p.reverse())];
}

/** Whether a block reaches into a wall: points along its edges, a touch inside them. */
function inWall(s: Solid, openings: ReturnType<typeof openingsFor>) {
  const cx = s.pts.reduce((t, p) => t + p[0], 0) / s.pts.length, cy = s.pts.reduce((t, p) => t + p[1], 0) / s.pts.length;
  const pts = s.pts.map(([x, y]): Pt => { const d = Math.hypot(x - cx, y - cy) || 1, k = Math.max(0, 1 - (TOUCH * 2) / d); return [cx + (x - cx) * k, cy + (y - cy) * k]; });
  return pts.some(([x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length], n = Math.ceil(Math.hypot(x2 - x, y2 - y) / 40) || 1;
    return Array.from({ length: n }, (_, j): Pt => [x + ((x2 - x) * j) / n, y + ((y2 - y) * j) / n]).some((q) =>
      inside(q, FLAT.outer) && !FLAT.holes.some((h) => inside(q, h))
      && !openings.some((o) => q[0] >= o.x0 - 1 && q[0] <= o.x1 + 1 && q[1] >= o.y0 - 1 && q[1] <= o.y1 + 1 && s.z0 >= o.bottom - TOUCH && s.z1 <= o.top + TOUCH));
  });
}

/** Everything that gets in the way, the worst first, with the same pair of pieces told once. */
export function clashesOf(doors: DoorWay[], pieces: Piece[], yardOpen: boolean): Clash[] {
  const found = new Map<string, Clash>(), solids = still(pieces), openings = openingsFor(yardOpen), keyOf = new Map(pieces.map((p) => [p.key, p]));
  const add = (kind: Clash["kind"], who: DoorWay[], title: string, text: string) => {
    const key = `${kind}|${title}`, was = found.get(key);
    if (!was) found.set(key, { key, kind, ids: who.map((d) => d.id), rooms: [...new Set(who.map((d) => d.room))], title, text });
    else for (const d of who) if (!was.ids.includes(d.id)) was.ids.push(d.id);
  };
  const stops = (d: DoorWay, step: number, what: string, others: DoorWay[] = []) => {
    const got = (d.travel * (step - 1)) / STEPS;
    add("stop", [d, ...others], `${d.label} hits ${what}`, got < d.travel * 0.05 ? "It can hardly open at all." : d.drawer ? `Slides out only about ${Math.round(got / 10)} of ${Math.round(d.travel / 10)} cm.` : `Opens only to about ${Math.round(got / 5) * 5}°.`);
  };
  /** The first step at which a door meets something it was clear of when shut. */
  const first = (d: DoorWay, hit: (s: Solid[]) => boolean) => (hit(d.steps[0]) ? 0 : Math.max(0, d.steps.findIndex(hit)));
  for (const d of doors) {
    const wall = first(d, (s) => s.some((b) => inWall(b, openings)));
    if (wall) stops(d, wall, "the wall");
    const own = new Set([...keyOf.values()].filter((p) => p.parts.some((b) => b.door && (b.door.shared ?? `${p.key}/${b.door.id}`) === d.id)).map((p) => p.key));
    const hits = new Map<string, { step: number; label: string }>();
    for (const o of solids) {
      if (own.has(o.piece.key) || !near(d.extent, o.extent)) continue;
      const step = first(d, (s) => s.some((b) => overlaps(b, o.solid))), was = hits.get(o.piece.key);
      if (step && (!was || step < was.step)) hits.set(o.piece.key, { step, label: o.piece.label });
    }
    for (const h of hits.values()) stops(d, h.step, h.label);
  }
  doors.forEach((a, i) => doors.slice(i + 1).forEach((b) => {
    if (!near(a.extent, b.extent) || meet(a.steps[0], b.steps[0])) return;
    const shutB = first(a, (s) => meet(s, b.steps[0])), shutA = first(b, (s) => meet(s, a.steps[0]));
    if (shutB) stops(a, shutB, b.label, [b]);
    if (shutA) stops(b, shutA, a.label, [a]);
    if (shutA || shutB) return;
    const aHeld = a.steps.some((s) => meet(s, b.steps[STEPS])), bHeld = b.steps.some((s) => meet(s, a.steps[STEPS]));
    const [p, q] = [a, b].sort((x, y) => x.label.localeCompare(y.label)), title = p.label === q.label ? `${p.label}: two of its own` : `${p.label} + ${q.label}`;
    if (meet(a.steps[STEPS], b.steps[STEPS]) || (aHeld && bHeld)) add("both", [a, b], title, "Only one can be open at a time.");
    else if (aHeld || bHeld) add("both", [a, b], title, `${(aHeld ? a : b).label} can't swing while ${a.label === b.label ? "the other" : (aHeld ? b : a).label} is open.`);
    else if (a.steps.some((s) => b.steps.some((t) => meet(s, t)))) add("cross", [a, b], title, "Fine once open; they bump only if both move at once.");
  }));
  const order = { stop: 0, both: 1, cross: 2 };
  return [...found.values()].sort((a, b) => order[a.kind] - order[b.kind]);
}

export type Tone = "clear" | "cross" | "hit";
/** Blue and red, told apart without seeing red from green. */
export const TONES: Record<Tone, string> = { clear: "#1f7fe0", cross: "#f29900", hit: "#e0261b" };
export const toneOf = (kind: Clash["kind"]): Tone => (kind === "cross" ? "cross" : "hit");
/** The worst each door gets into. */
export function tonesOf(clashes: Clash[]): Map<string, Tone> {
  const out = new Map<string, Tone>();
  for (const c of clashes) for (const id of c.ids) if (out.get(id) !== "hit") out.set(id, toneOf(c.kind));
  return out;
}

const WIDE = 0.028; // a line's width, m
/** Draws the area each door needs: a tinted patch with a line round it. Drawers over each other share one. */
export function drawMarks(into: THREE.Object3D, doors: DoorWay[], tones: Map<string, Tone>, P: (x: number, y: number) => THREE.Vector3) {
  const same = new Map<string, { pts: Pt[]; z: number; tone: Tone }>(), rank = { clear: 0, cross: 1, hit: 2 };
  for (const d of doors) for (const { pts, z } of d.marks) {
    const e = extentOf([{ pts, z0: 0, z1: 0 }]), key = [e.x0, e.x1, e.y0, e.y1].map((v) => Math.round(v / 10)).join(), tone = tones.get(d.id) ?? "clear", was = same.get(key);
    same.set(key, { pts, z: Math.min(z, was?.z ?? z), tone: was && rank[was.tone] > rank[tone] ? was.tone : tone });
  }
  for (const { pts, z, tone } of same.values()) {
    const at = pts.map(([x, y]) => P(x, y)), y = z / 1000 + 0.001 * rank[tone], fill: number[] = [], line: number[] = [];
    const put = (to: number[], ...v: THREE.Vector3[]) => { for (const p of v) to.push(p.x, y, p.z); };
    for (let i = 1; i < at.length - 1; i++) put(fill, at[0], at[i], at[i + 1]);
    at.forEach((a, i) => {
      const b = at[(i + 1) % at.length], way = b.clone().sub(a);
      if (way.length() < 0.001) return;
      way.setLength(WIDE / 2);
      const n = new THREE.Vector3(-way.z, 0, way.x), p = a.clone().sub(way), q = b.clone().add(way);
      put(line, p.clone().add(n), p.clone().sub(n), q.clone().sub(n), p.clone().add(n), q.clone().sub(n), q.clone().add(n));
    });
    [[fill, 0.2, 0], [line, 1, 1]].forEach(([v, opacity, lift]) => {
      const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v as number[], 3));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: TONES[tone], transparent: true, opacity: opacity as number, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
      mesh.position.y = (lift as number) * 0.001;
      mesh.renderOrder = 5 + rank[tone] * 2 + (lift as number);
      mesh.raycast = () => {}; mesh.userData.edges = []; mesh.userData.z = z;
      into.add(mesh);
    });
  }
}

/** Colours the doors that hit something; with no tones, puts every door back as it was. */
export function tintDoors(root: THREE.Object3D, tones: Map<string, Tone>) {
  root.traverse((g) => {
    if (!g.userData.door) return;
    const tone = tones.get(g.userData.door);
    for (const o of g.children) {
      const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!mat?.isMeshStandardMaterial) continue;
      const was = (mat.userData.plain ??= { hex: mat.emissive.getHex(), glow: mat.emissiveIntensity, map: mat.emissiveMap });
      const map = tone ? null : was.map;
      if (mat.emissiveMap !== map) { mat.emissiveMap = map; mat.needsUpdate = true; }
      if (tone) mat.emissive.set(TONES[tone]); else mat.emissive.setHex(was.hex);
      mat.emissiveIntensity = tone ? 0.5 : was.glow;
    }
  });
}
