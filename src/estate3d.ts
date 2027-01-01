import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CORRIDOR, SIDES } from "./corridor";
import { FLAT, type Pt } from "./model3d";
import { inside } from "./walk3d";
import { label } from "./mesh3d";
import type { SunWindow } from "./sun3d";
import estate from "./data/estate.json";

/**
 * The estate outside the windows: Parc Meadow's blocks, carparks, linkways, porches, roads and trees, and the
 * nearest blocks beyond it.
 *
 * Positions are in src/data/estate.json, in decimetres from the flat's own plan origin: along plan x (which is
 * north) then plan y (east), so everything sits where it does around our stack. Block outlines are traced from
 * OneMap, except our own block between the corner and the lifts, which is from its floor plan; storeys, linkways, porches, play areas and the trees along the edges are from the site plan in HDB's
 * sales brochure (May 2023). Heights in metres are worked out from the storeys (≈), other trees are only for looks,
 * and blocks outside the precinct are all drawn 14 storeys high (a guess).
 */

const STOREY = 2.8, FIRST = 3.6; // floor to floor, and the first storey (void deck), m (≈)
const TOP = 13; // storeys in our block
const EYE = 1.6;
const GLOW = 0.22; // light bounced onto the façades in shade by day

/** The storey in a unit number ("#05-123" → 5), if it's one our block has. */
export function storeyOf(unit?: string) {
  const n = parseInt(unit?.match(/#\s*(\d+)/)?.[1] ?? "", 10);
  return n >= 2 && n <= TOP ? n : null;
}
/** How high a storey's floor is above the ground, m (≈). */
export const floorHeight = (storey: number) => FIRST + (storey - 2) * STOREY;
const heightOf = (storeys: number) => (storeys < 2 ? 4.5 : FIRST + (storeys - 1) * STOREY);

const pairs = (flat: number[]): Pt[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] / 10, flat[i * 2 + 1] / 10]);
type Building = { name: string; storeys: number; kind: string; poly: Pt[] };
const BUILDINGS: Building[] = estate.buildings.map((b) => ({ name: b.n, storeys: b.s, kind: b.k, poly: pairs(b.p) }));

/** What's straight out of a window at eye level: the first block that way and how far, or null for open sky. */
export function facing({ o, out }: SunWindow, storey: number): { name: string; metres: number } | null {
  const x = (o.x0 + o.x1) / 2000, y = (o.y0 + o.y1) / 2000, eye = floorHeight(storey) + EYE;
  const tall = BUILDINGS.filter((b) => heightOf(b.storeys) > eye);
  for (let d = 1; d < 400; d += 0.5) {
    const hit = tall.find((b) => inside([x + out[0] * d, y + out[1] * d], b.poly));
    if (hit) return { name: hit.name, metres: Math.round(d) };
  }
  return null;
}

function texture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** One storey, four bays of 3.2 m: a wide window, a ledge, a pair of windows and plain wall, as in HDB's pictures. */
const facade = (fin?: string) => texture(512, 112, (g) => {
  g.fillStyle = "#f6f4ef"; g.fillRect(0, 0, 512, 112);
  const pane = (x: number, y: number, w: number, h: number, cols: number) => {
    g.fillStyle = "#c9c5bd"; g.fillRect(x - 4, y + h, w + 8, 6);
    const glass = g.createLinearGradient(0, y, 0, y + h);
    glass.addColorStop(0, "#5c707c"); glass.addColorStop(1, "#8fa3ad");
    g.fillStyle = glass; g.fillRect(x, y, w, h);
    g.strokeStyle = "#3f4649"; g.lineWidth = 3; g.strokeRect(x, y, w, h);
    for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(x + (w * i) / cols, y); g.lineTo(x + (w * i) / cols, y + h); g.stroke(); }
    g.beginPath(); g.moveTo(x, y + h * 0.72); g.lineTo(x + w, y + h * 0.72); g.stroke();
  };
  pane(22, 16, 84, 68, 3);
  pane(150, 16, 84, 68, 3);
  pane(290, 16, 60, 68, 2);
  g.fillStyle = "#b9b4aa"; g.fillRect(396, 0, 10, 112); g.fillRect(500, 0, 10, 112);
  pane(420, 26, 60, 50, 2);
  g.fillStyle = "#d8d3c9"; g.fillRect(0, 106, 512, 6);
  if (fin) { g.fillStyle = fin; for (const x of [0, 122, 250, 366]) g.fillRect(x, 0, 12, 112); }
});
/** The void deck: pillars with shade between them. */
const deck = () => texture(128, 128, (g) => { g.fillStyle = "#77736c"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#dcd7cd"; g.fillRect(0, 0, 26, 128); g.fillRect(0, 0, 128, 22); });
/** A carpark deck: a parapet with planting, and shade above it. */
const parking = () => texture(128, 128, (g) => { g.fillStyle = "#4c4a46"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#e6e0d2"; g.fillRect(0, 74, 128, 54); g.fillRect(0, 0, 8, 128); g.fillStyle = "#7d9a55"; g.fillRect(8, 66, 120, 14); });
/** Sky from straight up (top) to below the horizon, with a few thin clouds. */
const skyTexture = () => texture(1024, 512, (g) => {
  const s = g.createLinearGradient(0, 0, 0, 512);
  s.addColorStop(0, "#5f9bd0"); s.addColorStop(0.36, "#a5cae4"); s.addColorStop(0.5, "#dce8ec"); s.addColorStop(1, "#dce8ec");
  g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 90; i++) {
    const a = (i * 137.5) % 1024, y = 90 + ((i * 53) % 130), w = 30 + ((i * 29) % 70);
    for (const x of [a - 1024, a, a + 1024]) {
      const c = g.createRadialGradient(0, 0, 0, 0, 0, w);
      c.addColorStop(0, "rgba(255,255,255,.22)"); c.addColorStop(1, "rgba(255,255,255,0)");
      g.save(); g.translate(x, y); g.scale(1, 0.28); g.fillStyle = c; g.fillRect(-w, -w, w * 2, w * 2); g.restore();
    }
  }
});

/** Walls round an outline from z0 to z1, their texture repeating every `bay` m along (whole bays only) and `rise` m up. */
function walls(poly: Pt[], z0: number, z1: number, bay: number, rise: number) {
  const pos: number[] = [], uv: number[] = [];
  let area2 = 0;
  poly.forEach(([x, y], i) => { const [a, b] = poly[(i + 1) % poly.length]; area2 += x * b - a * y; });
  const ring = area2 > 0 ? [...poly].reverse() : poly;
  let start = 0;
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length], bays = Math.hypot(bx - ax, by - ay) / bay;
    // Short returns are left as plain wall.
    const u0 = bays < 0.6 ? 3.01 : Math.ceil(start), u1 = bays < 0.6 ? 3.011 : u0 + Math.max(1, Math.round(bays)), v = (z1 - z0) / rise;
    if (bays >= 0.6) start = u1;
    pos.push(ax, z0, ay, bx, z0, by, bx, z1, by, ax, z0, ay, bx, z1, by, ax, z1, ay);
    uv.push(u0, 0, u1, 0, u1, v, u0, 0, u1, v, u0, v);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
/** A flat face (roof, lawn) at height z. */
function slab(poly: Pt[], z: number) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, -y)))).toNonIndexed();
  return g.rotateX(-Math.PI / 2).translate(0, z, 0);
}
/** A strip `w` wide along a line, `t` thick with its top at z (t = 0: flat on the ground). */
function strip(line: Pt[], w: number, z: number, t = 0) {
  return line.slice(1).map((b, i) => {
    const a = line[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]) + w;
    const g = t ? new THREE.BoxGeometry(len, t, w) : new THREE.PlaneGeometry(len, w).rotateX(-Math.PI / 2);
    g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, z - t / 2, (a[1] + b[1]) / 2);
    const flat = g.toNonIndexed();
    g.dispose();
    return flat;
  });
}

/**
 * The estate as seen from a storey, with the flat's plan origin at (0, 0) and its floor at height 0. Leave out our own
 * storey's corridor (`ours` false) when it's drawn to walk through (src/corridor3d.ts).
 */
export function buildEstate(storey: number, ours = true) {
  const g = new THREE.Group(), up = floorHeight(storey), blockNames = new THREE.Group();
  const bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (mat: THREE.Material, ...geo: THREE.BufferGeometry[]) => { bins.set(mat, [...(bins.get(mat) ?? []), ...geo]); };
  const paint = (color: string, more: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...more });
  const skin = (map: THREE.Texture, u = 1) => { map.repeat.set(u, 1); return paint("#fff", { map, emissive: "#fff", emissiveMap: map, emissiveIntensity: GLOW }); };
  // Things lying on the ground are painted in order, without depth, so they don't flicker into each other far away.
  let layer = -20;
  const onGround = (color: string) => { const mat = paint(color, { depthWrite: false }); mat.userData.layer = layer++; return mat; };
  const grass = onGround("#8fae68"), lawn = onGround("#9dbf70"), water = onGround("#7fa9bd"), tar = onGround("#9b9a97"), court = onGround("#c98f62");
  const plain = skin(facade(), 0.25), fins = [skin(facade("#a9bf3f"), 0.25), skin(facade("#d98a45"), 0.25)], voidDeck = skin(deck()), cars = skin(parking());
  const roof = paint("#cfcac0"), garden = paint("#86a95d"), shelter = paint("#7fa386"), concrete = paint("#d9d5cc"), dark = paint("#5a5f63");

  add(grass, new THREE.CircleGeometry(1800, 48).rotateX(-Math.PI / 2).toNonIndexed());
  estate.greens.forEach((p) => add(lawn, slab(pairs(p), 0)));
  add(water, ...strip(pairs(estate.canal), 24, 0));
  estate.roads.forEach(([w, ...line]) => add(tar, ...strip(pairs(line), w / 10, 0)));
  estate.play.forEach((p) => add(court, slab(pairs(p), 0)));

  const flatOutline = FLAT.outer.map(([x, y]): Pt => [x / 1000, y / 1000]);
  /** A block's walls from storey `from` to storey `to` (inclusive), with the coloured fins on its top three. */
  const tower = (poly: Pt[], storeys: number, fin: THREE.Material, from = 1, to = storeys) => {
    if (from === 1) add(voidDeck, walls(poly, 0, FIRST, 4, FIRST));
    const z = (s: number) => (s === 1 ? 0 : floorHeight(s)), split = storeys - 2;
    for (const [a, b, mat] of [[Math.max(2, from), Math.min(to, split - 1), plain], [Math.max(split, from), to, fin]] as const) {
      if (b >= a) add(mat, walls(poly, z(a), z(b + 1), 3.2, STOREY));
    }
  };
  BUILDINGS.forEach((b) => {
    const top = heightOf(b.storeys);
    if (b.kind === "carpark") { add(cars, walls(b.poly, 0, top, 4, top / b.storeys)); add(garden, slab(b.poly, top)); return; }
    if (b.kind === "pavilion") { add(voidDeck, walls(b.poly, 0, top, 5, top)); add(shelter, slab(b.poly, top)); return; }
    // Lift shafts and stairs.
    if (b.kind === "core") { add(concrete, walls(b.poly, 0, top + 3, 4, 4)); add(roof, slab(b.poly, top + 3)); return; }
    tower(b.poly, b.storeys, b.kind === "far" ? plain : fins[/A$|C$/.test(b.name) ? 0 : 1]);
    add(concrete, walls(b.poly, top, top + 1.2, 4, 4));
    add(roof, slab(b.poly, top + 0.6));
  });
  // Our own stack, above and below the flat, and the corridor behind it on every floor.
  if (storey > 1) { tower(flatOutline, TOP, fins[1], 1, storey - 1); add(concrete, slab(flatOutline, up - 0.2)); }
  const above = FLAT.height / 1000 + 0.02;
  if (storey < TOP) { add(concrete, slab(flatOutline, up + above)); tower(flatOutline, TOP, fins[1], storey + 1); }
  for (let s = 2; s <= TOP; s++) {
    if (s === storey && !ours) continue;
    const z = floorHeight(s);
    for (const c of CORRIDOR) {
      const g = new THREE.BoxGeometry((c.x1 - c.x0) / 1000, 0.18, (c.y1 - c.y0) / 1000).translate((c.x0 + c.x1) / 2000, z - 0.11, (c.y0 + c.y1) / 2000);
      add(concrete, g.toNonIndexed());
      g.dispose();
    }
    for (const { a, b, rail } of SIDES) if (rail) add(concrete, ...strip([[a[0] / 1000, a[1] / 1000], [b[0] / 1000, b[1] / 1000]], 0.12, z + 1.1, 1.1));
  }

  estate.links.forEach((l) => add(shelter, ...strip(pairs(l), 3.4, 3.2, 0.3)));
  estate.porches.forEach((p) => { add(shelter, slab(pairs(p), 5)); add(concrete, walls(pairs(p), 4.4, 5, 4, 4)); });
  add(roof, slab(pairs(estate.interchange), 9)); add(concrete, walls(pairs(estate.interchange), 0, 9, 4, 4));
  // Tengah's MRT line, on its viaduct, and JS3 station.
  add(concrete, ...strip(pairs(estate.rail), 9, 12, 1.6));
  add(dark, walls(pairs(estate.station), 6, 17, 4, 4)); add(roof, slab(pairs(estate.station), 20)); add(concrete, walls(pairs(estate.station), 17, 20, 4, 4));

  for (const [mat, geos] of bins) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    geos.forEach((x) => x.dispose());
    if (mat.userData.layer) mesh.renderOrder = mat.userData.layer;
    g.add(mesh);
  }

  const n = estate.trees.length / 3, at = new THREE.Object3D(), tint = new THREE.Color();
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), paint("#fff", { flatShading: true }), n * 3);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1, 5), paint("#7a634c"), n);
  for (let i = 0; i < n; i++) {
    const [x, y, r] = estate.trees.slice(i * 3, i * 3 + 3).map((v) => v / 10), tall = 3 + r * 1.3 + (i % 4) * 0.5;
    at.rotation.set(0, i, 0);
    at.position.set(x, tall / 2, y); at.scale.set(1, tall, 1); at.updateMatrix();
    trunks.setMatrixAt(i, at.matrix);
    for (let k = 0; k < 3; k++) {
      const turn = i * 1.7 + k * 2.1, off = r * 0.42, size = r * (0.78 - k * 0.08);
      at.position.set(x + Math.cos(turn) * off, tall + (k - 0.6) * r * 0.32, y + Math.sin(turn) * off);
      at.scale.set(size, size * 0.72, size); at.updateMatrix();
      crowns.setMatrixAt(i * 3 + k, at.matrix);
      crowns.setColorAt(i * 3 + k, tint.set(["#5d8a3f", "#6f9a48", "#4f7c3c", "#7fa552"][(i * 7 + k) % 4]));
    }
  }
  g.add(trunks, crowns);

  const named = new Set<string>();
  for (const b of BUILDINGS) {
    // One name to a block, on its part nearest us.
    const from = (q: Building) => Math.hypot(...centre(q.poly));
    if (!b.name || b.name === "328B" || named.has(b.name)) continue;
    named.add(b.name);
    const near = BUILDINGS.filter((q) => q.name === b.name).sort((p, q) => from(p) - from(q))[0];
    const tag = label(b.kind === "carpark" ? `Carpark ${b.name}` : b.kind === "pavilion" ? `Pavilion ${b.name}` : `Blk ${b.name}`, 1.9, true);
    const [x, y] = centre(near.poly);
    tag.position.set(x, heightOf(b.storeys) + 5, y);
    blockNames.add(tag);
  }
  const place = (text: string, x: number, y: number, z: number, h: number) => { const t = label(text, h, true); t.position.set(x, z, y); blockNames.add(t); };
  const [sx, sy] = centre(pairs(estate.station));
  place("JS3 MRT", sx, sy, 27, 9);
  place("Future high-rise site", 20, -170, 14, 4);
  place("Common green", 25, -88, 9, 2);
  g.add(blockNames);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1700, 32, 16), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
  sky.renderOrder = -30;
  g.add(sky);
  const haze = new THREE.Fog("#dce8ec", 120, 2600), glowing = [plain, ...fins, voidDeck, cars];
  g.position.y = -up;
  sky.position.y = up;

  // Only to look at: the ruler and taps pass through, and it neither casts nor catches the room's shadows.
  g.traverse((o) => { o.raycast = () => {}; o.userData.edges = []; });
  return {
    group: g,
    names: blockNames,
    haze,
    /** Daylight outside for how high the sun is (its direction's up part), or as usual with `null`. */
    setSky(high: number | null) {
      const day = high === null ? 1 : Math.max(0, Math.min(1, high / 0.12)), low = high === null ? 0 : Math.max(0, 1 - Math.max(0, high) / 0.3);
      sky.material.color.set("#1c2433").lerp(new THREE.Color("#ffffff").lerp(new THREE.Color("#ffc896"), low * 0.8), day);
      haze.color.set("#dce8ec").multiply(sky.material.color);
      for (const mat of glowing) mat.emissiveIntensity = GLOW * day;
    },
  };
}

const centre = (poly: Pt[]): Pt => [(Math.min(...poly.map((p) => p[0])) + Math.max(...poly.map((p) => p[0]))) / 2, (Math.min(...poly.map((p) => p[1])) + Math.max(...poly.map((p) => p[1]))) / 2];
