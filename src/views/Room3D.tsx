import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { m } from "../plan";
import { FLAT, NOTES, openingsFor, ROOMS3D, roomSize, SHOWER_DROP, type Block, type FloorKind, type Opening, type Pt } from "../model3d";
import { isGuest, save, saveHome, uid, useApp } from "../store";
import { clampPlace, footprint, furnitureOf, gaps, keepIn, isConfirmed, itemOf, listName, type Dims, type Part, type Piece } from "../furniture3d";
import { downloadDxf3d, label, partGeometry } from "../mesh3d";
import { CLOTH, skinTexture } from "../skins3d";
import { slabUv, stoneName, stoneOf, stoneTexture, type Stone } from "../stones";
import StoneBar from "./StoneBar";
import HeaterBar from "./HeaterBar";
import CounterBar from "./CounterBar";
import FloorBar from "./FloorBar";
import { floorOf, type Floor } from "../floors";
import ThemeBar from "./ThemeBar";
import { CompareBar, CompareLine } from "./CompareLooks";
import { drawBoth, switches, type Alt, type Pair } from "../compare3d";
import { THEMES, themeOf, type Theme } from "../theme3d";
import { chosen, COUNTER, COUNTER_KINDS, counterKind, type CounterKind } from "../counter3d";
import { HEATER_KEY, heaterColour, type HeaterColour } from "../heater3d";
import { inCorridor, LIFT, LIFT_START } from "../corridor";
import { buildCorridor } from "../corridor3d";
import { airAt, inside, leadsOut, roomAt, walkStep } from "../walk3d";
import { clippedAt, findSnap, joinMeshes, type Snap } from "../snap3d";
import ZoomButtons, { ZOOM_STEP, zoomKey } from "./ZoomButtons";
import MiniMap, { conePath } from "./MiniMap";
import Guide3D, { guideIsNew, type OnMove } from "./Guide3D";
import Tour from "./Tour";
import ViewRender, { nearestShape, RenderNote, type Shot } from "./ViewRender";
import AddFurniture from "./AddFurniture";
import Library from "./Library";
import { addCad } from "../cad3d";
import { inPlaceOf, libKind, LIB_TYPES, replaceType, setOf, shopLink, similarLink, typeOfProduct, type LibItem } from "../library";
import { findSpots, usualRoom } from "../autoplace";
import { guessKind, shapeLook } from "../shapes3d";
import { UpdateLayout, useFirstVersion } from "./LayoutHistory";
import { hasTour } from "../tour";
import { cost, href, PriceText, PRODUCT_STATUS, specLines } from "./Products";
import { CATEGORIES, PLAN_VERSION, type Source } from "../fitout3d";
import { planDxf } from "../dxf";
import { clock, dateOf, dayOf, isLit, litShare, spots, sunAt, sunDir, sunnyHours, sunnyTimes, sunWindows, type SunWindow } from "../sun3d";
import { buildEstate, facing, floorHeight, storeyOf } from "../estate3d";
import { unitOf } from "../place";
import { newYearFilm } from "../newyear3d";
import { accessoriesOn } from "../accessories";
import { mirrors } from "../mirror3d";
import { clashesOf, doorsOf, drawMarks, TONES, tintDoors, toneOf, tonesOf, type Clash, type DoorWay } from "../doors3d";
import { eyesIn, eyesOf, makeFigure } from "../person3d";
import { COLOURS, doorsAt, floorPlan, personAt, planRoutine, playOn, routineOf, type Person, type Plan } from "../routine3d";
import PlayBar from "./PlayBar";
import RoutinePanel from "./RoutinePanel";
import RomPanel from "./RomPanel";
import { readRom, romDay, ROM_SPOTS, type RomSpot } from "../rom3d";
import ChorePanel, { ChoreNow, type Round } from "./ChorePanel";
import { canShow, planChore, roundOf, type Chore } from "../howto";
import { allTasks, isLate } from "../maintenance";
import type { AppState, MaintenanceTask, Place3D, Product } from "../types";

/**
 * The flat in 3D, from src/model3d.ts: one room at a time, or the whole flat.
 * The scene is in metres: plan x → x, plan y → z, height → y. The walls are the flat's outline minus each
 * room's clear floor, cut into blocks on a grid of every measured line, with the doors and windows cut out.
 * In a room, the walls nearest the camera are cut down so you can see in (like a doll's house); standing at
 * eye level shows them all, with the ceiling. The whole flat has low or full-height walls. Walking through
 * is the whole flat at eye level: drag to look, keys or the on-screen stick to move (src/walk3d.ts).
 * From inside, the windows look out on the estate (src/estate3d.ts) from our own storey.
 */

type ViewName = "overview" | "top" | "eye" | "walk";
export const WHOLE_FLAT = "flat";

const STUB = 120; // height of a cut-away wall, mm
const LOW = 1200; // height of the walls in the whole flat's low-wall view, mm
const MARGIN = 400; // how far past a room's edge its walls reach, mm (thicker than any wall)
const EYE = 1.6; // eye level, m
const NEAR = 0.05, FAR = 4000; // how close and far the camera sees, m
const PLAN_CUT = 1400; // the 2D plan leaves out what starts higher than this, mm
const PLAN_FOV = 1.5; // so narrow, from so far up, that the 2D view has no perspective, degrees
const WALK_START = "r_entrance"; // where a walk of the whole flat begins
const FRONT_DOOR = ["m:r_entrance:main-door/main", "m:r_entrance:main-door/side", "m:r_entrance:charcoal-slatted-gate/gate"]; // what opens as you walk through
/** The most pixels drawn for each point on the screen; comes down on a device that can't keep up. */
let sharpness = 2;
const WALK_FOV = { in: 25, start: 70, out: 95 }; // field of view while walking (degrees): zoomed right in, at first, right out
const AT_WINDOW = 250; // how far back from a window you stand to look out of it, mm
const FRAME_WINDOW = "#4a4340", THRESHOLD = "#bdb5a9";

const within = (o: { x0: number; y0: number; x1: number; y1: number }, [x, y]: Pt) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1;

function canvasTexture(wMm: number, hMm: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const s = 0.5, c = document.createElement("canvas");
  c.width = wMm * s; c.height = hMm * s;
  draw(c.getContext("2d")!, s);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1000 / wMm, 1000 / hMm);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

/** Vinyl planks (1216 × 180 mm, the size of HDB's Royal Oak): 2 planks long, 8 rows, joints staggered. */
function plankTexture(f: Floor) {
  return canvasTexture(1216 * 2, 180 * 8, (g, s) => {
    for (let r = 0; r < 8; r++) {
      const off = ((r * 3) % 8) * 152;
      for (let k = -1; k < 3; k++) {
        const x = (off + k * 1216) * s;
        g.fillStyle = shade(f.hex, 0.9 + ((r * 7 + k * 3 + 8) % 5) * 0.035);
        g.fillRect(x, r * 180 * s, 1216 * s, 180 * s);
        g.strokeStyle = f.joint; g.lineWidth = 1.5;
        g.strokeRect(x, r * 180 * s, 1216 * s, 180 * s);
        g.strokeStyle = f.grain; g.lineWidth = 1;
        for (let q = 0; q < 4; q++) {
          const y = (r * 180 + 30 + q * 38 + ((k + r) % 3) * 6) * s;
          g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 400 * s, y - 6, x + 800 * s, y + 6, x + 1216 * s, y); g.stroke();
        }
      }
    }
  });
}

/** Tiles w × h mm, 4 × 4 of them with a little variation, and grout lines. */
function tileTexture(w: number, h: number, color: string, speckle = 0) {
  return canvasTexture(w * 4, h * 4, (g, s) => {
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
      g.fillStyle = shade(color, 0.96 + ((r * 5 + k * 3) % 4) * 0.02);
      g.fillRect(k * w * s, r * h * s, w * s, h * s);
      for (let q = 0; q < speckle; q++) {
        g.fillStyle = `rgba(60,60,60,${0.08 + ((q * 7) % 5) * 0.03})`;
        g.fillRect((k * w + ((q * 97 + r * 31) % w)) * s, (r * h + ((q * 53 + k * 17) % h)) * s, 2, 2);
      }
      g.strokeStyle = "rgba(90,80,70,.45)"; g.lineWidth = 2;
      g.strokeRect(k * w * s, r * h * s, w * s, h * s);
    }
  });
}

/** Floors from the flat's finishes (Home tab facts and sample board). */
function floorMaterials(vinyl: Floor): Record<FloorKind, THREE.MeshStandardMaterial> {
  const make = (map: THREE.Texture, roughness = 0.7) => new THREE.MeshStandardMaterial({ map, roughness, side: THREE.DoubleSide });
  return {
    vinyl: make(plankTexture(vinyl), vinyl.rough),
    kitchen: make(tileTexture(600, 600, "#ece4d4"), 0.5),
    bath: make(tileTexture(600, 300, "#cbcac6", 40), 0.55),
    yard: make(tileTexture(300, 600, "#d8d2c8"), 0.6),
    entrance: make(tileTexture(600, 300, "#8f8a84", 30), 0.6),
  };
}

/**
 * The walls on a grid of every measured line: each grid cell is wall or not, and each height band of it is
 * solid unless a door or window is there. `geometry` merges the cells `pick` chooses into boxes, and `edges`
 * gives the edges of the solid they make (pairs of points), without the seams between those boxes.
 */
function wallGrid(extraX: number[], extraY: number[], openings: Opening[]) {
  const coords = (k: 0 | 1, extra: number[]) => {
    const all = [...FLAT.outer, ...FLAT.holes.flat()].map((p) => p[k]);
    for (const o of openings) all.push(k ? o.y0 : o.x0, k ? o.y1 : o.x1);
    return [...new Set([...all, ...extra])].sort((a, b) => a - b);
  };
  const xs = coords(0, extraX), ys = coords(1, extraY);
  const nx = xs.length - 1, ny = ys.length - 1;
  const centre = (i: number, j: number): Pt => [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
  const wall: boolean[][] = [];
  for (let j = 0; j < ny; j++) {
    wall.push([]);
    for (let i = 0; i < nx; i++) {
      const c = centre(i, j);
      wall[j].push(inside(c, FLAT.outer) && !FLAT.holes.some((h) => inside(c, h)));
    }
  }
  const openAt = (i: number, j: number, z0: number, z1: number) => openings.some((o) => within(o, centre(i, j)) && o.bottom <= z0 && o.top >= z1);

  /** The height bands up to `cut`. */
  const bands = (cut: number) => {
    const zs = [...new Set([0, FLAT.height, ...openings.flatMap((o) => [o.bottom, o.top])])].filter((z) => z < cut).sort((a, b) => a - b);
    zs.push(Math.min(cut, FLAT.height));
    return zs;
  };

  function edges(pick: (i: number, j: number) => boolean, cut: number, toScene: (x: number, y: number) => THREE.Vector3) {
    const zs = bands(cut), nz = zs.length - 1, pts: THREE.Vector3[] = [];
    const solid = (i: number, j: number, b: number) =>
      i >= 0 && j >= 0 && b >= 0 && i < nx && j < ny && b < nz && wall[j][i] && pick(i, j) && !openAt(i, j, zs[b], zs[b + 1]);
    // Of the four cells around a grid line, one, three or two facing corners are solid: an edge, not a flat face.
    const real = (a: boolean, b: boolean, c: boolean, d: boolean) => { const n = +a + +b + +c + +d; return n === 1 || n === 3 || (n === 2 && a === d); };
    const run = (n: number, on: (k: number) => boolean, at: (k: number) => THREE.Vector3) => {
      for (let k = 0; k < n;) {
        if (!on(k)) { k++; continue; }
        const from = k;
        while (k < n && on(k)) k++;
        pts.push(at(from), at(k));
      }
    };
    const V = (i: number, j: number, b: number) => toScene(xs[i], ys[j]).setY(zs[b] / 1000);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) run(nz, (b) => real(solid(i - 1, j - 1, b), solid(i, j - 1, b), solid(i - 1, j, b), solid(i, j, b)), (b) => V(i, j, b));
    for (let b = 0; b <= nz; b++) {
      for (let j = 0; j <= ny; j++) run(nx, (i) => real(solid(i, j - 1, b - 1), solid(i, j, b - 1), solid(i, j - 1, b), solid(i, j, b)), (i) => V(i, j, b));
      for (let i = 0; i <= nx; i++) run(ny, (j) => real(solid(i - 1, j, b - 1), solid(i, j, b - 1), solid(i - 1, j, b), solid(i, j, b)), (j) => V(i, j, b));
    }
    return pts;
  }

  /** Merged boxes for the wall cells where `pick` is true, up to `cut` mm high. */
  function geometry(pick: (i: number, j: number) => boolean, cut: number, toScene: (x: number, y: number) => THREE.Vector3) {
    const zs = bands(cut);
    const boxes: THREE.BufferGeometry[] = [];
    for (let b = 0; b + 1 < zs.length; b++) {
      const z0 = zs[b], z1 = zs[b + 1];
      const on = (i: number, j: number) => wall[j][i] && pick(i, j) && !openAt(i, j, z0, z1);
      // Runs along each row, merged down the rows while they stay the same.
      let open = new Map<string, { i0: number; i1: number; j0: number }>();
      for (let j = 0; j <= ny; j++) {
        const next = new Map<string, { i0: number; i1: number; j0: number }>();
        if (j < ny) {
          for (let i = 0; i < nx;) {
            if (!on(i, j)) { i++; continue; }
            let k = i;
            while (k < nx && on(k, j)) k++;
            const key = `${i},${k}`;
            next.set(key, open.get(key) ?? { i0: i, i1: k, j0: j });
            i = k;
          }
        }
        for (const [key, r] of open) {
          if (next.has(key)) continue;
          const a = toScene(xs[r.i0], ys[r.j0]), c = toScene(xs[r.i1], ys[j]);
          const g = new THREE.BoxGeometry(c.x - a.x, (z1 - z0) / 1000, c.z - a.z);
          g.translate((a.x + c.x) / 2, (z0 + z1) / 2000, (a.z + c.z) / 2);
          boxes.push(g);
        }
        open = next;
      }
    }
    return boxes.length ? mergeGeometries(boxes) : null;
  }
  return { nx, ny, centre, wall, geometry, edges };
}

/** Frames (and glass) for a door or window, laid along its wall. */
function openingFrame(o: Opening, at: THREE.Vector3, mats: { window: THREE.Material; door: THREE.Material; glass: THREE.Material }) {
  const g = new THREE.Group();
  const alongX = o.x1 - o.x0 >= o.y1 - o.y0;
  const W = (alongX ? o.x1 - o.x0 : o.y1 - o.y0) / 1000, t = (alongX ? o.y1 - o.y0 : o.x1 - o.x0) / 1000 + 0.02;
  const bot = o.bottom / 1000, top = o.top / 1000, f = 0.05, mat = o.kind === "window" ? mats.window : mats.door;
  const bar = (x0: number, x1: number, y0: number, y1: number, depth = t) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, depth), mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    mesh.castShadow = true;
    g.add(mesh);
  };
  const x0 = -W / 2, x1 = W / 2;
  bar(x0, x0 + f, bot, top); bar(x1 - f, x1, bot, top); bar(x0, x1, top - f, top);
  if (o.kind === "window") {
    bar(x0, x1, bot, bot + f);
    if (o.label.startsWith("Louvred")) {
      for (let y = bot + 0.1; y < top - 0.05; y += 0.1) bar(x0, x1, y - 0.012, y + 0.012, 0.06);
    } else {
      const cols = W > 1.2 ? 3 : W > 0.7 ? 2 : 1;
      for (let k = 1; k < cols; k++) bar(x0 + (W * k) / cols - f / 2, x0 + (W * k) / cols + f / 2, bot, top);
      for (const r of top - bot > 1.2 ? [0.22, 0.75] : [0.5]) bar(x0, x1, bot + (top - bot) * r - f / 2, bot + (top - bot) * r + f / 2);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, top - bot), mats.glass);
      glass.position.set(0, (bot + top) / 2, 0);
      g.add(glass);
    }
  }
  g.position.copy(at);
  if (!alongX) g.rotation.y = Math.PI / 2;
  return g;
}

type WallGroup = { full: THREE.Group; stub: THREE.Group; tags: THREE.Group; mid: THREE.Vector3; out: THREE.Vector3 };

function buildScene(focus: string, names: (id: string) => string, walk = false, yardOpen = false, theme: Theme = themeOf(), unit?: string, vinyl: Floor = floorOf()) {
  const openings = openingsFor(yardOpen);
  const flat = walk || focus === WHOLE_FLAT;
  const room = flat ? null : ROOMS3D[focus];
  const H = FLAT.height / 1000;
  const extent = flat ? FLAT.outer : room!.outline;
  const xs = extent.map((p) => p[0]), ys = extent.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2000, cz = (minY + maxY) / 2000;
  const P = (x: number, y: number) => new THREE.Vector3(x / 1000 - cx, 0, y / 1000 - cz);
  // How big a space the camera frames: small rooms (bathrooms, yard) get some room around them.
  const size = Math.max(4.5, Math.max(maxX - minX, maxY - minY) / 1000);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(walk ? "#cfe0ea" : "#ffffff");
  const labels = new THREE.Group(), furniture = new THREE.Group(), ceiling = new THREE.Group(), dims = new THREE.Group();
  // The ruler's measurements (drawn from React state) and the one being drawn now.
  const rulers = new THREE.Group(), rulerNow = new THREE.Group();
  scene.add(labels, furniture, ceiling, dims, rulers, rulerNow);
  const sky = new THREE.HemisphereLight("#fffaf0", "#8a7560", 1.4), ambient = new THREE.AmbientLight("#fff6ea", 0.5);
  scene.add(sky, ambient);
  const sun = new THREE.DirectionalLight("#fff4e0", 1.6);
  const reach = size / 2 + 1;
  sun.position.set(-reach * 0.4, 6 + size * 0.3, -reach * 0.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 20 + size * 2 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const people = new THREE.Group();
  const sunMarks = new THREE.Group(), usual = { at: sun.position.clone(), far: sun.shadow.camera.far };
  const wind = new THREE.Group(), doorMarks = new THREE.Group();
  scene.add(sunMarks, wind, people, doorMarks);

  const shapeOf = (poly: Pt[]) => new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x / 1000 - cx, -(y / 1000 - cz))));
  const floors = floorMaterials(vinyl);
  const setFloor = (f: Floor) => { if (f === vinyl) return; vinyl = f; floors.vinyl.map?.dispose(); floors.vinyl.map = plankTexture(f); floors.vinyl.roughness = f.rough; };
  for (const [id, r] of flat ? Object.entries(ROOMS3D) : [[focus, room!] as const]) {
    const shape = shapeOf(r.outline);
    if (r.drop) {
      // The shower's floor, lower than the rest, and the steps down to it.
      const { x0, y0, x1, y1 } = r.drop, box: Pt[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], deep = SHOWER_DROP / 1000;
      shape.holes.push(new THREE.Path(shapeOf(box).getPoints()));
      const low = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(box)), floors[r.floor]);
      low.rotation.x = -Math.PI / 2; low.position.y = -deep; low.receiveShadow = true;
      scene.add(low);
      const step = new THREE.MeshStandardMaterial({ color: "#aaa69d", roughness: 0.6, side: THREE.DoubleSide });
      box.forEach((a, i) => {
        const c = box[(i + 1) % 4], side = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(c[0] - a[0], c[1] - a[1]) / 1000, deep), step), mid = P((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
        side.position.set(mid.x, -deep / 2, mid.z); side.rotation.y = a[0] === c[0] ? Math.PI / 2 : 0;
        scene.add(side);
      });
    }
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), floors[r.floor]);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (flat && !walk) {
      const s = roomSize(id), c = P((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2);
      const tag = label(`${names(id)} · ${m(s.w)} × ${m(s.d)}`, 0.24, true, true);
      tag.position.set(c.x, 1.45, c.z);
      labels.add(tag);
    }
  }
  const ceilMat = new THREE.MeshStandardMaterial({ color: theme.ceiling, emissive: "#e9e4da", emissiveIntensity: 0.55, side: THREE.DoubleSide });
  if (room || walk) {
    const ceil = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(extent)), ceilMat);
    ceil.rotation.x = -Math.PI / 2;
    ceil.position.y = H;
    ceiling.add(ceil);
    ceiling.visible = false;
  }

  // In a room: one group of walls for each edge of its floor, reaching MARGIN outwards (and past corners
  // that point outwards), so the walls between the camera and the room can be cut down.
  const poly = room?.outline ?? [];
  let area2 = 0;
  poly.forEach(([x, y], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; area2 += x * y2 - x2 * y; });
  const convex = (i: number) => {
    const n = poly.length, [a, b, c] = [poly[(i - 1 + n) % n], poly[i], poly[(i + 1) % n]];
    return Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) === Math.sign(area2);
  };
  const zones = poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const n: Pt = [-dy, dx];
    const sgn = inside([mx + n[0] * 20, my + n[1] * 20], poly) ? -1 : 1; // along n is outwards when 1
    const e0 = convex(i) ? MARGIN : 0, e1 = convex((i + 1) % poly.length) ? MARGIN : 0;
    // The zone: along the edge (extended at outward corners), and MARGIN deep on the outside.
    const ends = dx ? [a[0] - dx * e0, b[0] + dx * e1] : [a[1] - dy * e0, b[1] + dy * e1];
    const fixed = dx ? a[1] : a[0], deep = fixed + sgn * MARGIN * (dx ? n[1] : n[0]);
    const along0 = Math.min(...ends), along1 = Math.max(...ends), across0 = Math.min(fixed, deep), across1 = Math.max(fixed, deep);
    const r = dx ? { x0: along0, x1: along1, y0: across0, y1: across1 } : { x0: across0, x1: across1, y0: along0, y1: along1 };
    return { ...r, mid: P(mx, my), out: new THREE.Vector3(n[0] * sgn, 0, n[1] * sgn) };
  });
  const grid = wallGrid(zones.flatMap((z) => [z.x0, z.x1]), zones.flatMap((z) => [z.y0, z.y1]), openings);
  const zoneOf = (p: Pt) => zones.findIndex((z) => p[0] >= z.x0 && p[0] <= z.x1 && p[1] >= z.y0 && p[1] <= z.y1);
  const groupOf: number[][] = [];
  for (let j = 0; j < grid.ny; j++) {
    groupOf.push([]);
    for (let i = 0; i < grid.nx; i++) groupOf[j].push(flat ? 0 : grid.wall[j][i] ? zoneOf(grid.centre(i, j)) : -1);
  }

  const wallMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.95 });
  const lowPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), LOW / 1000);
  const frameMats = {
    window: new THREE.MeshStandardMaterial({ color: FRAME_WINDOW, roughness: 0.6 }),
    door: new THREE.MeshStandardMaterial({ color: theme.frame, roughness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: "#cfe3ee", transparent: true, depthWrite: false, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide }),
  };
  const wallMesh = (pick: (i: number, j: number) => boolean, cut: number) => {
    const mesh = new THREE.Mesh(grid.geometry(pick, cut, P) ?? new THREE.BufferGeometry(), wallMat);
    mesh.userData.edges = grid.edges(pick, cut, P); // for the ruler to snap to
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const groups: WallGroup[] = (flat ? [{ mid: new THREE.Vector3(), out: new THREE.Vector3() }] : zones).map((z, k) => {
    const pick = (i: number, j: number) => groupOf[j][i] === k;
    const full = new THREE.Group(), stub = new THREE.Group(), tags = new THREE.Group();
    full.add(wallMesh(pick, FLAT.height));
    stub.add(wallMesh(pick, flat ? LOW : STUB));
    stub.visible = false;
    scene.add(full, stub);
    labels.add(tags);
    return { full, stub, tags, mid: z.mid, out: z.out };
  });

  // Doors and windows: frames in the openings (and a threshold under doors); in a room, only its own.
  const roomOpenings: Opening[] = [];
  for (const o of openings) {
    const c: Pt = [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2];
    const k = flat ? 0 : zoneOf(c);
    if (k < 0) continue;
    const g = groups[k], at = P(...c);
    // In the whole flat, frames sit outside the wall groups so they stay when the walls are low (clipped instead).
    if (o.kind !== "gap") (flat ? scene : g.full).add(openingFrame(o, at, frameMats));
    if (o.bottom === 0) {
      const sill = new THREE.Mesh(new THREE.BoxGeometry((o.x1 - o.x0) / 1000, 0.004, (o.y1 - o.y0) / 1000), new THREE.MeshStandardMaterial({ color: THRESHOLD, roughness: 0.8 }));
      sill.position.set(at.x, 0.002, at.z);
      sill.receiveShadow = true;
      scene.add(sill);
    }
    if (!flat) {
      roomOpenings.push(o);
      const w = Math.max(o.x1 - o.x0, o.y1 - o.y0);
      const s = label(`${o.label} · ${m(w)} m`, 0.13);
      s.position.copy(at).addScaledVector(zones[k].out, -0.45);
      s.position.y = o.kind === "window" ? o.top / 1000 + 0.18 : 2.3;
      g.tags.add(s);
    }
  }

  // Fixtures and furniture.
  const addBlock = (parent: THREE.Object3D, b: Block) => {
    const z0 = (b.z0 ?? 0) / 1000, z1 = b.z1 / 1000;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry((b.x1 - b.x0) / 1000, z1 - z0, (b.y1 - b.y0) / 1000), new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.85 }));
    mesh.castShadow = mesh.receiveShadow = true;
    const c = P((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    mesh.position.set(c.x, (z0 + z1) / 2, c.z);
    parent.add(mesh);
    if (!b.quiet && (!flat || walk)) {
      const s = label(`${b.approx ? "≈ " : ""}${b.label}`, 0.12);
      s.position.set(c.x, z1 + 0.35, c.z);
      labels.add(s);
    }
  };
  // (Furniture is added separately, by addPieces, so it can move.)
  const fixtures = new THREE.Group();
  scene.add(fixtures);
  for (const r of flat ? Object.values(ROOMS3D) : [room!]) r.fixtures?.forEach((b) => addBlock(fixtures, b));

  // The room's width and depth, on the floor just outside it: along the top and down the right.
  if (!flat) {
    const s = roomSize(focus);
    const dimLine = (from: THREE.Vector3, to: THREE.Vector3, text: string) => {
      const mat = new THREE.LineBasicMaterial({ color: "#3b2f26" });
      const tick = to.clone().sub(from).normalize().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(0.12);
      for (const [p, q] of [[from, to], [from.clone().add(tick), from.clone().sub(tick)], [to.clone().add(tick), to.clone().sub(tick)]]) {
        dims.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, q]), mat));
      }
      const tag = label(text, 0.2, true, true);
      tag.position.copy(from).add(to).multiplyScalar(0.5);
      tag.position.y = 0.15;
      dims.add(tag);
    };
    const gap = 0.7;
    dimLine(P(s.x0, s.y0).setY(0.01).add(new THREE.Vector3(0, 0, -gap)), P(s.x1, s.y0).setY(0.01).add(new THREE.Vector3(0, 0, -gap)), `${m(s.w)} m`);
    dimLine(P(s.x1, s.y0).setY(0.01).add(new THREE.Vector3(gap, 0, 0)), P(s.x1, s.y1).setY(0.01).add(new THREE.Vector3(gap, 0, 0)), `${m(s.d)} m`);
  }

  const eyeAt = room?.eye ?? { x: (minX + maxX) / 2, y: (minY + maxY) / 2, look: 0 };
  const eye = P(eyeAt.x, eyeAt.y).setY(EYE);
  const look = (eyeAt.look * Math.PI) / 180;
  const eyeDir = new THREE.Vector3(Math.sin(look), 0, -Math.cos(look));
  const isInside = (v: THREE.Vector3) => !flat && inside([(v.x + cx) * 1000, (v.z + cz) * 1000], poly) && v.y < H;
  /** Whole flat: low walls (cut at LOW, frames clipped to match) or full height. */
  const setLow = (low: boolean) => {
    if (!flat || walk) return;
    groups[0].full.visible = !low;
    groups[0].stub.visible = low;
    for (const mat of Object.values(frameMats)) { mat.clippingPlanes = low ? [lowPlane] : []; mat.needsUpdate = true; }
  };
  // Sunlight: unseen walls, floors above and main door that only cast shadows, so the sun gets in by the windows
  // alone, even where the walls you see are cut down. Made the first time it's wanted.
  // Outside the main door: the corridor to the lifts, only while walking.
  const corridor = walk ? buildCorridor(storeyOf(unit), unit) : null;
  if (corridor) { corridor.group.position.set(-cx, 0, -cz); scene.add(corridor.group); }
  let shell: THREE.Group | null = null;
  const makeShell = () => {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });
    const above = new THREE.ExtrudeGeometry(shapeOf(FLAT.outer), { depth: 6, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, H, 0);
    for (const geo of [grid.geometry(() => true, FLAT.height, P), above]) if (geo) g.add(new THREE.Mesh(geo, mat));
    for (const o of openings) if (o.kind === "door" && leadsOut(o)) {
      const door = new THREE.Mesh(new THREE.BoxGeometry((o.x1 - o.x0) / 1000, o.top / 1000, (o.y1 - o.y0) / 1000), mat);
      door.position.copy(P((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2)).setY(o.top / 2000);
      g.add(door);
    }
    for (const mesh of g.children as THREE.Mesh[]) { mesh.castShadow = true; mesh.raycast = () => {}; mesh.userData.edges = []; }
    scene.add(g);
    return g;
  };
  /** Lights the scene from the sun's direction (plan x, y, up), or as usual with `null`. */
  let sunUp: number | null = null;
  const setSun = (dir: [number, number, number] | null) => {
    sunUp = dir && dir[2];
    estate?.setSky(sunUp);
    corridor?.setSky(sunUp);
    if (dir) shell ??= makeShell();
    if (shell) shell.visible = !!dir;
    const up = dir ? Math.max(0, Math.min(1, dir[2] / 0.12)) : 1;
    sky.intensity = dir ? 0.35 + 0.45 * up : 1.4;
    ambient.intensity = dir ? 0.2 : 0.5;
    sun.intensity = dir ? 5 * up : 1.6;
    sun.color.set(dir ? new THREE.Color("#ff9a4d").lerp(new THREE.Color("#fff1d6"), Math.min(1, Math.max(0, dir[2]) / 0.5)) : "#fff4e0");
    if (dir) sun.position.set(dir[0], Math.max(0.01, dir[2]), dir[1]).multiplyScalar(40);
    else sun.position.copy(usual.at);
    sun.shadow.camera.far = dir ? 90 : usual.far;
    sun.shadow.camera.updateProjectionMatrix();
    if (walk) (scene.background as THREE.Color).set(!dir ? "#cfe0ea" : up > 0 ? "#cfe0ea" : "#1c2433");
  };
  /** The estate outside, seen from a storey (made the first time it's wanted), or nothing with `null`. */
  let estate: ReturnType<typeof buildEstate> | null = null;
  const setEstate = (storey: number | null, named = true) => {
    if (storey !== null && !estate) {
      estate = buildEstate(storey, !walk);
      estate.group.position.x = -cx;
      estate.group.position.z = -cz;
      estate.setSky(sunUp);
      scene.add(estate.group);
      scene.fog = estate.haze;
    }
    if (estate) { estate.group.visible = storey !== null; estate.names.visible = named; }
    frameMats.glass.opacity = storey !== null ? 0.08 : 0.35;
  };
  /** Paints the walls, ceiling and door frames in a look's colours. */
  const paint = (t: Theme) => { wallMat.color.set(t.wall); ceilMat.color.set(t.ceiling); frameMats.door.color.set(t.frame); };
  const toPlan = (v: THREE.Vector3): Pt => [(v.x + cx) * 1000, (v.z + cz) * 1000];
  return { scene, sun, wind, doorMarks, people, sunMarks, setSun, setEstate, paint, setFloor, groups, labels, dims, furniture, ceiling, rulers, rulerNow, size, eye, eyeDir, isInside, setLow, roomOpenings, flat, walk, P, toPlan };
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    for (const mat of ([] as THREE.Material[]).concat((mesh.material as THREE.Material) ?? [])) {
      (mat as THREE.MeshStandardMaterial).map?.dispose();
      mat.dispose();
    }
  });
}

type Ruler = { a: THREE.Vector3; b: THREE.Vector3 };
const RULER = "#ffd23f", SNAPPED = "#ff5a1f";

/** A measurement in metres: a bright line from a to b (seen through walls), a dot at each end and its length. */
function drawRuler(into: THREE.Object3D, a: THREE.Vector3, b?: THREE.Vector3) {
  const dotMat = new THREE.MeshBasicMaterial({ color: RULER, depthTest: false, transparent: true });
  const dot = (at: THREE.Vector3) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), dotMat);
    d.position.copy(at);
    d.renderOrder = 20;
    into.add(d);
  };
  dot(a);
  if (!b) return;
  dot(b);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: RULER, depthTest: false, transparent: true }));
  line.renderOrder = 20;
  into.add(line);
  const tag = label(`${m(a.distanceTo(b) * 1000)} m`, 0.22, true, true);
  tag.position.copy(a).add(b).multiplyScalar(0.5);
  tag.position.y += 0.1;
  tag.renderOrder = 21;
  into.add(tag);
}

/** What the ruler has caught: the edge lit up, with a square on it at a corner or straight across from the first end. */
function drawSnap(into: THREE.Object3D, s: Snap) {
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(s.edge), new THREE.LineBasicMaterial({ color: SNAPPED, depthTest: false, transparent: true }));
  line.renderOrder = 19;
  into.add(line);
  if (s.kind === "edge") return;
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ color: SNAPPED, depthTest: false, sizeAttenuation: false }));
  mark.position.copy(s.point);
  mark.scale.setScalar(0.024);
  mark.renderOrder = 19;
  into.add(mark);
}

function clearGroup(g: THREE.Object3D) {
  for (const c of [...g.children]) { disposeTree(c); g.remove(c); }
}

/** Lays a repeating cloth over a part at its real size (`tile` metres a repeat), each face from straight on. */
function clothUv(from: THREE.BufferGeometry, tile: number) {
  const geo = from.index ? from.toNonIndexed() : from;
  if (geo !== from) from.dispose();
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a));
    const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((p, k) => {
      if (y >= x && y >= z) uv.setXY(i + k, p.z / tile, p.x / tile);
      else if (x >= z) uv.setXY(i + k, p.z / tile, p.y / tile);
      else uv.setXY(i + k, p.x / tile, p.y / tile);
    });
  }
  return geo;
}

/** Spreads a skin over a whole piece's front: each corner's place in the picture is its place on the piece. */
function spreadUv(geo: THREE.BufferGeometry, b: Part, p: Pick<Piece, "w" | "h">) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (cx + pos.getX(i) * 1000) / p.w + 0.5, (cz + pos.getY(i) * 1000) / p.h);
}

/** Furniture doors by "piece key/door id": which are open, and how far each is turned right now (0–1). */
type Doors = { open: Set<string>; at: Map<string, number> };
/** Turns a door (a group standing on its hinge), or slides a drawer, to how far it's open. */
const turnDoor = (g: THREE.Object3D, doors: Doors) => {
  const k = doors.at.get(g.userData.door) ?? 0, { x, y, swing, slide, tip, tipY, draw, on } = g.userData.hinge as NonNullable<Part["door"]>, turn = (k * swing * Math.PI) / 180;
  if (slide) g.position.set((x + slide[0] * k) / 1000, 0, (y + slide[1] * k) / 1000);
  else if (draw) g.scale[draw.axis === "x" ? "x" : "z"] = 1 + k * (draw.by - 1);
  else if (tipY) g.rotation.z = turn;
  else if (tip !== undefined) g.rotation.x = turn;
  else g.rotation.y = -turn;
  if (on) {
    // Its hinge rides on the other panel's far edge.
    const a = (k * on.swing * Math.PI) / 180, dx = x - on.x, dy = y - on.y;
    g.position.set((on.x + dx * Math.cos(a) - dy * Math.sin(a)) / 1000, 0, (on.y + dx * Math.sin(a) + dy * Math.cos(a)) / 1000);
  }
};
/** The door a part of the scene is on, if any. */
function doorOf(o: THREE.Object3D | null): string | null {
  for (; o; o = o.parent) if (o.userData.door) return o.userData.door;
  return null;
}

const REST = new THREE.Vector3();
/** Plain boxes of one finish on the same door (or none) drawn as a single mesh, as there are thousands of them. */
function mergeBoxes(parts: Part[]): { part: Part; geo?: THREE.BufferGeometry; edges?: THREE.Vector3[] }[] {
  const same = new Map<string, Part[]>(), out: ReturnType<typeof mergeBoxes> = [];
  for (const b of parts) {
    if ((b.shape && b.shape !== "box") || b.skin || b.stone || b.opacity || b.tilt) { out.push({ part: b }); continue; }
    const key = [b.color, b.alt, b.rough, b.metal, b.glow, b.osc, b.door?.id].join();
    same.set(key, [...(same.get(key) ?? []), b]);
  }
  for (const list of same.values()) {
    if (list.length === 1) { out.push({ part: list[0] }); continue; }
    const part = { ...list[0] };
    for (const b of list) for (const [lo, hi] of [["x0", "x1"], ["y0", "y1"], ["z0", "z1"]] as const) { part[lo] = Math.min(part[lo], b[lo]); part[hi] = Math.max(part[hi], b[hi]); }
    const mid = (b: Part) => [(b.x0 + b.x1) / 2000, (b.z0 + b.z1) / 2000, (b.y0 + b.y1) / 2000], [cx, cy, cz] = mid(part), edges: THREE.Vector3[] = [];
    const boxes = list.map((b) => {
      const [x, y, z] = mid(b), geo = partGeometry(b).translate(x - cx, y - cy, z - cz), lines = new THREE.EdgesGeometry(geo), at = lines.getAttribute("position");
      for (let i = 0; i < at.count; i++) edges.push(new THREE.Vector3().fromBufferAttribute(at, i));
      lines.dispose();
      return geo;
    });
    out.push({ part, geo: mergeGeometries(boxes)!, edges });
    boxes.forEach((g) => g.dispose());
  }
  return out;
}

/** Small things standing on a piece, joined into one mesh for each finish: there are hundreds of parts. */
function smallThings(parts: Part[]): THREE.Mesh[] {
  const same = new Map<string, Part[]>();
  for (const b of parts) { const key = [b.color, b.rough, b.metal, b.glow, b.opacity].join(); same.set(key, [...(same.get(key) ?? []), b]); }
  return [...same.values()].map((list) => {
    const [b] = list, geos = list.map((q) => {
      const made = partGeometry(q), geo = made.index ? made.toNonIndexed() : made;
      if (geo !== made) made.dispose();
      for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
      if (q.tilt) geo.rotateX(-(q.tilt * Math.PI) / 180);
      return geo.translate((q.x0 + q.x1) / 2000, (q.z0 + q.z1) / 2000, (q.y0 + q.y1) / 2000);
    });
    const mat = new THREE.MeshStandardMaterial({ color: b.color, roughness: b.rough ?? 0.6, metalness: b.metal ?? 0 });
    if (b.glow) { mat.emissive.copy(mat.color); mat.emissiveIntensity = b.glow; }
    if (b.opacity) { mat.transparent = true; mat.opacity = b.opacity; mat.depthWrite = false; }
    const mesh = new THREE.Mesh(mergeGeometries(geos)!, mat);
    geos.forEach((g) => g.dispose());
    mesh.castShadow = !b.opacity; mesh.receiveShadow = true;
    mesh.userData.edges = [];
    return mesh;
  });
}

const WIND_AT = 950; // height the wind is drawn at, mm: over a bed or seat
const WIND_FAR = 8500; // how far a reviewer could feel the fan (28 ft), mm
const COOL_FROM = 2190; // an aircon's outlet, mm
/** How strong the air feels, 1 where it comes out to 0 at `far`. */
const gust = (r: number, far: number) => Math.max(0, 1 - r / far) ** 1.6;
/** The height an aircon's cold air has sunk to after `r` mm: off the wall unit, then down to seat height. */
const sink = (r: number, far: number) => { const t = Math.min(1, r / (far * 0.55)); return COOL_FROM + (WIND_AT - COOL_FROM) * t * t * (3 - 2 * t); };
type Breeze = (dt: number, angle: number) => void;
/**
 * Each fan's wind: a sheet at seat height, blue where it's strong and fading with distance, with a line every
 * metre and streaks blowing out of the fan as it sweeps. Walls and tall furniture stop it.
 * An aircon's cold air is the same in teal, but fans out steadily and sinks from the unit to seat height.
 */
function drawWind(room: ReturnType<typeof buildScene>, pieces: Piece[], yardOpen: boolean, show: { wind: boolean; cool: boolean }): Breeze[] {
  clearGroup(room.wind);
  // Whatever crosses the sheet at height z: a wardrobe, a cabinet, a headboard (but not the bed below it).
  const solid = pieces.filter((p) => !p.wind && !p.cool && !p.passable).map((p) => ({ p, a: (p.rot * Math.PI) / 180, parts: p.parts.filter((b) => b.z1 > WIND_AT + 50 && b.z0 <= COOL_FROM) })).filter((t) => t.parts.length);
  const stops = ([x, y]: Pt, z: number) => !airAt([x, y], z, yardOpen) || solid.some(({ p, a, parts }) => {
    const dx = x - p.x, dy = y - p.y, lx = dx * Math.cos(a) + dy * Math.sin(a), ly = dy * Math.cos(a) - dx * Math.sin(a);
    return Math.abs(lx) <= p.w / 2 && Math.abs(ly) <= p.d / 2 && parts.some((b) => b.z0 <= z && b.z1 > z + 50 && lx > b.x0 - 20 && lx < b.x1 + 20 && ly > b.y0 - 20 && ly < b.y1 + 20);
  });
  return pieces.filter((p) => (p.wind && show.wind) || (p.cool && show.cool)).map((p): Breeze => {
    const cool = p.cool, half = cool ? cool.spread : p.wind!.sweep + 10, max = cool ? cool.far : WIND_FAR, STEP = 50, START = 180;
    const level = (r: number) => (cool ? sink(r, max) : WIND_AT);
    const way = (deg: number): Pt => { const a = ((p.rot + deg) * Math.PI) / 180; return [-Math.sin(a), Math.cos(a)]; };
    const spot = (deg: number, r: number, z: number) => { const [dx, dy] = way(deg); return room.P(p.x + dx * r, p.y + dy * r).setY(z / 1000); };
    const reach = (deg: number) => { const [dx, dy] = way(deg); let r = START; while (r < max && !stops([p.x + dx * r, p.y + dy * r], level(r))) r += STEP; return r; };
    const far = Array.from({ length: 2 * half + 1 }, (_, i) => reach(i - half));
    const farAt = (deg: number) => far[Math.max(0, Math.min(far.length - 1, Math.round(deg + half)))];

    const pos: number[] = [], col: number[] = [], lines: THREE.Vector3[] = [], strong = new THREE.Color(cool ? "#00897b" : "#0b5fd0"), light = new THREE.Color(cool ? "#a5f0dc" : "#8fdcf5");
    const corner = (deg: number, r: number) => {
      const g = gust(r, max), c = light.clone().lerp(strong, g), edge = Math.min(1, (half - Math.abs(deg)) / 10);
      pos.push(...spot(deg, r, level(r)).toArray()); col.push(c.r, c.g, c.b, 0.75 * g * edge);
    };
    for (let deg = -half; deg < half; deg++) {
      const to = Math.min(farAt(deg), farAt(deg + 1));
      for (let r = START; r < to; r += 200) {
        const q = Math.min(to, r + 200);
        for (const [d, v] of [[deg, r], [deg, q], [deg + 1, q], [deg, r], [deg + 1, q], [deg + 1, r]]) corner(d, v);
      }
      for (let r = 1000; r < to; r += 1000) lines.push(spot(deg, r, level(r) + 3), spot(deg + 1, r, level(r) + 3));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    room.wind.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
    room.wind.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines), new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.35, depthWrite: false })));

    const N = 160, puffs = Array.from({ length: N }, () => ({ deg: 0, r: Infinity, z: 0, wait: Math.random() * 2 }));
    const at = new Float32Array(N * 6), tint = new Float32Array(N * 8).fill(1), flow = new THREE.BufferGeometry();
    flow.setAttribute("position", new THREE.BufferAttribute(at, 3));
    flow.setAttribute("color", new THREE.BufferAttribute(tint, 4));
    const streaks = new THREE.LineSegments(flow, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    streaks.frustumCulled = false;
    if (cool) for (let i = 0; i < N * 2; i++) tint.set([0.72, 1, 0.93], i * 4);
    room.wind.add(streaks);
    room.wind.traverse((o) => { o.raycast = () => {}; o.userData.edges = []; });
    return (dt, angle) => {
      puffs.forEach((u, i) => {
        if (u.r >= farAt(u.deg)) {
          if ((u.wait -= dt) > 0) { tint[i * 8 + 3] = tint[i * 8 + 7] = 0; return; }
          Object.assign(u, { deg: cool ? (Math.random() * 2 - 1) * (half - 3) : angle + (Math.random() - 0.5) * 20, r: START, z: cool ? Math.random() : 380 + Math.random() * 700, wait: Math.random() * 0.6 });
        }
        u.r += dt * (cool ? 700 + 1800 * gust(u.r, max) : 900 + 3600 * gust(u.r, max));
        const g = gust(u.r, max), end = Math.min(u.r, farAt(u.deg)), from = Math.max(START, end - 120 - 320 * g);
        // Cold air thickens as it goes: streaks start together at the outlet and drift apart below the sheet.
        const high = (r: number) => (cool ? level(r) - u.z * 600 * (r / max) : u.z), a = spot(u.deg, from, high(from)), c = spot(u.deg, end, high(end));
        at.set([a.x, a.y, a.z, c.x, c.y, c.z], i * 6);
        tint[i * 8 + 3] = 0; tint[i * 8 + 7] = 0.25 + 0.75 * g;
      });
      flow.attributes.position.needsUpdate = flow.attributes.color.needsUpdate = true;
    };
  });
}

/** Puts the pieces in `into` (emptied first): each a group at its spot, turned, tagged with its key; the selected one outlined. */
function addPieces(into: THREE.Group, pieces: Piece[], P: (x: number, y: number) => THREE.Vector3, opts: { extras: boolean; stone?: Stone; labels: boolean; showLabels: boolean; selected: string | null; doors: Doors }) {
  // Only what changed is made again: a tap or a move touches one piece, not the whole flat.
  const machines = pieces.filter(counterKind), beside = (p: Piece) => (/pantry-and-coffee-counter/.test(p.key) ? machines : undefined);
  const kept = new Map<string, THREE.Object3D>(), wanted = pieces.map((p) => {
    const { x: _x, y: _y, rot: _rot, product, ...rest } = p;
    return JSON.stringify([rest, p.parts.some((b) => b.stone) && [p.x, p.y, opts.stone?.id], !!product && isConfirmed(product), p.key === opts.selected, opts.extras, opts.labels, opts.extras && beside(p)?.map((m) => [m.x, m.y, m.rot, m.w])]);
  });
  const want = new Set(wanted);
  for (const c of [...into.children]) {
    if (want.has(c.userData.made) && !kept.has(c.userData.made)) { kept.set(c.userData.made, c); continue; }
    c.userData.gone = true; c.traverse((o) => { o.userData.gone = true; }); disposeTree(c); into.remove(c);
  }
  for (const [n, p] of pieces.entries()) {
    const old = kept.get(wanted[n]);
    if (old) {
      kept.delete(wanted[n]);
      old.position.copy(P(p.x, p.y)); old.rotation.y = -(p.rot * Math.PI) / 180;
      const tag = old.getObjectByName("tag");
      if (tag) tag.visible = opts.showLabels;
      old.traverse((o) => { if (o.userData.door) turnDoor(o, opts.doors); });
      continue;
    }
    const g = new THREE.Group();
    g.userData.made = wanted[n];
    g.userData.key = p.key;
    g.userData.pipes = p.cat === "Pipes"; // red and blue, like the doors' marks
    g.userData.z0 = p.z0 ?? 0;
    g.userData.overhead = p.overhead;
    g.userData.high = (p.z0 ?? 0) > PLAN_CUT;
    const hung = new Map<string, THREE.Group>();
    let head: THREE.Group | null = null;
    // Its own model file, with the shapes below standing in until it's loaded.
    let body = g;
    if (p.cad) {
      body = new THREE.Group();
      const model = new THREE.Group(), standIn = body;
      let used = false;
      addCad(model, p.cad, p, { selected: p.key === opts.selected, standIn: () => { used = true; return [standIn]; } });
      g.add(model);
      if (!used) body = null!;
    }
    if (p.small) for (const m of smallThings(p.parts)) { if (p.key === opts.selected) { const mat = m.material as THREE.MeshStandardMaterial; mat.emissive.set("#ff8a3d"); mat.emissiveIntensity = 0.18; } g.add(m); }
    for (const { part: b, geo: merged, edges } of body && !p.small ? mergeBoxes(p.parts) : []) {
      const mat = new THREE.MeshStandardMaterial({ color: b.color, roughness: b.rough ?? 0.85, metalness: b.metal ?? 0 });
      if (b.shape === "lathe") mat.side = THREE.DoubleSide;
      if (b.skin) {
        mat.map = skinTexture(b.skin);
        if (b.skin === "samsung" || b.skin === "knob" || b.skin === "drum" || b.skin === "heater") mat.transparent = true;
        if (CLOTH[b.skin]) { mat.bumpMap = mat.map; mat.bumpScale = b.skin === "quilt" ? 3 : 0.4; }
      }
      const stone = b.stone && opts.stone;
      if (stone) { mat.map = stoneTexture(stone); mat.color.set(mat.map ? "#fff" : stone.hex); mat.roughness = stone.rough; }
      if (b.glow) { mat.emissive.copy(mat.color); mat.emissiveMap = mat.map; mat.emissiveIntensity = b.glow; }
      if (p.key === opts.selected) {
        // A lighter touch on finishes that glow by themselves (dark ones), which the orange would drown.
        mat.emissive.set("#ff8a3d"); mat.emissiveMap = null; mat.emissiveIntensity = b.glow ? 0.05 : 0.18;
      }
      if (b.opacity) { mat.transparent = true; mat.opacity = b.opacity; mat.depthWrite = false; }
      const cloth = b.skin && CLOTH[b.skin], geo = merged ?? (stone ? slabUv(partGeometry(b), stone, p.x + (b.x0 + b.x1) / 2, p.y + (b.y0 + b.y1) / 2, p.d > p.w ? "y" : "x") : cloth ? clothUv(partGeometry(b), cloth) : partGeometry(b));
      if (b.skin === "brushed") spreadUv(geo, b, p);
      if (b.skin === "gloss") spreadUv(geo, { ...b, x0: 0, x1: 0, z0: 0, z1: b.z1 - b.z0 }, { w: b.x1 - b.x0, h: b.z1 - b.z0 });
      const mesh = new THREE.Mesh(geo, mat);
      if (b.alt && !stone) mesh.userData.alt = { color: new THREE.Color(b.alt), glow: !!b.glow && p.key !== opts.selected } satisfies Alt;
      if (b.stone) mesh.userData.stone = true;
      if (b.mirror) mesh.userData.mirror = b.mirror;
      if (edges) mesh.userData.edges = edges; // for the ruler to snap to
      mesh.position.set((b.x0 + b.x1) / 2000, (b.z0 + b.z1) / 2000, (b.y0 + b.y1) / 2000);
      if (b.tilt) mesh.rotation.x = -(b.tilt * Math.PI) / 180;
      mesh.castShadow = !b.opacity;
      mesh.receiveShadow = true;
      if (b.osc) {
        if (!head) { head = new THREE.Group(); head.userData.osc = b.osc; body.add(head); }
        head.add(mesh);
        continue;
      }
      if (!b.door) { body.add(mesh); continue; }
      let door = hung.get(b.door.id);
      if (!door) {
        hung.set(b.door.id, (door = new THREE.Group()));
        door.position.set(b.door.x / 1000, (b.door.tip ?? 0) / 1000, b.door.y / 1000);
        Object.assign(door.userData, { door: b.door.shared ?? `${p.key}/${b.door.id}`, hinge: b.door });
        turnDoor(door, opts.doors);
        body.add(door);
      }
      mesh.position.sub(REST.set(b.door.x / 1000, (b.door.tip ?? 0) / 1000, b.door.y / 1000));
      door.add(mesh);
    }
    if (opts.extras) for (const m of smallThings(accessoriesOn(p, beside(p)))) g.add(m);
    for (const o of new Set([g, body, head, ...hung.values()])) if (o) joinMeshes(o);
    if (p.key === opts.selected) {
      const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.w / 1000 + 0.02, p.h / 1000 + 0.02, p.d / 1000 + 0.02)), new THREE.LineBasicMaterial({ color: "#ff8a3d" }));
      box.position.y = p.h / 2000;
      g.add(box);
    }
    if (opts.labels && !p.quiet) {
      const tag = label(`${p.product && isConfirmed(p.product) ? "✓ " : p.approx ? "≈ " : ""}${p.label}`, 0.12);
      tag.name = "tag";
      tag.position.y = p.h / 1000 + 0.35;
      tag.visible = opts.showLabels;
      g.add(tag);
    }
    g.position.copy(P(p.x, p.y));
    g.rotation.y = -(p.rot * Math.PI) / 180;
    into.add(g);
  }
}

type SunState = { day: number; min: number; north: number; windows: SunWindow[] };
/** The sun's path for the day, the compass, and beams through each window it's shining into. */
function drawSun(room: ReturnType<typeof buildScene>, s: SunState | null) {
  clearGroup(room.sunMarks);
  const dir = s && sunDir(sunAt(s.day, s.min), s.north);
  room.setSun(dir);
  if (!s || !dir) return;
  const into = room.sunMarks, far = room.walk ? 40 : room.size * 0.85, ink = "#ffb703";
  const at = (d: [number, number, number], r = far) => new THREE.Vector3(d[0], d[2], d[1]).multiplyScalar(r);
  const path: THREE.Vector3[] = [];
  for (let t = 390; t <= 1170; t += 10) { const d = sunDir(sunAt(s.day, t), s.north); if (d[2] >= 0) path.push(at(d)); }
  into.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path), new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.7 })));
  const tagAt = (text: string, v: THREE.Vector3, h: number) => { const t = label(text, h, true); t.material.sizeAttenuation = false; t.position.copy(v); into.add(t); };
  for (const h of [8, 10, 12, 14, 16, 18]) tagAt(`${((h + 11) % 12) + 1} ${h < 12 ? "am" : "pm"}`, at(sunDir(sunAt(s.day, h * 60), s.north), far * 1.06), 0.022);
  ["N", "E", "S", "W"].forEach((c, i) => tagAt(c, at(sunDir({ azimuth: i * 90, altitude: 0 }, s.north), far * 0.95).setY(0.2), 0.034));
  if (dir[2] <= 0) return;
  const ball = label("☀️", 0.05, true);
  ball.material.sizeAttenuation = false;
  ball.position.copy(at(dir));
  into.add(ball);

  // Beams stop at the first thing they meet: a drawn curtain, furniture or the floor.
  const down = new THREE.Vector3(-dir[0], -dir[2], -dir[1]), ray = new THREE.Raycaster(), things: THREE.Mesh[] = [], beam = new THREE.MeshBasicMaterial({ color: "#ffcf4d", transparent: true, opacity: 0.55, depthWrite: false });
  const pane = new THREE.MeshBasicMaterial({ color: "#ffd96b", transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  room.scene.updateMatrixWorld(true);
  if (room.furniture.visible) room.furniture.traverse((o) => { if ((o as THREE.Mesh).isMesh) things.push(o as THREE.Mesh); });
  for (const w of s.windows) {
    if (!isLit(litShare(w, dir))) continue;
    const { o } = w, alongX = w.out[0] === 0, glass = new THREE.Mesh(new THREE.PlaneGeometry((alongX ? o.x1 - o.x0 : o.y1 - o.y0) / 1000, (o.top - o.bottom) / 1000), pane);
    glass.position.copy(room.P((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2)).setY((o.top + o.bottom) / 2000);
    if (!alongX) glass.rotation.y = Math.PI / 2;
    into.add(glass);
    for (const [x, y, z] of spots(w, 3)) {
      const mid = room.P(x, y).setY(z / 1000);
      let len = mid.y / -down.y;
      // As far as the walls let it go.
      for (let l = 0.2; l < len; l += 0.1) { const p = mid.clone().addScaledVector(down, l); if (!roomAt(room.toPlan(p))) { len = l; break; } }
      ray.set(mid, down); ray.far = len;
      len = ray.intersectObjects(things, false)[0]?.distance ?? len;
      const from = mid.clone().addScaledVector(down, -1.6), to = mid.clone().addScaledVector(down, len), long = from.distanceTo(to);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, long, 6), beam);
      rod.position.copy(from).add(to).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), down);
      into.add(rod);
    }
  }
  into.traverse((o) => { o.raycast = () => {}; o.userData.edges = []; });
}

/** How long to hold on a piece for its details. */
const HOLD_MS = 450;

/** Where the tools drop down over the model instead of sitting in the bar (matches styles.css). */
const SMALL_VIEW = "(max-width: 700px), (max-height: 500px)";

export default function Room3D({ roomId, piece, chore: showChore, onClose }: { roomId: string; /** A piece to open on, ready to arrange. */ piece?: string; /** A maintenance task to show how to do. */ chore?: string; onClose: () => void }) {
  const { rooms } = useApp();
  const names = useMemo(() => {
    const byId = new Map(rooms.map((r) => [r.id, r.name]));
    return (id: string) => byId.get(id) || id.replace(/^r_/, "").replace(/_/g, " ");
  }, [rooms]);
  const host = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(ROOMS3D[roomId] ? roomId : WHOLE_FLAT);
  const flat = focus === WHOLE_FLAT;
  const [view, setView] = useState<ViewName>("overview");
  const viewNow = flat && view === "eye" ? "overview" : view;
  /** Walking through the flat: its own scene (every room, with ceilings), the room you're in, and the stick. */
  const walk = view === "walk";
  const sceneId = walk ? "walk" : focus;
  const [here, setHere] = useState(WALK_START);
  /** Out in the common corridor (`here` is then the room you left). */
  const [outside, setOutside] = useState(false);
  /** Set when the walk is zoomed as far in or out as it goes. */
  const [zoomEnd, setZoomEnd] = useState<"in" | "out" | null>(null);
  const stick = useRef({ x: 0, y: 0 });
  const you = useRef<SVGGElement>(null), cone = useRef<SVGPathElement>(null);
  /** The little plan in the corner while walking. */
  const [showMap, setShowMap] = useState(() => localStorage.getItem("reno.3dMap") !== "off");
  useEffect(() => { localStorage.setItem("reno.3dMap", showMap ? "on" : "off"); }, [showMap]);
  const [low, setLow] = useState(() => localStorage.getItem("reno.3dWalls") !== "full");
  const [showFurniture, setShowFurniture] = useState(() => localStorage.getItem("reno.3dFurniture") !== "off");
  const [showLabels, setShowLabels] = useState(() => localStorage.getItem("reno.3dShowLabels") === "on");
  /** The hands-on guide to moving around: by itself the first time, then from Tools. */
  const [guide, setGuide] = useState(() => !piece && guideIsNew());
  const didMove = useRef<OnMove>(() => {});
  const [showInfo, setShowInfo] = useState(() => innerWidth > 700 && !guide);
  /** Whether the tools are out: tucked away behind "Tools »" to begin with on a phone. */
  const [tools, setTools] = useState(() => !matchMedia(SMALL_VIEW).matches);
  const tuck = () => { if (matchMedia(SMALL_VIEW).matches) setTools(false); };
  const [error, setError] = useState("");
  const [openings, setOpenings] = useState<Opening[]>([]);
  const app = useApp(), { home, products } = app;
  /** Two looks side by side, each on its side of a line (`cutAt`, 0 to 1 across). */
  const [pair, setPair] = useState<Pair | null>(null);
  const cutAt = useRef(0.5), pairNow = useRef<Pair | null>(null), dressed = useRef<ReturnType<typeof switches>>([]);
  pairNow.current = pair;
  const furniture = useMemo(() => furnitureOf(home, products, pair), [home, products, pair]);
  /** Layers: the pieces switched off (on this device), and whether the wall to the yard is taken out as marked on our plan. */
  const [layers, setLayers] = useState(false);
  const [off, setOff] = useState<Set<string>>(readOff);
  /** The aircons' cold air. */
  const [showCool, setShowCool] = useState(() => localStorage.getItem("reno.3dCool") !== "off");
  useEffect(() => { localStorage.setItem("reno.3dCool", showCool ? "on" : "off"); }, [showCool]);
  /** The floor fans' wind, and what keeps it blowing. */
  const [showWind, setShowWind] = useState(() => localStorage.getItem("reno.3dWind") !== "off");
  useEffect(() => { localStorage.setItem("reno.3dWind", showWind ? "on" : "off"); }, [showWind]);
  /** When something was last touched, and when what's shown last changed: the picture is drawn again only then. */
  const stirred = useRef(0), remade = useRef(0);
  useEffect(() => { remade.current = performance.now(); });
  const breezes = useRef<{ heads: THREE.Object3D[]; blow: Breeze[] }>({ heads: [], blow: [] });
  const [yardOpen, setYardOpen] = useState(() => localStorage.getItem("reno.3dYardWall") !== "keep");
  useEffect(() => { localStorage.setItem("reno.3dOff", JSON.stringify([...off])); }, [off]);
  useEffect(() => { localStorage.setItem("reno.3dYardWall", yardOpen ? "open" : "keep"); }, [yardOpen]);
  /** Sunlight: on or off, and the day of the year and time (Singapore) it's showing. */
  const [sunOn, setSunOn] = useState(false);
  const [sunDay, setSunDay] = useState(today);
  const [sunMin, setSunMin] = useState(17 * 60);
  const north = home.northDeg ?? 0;
  const windows = useMemo(() => sunWindows(yardOpen, names), [yardOpen, names]);
  const sunNow = useRef<SunState | null>(null);
  sunNow.current = sunOn ? { day: sunDay, min: sunMin, north, windows: flat || walk ? windows : windows.filter((w) => w.room === focus) } : null;
  /**
   * Looking out of the windows: its panel, and whether the estate and its block names show. On the mood
   * board's share link, only when it says which unit is ours (not when the map and address are hidden).
   */
  const [lookOut, setLookOut] = useState(false);
  /** Whether the sun or the routine is playing. */
  const [playing, setPlaying] = useState(false);
  /** The daily routine: its clock (minutes after midnight) runs in the drawing loop; `routineMin` follows it for the page. */
  const [routineOn, setRoutineOn] = useState(false);
  const routineAt = useRef(0);
  const [routineMin, setRoutineMin] = useState(0);
  const [fast, setFast] = useState(false);
  const [daylight, setDaylight] = useState(() => localStorage.getItem("reno.3dRoutineSun") === "on");
  useEffect(() => { localStorage.setItem("reno.3dRoutineSun", daylight ? "on" : "off"); }, [daylight]);
  /** Whose steps the view keeps to. */
  const [follow, setFollow] = useState<number | null>(null);
  /** Walking as one of us: the view is from their eye level. */
  const [pov, setPov] = useState<number | null>(() => { const p = localStorage.getItem("reno.3dPov"); return !isGuest() && (p === "0" || p === "1") ? +p : null; });
  useEffect(() => { localStorage.setItem("reno.3dPov", `${pov}`); }, [pov]);
  // Walking while the routine is on is always through someone's eyes.
  useEffect(() => { if (routineOn && walk && follow === null) setFollow(pov ?? 0); if (routineOn) Object.assign(stick.current, { x: 0, y: 0 }); }, [routineOn, walk, follow, pov]);
  const peopleDots = useRef<SVGGElement>(null);
  /** Toothbrushes, pans, towels and other everyday things on the furniture. */
  const [showExtras, setShowExtras] = useState(() => localStorage.getItem("reno.3dExtras") !== "off");
  useEffect(() => { localStorage.setItem("reno.3dExtras", showExtras ? "on" : "off"); }, [showExtras]);
  /** The New Year film on the TV. */
  const [film, setFilm] = useState(() => localStorage.getItem("reno.3dFilm") !== "off");
  useEffect(() => { localStorage.setItem("reno.3dFilm", film ? "on" : "off"); }, [film]);
  const [showEstate, setShowEstate] = useState(() => localStorage.getItem("reno.3dEstate") !== "off");
  const [showBlocks, setShowBlocks] = useState(() => localStorage.getItem("reno.3dShowBlocks") === "on");
  useEffect(() => { localStorage.setItem("reno.3dEstate", showEstate ? "on" : "off"); localStorage.setItem("reno.3dShowBlocks", showBlocks ? "on" : "off"); }, [showEstate, showBlocks]);
  const ourStorey = storeyOf(unitOf(home.address)), storey = ourStorey ?? 7, hasEstate = !isGuest() || ourStorey !== null;
  const estateNow = useRef<{ storey: number | null; named: boolean }>({ storey: null, named: true });
  estateNow.current = { storey: showEstate && hasEstate ? storey : null, named: showBlocks };
  /** The window to stand at once the walk has started. */
  const toWindow = useRef<SunWindow | null>(null);
  /** Or to start from the lift. */
  const toLift = useRef(false);
  /** Or from a spot for looking at the ROM. */
  const toRom = useRef<RomSpot | null>(null);
  const [arrange, setArrange] = useState(!!piece);
  /** The doors layer: the floor each door needs, what hits what, and the clash picked out of its list. */
  const [doorsOn, setDoorsOn] = useState(false);
  const [clashAt, setClashAt] = useState<string | null>(null);
  /** For the drawing loop: whether it's on, and how high the doors of the clash picked reach (what hangs over them is left out), mm. */
  const doorsNow = useRef({ on: false, over: Infinity });
  const [selected, setSelected] = useState<string | null>(null);
  /** A piece just placed, to have selected once its room shows. */
  const placed = useRef(piece ? { room: roomId, key: piece } : null);
  /** Adding furniture from a shop's page. */
  const [adding, setAdding] = useState(false);
  /** The furniture library: to add something, or to replace this piece. */
  /** The colours being tried on, in the bar: the kitchen top's stone, the vinyl floor's or the water heater's, or the coffee machine or water dispenser. */
  const [trying, setTrying] = useState<"stone" | "floor" | "heater" | CounterKind["id"] | "look" | "compare" | null>(null);
  useEffect(() => { if (trying !== "compare") setPair(null); }, [trying]);
  /** The key of a piece to look at from the front, once it's in the scene. */
  const toFace = useRef<string | null>(null);
  const [library, setLibrary] = useState<{ replacing?: Piece } | null>(null);
  /** What was just added or replaced, and how to put it back. */
  const [undo, setUndo] = useState<{ text: string; layout: Record<string, Place3D | null> } | null>(null);
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 12_000); return () => clearTimeout(t); }, [undo]);
  /** Where the piece being dragged is right now (saved when it's let go). */
  const [dragAt, setDragAt] = useState<{ key: string; x: number; y: number } | null>(null);
  /** The ruler: on or off, its measurements (in the scene's metres), and whether the first end is down. */
  const [measure, setMeasure] = useState(false);
  const [rulers, setRulers] = useState<Ruler[]>([]);
  const [pending, setPending] = useState(false);
  /** Whether the ruler catches on corners and edges. */
  const [snap, setSnap] = useState(() => localStorage.getItem("reno.3dSnap") !== "off");
  useEffect(() => { localStorage.setItem("reno.3dSnap", snap ? "on" : "off"); }, [snap]);
  /** Our ROM at home: a layer over the flat, with as much of our own layout as it leaves on show. The routine is for every other day. */
  const [rom, setRom] = useState(readRom);
  useEffect(() => { localStorage.setItem("reno.3dRom", JSON.stringify(rom)); }, [rom]);
  const [romOpen, setRomOpen] = useState(false);
  const romOn = rom.on && !routineOn && !isGuest();
  const day = useMemo(() => (romOn ? romDay(rom, furniture.placed, off, home.layout3d ?? {}) : null), [romOn, rom, furniture, off, home.layout3d]);
  const standing = day?.pieces ?? furniture.placed;
  const inView = useMemo(() => standing.filter((p) => flat || walk || p.room === focus), [standing, flat, walk, focus]);
  const shown = useMemo(() => inView.filter((p) => !off.has(p.key)), [inView, off]);
  const routine = useMemo(() => routineOf(home.routine ?? undefined, whoWeAre(app)), [home.routine, app.worries, app.products, app.ideas]);
  // In the whole flat, whatever the view shows: they walk through all of it.
  const about = useMemo(() => standing.filter((p) => !off.has(p.key)), [standing, off]);
  const ways = useMemo(() => (doorsOn ? doorsOf(about) : []), [doorsOn, about]);
  const allClashes = useMemo(() => (doorsOn ? clashesOf(ways, about, yardOpen) : []), [doorsOn, ways, about, yardOpen]);
  const waysHere = useMemo(() => ways.filter((d) => flat || walk || d.room === focus), [ways, flat, walk, focus]);
  const clashes = useMemo(() => allClashes.filter((c) => flat || walk || c.rooms.includes(focus)), [allClashes, flat, walk, focus]);
  const clashNow = clashes.find((c) => c.key === clashAt) ?? null;
  doorsNow.current = { on: doorsOn, over: clashNow ? Math.max(...ways.filter((d) => clashNow.ids.includes(d.id)).map((d) => d.extent.z1)) : Infinity };
  /** Maintenance acted out instead of the morning: which round, its tasks in order, the one shown, and where they come to it from. */
  const [chores, setChores] = useState<{ round: Round; ids: string[]; at: number; from: Pt | null } | null>(() => (showChore ? { round: "one", ids: [showChore], at: 0, from: null } : null));
  const upkeep = useMemo(() => allTasks(app.maintenance), [app.maintenance]), choreWho = pov ?? 0;
  const choreList = (chores?.ids ?? []).flatMap((id) => upkeep.find((t) => t.id === id) ?? []), choreTask = choreList[chores?.at ?? 0];
  const ground = useMemo(() => (routineOn && chores ? floorPlan(about, yardOpen) : null), [routineOn && !!chores, about, yardOpen]);
  const steps = choreTask && [choreTask.id, choreTask.title, choreTask.notes, choreTask.spots.join()].join("|"), whoNames = routine.people.map((p) => p.name);
  const chore = useMemo(() => (ground && choreTask ? planChore(choreTask, choreWho, whoNames, ground, about, chores?.from) : null), [ground, steps, choreWho, whoNames.join(), chores?.from]);
  const plan = useMemo(() => (routineOn ? (chores ? chore : planRoutine(routine, about, yardOpen)) : null), [routineOn, !!chores, chore, routine, about, yardOpen]);
  // A new task starts from its beginning.
  const choreId = chore?.task.id;
  useLayoutEffect(() => { if (chores) scrub(0); }, [choreId, choreWho, !!chores]);
  const lateOnes = upkeep.filter((t) => canShow(t) && isLate(t, singaporeDay()));
  function pickRound(round: Round) {
    const list = roundOf(round === "due" ? lateOnes : upkeep.filter((t) => t.every === round), about);
    setPlaying(false); setChores({ round, ids: list.map((t) => t.id), at: 0, from: null });
  }
  /** On to another task of the round, walking there from where they are. */
  function nextChore(by: number) {
    const last = chore?.people[chore.who].stops.at(-1)?.stand ?? null;
    setChores((c) => (c && c.at + by >= 0 && c.at + by < c.ids.length ? { ...c, at: c.at + by, from: by > 0 ? last : null } : c));
  }
  function startChores() {
    if (routineOn && chores) return setRoutineOn(false);
    if (!chores) { const t = roundOf(lateOnes, about)[0] ?? upkeep.find((q) => q.id === "mt_drainage") ?? upkeep.find(canShow); setChores({ round: "one", ids: t ? [t.id] : [], at: 0, from: null }); }
    watchChores();
  }
  /** Through their eyes, to start with. */
  function watchChores() { setPov(choreWho); setFollow(choreWho); setRoutineOn(true); if (!walk) setView("walk"); }
  useEffect(() => {
    if (!showChore) return;
    watchChores();
    const t = setTimeout(() => { setShowInfo(false); setPlaying(true); }, 1500);
    return () => clearTimeout(t);
  }, []);
  const choreDone = (t: MaintenanceTask) => t.lastDone === singaporeDay();
  const tickChore = (t: MaintenanceTask) => save("maintenance", choreDone(t) ? { ...t, lastDone: t.prevDone || "", prevDone: "" } : { ...t, lastDone: singaporeDay(), prevDone: t.lastDone || "" });
  const scrub = (min: number) => { routineAt.current = min; setRoutineMin(min); };
  useEffect(() => { if (plan && (routineAt.current < plan.from || routineAt.current > plan.to)) scrub(plan.from); }, [plan]);
  const looks = routine.people.map((p, i) => p.look ?? (i ? "dress" : "shirt")) as ("shirt" | "dress")[];
  /** At the end of what's playing: on to the next task, or stop. */
  const ended = () => { if (chores && chores.at < chores.ids.length - 1) nextChore(1); else setPlaying(false); };
  const routineNow = useRef({ ended, looks, pov, plan, playing, fast, follow, focus: focus as string | null });
  routineNow.current = { ended, looks, pov, plan, playing: playing && routineOn, fast, follow, focus: flat || walk ? null : focus };
  /** The piece held on, and where on the view: its card opens there. And the one just hidden from its card. */
  const [picked, setPicked] = useState<{ key: string; x: number; y: number } | null>(null);
  const [justHid, setJustHid] = useState<Piece | null>(null);
  /** The room the photo tour of the show flat is open at, over the 3D view. */
  const [touring, setTouring] = useState<string | null>(null);
  /** Saving the layout as a new version for the mood board. */
  const [updating, setUpdating] = useState(false);
  /** The view being rendered: its picture, the room it's in, whether its window is open, and the render once it's started. */
  const [shot, setShot] = useState<(Shot & { room: string }) | null>(null);
  const [shotOpen, setShotOpen] = useState(false);
  const [renderId, setRenderId] = useState<string | null>(null);
  useFirstVersion();
  /**
   * Walking with a mouse: the view follows it (the browser holds the pointer, a dot marks the middle, clicks land there).
   * Not while something on the page needs the pointer. `wantsMouse`: whether to take it again after that.
   */
  const roaming = walk && !romOpen && !measure && !arrange && !routineOn && !guide && !trying && !picked && !touring && !updating && !adding && !library && !shotOpen;
  const [mouseHeld, setMouseHeld] = useState(false);
  const wantsMouse = useRef(false), dot = useRef<HTMLDivElement>(null);
  const live = useRef({ roaming, arrange, counter: trying === "coffee" || trying === "dispenser", measure, snap, shown, home, showFurniture, yardOpen, picked, touring, updating: updating || adding || !!library || shotOpen, guide });
  live.current = { roaming, arrange, counter: trying === "coffee" || trying === "dispenser", measure, snap, shown, home, showFurniture, yardOpen, picked, touring, updating: updating || adding || !!library || shotOpen, guide };
  const doors = useRef<Doors>({ open: new Set(), at: new Map() });
  const api = useRef<{ setView: (v: ViewName) => void; room: ReturnType<typeof buildScene>; cancelRuler: () => boolean; goTo: (id: string) => void; goToWindow: (w: SunWindow) => void; goToRom: (s: RomSpot) => void; face: (p: Piece) => void; showDoors: (list: DoorWay[]) => void; holdMouse: (on: boolean) => void; zoom: (k: number) => void; spotFor: (what: "hold" | "door") => { x: number; y: number } | null; snap: () => Shot } | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => { localStorage.setItem("reno.3dFurniture", showFurniture ? "on" : "off"); if (api.current) api.current.room.furniture.visible = showFurniture; }, [showFurniture]);
  useEffect(() => { localStorage.setItem("reno.3dShowLabels", showLabels ? "on" : "off"); if (api.current) api.current.room.labels.visible = showLabels; }, [showLabels]);
  useEffect(() => { if (arrange) { setShowFurniture(true); setShowInfo(true); setMeasure(false); setLayers(false); setSunOn(false); setRoutineOn(false); setLookOut(false); } else setSelected(null); }, [arrange]);
  useEffect(() => { if (measure) { setArrange(false); setLayers(false); setSunOn(false); setRoutineOn(false); setLookOut(false); setShowInfo(true); } else api.current?.cancelRuler(); }, [measure]);
  useEffect(() => { if (layers) { setArrange(false); setMeasure(false); setSunOn(false); setRoutineOn(false); setLookOut(false); setShowFurniture(true); setShowInfo(true); } else setSelected(null); }, [layers]);
  useEffect(() => { if (sunOn) { setArrange(false); setMeasure(false); setLayers(false); setRoutineOn(false); setLookOut(false); setShowInfo(true); } }, [sunOn]);
  useEffect(() => {
    setFollow(routineOn && walk ? pov : null);
    if (!routineOn) return;
    setArrange(false); setMeasure(false); setLayers(false); setSunOn(false); setLookOut(false); setShowFurniture(true); setShowInfo(true);
    if (!flat && !walk) { setView("overview"); setFocus(WHOLE_FLAT); }
  }, [routineOn]);
  // Playing is for one of them at a time, and stops when its tool does.
  useEffect(() => { setPlaying(false); }, [sunOn, routineOn]);
  const sunMinNow = useRef(sunMin);
  sunMinNow.current = sunMin;
  useEffect(() => {
    if (!playing || !sunOn) return;
    const t = setInterval(() => setSunMin(sunMinNow.current >= 1155 ? 405 : sunMinNow.current + 5), 120);
    return () => clearInterval(t);
  }, [playing, sunOn]);
  /** Play or pause; playing tucks the panel away so the view is clear. */
  const togglePlay = () => {
    if (!playing) {
      setShowInfo(false);
      if (routineOn && plan && routineAt.current >= plan.to - 0.01) scrub(plan.from);
    }
    setPlaying(!playing);
  };
  useEffect(() => {
    if (!doorsOn) return;
    setArrange(false); setMeasure(false); setLayers(false); setSunOn(false); setRoutineOn(false); setLookOut(false); setShowFurniture(true); setShowInfo(true);
    // Doors go back to how they were once it's put away.
    const was = new Set(doors.current.open);
    return () => { doors.current.open = was; setClashAt(null); };
  }, [doorsOn]);
  useEffect(() => { if (measure || layers || sunOn || routineOn || lookOut || arrange) setDoorsOn(false); }, [measure, layers, sunOn, routineOn, lookOut, arrange]);
  useEffect(() => { setClashAt(null); }, [sceneId]);
  /** Of these doors, opens the ones in `ids` and shuts the rest. An inside door is drawn open, so it's the other way round. */
  function openDoors(list: DoorWay[], ids: Set<string>) {
    const { open } = doors.current;
    for (const d of list) if (ids.has(d.id) !== d.drawnOpen) open.add(d.id); else open.delete(d.id);
    stirred.current = performance.now();
  }
  function pickClash(c: Clash | null) {
    setClashAt(c?.key ?? null);
    openDoors(ways, new Set(c?.ids));
    if (c) api.current?.showDoors(ways.filter((d) => c.ids.includes(d.id)));
    else if (clashNow && !walk) api.current?.setView(viewNow); // back out to all of it
  }
  // The ROM's panel takes the place of whatever tool was open, and the other way round.
  useEffect(() => { if (romOpen) { setDoorsOn(false); setArrange(false); setMeasure(false); setLayers(false); setSunOn(false); setRoutineOn(false); setLookOut(false); setTrying(null); setShowFurniture(true); setShowInfo(true); } }, [romOpen]);
  useEffect(() => { if (doorsOn || measure || layers || sunOn || routineOn || lookOut || arrange || trying) setRomOpen(false); }, [doorsOn, measure, layers, sunOn, routineOn, lookOut, arrange, trying]);
  useEffect(() => { if (lookOut) { setArrange(false); setMeasure(false); setLayers(false); setSunOn(false); setRoutineOn(false); setShowInfo(true); } }, [lookOut]);
  // (Closed a moment later, so the Esc that closes the tour doesn't close this view too.) The page stays still under both.
  useEffect(() => { if (!touring && !updating && !adding && !library && !shotOpen) document.body.style.overflow = "hidden"; }, [touring, updating, adding, library, shotOpen]);
  useEffect(() => { setPicked(null); }, [arrange, measure, sceneId]);
  useEffect(() => {
    if (!justHid) return;
    const t = setTimeout(() => setJustHid(null), 8000);
    return () => clearTimeout(t);
  }, [justHid]);
  useEffect(() => { setSelected(placed.current?.room === sceneId ? placed.current.key : null); setArrange((a) => a && !flat && !walk); setRulers([]); setPending(false); }, [sceneId]);
  useEffect(() => { localStorage.setItem("reno.3dWalls", low ? "low" : "full"); api.current?.room.setLow(low); }, [low]);
  useEffect(() => { api.current?.setView(viewNow); }, [viewNow]);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setError("This browser can't show 3D (WebGL is off).");
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, sharpness));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false; // drawn again only when something that casts one moves
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.localClippingEnabled = true;
    el.appendChild(renderer.domElement);
    renderer.domElement.className = "room3d-canvas";

    const room = buildScene(focus, names, walk, yardOpen, themeOf(live.current.home.look3d), unitOf(live.current.home.address), floorOf(live.current.home.floor));
    setOpenings(room.roomOpenings);
    room.furniture.visible = showFurniture;
    room.labels.visible = showLabels;
    room.setLow(low);
    const camera = new THREE.PerspectiveCamera(50, 1, NEAR, FAR);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    // For the guide: how far you turn, zoom and slide the view by hand (and the glide after you let go), not when a button changes it.
    let grip: { az: number; polar: number; far: number; at: THREE.Vector3 } | null = null;
    const gripNow = () => ({ az: controls.getAzimuthalAngle(), polar: controls.getPolarAngle(), far: controls.getDistance(), at: controls.target.clone() });
    controls.addEventListener("start", () => { grip = gripNow(); });
    controls.addEventListener("change", () => {
      if (!grip || !live.current.guide) return;
      const was = grip, now = (grip = gripNow()), az = Math.abs(now.az - was.az);
      didMove.current("turn", (Math.min(az, 2 * Math.PI - az) + Math.abs(now.polar - was.polar)) / 0.6);
      didMove.current("zoom", Math.abs(Math.log(now.far / was.far)) / 0.3);
      didMove.current("pan", now.at.distanceTo(was.at) / now.far / 0.12);
    });

    // Walking: where you stand (plan mm) and look (radians; yaw 0 = up the plan, clockwise), and the keys held down.
    const me = { x: 0, y: 0, yaw: 0, pitch: 0 }, held = new Set<string>();
    let inRoomId = "";
    const enter = (id: string) => { if (id !== inRoomId) setHere((inRoomId = id)); };
    /** The main door and gate open as you walk up to them and shut behind you, unless you opened them yourself. */
    let out = false;
    setOutside(false);
    const opened = new Set<string>();
    const frontDoor = (on: boolean) => {
      const { open } = doors.current;
      if (on) { for (const d of FRONT_DOOR) if (!open.has(d)) { open.add(d); opened.add(d); } } else if (opened.size) { for (const d of opened) open.delete(d); opened.clear(); }
    };
    const stepOut = (on: boolean) => { if (on !== out) setOutside((out = on)); };
    const goTo = (id: string) => {
      frontDoor(false);
      stepOut(id === LIFT);
      if (id === LIFT) { Object.assign(me, { x: LIFT_START.x, y: LIFT_START.y, yaw: (LIFT_START.look * Math.PI) / 180, pitch: 0 }); return enter(WALK_START); }
      const { eye } = ROOMS3D[id];
      Object.assign(me, { x: eye.x, y: eye.y, yaw: (eye.look * Math.PI) / 180, pitch: 0 });
      enter(id);
    };
    const goToRom = (s: RomSpot) => {
      const at = ROM_SPOTS[s];
      frontDoor(false); stepOut(false);
      Object.assign(me, { x: at.x, y: at.y, yaw: (at.look * Math.PI) / 180, pitch: -0.05 });
      enter(at.room);
    };
    /** Up to a window, looking straight out, with its curtains open. */
    const goToWindow = ({ o, out, room: id }: SunWindow) => {
      const along = out[1] !== 0, x = (o.x0 + o.x1) / 2, y = (o.y0 + o.y1) / 2;
      Object.assign(me, {
        x: along ? x : (out[0] > 0 ? o.x0 : o.x1) - out[0] * AT_WINDOW, y: along ? (out[1] > 0 ? o.y0 : o.y1) - out[1] * AT_WINDOW : y,
        yaw: Math.atan2(out[0], -out[1]), pitch: -0.06,
      });
      frontDoor(false); stepOut(false);
      for (const d of [...doors.current.open]) if (d.startsWith("curtain:")) doors.current.open.delete(d);
      enter(id);
    };
    let coneFov = 0;
    /** How far you've walked (m), and whether you're walking now: your legs, in a mirror. */
    let strode = 0, stepping = false;
    /** Seeing through someone's eyes in the routine: whose, and which way they faced a moment ago. */
    let ride: { who: number; yaw: number; tilt: number } | null = null, off: [number, number] = [0, 0], eyes = EYE;
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    const rideWith = (who: number, p: Person, dt: number, job?: { eye: THREE.Vector3; at: THREE.Vector3 }) => {
      const { looks: as, playing } = routineNow.current, at = eyesIn(as[who], p.pose, p.seat, p.k), start = ride?.who !== who;
      if (job) {
        // Their eyes go where their head does, and down (or up) to their hands.
        at.high = job.eye.y + 0.02;
        const far = Math.max(0.12, Math.hypot(job.at.x - job.eye.x, job.at.z - job.eye.z)), to = Math.max(-1.5, Math.min(1.25, Math.atan2(job.at.y - at.high, far) - 0.2)); // clear of the bar below
        const want = p.job ? -0.12 + (to + 0.12) * p.k : -0.12;
        at.tilt = start ? want : ride!.tilt + (want - ride!.tilt) * (1 - Math.exp(-6 * dt));
      }
      if (start) { me.yaw = p.yaw; me.pitch = at.tilt; eyes = at.high; } else { me.yaw += wrap(p.yaw - ride!.yaw); me.pitch += at.tilt - ride!.tilt; }
      ride = { who, yaw: p.yaw, tilt: at.tilt };
      // Looking about by dragging, then slowly back to the way they're facing.
      if (playing && !looks.size) { const k = 1 - Math.exp(-0.9 * dt); me.yaw += wrap(p.yaw - me.yaw) * k; me.pitch += (at.tilt - me.pitch) * k; }
      frontDoor(false); stepOut(false);
      const back = (at.back - 0.09) * 1000;
      me.x = p.x - Math.sin(p.yaw) * back; me.y = p.y + Math.cos(p.yaw) * back; off = p.stand;
      if (job) {
        const [x, y] = room.toPlan(job.eye), near = p.job?.side === "front" ? Math.max(0, 480 - Math.hypot(job.at.x - job.eye.x, job.at.z - job.eye.z) * 1000) * p.k : 0, on = 60 - near; // not with their nose against it
        me.x = x + Math.sin(p.yaw) * on; me.y = y - Math.cos(p.yaw) * on;
      }
      eyes += (at.high - eyes) * (1 - Math.exp(-12 * dt));
      const id = roomAt(p.stand);
      if (id) enter(id);
      lookOutFrom();
    };
    const lookOutFrom = () => {
      camera.position.copy(room.P(me.x, me.y)).setY(eyes);
      camera.rotation.set(me.pitch, -me.yaw, 0, "YXZ");
      you.current?.setAttribute("transform", `translate(${me.x} ${me.y}) rotate(${(me.yaw * 180) / Math.PI})`);
    };
    const walkOn = (dt: number) => {
      const on = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0);
      // Turning and looking up or down slow as you zoom in, so the picture moves at the same pace.
      const turn = 1.8 * dt * Math.min(1, camera.fov / WALK_FOV.start);
      me.yaw += (on("KeyE", "ArrowRight") - on("KeyQ", "ArrowLeft")) * turn;
      me.pitch = Math.max(-1.4, Math.min(1.4, me.pitch + (on("KeyR") - on("KeyF")) * turn));
      let ahead = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown") - stick.current.y;
      let side = on("KeyD") - on("KeyA") + stick.current.x;
      // The routine does the walking.
      const push = routineNow.current.plan ? 0 : Math.hypot(ahead, side);
      if (push > 1) { ahead /= push; side /= push; }
      // Done looking through their eyes: left standing where they stood.
      if (ride && (routineNow.current.follow !== ride.who || !routineNow.current.plan)) { ride = null; [me.x, me.y] = off; }
      stepping = push > 0;
      if (push) {
        const step = (on("ShiftLeft", "ShiftRight") ? 3 : 1.5) * 1000 * dt, sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
        const to = walkStep([me.x, me.y], (ahead * sin + side * cos) * step, (side * sin - ahead * cos) * step, live.current.showFurniture ? live.current.shown : [], live.current.yardOpen);
        didMove.current("step", Math.hypot(to[0] - me.x, to[1] - me.y) / 1200);
        strode += Math.hypot(to[0] - me.x, to[1] - me.y) / 1000;
        const went = to[1] - me.y;
        [me.x, me.y] = to;
        const id = roomAt(to);
        if (id) { enter(id); stepOut(false); } else if (inCorridor(to)) stepOut(true);
        const atDoor = to[0] > 1800 && to[0] < 5400;
        if (atDoor && to[1] > 7900 && to[1] < 10900 && (went > 0 ? to[1] < 8700 : went < 0)) frontDoor(true);
        else if (!atDoor || to[1] < 7100 || to[1] > 10400) frontDoor(false);
      }
      if (!ride) { const { pov: as, looks: l } = routineNow.current; eyes += ((as === null ? EYE : eyesOf(l[as])) - eyes) * (1 - Math.exp(-6 * dt)); lookOutFrom(); }
      const wide = Math.round((Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) * 360) / Math.PI);
      if (cone.current && (wide !== coneFov || !cone.current.dataset.fov)) { cone.current.setAttribute("d", conePath((coneFov = wide))); cone.current.dataset.fov = `${wide}`; }
    };

    let flatPlan = false;
    const setView = (v: ViewName) => {
      grip = null;
      controls.enabled = v !== "walk";
      if (v === "walk") {
        camera.fov = WALK_FOV.start;
        setZoomEnd(null);
        camera.updateProjectionMatrix();
        return;
      }
      // Step back on tall, narrow screens so the whole room fits.
      const fit = Math.max(1, 1.05 / camera.aspect);
      controls.enableZoom = controls.enablePan = v !== "eye";
      controls.minDistance = v === "eye" ? 0 : 1;
      controls.maxDistance = v === "eye" ? Infinity : room.size * 3 + 5;
      controls.maxPolarAngle = v === "eye" ? Math.PI : Math.PI / 2 - 0.05;
      controls.rotateSpeed = v === "eye" ? -0.35 : 1;
      if (v === "eye") {
        camera.fov = 75;
        camera.position.copy(room.eye);
        controls.target.copy(room.eye).addScaledVector(room.eyeDir, 0.01);
      } else if (v === "top") {
        // A flat plan: seen from so far up that nothing leans, up the plan always up the screen.
        const box = new THREE.Box3().setFromPoints((room.flat ? FLAT.outer : ROOMS3D[focus].outline).map(([x, y]) => room.P(x, y))), w = box.max.x - box.min.x, d = box.max.z - box.min.z;
        const wide = camera.aspect > 1, half = Math.max(d * (wide ? 0.68 : 0.6), (w / camera.aspect) * 0.54);
        const far = half / Math.tan((PLAN_FOV * Math.PI) / 360);
        camera.fov = PLAN_FOV;
        box.getCenter(controls.target).setY(0);
        if (wide) controls.target.z -= half * 0.16; // clear of the tools
        controls.minDistance = far / 12; controls.maxDistance = far * 2.5;
        // Turned to the top before it's still, or the glide from before would lean it.
        controls.enableDamping = false;
        controls.enableRotate = true;
        camera.position.copy(controls.target).add(new THREE.Vector3(0, far, 0.0001 * far));
        controls.update();
      } else {
        camera.fov = 50;
        controls.target.set(0, room.flat ? 0 : 0.9, 0);
        const k = room.flat ? 0.75 : 1;
        camera.position.set(room.size * 0.55 * k, room.size * 1.05 * k, room.size * 1.25 * k).multiplyScalar(fit).add(controls.target);
      }
      flatPlan = v === "top";
      controls.enableRotate = !flatPlan;
      controls.enableDamping = !flatPlan;
      controls.mouseButtons.LEFT = flatPlan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      controls.touches.ONE = flatPlan ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
      if (!flatPlan) { camera.near = NEAR; camera.far = FAR; }
      camera.updateProjectionMatrix();
      controls.update();
    };
    /** Stands you (or the camera) in front of a piece, looking at it. */
    const face = (p: Piece) => {
      const a = (p.rot * Math.PI) / 180, out: Pt = [-Math.sin(a), Math.cos(a)], mid = ((p.z0 ?? 0) + p.h) / 2000;
      if (walk) {
        frontDoor(false); stepOut(false);
        Object.assign(me, { x: p.x + out[0] * 1300, y: p.y + out[1] * 1300, yaw: Math.atan2(-out[0], out[1]), pitch: Math.atan2(mid - EYE - 0.15, 1.3) });
        const id = roomAt([me.x, me.y]);
        return id && enter(id);
      }
      setView("overview");
      const far = (counterKind(p) ? 1.6 : 1.35) * Math.max(1, 0.8 / camera.aspect);
      // A little to one side and above, with the piece held clear of the bar below.
      controls.target.copy(room.P(p.x, p.y)).setY(mid - 0.14);
      camera.position.copy(room.P(p.x + (out[0] * 0.95 - out[1] * -0.3) * far * 1000, p.y + (out[1] * 0.95 + out[0] * -0.3) * far * 1000)).setY(mid + 0.12);
      controls.update();
    };
    /** Brings doors into the middle of the view, seen from above the side they open to. */
    const showDoors = (list: DoorWay[]) => {
      if (walk || !list.length || !controls.enablePan) return;
      const all = new THREE.Box3(), way = new THREE.Vector3(), middle = new THREE.Vector3(), was = new THREE.Vector3();
      for (const d of list) {
        const [shut, open] = [d.steps[0], d.steps[d.steps.length - 1]].map((s) => new THREE.Box3().setFromPoints(s.flatMap((b) => b.pts.map(([x, y]) => room.P(x, y)))));
        all.union(shut).union(open);
        way.add(open.getCenter(middle)).sub(shut.getCenter(was));
      }
      all.getCenter(middle);
      const back = camera.position.clone().sub(controls.target), size = all.getSize(was).length();
      if (!flatPlan) {
        // (Ones that open towards each other have no such side.)
        if (way.length() < 0.3) way.set(0, 0, 1);
        back.copy(way.setY(0).normalize()).multiplyScalar(0.3).setY(1).setLength(Math.max(4, size * 1.6) * Math.max(1, 0.9 / camera.aspect));
      }
      // On a phone, up clear of the panel.
      if (camera.aspect < 1) middle.addScaledVector(flatPlan ? was.set(0, 0, 1) : was.copy(back).setY(0).normalize(), back.length() * Math.tan((camera.fov * Math.PI) / 360) * 0.5);
      controls.target.copy(middle);
      camera.position.copy(middle).add(back);
      controls.update();
    };
    api.current = { setView, room, cancelRuler: () => false, goTo, goToWindow, goToRom, face, showDoors, holdMouse: () => {}, zoom: () => {}, spotFor: () => null, snap: () => snap() };
    if (walk) { if (toWindow.current) goToWindow(toWindow.current); else if (toRom.current) goToRom(toRom.current); else goTo(toLift.current ? LIFT : flat ? WALK_START : focus); }
    toWindow.current = null; toLift.current = false; toRom.current = null;

    // Walking with a mouse: the browser hides the pointer and tells us only how far it moved. Esc lets it go; a click takes it again.
    const holding = () => document.pointerLockElement === renderer.domElement;
    let freedAt = -1e9, cannotHold = !renderer.domElement.requestPointerLock, clicked = false, again = 0;
    const ask = () => { try { (renderer.domElement.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* onRefused hears of it */ } };
    const holdMouse = (on: boolean, byClick = false) => {
      clearTimeout(again); again = 0;
      if (!on) { if (holding()) document.exitPointerLock(); return; }
      if (cannotHold || holding()) return;
      clicked = byClick; wantsMouse.current = true;
      ask();
    };
    const onHeld = () => {
      const on = holding();
      if (on && !live.current.roaming) return document.exitPointerLock();
      if (on) { clearTimeout(again); again = 0; }
      // Let go by Esc or by switching away, not by us: leave it be until the next click.
      else if (live.current.roaming) { wantsMouse.current = false; freedAt = performance.now(); }
      looks.clear(); dropPress();
      renderer.domElement.style.cursor = "";
      setMouseHeld(on);
    };
    /** Browsers refuse for a second or so after Esc: once more then. Refused a click twice: it can't here, so dragging it is. */
    const onRefused = () => {
      if (!clicked) return;
      if (again) { cannotHold = true; return; }
      again = window.setTimeout(() => { if (live.current.roaming && !holding()) ask(); }, 1300);
    };
    document.addEventListener("pointerlockchange", onHeld);
    document.addEventListener("pointerlockerror", onRefused);
    api.current.holdMouse = holdMouse;

    // Arrange: press on a piece to pick it, drag to slide it across the floor (kept inside its room).
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    // Something on the counter slides at its height, so it stays under the finger.
    const aim = (e: { clientX: number; clientY: number }, high = 0) => {
      floorPlane.constant = -high / 1000;
      const r = renderer.domElement.getBoundingClientRect();
      if (holding()) ndc.set(0, 0); // the dot in the middle
      else ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(floorPlane, new THREE.Vector3());
    };
    const onDown = (e: PointerEvent) => {
      if (!(live.current.arrange || live.current.counter) || e.button !== 0 || e.target !== renderer.domElement || !room.furniture.visible) return;
      aim(e);
      let o: THREE.Object3D | null = ray.intersectObjects(room.furniture.children.filter((g) => g.visible), true)[0]?.object ?? null;
      while (o && !o.userData.key) o = o.parent;
      const piece = o && live.current.shown.find((p) => p.key === o!.userData.key);
      if (!piece || (!live.current.arrange && !counterKind(piece))) return;
      e.stopPropagation();
      e.preventDefault();
      if (live.current.arrange) setSelected(piece.key);
      const high = counterKind(piece) ? COUNTER.top : 0, from = aim(e, high);
      let at: { x: number; y: number } | null = null;
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        const to = aim(ev, high);
        if (!from || !to) return;
        const start = room.P(piece.x, piece.y).add(to).sub(from);
        const [x, y] = room.toPlan(start);
        at = keepIn(piece, x, y);
        // The group is made again when the selection changes, so find it by its key each time.
        const g = room.furniture.children.find((c) => c.userData.key === piece.key);
        g?.position.copy(room.P(at.x, at.y));
        setDragAt({ key: piece.key, ...at });
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        setDragAt(null);
        if (at && (at.x !== piece.x || at.y !== piece.y)) place(piece, { x: at.x, y: at.y });
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };
    el.addEventListener("pointerdown", onDown, true);

    // Measure: a tap or click (not a drag, which still turns the view) puts down one end, the next the other.
    // Each end catches on a corner or edge near it, or lands on whatever is under it (wall, floor, furniture),
    // or the floor; Shift keeps it straight.
    let start: THREE.Vector3 | null = null;
    const seen = (o: THREE.Object3D | null) => {
      for (; o; o = o.parent) if (!o.visible || o === room.rulers || o === room.rulerNow) return false;
      return true;
    };
    const pickPoint = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      const caught = live.current.snap
        ? findSnap(room.scene, (o) => o === room.rulers || o === room.rulerNow, camera, { x: e.clientX - r.left, y: e.clientY - r.top }, { w: r.width, h: r.height }, e.pointerType === "mouse" ? 16 : 28, start)
        : null;
      aim(e);
      const hit = caught ? undefined : ray.intersectObject(room.scene, true).find((h) => (h.object as THREE.Mesh).isMesh && seen(h.object) && !clippedAt(h.object as THREE.Mesh, h.point));
      const p = caught ? caught.point.clone() : hit ? hit.point.clone() : ray.ray.intersectPlane(floorPlane, new THREE.Vector3());
      if (!p) return null;
      // Just off the surface, so the dot isn't buried in it.
      if (hit?.face) p.addScaledVector(hit.face.normal.clone().transformDirection(hit.object.matrixWorld), 0.003);
      if (start && e.shiftKey) {
        const d = p.clone().sub(start), ax = (["x", "y", "z"] as const).reduce((a, k) => (Math.abs(d[k]) > Math.abs(d[a]) ? k : a), "x" as "x" | "y" | "z");
        p.copy(start);
        p[ax] += d[ax];
      }
      return { p, caught };
    };
    const cancelRuler = () => {
      const had = !!start || room.rulerNow.children.length > 0;
      start = null;
      clearGroup(room.rulerNow);
      setPending(false);
      return had;
    };
    const downs = new Map<number, { x: number; y: number }>();
    let multi = false;
    const onMeasureDown = (e: PointerEvent) => {
      if (!live.current.measure || e.target !== renderer.domElement) return;
      downs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (downs.size > 1 || e.button !== 0) multi = true;
    };
    const onMeasureUp = (e: PointerEvent) => {
      const d = downs.get(e.pointerId);
      if (!d) return;
      downs.delete(e.pointerId);
      const tap = !multi && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6;
      if (!downs.size) multi = false;
      if (!tap || !live.current.measure) return;
      const p = pickPoint(e)?.p;
      if (!p) return;
      clearGroup(room.rulerNow);
      if (!start) {
        start = p;
        drawRuler(room.rulerNow, p);
        setPending(true);
      } else {
        const a = start;
        start = null;
        setPending(false);
        setRulers((r) => [...r, { a, b: p }]);
      }
    };
    const onMeasureMove = (e: PointerEvent) => {
      // With a mouse: the dot (or the line from the first end) follows the pointer.
      if (!live.current.measure || e.pointerType !== "mouse" || e.buttons) return;
      const to = pickPoint(e);
      clearGroup(room.rulerNow);
      if (to) {
        drawRuler(room.rulerNow, start ?? to.p, start ? to.p : undefined);
        if (to.caught) drawSnap(room.rulerNow, to.caught);
      }
      else if (start) drawRuler(room.rulerNow, start);
    };
    const onMeasureLeave = () => {
      if (!live.current.measure) return;
      clearGroup(room.rulerNow);
      if (start) drawRuler(room.rulerNow, start);
    };
    api.current.cancelRuler = cancelRuler;
    el.addEventListener("pointerdown", onMeasureDown);
    el.addEventListener("pointermove", onMeasureMove);
    el.addEventListener("pointerleave", onMeasureLeave);
    window.addEventListener("pointerup", onMeasureUp);
    window.addEventListener("pointercancel", onMeasureUp);

    // A tap or click (not a drag) opens or shuts the door or drawer it's on, or shows a piece of furniture's card; holding shows any piece's card.
    // Not while arranging or measuring.
    const pieceAt = (e: { clientX: number; clientY: number }) => {
      if (live.current.arrange || live.current.measure || !live.current.showFurniture) return null;
      aim(e);
      const hit = ray.intersectObject(room.scene, true).find((h) => (h.object as THREE.Mesh).isMesh && seen(h.object) && !clippedAt(h.object as THREE.Mesh, h.point));
      let o: THREE.Object3D | null = hit?.object ?? null;
      const door = doorOf(o);
      while (o && !o.userData.key) o = o.parent;
      return o ? { key: o.userData.key as string, door, stone: !!hit?.object.userData.stone } : null;
    };
    let press: { id: number; x: number; y: number; hold: number } | null = null;
    const dropPress = () => { clearTimeout(press?.hold); press = null; };
    /** Still down in the same place: shows the card, and letting go then does nothing more. */
    const onHold = () => {
      const at = press;
      press = null;
      const hit = at && pieceAt({ clientX: at.x, clientY: at.y });
      if (!hit) return;
      const r = el.getBoundingClientRect();
      setPicked({ key: hit.key, ...(holding() ? { x: r.width / 2, y: r.height / 2 } : { x: at.x - r.left, y: at.y - r.top }) });
      navigator.vibrate?.(15);
      didMove.current("hold");
    };
    const onDoorDown = (e: PointerEvent) => {
      // A second finger means pinching, not tapping.
      const first = !press && e.isPrimary && e.button === 0 && e.target === renderer.domElement;
      dropPress();
      if (first) press = { id: e.pointerId, x: e.clientX, y: e.clientY, hold: window.setTimeout(onHold, HOLD_MS) };
    };
    const onDoorUp = (e: PointerEvent) => {
      const from = press;
      if (e.pointerId !== from?.id) return;
      dropPress();
      if (e.type !== "pointerup" || Math.hypot(e.clientX - from.x, e.clientY - from.y) >= 6) return;
      if (e.pointerType === "mouse" && live.current.roaming && !holding() && !cannotHold) return holdMouse(true, true);
      const was = live.current.picked, hit = pieceAt(e), { open } = doors.current;
      setPicked(null);
      // Furniture without doors shows its card on a tap too.
      if (hit && !hit.door && !was) {
        const p = live.current.shown.find((q) => q.key === hit.key), r = el.getBoundingClientRect();
        if (p && (p.product || hit.stone || p.key === HEATER_KEY || counterKind(p) || p.cat === "Pipes" || p.cat === "Landscaping" || replaceType(p))) { setPicked({ key: hit.key, ...(holding() ? { x: r.width / 2, y: r.height / 2 } : { x: e.clientX - r.left, y: e.clientY - r.top }) }); didMove.current("hold"); }
      }
      if (!hit?.door) return;
      if (!open.delete(hit.door)) open.add(hit.door);
      didMove.current("door");
    };
    // For the guide: something in plain sight to hold on or open, the nearest to the middle; the same one for as long as it's in sight.
    let mark: { what: string; o: THREE.Object3D; id: string } | null = null, lookedAt = 0;
    const middle = new THREE.Vector3(), bounds = new THREE.Box3();
    const onScreen = (o: THREE.Object3D) => {
      const r = renderer.domElement.getBoundingClientRect(), p = bounds.setFromObject(o).getCenter(middle).project(camera);
      return p.z > 1 || Math.abs(p.x) > 0.9 || Math.abs(p.y) > 0.9 ? null : { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height, off: Math.hypot(p.x, p.y) };
    };
    const inSight = (what: string, id: string, at: { x: number; y: number }) => {
      if (document.elementFromPoint(at.x, at.y) !== renderer.domElement) return false;
      const hit = pieceAt({ clientX: at.x, clientY: at.y });
      return (what === "door" ? hit?.door : hit?.key) === id;
    };
    api.current.spotFor = (what) => {
      if (mark?.what === what && mark.o.parent) {
        const at = onScreen(mark.o);
        if (at && inSight(what, mark.id, at)) return at;
      }
      mark = null;
      if (performance.now() - lookedAt < 500) return null;
      lookedAt = performance.now();
      const all: { o: THREE.Object3D; id: string; at: NonNullable<ReturnType<typeof onScreen>> }[] = [];
      const consider = (o: THREE.Object3D, id?: string) => { const at = id && onScreen(o); if (at) all.push({ o, id: id!, at }); };
      if (what === "hold") for (const o of room.furniture.children) consider(o, o.userData.key);
      else room.furniture.traverse((o) => consider(o, o.userData.door));
      const best = all.sort((a, b) => a.at.off - b.at.off).slice(0, 40).find((c) => inSight(what, c.id, c.at));
      if (!best) return null;
      mark = { what, o: best.o, id: best.id };
      return best.at;
    };
    // A long press mustn't bring up the browser's own menu.
    const noMenu = (e: Event) => e.preventDefault();
    const onDoorMove = (e: PointerEvent) => {
      // Moved: it's a drag, even if it comes back to where it started.
      if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 6) dropPress();
      if (e.pointerType === "mouse" && !e.buttons && !holding()) renderer.domElement.style.cursor = e.target === renderer.domElement && pieceAt(e) ? "pointer" : "";
    };
    el.addEventListener("contextmenu", noMenu);
    el.addEventListener("pointerdown", onDoorDown);
    el.addEventListener("pointermove", onDoorMove);
    window.addEventListener("pointerup", onDoorUp);
    window.addEventListener("pointercancel", onDoorUp);
    const swingDoors = (dt: number) => {
      // Each door's angle first, then everything hung on it (two pieces can share a door).
      const { open, at } = doors.current, moved = new Set<string>();
      for (const id of new Set([...open, ...at.keys()])) {
        const to = open.has(id) ? 1 : 0, now = at.get(id) ?? 0;
        if (now === to) continue;
        const next = now + (to - now) * (1 - Math.exp(-6 * dt));
        at.set(id, Math.abs(to - next) < 0.002 ? to : next);
        moved.add(id);
      }
      if (!moved.size) return;
      room.furniture.traverse((o) => { if (moved.has(o.userData.door)) turnDoor(o, doors.current); });
      if (sunNow.current) drawSun(room, sunNow.current); // a curtain may have cut off the beams
    };

    // Walking: the view follows the mouse, or drag to look around (it follows your finger), pinch or scroll to zoom, keys to move.
    const zoom = (k: number) => {
      camera.fov = Math.max(WALK_FOV.in, Math.min(WALK_FOV.out, camera.fov * k));
      camera.updateProjectionMatrix();
      setZoomEnd(camera.fov <= WALK_FOV.in ? "in" : camera.fov >= WALK_FOV.out ? "out" : null);
    };
    api.current.zoom = zoom;
    const looks = new Map<number, { x: number; y: number }>();
    const apart = () => { const [a, b] = [...looks.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const onLookDown = (e: PointerEvent) => {
      if (!walk || holding() || looks.size > 1 || e.target !== renderer.domElement) return;
      looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const onLookMove = (e: PointerEvent) => {
      if (holding()) {
        if (e.pointerType !== "mouse") return;
        // Some browsers now and then report one huge jump.
        const k = (camera.fov * Math.PI) / 180 / el.clientHeight, most = (d: number) => Math.max(-250, Math.min(250, d));
        me.yaw += most(e.movementX) * k;
        me.pitch = Math.max(-1.4, Math.min(1.4, me.pitch - most(e.movementY) * k));
        return;
      }
      const from = looks.get(e.pointerId);
      if (!from) return;
      const to = { x: e.clientX, y: e.clientY };
      if (looks.size === 2) {
        const before = apart();
        looks.set(e.pointerId, to);
        const now = apart();
        if (before && now) zoom(before / now);
        return;
      }
      const k = (camera.fov * Math.PI) / 180 / el.clientHeight;
      me.yaw -= (to.x - from.x) * k;
      me.pitch = Math.max(-1.4, Math.min(1.4, me.pitch + (to.y - from.y) * k));
      looks.set(e.pointerId, to);
    };
    const onLookUp = (e: PointerEvent) => { looks.delete(e.pointerId); };
    const onWalkWheel = (e: WheelEvent) => {
      if (!walk) return;
      e.preventDefault();
      zoom(Math.exp(e.deltaY * 0.001));
    };
    const onWalkKey = (e: KeyboardEvent) => {
      if (!walk || live.current.touring || live.current.updating || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.("input, select, textarea")) return;
      if (zoomKey(e)) return zoom(zoomKey(e) > 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
      if (!/^(Key[WASDQERF]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)) return;
      if (e.code.startsWith("Arrow")) e.preventDefault();
      held.add(e.code);
    };
    const onWalkKeyUp = (e: KeyboardEvent) => held.delete(e.code);
    const letGo = () => held.clear();
    el.addEventListener("pointerdown", onLookDown);
    el.addEventListener("wheel", onWalkWheel, { passive: false });
    window.addEventListener("pointermove", onLookMove);
    window.addEventListener("pointerup", onLookUp);
    window.addEventListener("pointercancel", onLookUp);
    window.addEventListener("keydown", onWalkKey);
    window.addEventListener("keyup", onWalkKeyUp);
    window.addEventListener("blur", letGo);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    setView(viewNow);
    window.addEventListener("resize", resize);

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, last = performance.now(), dotAt = 0;
    // The routine: the two people, moved to where they are at its time, with the doors they use.
    const figures = routineNow.current.looks.map(makeFigure), tags: { text: string; sprite: THREE.Sprite | null }[] = COLOURS.map(() => ({ text: "", sprite: null }));
    const lent = new Map<string, boolean>(), centre = new THREE.Vector3();
    let shownKey = "", followed: number | null = null, over: Plan | null = null;
    // Maintenance: where the hands are (easing from spot to spot), and a ring round it.
    const work = new THREE.Vector3(), workAt = new THREE.Vector3(), eyeAt = new THREE.Vector3(); let working = "";
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: "#ff9b3d", transparent: true, opacity: 0.85, depthTest: false }));
    ring.raycast = () => {}; ring.userData.edges = []; ring.renderOrder = 9; ring.visible = false; room.people.add(ring);
    room.people.add(...figures.map((f) => f.root));
    let drawn = routineNow.current.looks.join();
    const redraw = () => {
      if (drawn === routineNow.current.looks.join()) return;
      drawn = routineNow.current.looks.join();
      figures.forEach((f, i) => {
        disposeTree(f.root); room.people.remove(f.root);
        figures[i] = makeFigure(routineNow.current.looks[i]); tags[i] = { text: "", sprite: null };
        room.people.add(figures[i].root);
      });
    };
    // In a mirror you see yourself, head and all: whoever's eyes these are, or whoever you're walking as.
    const glass = mirrors(room.scene, room.furniture, (draw) => {
      const { plan, follow, pov: as } = routineNow.current, who = plan ? follow : as, labels = room.labels.visible, people = room.people.visible;
      const signs = tags.map((t) => t.sprite?.visible), seen = figures.map((f) => f.root.visible);
      if (!plan) redraw();
      const self = walk && who !== null ? figures[who] : null, head = self?.head.visible;
      for (const t of tags) if (t.sprite) t.sprite.visible = false;
      room.labels.visible = false;
      if (self) {
        self.head.visible = true;
        if (!plan) {
          figures.forEach((f) => { f.root.visible = f === self; });
          room.people.visible = true;
          self.root.position.copy(room.P(me.x - Math.sin(me.yaw) * 90, me.y + Math.cos(me.yaw) * 90)); self.root.rotation.y = -me.yaw;
          self.dress(true); self.mug.visible = false;
          self.set("stand", undefined, 0, stepping ? strode : null, 0);
        }
      }
      draw();
      if (self) self.head.visible = head!;
      figures.forEach((f, i) => { f.root.visible = seen[i]; });
      tags.forEach((t, i) => { if (t.sprite) t.sprite.visible = !!signs[i]; });
      room.labels.visible = labels; room.people.visible = people;
    });
    const actOut = (dt: number, secs: number) => {
      const { plan, playing, fast, follow, focus: only } = routineNow.current, { open } = doors.current;
      room.people.visible = !!plan;
      if (!plan) {
        // Doors go back to how they were.
        for (const [d, was] of lent) { if (was) open.add(d); else open.delete(d); }
        lent.clear(); shownKey = ""; followed = null;
        return;
      }
      if (playing) {
        routineAt.current = playOn(plan, routineAt.current, dt * (fast ? 2 : 1));
        if (routineAt.current >= plan.to && over !== plan) { over = plan; routineNow.current.ended(); }
        if (routineAt.current < plan.to) over = null;
      }
      const t = routineAt.current, turned = doorsAt(plan, t);
      for (const d of plan.doors) {
        if (!lent.has(d)) lent.set(d, open.has(d));
        if (turned.has(d)) open.add(d); else open.delete(d);
      }
      let key = "";
      ring.visible = false;
      redraw();
      figures.forEach((f, i) => {
        const p = personAt(plan, i, t), dot = peopleDots.current?.children[i] as SVGElement | undefined;
        const here = p && !p.out && (!only || roomAt([p.x, p.y]) === only);
        f.root.visible = !!here;
        const seeing = walk && follow === i;
        f.head.visible = !seeing;
        if (tags[i].sprite) tags[i].sprite!.visible = !seeing;
        dot?.setAttribute("visibility", here ? "visible" : "hidden");
        key += p ? `${p.act.id}${p.walkingTo}${p.out}/` : "/";
        if (!p || !here) return;
        dot?.setAttribute("transform", `translate(${p.x} ${p.y})`);
        f.root.position.copy(room.P(p.x, p.y));
        f.root.rotation.y = -p.yaw;
        f.dress(p.dressed);
        f.mug.visible = !!p.act.mug && !p.walkingTo;
        f.set(p.pose, p.seat, p.k, p.walked === null ? null : p.walked / 1000, still ? 0 : secs);
        const stop = "task" in plan ? plan.people[i].stops[Math.max(1, plan.people[i].stops.filter((s) => s.go <= t).length - 1)] : null, job = stop?.job;
        if (job) {
          const doing = p.job ?? job, id = `${(plan as Chore).task.id}/${i}`;
          workAt.copy(room.P(doing.p[0], doing.p[1])).setY(doing.p[2] / 1000);
          if (working !== id || p.k < 0.05) { work.copy(workAt); working = id; } else work.lerp(workAt, 1 - Math.exp(-9 * dt));
          if (p.job) f.work(p.job, work, p.k, still ? 0 : secs);
          // Where to look: bright until they've got to it, then faint.
          (ring.material as THREE.MeshBasicMaterial).opacity = t < stop!.settled + 0.02 ? 0.85 : 0.3;
          const size = Math.max(0.09, Math.min(0.28, job.w / 1000)) * (1 + 0.08 * Math.sin(secs * 5));
          ring.visible = true; ring.position.copy(room.P(job.p[0], job.p[1])).setY(job.p[2] / 1000 + 0.01); ring.scale.set(size, size, size);
          ring.rotation.set(job.side === "front" ? 0 : Math.PI / 2, job.side === "front" ? -stop!.yaw : 0, 0);
        }
        const tag = tags[i], text = `${p.act.icon} ${plan.people[i].name}`;
        if (tag.text !== text) {
          if (tag.sprite) { disposeTree(tag.sprite); f.root.remove(tag.sprite); }
          tag.text = text; tag.sprite = label(text, 0.032, true, true);
          tag.sprite.material.sizeAttenuation = false;
          tag.sprite.raycast = () => {}; tag.sprite.userData.edges = [];
          tag.sprite.center.set(0.5, 0);
          f.root.add(tag.sprite);
        }
        // Sized by the picture, not the lens, whose field is tiny in the 2D view.
        const h = 0.062 * Math.tan((camera.fov * Math.PI) / 360), was = tag.sprite!.scale;
        was.set((h * was.x) / was.y, h, 1);
        tag.sprite!.position.y = p.seat === undefined ? f.tall + 0.14 : (p.seat / 1000 + f.tall * 0.6) * p.k + (f.tall + 0.14) * (1 - p.k);
        if (seeing) { tag.sprite!.visible = false; rideWith(i, p, dt, job ? { eye: f.head.getWorldPosition(eyeAt), at: work } : undefined); }
        if (follow === i && !walk) {
          // The view goes along with them, closing in at first.
          const k = 1 - Math.exp(-5 * dt), far = camera.position.distanceTo(controls.target);
          centre.copy(f.root.position).setY(flatPlan ? 0 : 0.8).sub(controls.target).multiplyScalar(k);
          controls.target.add(centre); camera.position.add(centre);
          if (followed !== i && !flatPlan) {
            if (far > 6.5) camera.position.sub(controls.target).multiplyScalar(1 - (1 - 6.3 / far) * k).add(controls.target); else followed = i;
          }
        }
      });
      if (follow === null) followed = null;
      if (playing) key += "task" in plan ? Math.floor(t * 60) : Math.floor(t);
      if (key !== shownKey) { shownKey = key; setRoutineMin(t); }
    };
    // Drawn only as often as there's something new to see: every frame while you move about or something plays, a gentle
    // pace for the air and the film, and once a second otherwise.
    const stood = new THREE.Matrix4(), IDLE = 1000, AMBIENT = 1000 / 15, SHADE = 100;
    let shaded = -Infinity, cutKey = "", slow = 0, drawnAt = 0, wasBusy = false, lens = 0;
    const stir = () => { stirred.current = performance.now(); };
    const STIRS = ["pointerdown", "pointermove", "wheel", "keydown", "keyup", "resize"] as const;
    for (const e of STIRS) window.addEventListener(e, stir, { passive: true, capture: true });
    THREE.DefaultLoadingManager.onLoad = () => remade.current = performance.now(); // a model has come in
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (live.current.touring || document.hidden) return; // out of sight
      const now = performance.now(), swinging = [...new Set([...doors.current.open, ...doors.current.at.keys()])].some((id) => (doors.current.open.has(id) ? 1 : 0) !== (doors.current.at.get(id) ?? 0));
      const acting = !!routineNow.current.plan && routineNow.current.playing, fresh = now - remade.current < 700;
      const busy = acting || swinging || fresh || now - stirred.current < 900 || held.size > 0 || !!stick.current.x || !!stick.current.y;
      const airy = !still && ((room.wind.visible && breezes.current.blow.length > 0) || !!screen.current || !!routineNow.current.plan);
      if (!busy && now - last < (airy ? AMBIENT : IDLE)) return;
      const dt = Math.min(busy ? 0.05 : 0.1, (now - last) / 1000);
      // A device that can't keep up gets a slightly softer picture instead of a jerky one.
      if (busy && wasBusy && (acting || !fresh)) {
        slow = now - drawnAt > 30 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 30 && sharpness > 1) { sharpness = Math.max(1, Math.min(devicePixelRatio, sharpness) - 0.35); slow = 0; renderer.setPixelRatio(Math.min(devicePixelRatio, sharpness)); }
      }
      drawnAt = now; wasBusy = busy;
      last = now;
      if (walk) walkOn(dt);
      else controls.update();
      // The dot grows over something to click.
      if (dot.current && now - dotAt > 120 && holding()) { dotAt = now; dot.current.classList.toggle("on", !!pieceAt({ clientX: 0, clientY: 0 })); }
      if (flatPlan) {
        // Only the heights the flat takes up, so near things don't flicker with far ones.
        camera.near = Math.max(1, camera.position.y - 6); camera.far = camera.position.y + 6;
        camera.updateProjectionMatrix();
      }
      const under = walk || (!room.flat && room.isInside(camera.position));
      for (const g of room.furniture.children) g.visible = !(g.userData.overhead && !under) && !(flatPlan && g.userData.high) && !(doorsNow.current.on && (g.userData.pipes || g.userData.z0 > doorsNow.current.over));
      // On the plan, the marks show over everything, but not those of cupboards up on the wall.
      for (const o of room.doorMarks.children as THREE.Mesh[]) { o.visible = !(flatPlan && o.userData.z > PLAN_CUT); (o.material as THREE.Material).depthTest = !flatPlan; }
      room.sun.castShadow = !flatPlan || !!sunNow.current;
      room.wind.visible = !flatPlan && !routineNow.current.plan && !doorsNow.current.on; // it would hide the plan, the people and the doors' marks
      actOut(dt, now / 1000);
      if (screen.current) newYearFilm(still ? 9 : now / 1000);
      swingDoors(dt);
      if (!still) {
        // Fans sweep side to side in 12 seconds, their wind with them.
        const swing = Math.sin((now / 12000) * 2 * Math.PI);
        for (const h of breezes.current.heads) h.rotation.y = (-swing * h.userData.osc * Math.PI) / 180;
        for (const blow of breezes.current.blow) blow(dt, swing * 45);
      }
      // Doll's house: cut down the walls between the camera and the room, unless you're standing in it.
      const inRoom = room.isInside(camera.position);
      if (!room.flat) {
        for (const w of room.groups) {
          const cut = !inRoom && !flatPlan && camera.position.clone().sub(w.mid).setY(0).dot(w.out) > 0.05;
          w.full.visible = w.tags.visible = !cut; w.stub.visible = cut;
        }
      }
      const cuts = `${flatPlan}${room.groups.map((w) => (w.full.visible ? 1 : 0)).join("")}`;
      if (cuts !== cutKey || ((acting || swinging || fresh) && now - shaded > SHADE)) { cutKey = cuts; shaded = now; renderer.shadowMap.needsUpdate = true; }
      room.ceiling.visible = inRoom || walk;
      room.setEstate(inRoom || walk ? estateNow.current.storey : null, estateNow.current.named);
      room.dims.visible = !inRoom && room.labels.visible;
      glass.update(renderer, camera, now, (inRoom || walk) && !flatPlan);
      const two = pairNow.current, sides = two && [themeOf(two.left), themeOf(two.right)];
      if (sides) drawBoth(renderer, cutAt.current, (side) => { room.paint(sides[side]); for (const wear of dressed.current) wear(side); }, () => renderer.render(room.scene, camera));
      else renderer.render(room.scene, camera);
      // Still gliding to a stop: keep going.
      if (lens !== camera.fov || !stood.equals(camera.matrixWorld)) { lens = camera.fov; stood.copy(camera.matrixWorld); stirred.current = now; }
    };
    tick();

    /** A clean picture of what's on screen, in a shape the image model can make: nothing the screen shows is left out. */
    const snap = (): Shot => {
      const [aspect, shape] = nearestShape(camera.aspect), fov = camera.fov, ratio = renderer.getPixelRatio(), acting = routineNow.current;
      const inRoom = walk || room.isInside(camera.position), hid: THREE.Object3D[] = [];
      const hide = (o: THREE.Object3D | null) => { if (o?.visible) { o.visible = false; hid.push(o); } };
      [room.labels, room.dims, room.people, room.rulers, room.rulerNow, room.sunMarks, room.doorMarks, room.wind, screen.current].forEach(hide);
      room.furniture.traverse((o) => { if (o.name === "tag" || (o as THREE.LineSegments).isLineSegments) hide(o); });
      if (inRoom) room.setEstate(estateNow.current.storey, false);
      routineNow.current = { ...acting, plan: null, pov: null, follow: null }; // nobody in the mirrors either
      const canvas = document.createElement("canvas");
      try {
        camera.fov = (Math.atan(Math.tan((fov * Math.PI) / 360) * Math.max(1, camera.aspect / shape)) * 360) / Math.PI;
        camera.aspect = shape;
        camera.updateProjectionMatrix();
        canvas.width = Math.round(Math.min(1, shape) * 1600); canvas.height = Math.round(canvas.width / shape);
        renderer.setPixelRatio(1);
        renderer.setSize(canvas.width, canvas.height, false);
        renderer.render(room.scene, camera);
        canvas.getContext("2d")!.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);
        const spot = inRoom ? roomAt(room.toPlan(camera.position)) : null, at = new THREE.Vector3();
        const pieces = !live.current.showFurniture ? [] : live.current.shown.filter((p) => {
          if (p.quiet || (inRoom && p.room !== spot)) return false;
          at.copy(room.P(p.x, p.y)).setY(((p.z0 ?? 0) + p.h) / 2000).project(camera);
          return at.z < 1 && Math.abs(at.x) < 1 && Math.abs(at.y) < 1;
        }).map((p) => p.label);
        return { url: canvas.toDataURL("image/jpeg", 0.88), aspect, from: inRoom ? "inside" : room.flat ? "flat" : "room", pieces: [...new Set(pieces)].slice(0, 30) };
      } finally {
        routineNow.current = acting;
        for (const o of hid) o.visible = true;
        camera.fov = fov;
        renderer.setPixelRatio(ratio);
        resize();
        renderer.render(room.scene, camera); // resizing wiped the screen
        stir();
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || live.current.touring || live.current.updating) return;
      if (holding() || performance.now() - freedAt < 300) return; // that Esc was to free the mouse
      if (live.current.picked) return setPicked(null);
      if (live.current.guide) return endGuide();
      // Esc first lets go of a half-drawn measurement, then closes the view.
      if (!(live.current.measure && cancelRuler())) close.current();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      for (const e of STIRS) window.removeEventListener(e, stir, { capture: true });
      THREE.DefaultLoadingManager.onLoad = () => {};
      glass.drop();
      clearTimeout(again); setMouseHeld(false);
      document.removeEventListener("pointerlockchange", onHeld);
      document.removeEventListener("pointerlockerror", onRefused);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      el.removeEventListener("pointerdown", onDown, true);
      el.removeEventListener("pointerdown", onLookDown);
      dropPress();
      el.removeEventListener("contextmenu", noMenu);
      el.removeEventListener("pointerdown", onDoorDown);
      el.removeEventListener("pointermove", onDoorMove);
      window.removeEventListener("pointerup", onDoorUp);
      window.removeEventListener("pointercancel", onDoorUp);
      el.removeEventListener("wheel", onWalkWheel);
      window.removeEventListener("pointermove", onLookMove);
      window.removeEventListener("pointerup", onLookUp);
      window.removeEventListener("pointercancel", onLookUp);
      window.removeEventListener("keydown", onWalkKey);
      window.removeEventListener("keyup", onWalkKeyUp);
      window.removeEventListener("blur", letGo);
      el.removeEventListener("pointerdown", onMeasureDown);
      el.removeEventListener("pointermove", onMeasureMove);
      el.removeEventListener("pointerleave", onMeasureLeave);
      window.removeEventListener("pointerup", onMeasureUp);
      window.removeEventListener("pointercancel", onMeasureUp);
      document.body.style.overflow = "";
      controls.dispose();
      disposeTree(room.scene);
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, [sceneId, yardOpen]);

  // The mouse turns the view from the start of a walk, unless there's a panel open to use it on.
  useEffect(() => { wantsMouse.current = walk && !lookOut && !sunOn && matchMedia("(pointer: fine)").matches; }, [walk]);
  useEffect(() => { if (!roaming) api.current?.holdMouse(false); else if (wantsMouse.current) api.current?.holdMouse(true); }, [roaming]);

  // The water heater's colours, opened from the tools: round to its front, once its room is up.
  useEffect(() => {
    const p = toFace.current && shown.find((q) => q.key === toFace.current);
    if (p && api.current) { toFace.current = null; api.current.face(p); }
  }, [trying, sceneId, viewNow, shown]);

  // The furniture, made again whenever it moves, changes or the selection does.
  useEffect(() => {
    const a = api.current;
    if (a) addPieces(a.room.furniture, shown, a.room.P, { extras: showExtras, stone: stoneOf(home.worktop), labels: !flat || walk, showLabels, selected, doors: doors.current });
    dressed.current = a && pair ? switches(a.room.furniture) : [];
  }, [shown, selected, showLabels, showExtras, home.worktop, sceneId, yardOpen]);

  // The look of the walls; the furniture comes in its colours already. (Comparing, each side is painted as it's drawn.)
  useEffect(() => { api.current?.room.paint(themeOf(home.look3d)); stirred.current = performance.now(); }, [home.look3d, pair]);
  useEffect(() => { api.current?.room.setFloor(floorOf(home.floor)); stirred.current = performance.now(); }, [home.floor]);

  // The doors layer: the floor each needs, and the ones that hit something coloured in (just the pair picked from the list, if any).
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    const tones = tonesOf(clashNow ? [clashNow] : clashes), pair = clashNow && new Set(clashNow.ids);
    clearGroup(a.room.doorMarks);
    if (doorsOn) drawMarks(a.room.doorMarks, pair ? ways.filter((d) => pair.has(d.id)) : waysHere, tones, a.room.P);
    tintDoors(a.room.furniture, doorsOn ? tones : new Map());
  }, [doorsOn, ways, waysHere, clashes, clashNow, shown, selected, showLabels, showExtras, home.worktop, sceneId, yardOpen]);

  // The New Year film, on a pane just in front of the TV's screen.
  const screen = useRef<THREE.Mesh | null>(null);
  useEffect(() => {
    const tv = shown.find((p) => /\bTV\b/i.test(p.label) && !/\b(wall|panel|cabinets?|console|unit|drawers?|bracket|mount|stand)\b/i.test(p.label)), g = tv && api.current?.room.furniture.children.find((c) => c.userData.key === tv.key);
    if (!film || !tv || !g) return;
    const wide = Math.max(tv.w, tv.d) / 1000 - 0.02, tall = (tv.h - (tv.z0 ?? 0)) / 1000 - 0.02, high = Math.min(tall, (wide * 9) / 16);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({ map: newYearFilm(0), toneMapped: false }));
    if (tv.w < tv.d) { mesh.rotation.y = Math.PI / 2; mesh.position.x = tv.w / 2000 + 0.003; } else mesh.position.z = tv.d / 2000 + 0.003;
    mesh.position.y = (tv.h + (tv.z0 ?? 0)) / 2000;
    mesh.raycast = () => {}; mesh.userData.edges = [];
    g.add(mesh);
    screen.current = mesh;
    return () => { screen.current = null; g.remove(mesh); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); };
  }, [film, shown, selected, showLabels, sceneId, yardOpen]);

  useEffect(() => {
    const a = api.current;
    if (!a) return;
    const heads: THREE.Object3D[] = [];
    a.room.furniture.traverse((o) => { if (o.userData.osc) heads.push(o); });
    breezes.current = { heads, blow: (showWind || showCool) && showFurniture ? drawWind(a.room, shown, yardOpen, { wind: showWind, cool: showCool }) : [] };
    if (!breezes.current.blow.length) clearGroup(a.room.wind);
  }, [shown, selected, showLabels, showWind, showCool, showFurniture, sceneId, yardOpen]);

  // An outline round the piece whose card is open.
  useEffect(() => {
    const p = picked && shown.find((q) => q.key === picked.key), g = p && api.current?.room.furniture.children.find((c) => c.userData.key === p.key);
    if (!p || !g) return;
    const z0 = p.z0 ?? 0, box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.w / 1000 + 0.02, (p.h - z0) / 1000 + 0.02, p.d / 1000 + 0.02)), new THREE.LineBasicMaterial({ color: "#ff8a3d" }));
    box.position.y = (p.h + z0) / 2000;
    g.add(box);
    return () => { g.remove(box); box.geometry.dispose(); box.material.dispose(); };
  }, [picked, shown, selected, showLabels, sceneId, yardOpen]);

  // Sunlight, drawn again when the time, the furniture or the scene changes.
  useEffect(() => {
    if (!api.current) return;
    drawSun(api.current.room, sunNow.current);
    if (routineOn && daylight && !chores) api.current.room.setSun(sunDir(sunAt(today(), routineMin), north));
  }, [sunOn, routineOn, daylight, routineMin, sunDay, sunMin, north, windows, shown, showFurniture, sceneId, yardOpen]);

  // The ruler's measurements, drawn again whenever one is added or taken away.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    clearGroup(a.room.rulers);
    for (const r of rulers) drawRuler(a.room.rulers, r.a, r.b);
  }, [rulers, sceneId, yardOpen]);

  /** Saves where a piece stands (both of you see it); `null` puts a model piece back where it started. */
  function setPlace(key: string, at: Place3D | null) {
    saveHome({ layout3d: { ...(live.current.home.layout3d ?? {}), [key]: at && { ...at, plan: PLAN_VERSION } } });
  }
  function place(p: Piece, patch: Partial<Place3D>) {
    setPlace(p.key, { room: p.room, x: p.x, y: p.y, rot: p.rot, ...(p.lib ? { model: p.lib.id } : {}), ...patch });
  }
  function turn(p: Piece) {
    const rot = (p.rot + 90) % 360, at = keepIn({ ...p, rot }, p.x, p.y);
    place(p, { rot, ...at });
  }
  /** Puts a confirmed item in this room: where `instead` stands (taking that out), or in the middle. */
  function putHere(product: Product, dims: Dims, instead?: Piece) {
    const s = roomSize(focus), rot = instead?.rot ?? 0;
    const at = clampPlace(focus, instead?.x ?? (s.x0 + s.x1) / 2, instead?.y ?? (s.y0 + s.y1) / 2, footprint({ ...dims, rot }));
    if (instead) return putOurs(product, dims, instead);
    const layout = { ...(live.current.home.layout3d ?? {}), [`p:${product.id}`]: { room: focus, rot, ...at, hidden: false, plan: PLAN_VERSION } };
    saveHome({ layout3d: layout });
    setSelected(`p:${product.id}`);
  }
  /** Saves several places at once, with a way back. */
  function change(places: Record<string, Place3D | null>, text: string) {
    const was = live.current.home.layout3d ?? {}, back: Record<string, Place3D | null> = {};
    for (const [k, at] of Object.entries(places)) { const o = was[k]; back[k] = o ? { ...o, model: o.model ?? null, hidden: !!o.hidden } : null; if (at) places[k] = { ...at, plan: PLAN_VERSION }; }
    saveHome({ layout3d: { ...was, ...places } });
    setUndo({ text, layout: back }); setJustHid(null);
  }
  const show = (keys: string[]) => { if (keys.some((k) => off.has(k))) setOff(new Set([...off].filter((k) => !keys.includes(k)))); };
  const inPlace = (p: Piece, type: ReturnType<typeof replaceType>, d: Dims) => {
    const at = inPlaceOf(p, type, d.d);
    return { room: p.room, rot: at.rot, ...clampPlace(p.room, at.x, at.y, footprint({ ...d, rot: at.rot })) };
  };
  /** Puts one from the library in a piece's place, or in the place of its whole set. */
  function replaceWith(old: Piece, item: LibItem, set: boolean) {
    const list = set ? setOf(old, furniture.placed) : [old];
    change(Object.fromEntries(list.map((p) => [p.key, { ...inPlace(p, item.type, item), model: item.id, hidden: false }])), `${item.name} in place of ${list.length > 1 ? `all ${list.length}` : old.label}`);
    show(list.map((p) => p.key));
  }
  /** Puts back what stood there before anything from the library did, where the one from the library is now. */
  function putOriginal(old: Piece, set: boolean) {
    const list = (set ? setOf(old, furniture.placed) : [old]).filter((p) => p.lib);
    change(Object.fromEntries(list.map((p) => [p.key, { room: p.room, x: p.x, y: p.y, rot: (p.rot - (p.turn ?? 0) + 360) % 360, model: null, hidden: false }])), `${old.was} is back`);
  }
  /** Puts something from the Buy list in a piece's place, or in the best free spot. */
  function putOurs(p: Product, dims: Dims, old?: Piece) {
    const key = `p:${p.id}`, kind = guessKind(p.name), places: Record<string, Place3D | null> = {};
    // Shown in 3D from now on, even while considering.
    if (!isConfirmed(p) && !p.shape3d) save("products", { ...p, dims, shape3d: shapeLook(kind, `${p.name} ${p.colour ?? ""} ${p.specs ?? ""}`) });
    if (old && old.key !== key) places[old.key] = old.key.startsWith("l:") ? null : { room: old.room, x: old.x, y: old.y, rot: old.rot, ...(old.lib ? { model: old.lib.id } : {}), hidden: true };
    const at = old ? inPlace(old, typeOfProduct(p), dims) : freeSpot(kind, dims);
    change({ ...places, [key]: { ...at, model: null, hidden: false } }, old ? `${p.name} in place of ${old.label}` : `${p.name} added to ${names(at.room)}`);
    show([key]);
    if (!old) showPlaced(at.room, key);
  }
  /** The best free spot in the room we're in (or the usual one for it), or its middle. */
  function freeSpot(kind: ReturnType<typeof guessKind>, dims: Dims) {
    const at = walk ? here : focus, room = ROOMS3D[at] && at !== "r_entrance" && at !== "r_corridor" ? at : usualRoom(kind);
    const spots = findSpots(room, kind, dims, furniture.placed, yardOpen), spot = spots.find((s) => !s.instead), s = roomSize(room);
    return spot ? { room, x: spot.x, y: spot.y, rot: spot.rot } : { room, rot: 0, ...clampPlace(room, (s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, dims) };
  }
  function addItem(item: LibItem) {
    const key = `l:${uid()}`, at = freeSpot(libKind(item), item);
    change({ [key]: { ...at, model: item.id, hidden: false } }, `${item.name} added to ${names(at.room)}`);
    showPlaced(at.room, key);
  }
  /** Shows a piece just added from a shop's page where it was put, ready to move. */
  function showPlaced(room: string, key: string) {
    placed.current = { room, key };
    if (off.has(key)) { const next = new Set(off); next.delete(key); setOff(next); }
    setAdding(false); setView("overview"); setFocus(room); setArrange(true); setSelected(key);
  }
  function downloadDxf() {
    const url = URL.createObjectURL(new Blob([planDxf(day ? [...day.pieces, ...day.away] : furniture.placed, day ? new Set([...off, ...day.away.map((p) => p.key)]) : off, yardOpen, names)], { type: "application/dxf" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "reno-plan.dxf" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  function setDims(p: Product, dims: Dims) {
    save("products", { ...p, dims });
  }

  /** Where the routine is watched from: outside, or through the eyes of one of us. */
  const watchFrom = (
    <div className="play-pov" role="group" aria-label="Watch from">
      <span>👁 Watch as</span>
      {routine.people.map((p, i) => <button key={i} className={walk && follow === i ? "on" : ""} aria-pressed={walk && follow === i} title={`Through ${p.name}'s eyes`} onClick={() => { setPov(i); setFollow(i); if (!walk) pickView("walk"); }}>{p.name}</button>)}
      <button className={walk ? "" : "on"} aria-pressed={!walk} onClick={() => { if (!walk) return; setFollow(chores ? choreWho : null); pickView("overview"); setFocus(WHOLE_FLAT); }}>{chores ? "From outside" : "Whole flat"}</button>
    </div>
  );
  /** Changes the view; a walk that began in a room ends in the one you walked to. */
  function pickView(v: ViewName) {
    if (v === "top" && !toolOn) setShowInfo(false);
    if (v !== "walk") tuck();
    if (walk && v !== "walk" && !flat) setFocus(here);
    setView(v);
  }
  function pickRoom(id: string) {
    if (id === LIFT) {
      setRoutineOn(false); setFollow(null);
      if (walk) return api.current?.goTo(LIFT);
      toLift.current = true;
      return pickView("walk");
    }
    if (!walk) return setFocus(id);
    if (id !== WHOLE_FLAT) { if (!routineOn) api.current?.goTo(id); return; }
    setFocus(id);
    setView("overview");
  }

  function standForRom(s: RomSpot) {
    setRomOpen(false); tuck();
    if (walk) return api.current?.goToRom(s);
    toRom.current = s;
    pickView("walk");
  }
  function standAt(w: SunWindow) {
    setShowEstate(true);
    if (walk) { setFollow(null); return api.current?.goToWindow(w); }
    toWindow.current = w;
    pickView("walk");
  }

  /** Stops whatever is playing and takes the view as it is now, to render it. */
  const canRender = !isGuest() && !(walk && outside) && !error && !doorsOn && !pair && !guide;
  function renderView() {
    if (!canRender || !api.current) return;
    setPlaying(false); setPicked(null); tuck();
    setShot({ ...api.current.snap(), room: at });
    setRenderId(null);
    setShotOpen(true);
  }
  const renderNow = useRef(renderView);
  renderNow.current = renderView;
  useEffect(() => {
    const onP = (e: KeyboardEvent) => {
      if (e.code !== "KeyP" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || live.current.touring || live.current.updating || (e.target as HTMLElement).closest?.("input, select, textarea")) return;
      e.preventDefault();
      renderNow.current();
    };
    window.addEventListener("keydown", onP);
    return () => window.removeEventListener("keydown", onP);
  }, []);

  /** Starts the guide, putting away any tool in use. */
  function startGuide() {
    setDoorsOn(false); setMeasure(false); setSunOn(false); setRoutineOn(false); setLookOut(false); setLayers(false); setArrange(false); setPicked(null); setShowInfo(false);
    setView("overview");
    setGuide(true);
    tuck();
  }
  function endGuide() {
    localStorage.setItem("reno.3dGuide", "done");
    setGuide(false);
    if (innerWidth > 700) setShowInfo(true);
  }
  // Starting a tool leaves the guide: both need the taps.
  // On a phone the tools drop down over the card: away once you're walking.
  useEffect(() => { if (walk && guide) tuck(); }, [walk]);
  const toolOn = romOpen || doorsOn || measure || sunOn || routineOn || lookOut || layers || arrange;
  useEffect(() => { if (toolOn && guide) endGuide(); }, [toolOn]);

  const closeLibrary = useCallback(() => { setTimeout(() => setLibrary(null)); }, []);
  const closeAdding = useCallback(() => { setTimeout(() => setAdding(false)); }, []);
  const closeShot = useCallback((seen: boolean) => { setTimeout(() => { setShotOpen(false); if (seen) setRenderId(null); }); }, []);
  const closeUpdate = useCallback(() => { setTimeout(() => setUpdating(false)); }, []);
  const at = walk ? here : focus;
  const size = at === WHOLE_FLAT ? null : roomSize(at);
  const room = flat ? null : ROOMS3D[focus];
  const hasFurniture = inView.length > 0 || !flat;
  const pickedPiece = (picked && shown.find((p) => p.key === picked.key)) ?? null;
  /** The coffee machine or dispenser being chosen and moved. */
  const machine = furniture.placed.find((p) => trying && counterKind(p)?.id === trying), machineKind = machine && counterKind(machine);
  /** Its Buy list item; not while another model than that one's is being tried on the counter. */
  const listed = (p: Piece) => { const i = itemOf(p, products); return i?.model && counterKind(p) && !i.model.toLowerCase().includes(chosen(counterKind(p)!, home).name.toLowerCase()) ? undefined : i; };
  const sel = shown.find((p) => p.key === selected) ?? null;
  const selAt = sel && dragAt?.key === sel.key ? { ...sel, ...dragAt } : sel;
  /** The tool in use, shown in the bar while the tools are tucked away. */
  const inUse = romOpen ? { name: "💍 ROM day", stop: () => setRomOpen(false) } : doorsOn ? { name: "🚪 Doors", stop: () => setDoorsOn(false) } : measure ? { name: "📏 Measure", stop: () => setMeasure(false) } : sunOn ? { name: "☀️ Sunlight", stop: () => setSunOn(false) } : routineOn ? { name: chores ? "🧽 Maintenance" : "🚶 Routine", stop: () => setRoutineOn(false) } : lookOut ? { name: "🪟 Window view", stop: () => setLookOut(false) }
    : layers ? { name: "👁 Layers", stop: () => setLayers(false) } : arrange ? { name: "✋ Arrange", stop: () => setArrange(false) } : null;
  /** The slim bar in place of the panel while the sun or the routine is on. */
  /** The colours take the place of whatever tool was open, and the other way round. */
  function openColours(what: "stone" | "floor" | "heater" | CounterKind["id"] | "look" | "compare") {
    setDoorsOn(false); setMeasure(false); setSunOn(false); setRoutineOn(false); setLookOut(false); setLayers(false); setArrange(false); setPicked(null); if (guide) endGuide();
    setShowFurniture(true); setShowInfo(false); setTrying(what);
    if (what === "heater") show([HEATER_KEY]);
    // Round to the pantry, facing the counter.
    const kind = COUNTER_KINDS.find((k) => k.id === what);
    if (kind) {
      const p = furniture.placed.find((q) => q.key === kind.key);
      show([kind.key]); toFace.current = kind.key;
      if (!walk) setView("overview");
      if (p && at !== p.room) pickRoom(p.room);
    }
    // Ours on the left, the next one on the right.
    if (what === "compare") { const now = themeOf(home.look3d); cutAt.current = 0.5; setPair({ left: now.id, right: THEMES[(THEMES.indexOf(now) + 1) % THEMES.length].id }); }
  }
  useEffect(() => { if (toolOn) setTrying(null); }, [toolOn]);
  const bar = !showInfo && (sunOn || !!plan);
  const ids = Object.keys(ROOMS3D);
  const title = at === WHOLE_FLAT ? "Whole flat" : names(at);
  return (<>
    <div className={`tour room3d${measure ? " measuring" : ""}${walk ? " walking" : ""}${showInfo && toolOn ? " with-panel" : ""}${bar || trying ? " with-bar" : ""}${trying || (bar && routineOn) ? " tall-bar" : ""}${trying ? " stones-on" : ""}`} role="dialog" aria-modal="true" aria-label={`3D view: ${title}`}>
      <div ref={host} className="room3d-host" onPointerDownCapture={tuck} />
      {pair && !error && <CompareLine pair={pair} at={cutAt} />}
      <header className={`tour-bar room3d-bar${tools ? " open" : ""}`}>
        {/* Lets go of the picker once used, so the arrow keys walk instead of changing room. */}
        <select value={walk && outside ? LIFT : at} onChange={(e) => { pickRoom(e.target.value); e.target.blur(); }} aria-label="Room">
          <option value={WHOLE_FLAT}>Whole flat</option>
          {ids.map((id) => <option key={id} value={id}>{names(id)}</option>)}
          <option value={LIFT}>Lift &amp; corridor outside</option>
        </select>
        {canRender && <button className="tour-plan-btn render-btn" onClick={(e) => { e.currentTarget.blur(); renderView(); }} title="Make a photorealistic picture from right here (P)" aria-label="Render this view">✨<span> Render this view</span></button>}
        <button className="tour-plan-btn tools-btn" onClick={() => setTools(!tools)} aria-expanded={tools} aria-controls="room3d-tools">{tools ? "Hide" : "Tools"} <span aria-hidden="true">»</span></button>
        {!tools && inUse && <button className="tour-plan-btn on" onClick={inUse.stop} aria-label={`Stop: ${inUse.name}`}>{inUse.name} ✕</button>}
        {tools && <div id="room3d-tools" className="room3d-tools">
          {size && !(walk && outside) && <span className="tour-size">{m(size.w)} × {m(size.d)} m clear · {m(FLAT.height)} m high</span>}
          <div className="seg" role="group" aria-label="View">
            <button className={viewNow === "overview" ? "on" : ""} onClick={() => pickView("overview")}>3D</button>
            <button className={viewNow === "top" ? "on" : ""} onClick={() => pickView("top")}>2D plan</button>
            {!flat && <button className={viewNow === "eye" ? "on" : ""} onClick={() => pickView("eye")}>Stand in it</button>}
            <button data-guide="walk" className={walk ? "on" : ""} onClick={() => pickView("walk")}>Walk through</button>
          </div>
          <button className="tour-plan-btn" onClick={() => { pickRoom(LIFT); tuck(); }} title="Walk home from the lift, as you would every day">🛗 From the lift</button>
          {flat && !walk && (
            <div className="seg" role="group" aria-label="Walls">
              <button className={low ? "on" : ""} onClick={() => setLow(true)}>Low walls</button>
              <button className={!low ? "on" : ""} onClick={() => setLow(false)}>Full walls</button>
            </div>
          )}
          <span className="grow" />
          {!isGuest() && <button className="tour-plan-btn" onClick={() => { setPicked(null); if (guide) endGuide(); setLibrary({}); tuck(); }}>🛋 Furniture library</button>}
          {!isGuest() && <button className={`tour-plan-btn${trying === "look" ? " on" : ""}`} onClick={() => { if (trying === "look") setTrying(null); else openColours("look"); tuck(); }} aria-pressed={trying === "look"}>🎨 Look</button>}
          <button className={`tour-plan-btn${trying === "compare" ? " on" : ""}`} onClick={() => { if (trying === "compare") setTrying(null); else openColours("compare"); tuck(); }} aria-pressed={trying === "compare"} title="Two looks side by side, with a line to drag between them">🌗 Compare looks</button>
          {!isGuest() && hasFurniture && <button className={`tour-plan-btn${trying === "stone" ? " on" : ""}`} onClick={() => { if (trying === "stone") setTrying(null); else { openColours("stone"); if (!KITCHEN.includes(at)) pickRoom("r_kitchen"); } tuck(); }} aria-pressed={trying === "stone"}>🪨 Kitchen top</button>}
          {!isGuest() && <button className={`tour-plan-btn${trying === "floor" ? " on" : ""}`} onClick={() => { if (trying === "floor") setTrying(null); else { openColours("floor"); if (at !== WHOLE_FLAT && ROOMS3D[at]?.floor !== "vinyl") pickRoom("r_living_dining"); } tuck(); }} aria-pressed={trying === "floor"}>🪵 Vinyl floor</button>}
          {!isGuest() && furniture.placed.some((p) => p.key === HEATER_KEY && !p.lib) && <button className={`tour-plan-btn${trying === "heater" ? " on" : ""}`} onClick={() => { if (trying === "heater") setTrying(null); else { openColours("heater"); toFace.current = HEATER_KEY; if (!walk) setView("overview"); const room = furniture.placed.find((p) => p.key === HEATER_KEY)!.room; if (at !== room) pickRoom(room); } tuck(); }} aria-pressed={trying === "heater"}>🚿 Water heater</button>}
          {!isGuest() && COUNTER_KINDS.filter((k) => furniture.placed.some((p) => counterKind(p) === k)).map((k) => <button key={k.id} className={`tour-plan-btn${trying === k.id ? " on" : ""}`} onClick={() => { if (trying === k.id) setTrying(null); else openColours(k.id); tuck(); }} aria-pressed={trying === k.id}>{k.icon} {k.label}</button>)}
          {!isGuest() && <button className="tour-plan-btn" onClick={() => { setUpdating(true); tuck(); }}>📌 Update layout in mood board</button>}
          {!isGuest() && <button className="tour-plan-btn" onClick={() => { setDoorsOn(false); setLayers(false); setMeasure(false); setSunOn(false); setRoutineOn(false); setLookOut(false); setPicked(null); if (guide) endGuide(); setAdding(true); tuck(); }}>🛒 Furniture from online</button>}
          <button className="tour-plan-btn" onClick={() => { setTouring(at !== WHOLE_FLAT && hasTour(at) ? at : "r_living_dining"); tuck(); }}>📷 Virtual tour</button>
          <button className={`tour-plan-btn${measure ? " on" : ""}`} onClick={() => { setMeasure(!measure); tuck(); }} aria-pressed={measure}>📏 Measure</button>
          <button className={`tour-plan-btn${doorsOn ? " on" : ""}`} onClick={() => { setDoorsOn(!doorsOn); tuck(); }} aria-pressed={doorsOn} title="The floor each door needs to open, and which ones hit something">🚪 Doors</button>
          {hasEstate && <button className={`tour-plan-btn${lookOut ? " on" : ""}`} onClick={() => { setLookOut(!lookOut); tuck(); }} aria-pressed={lookOut}>🪟 Window view</button>}
          <button className={`tour-plan-btn${sunOn ? " on" : ""}`} onClick={() => { setSunOn(!sunOn); tuck(); }} aria-pressed={sunOn}>☀️ Sunlight</button>
          {!isGuest() && <button className={`tour-plan-btn${routineOn && !chores ? " on" : ""}`} onClick={() => { if (chores) { setPlaying(false); setChores(null); setRoutineOn(true); setShowInfo(true); scrub(0); } else setRoutineOn(!routineOn); tuck(); }} aria-pressed={routineOn && !chores}>🚶 Routine</button>}
          {!isGuest() && <button className={`tour-plan-btn${routineOn && chores ? " on" : ""}`} onClick={() => { startChores(); tuck(); }} aria-pressed={routineOn && !!chores}>🧽 Maintenance</button>}
          {!isGuest() && <button className={`tour-plan-btn${romOn ? " on" : ""}`} onClick={() => { if (!romOpen && !rom.on) setRom({ ...rom, on: true }); setRomOpen(!romOpen); tuck(); }} aria-pressed={romOn} title="Our solemnisation at home, as a layer of its own">💍 ROM day</button>}
          <button className={`tour-plan-btn${layers ? " on" : ""}`} onClick={() => { setLayers(!layers); tuck(); }} aria-pressed={layers}>👁 Layers</button>
          {!flat && !walk && !isGuest() && <button className={`tour-plan-btn${arrange ? " on" : ""}`} onClick={() => { setArrange(!arrange); tuck(); }} aria-pressed={arrange}>✋ Arrange</button>}
          {hasFurniture && <button className={`tour-plan-btn${showFurniture ? " on" : ""}`} onClick={() => setShowFurniture(!showFurniture)} aria-pressed={showFurniture}>🛏 Furniture</button>}
          {hasFurniture && showFurniture && <button className={`tour-plan-btn${showExtras ? " on" : ""}`} onClick={() => setShowExtras(!showExtras)} aria-pressed={showExtras} title="Toothbrushes, pans, towels and other everyday things">🧴 Accessories</button>}
          <button className={`tour-plan-btn${showLabels ? " on" : ""}`} onClick={() => setShowLabels(!showLabels)} aria-pressed={showLabels}>🏷 Labels</button>
          <button className="tour-plan-btn" onClick={startGuide}>👆 How to move</button>
          {walk && <button className={`tour-plan-btn${showMap ? " on" : ""}`} onClick={() => setShowMap(!showMap)} aria-pressed={showMap}>🗺 Map</button>}
          {(!walk || toolOn) && <button className={`tour-plan-btn${showInfo ? " on" : ""}`} onClick={() => { setShowInfo(!showInfo); tuck(); }} aria-pressed={showInfo}>ⓘ</button>}
        </div>}
        <button className="icon tour-close" onClick={onClose} aria-label="Close 3D view">✕</button>
      </header>

      {walk && showMap && !error && !(routineOn && chores) && <MiniMap here={here} outside={outside} yardOpen={yardOpen} names={names} onPick={pickRoom} you={you} cone={cone} people={plan && { ref: peopleDots, colours: COLOURS }} />}

      {showInfo && (!walk || toolOn) && (
        <aside className="tour-plan room3d-info" aria-label="About this model">
          <div className="tour-plan-head">
            <b>{romOpen ? "ROM day" : doorsOn ? "Doors and drawers" : sunOn ? "Sunlight" : routineOn ? (chores ? "How to: maintenance" : "Morning routine") : lookOut ? "Look out of a window" : layers ? "Show and hide" : measure ? "Measure" : arrange ? "Arrange furniture" : flat ? "Rooms" : "How this is built"}</b>
            <span className="grow" />
            <button className="icon" onClick={() => setShowInfo(false)} aria-label="Hide">✕</button>
          </div>
          {romOpen ? (
            <RomPanel setup={rom} onSetup={setRom} day={day} off={off} onOff={setOff} onStand={standForRom} canArrange={!walk} onDxf={downloadDxf}
              onWhole={() => { setView("overview"); setFocus("r_living_dining"); }} onArrange={() => { setRomOpen(false); setView("overview"); setFocus("r_living_dining"); setArrange(true); }} />
          ) : doorsOn ? (
            <DoorsPanel count={waysHere.length} clashes={clashes} now={clashNow} names={names} many={flat || walk} onPick={pickClash}
              onAll={(open) => { pickClash(null); if (open) openDoors(waysHere, new Set(waysHere.map((d) => d.id))); }} />
          ) : sunOn ? (
            <SunPanel day={sunDay} min={sunMin} north={north} northSet={home.northDeg !== undefined} windows={windows} onDay={setSunDay} onMin={(m) => { setPlaying(false); setSunMin(m); }} playing={playing} onPlay={togglePlay} />
          ) : routineOn && chores ? (
            <ChorePanel tasks={upkeep.filter(canShow)} due={lateOnes.length} round={chores.round} list={choreList} at={chores.at} chore={chore} min={routineMin} who={choreWho} names={whoNames} playing={playing} fast={fast} done={choreDone} watchFrom={watchFrom}
              onRound={pickRound} onTask={(id) => { setPlaying(false); setChores({ round: "one", ids: [id], at: 0, from: null }); }} onWho={(i) => { setPov(i); if (walk) setFollow(i); }}
              onPlay={togglePlay} onStep={(t) => { setPlaying(false); scrub(t); }} onFast={setFast} onDone={tickChore} />
          ) : routineOn ? (
            plan && <RoutinePanel watchFrom={watchFrom} routine={routine} isExample={!home.routine?.people} plan={plan} min={routineMin} playing={playing} fast={fast} daylight={daylight}
              onPlay={togglePlay} onScrub={(t) => { setPlaying(false); scrub(t); }} onFast={setFast} onDaylight={setDaylight} onChange={(r) => saveHome({ routine: r })} />
          ) : lookOut ? (
            <LookOutPanel windows={windows} storey={storey} known={ourStorey !== null} onStand={(w) => { standAt(w); if (matchMedia(SMALL_VIEW).matches) setShowInfo(false); }}
              estate={showEstate} onEstate={setShowEstate} blocks={showBlocks} onBlocks={setShowBlocks} />
          ) : layers ? (
            <LayersPanel pieces={inView} off={off} onOff={setOff} sel={selected} onSelect={setSelected} yardOpen={yardOpen} onYardOpen={setYardOpen} wind={showWind} onWind={setShowWind} cool={showCool} onCool={setShowCool} film={film} onFilm={setFilm} onDxf={downloadDxf} />
          ) : measure ? (
            <MeasurePanel snap={snap} onSnap={setSnap} rulers={rulers} pending={pending} onRemove={(i) => setRulers(rulers.filter((_, k) => k !== i))} onClear={() => setRulers([])} />
          ) : arrange && !flat ? (
            <ArrangePanel
              room={focus} names={names} pieces={shown} removed={[...furniture.removed, ...(day?.removed ?? [])].filter((p) => p.room === focus)} confirmed={furniture.confirmed}
              sel={selAt} onSelect={setSelected} onTurn={turn} onPlace={place} onReset={(p) => setPlace(p.key, null)}
              onRemove={(p) => { if (p.key.startsWith("l:")) change({ [p.key]: null }, `${p.label} taken out`); else place(p, { hidden: true }); }}
              onReplace={(p) => setLibrary({ replacing: p })}
              onPutHere={putHere} onDims={setDims}
            />
          ) : <>
          {size && <p className="tour-plan-size">{size.w.toLocaleString()} × {size.d.toLocaleString()} mm clear <span>(about {size.area} m²)</span></p>}
          <ul>
            {flat
              ? ids.map((id) => { const s = roomSize(id); return <li key={id}><button className="link" onClick={() => setFocus(id)}>{names(id)}</button>: {m(s.w)} × {m(s.d)} m</li>; })
              : openings.map((o, i) => {
                  const w = Math.max(o.x1 - o.x0, o.y1 - o.y0);
                  return <li key={i}>{o.label}: {m(w)} m wide{o.kind === "window" ? `, ${m(o.bottom)}–${m(o.top)} m off the floor` : `, ${m(o.top)} m high`}</li>;
                })}
          </ul>
          {[...(room?.notes ?? []), ...NOTES].map((n) => <p key={n} className="tour-plan-note">{isGuest() ? n.replace(/ Confirmed Buy list items can be placed.*$/, "") : n}</p>)}
          </>}
        </aside>
      )}

      {pickedPiece && (
        <PieceCard key={pickedPiece.key} piece={pickedPiece} product={listed(pickedPiece)} room={names(pickedPiece.room)} at={picked!} host={host.current}
          onClose={() => setPicked(null)} onHide={() => { setOff(new Set([...off, pickedPiece.key])); setPicked(null); setUndo(null); setJustHid(pickedPiece); }}
          onReplace={!isGuest() && replaceType(pickedPiece) ? () => { setPicked(null); setLibrary({ replacing: pickedPiece }); } : undefined}
          stone={pickedPiece.parts.some((b) => b.stone) ? (stoneOf(home.worktop) ?? null) : undefined} onStone={isGuest() ? undefined : () => openColours("stone")}
          heater={pickedPiece.key === HEATER_KEY && !pickedPiece.lib ? heaterColour(home.heater) : undefined} onHeater={isGuest() ? undefined : () => openColours("heater")}
          onChoose={!isGuest() && counterKind(pickedPiece) ? () => openColours(counterKind(pickedPiece)!.id) : undefined} />
      )}
      {undo && <div className="piece-hid" role="status">{undo.text}. <button className="link" onClick={() => { saveHome({ layout3d: { ...(live.current.home.layout3d ?? {}), ...undo.layout } }); setUndo(null); }}>Undo</button></div>}
      {!undo && justHid && off.has(justHid.key) && (
        <div className="piece-hid" role="status">{justHid.label} is hidden. <button className="link" onClick={() => { const next = new Set(off); next.delete(justHid.key); setOff(next); setJustHid(null); }}>Undo</button> <span>Or bring it back in 👁 Layers.</span></div>
      )}

      {guide && !error && (
        <Guide3D onMove={didMove} walk={walk} cardOpen={!!pickedPiece} onView={pickView} onFurniture={() => setShowFurniture(true)}
          spotFor={(what) => api.current?.spotFor(what) ?? null} onEnd={endGuide} />
      )}
      {trying === "stone" && !error && <StoneBar now={home.worktop} onPick={(id) => saveHome({ worktop: id })} onClose={() => setTrying(null)} />}
      {trying === "floor" && !error && <FloorBar now={home.floor} onPick={(id) => saveHome({ floor: id })} onClose={() => setTrying(null)} />}
      {trying === "look" && !error && <ThemeBar now={home.look3d} onPick={(id) => saveHome({ look3d: id })} onCompare={() => openColours("compare")} onClose={() => setTrying(null)} />}
      {pair && !error && <CompareBar pair={pair} now={home.look3d} onPair={setPair} onKeep={isGuest() ? undefined : (id) => saveHome({ look3d: id })} onClose={() => setTrying(null)} />}
      {trying === "heater" && !error && <HeaterBar now={home.heater} onPick={(id) => saveHome({ heater: id })} onClose={() => setTrying(null)} />}
      {machine && machineKind && !error && <CounterBar kind={machineKind} on={chosen(machineKind, home)} product={itemOf(machine, products)} piece={dragAt?.key === machine.key ? { ...machine, ...dragAt } : machine} others={shown} onPick={(id) => saveHome({ [machineKind.id]: id })}
        onMove={(y) => place(machine, keepIn(machine, machine.x, y))} onTurn={() => turn(machine)} onReset={() => setPlace(machine.key, null)} onClose={() => setTrying(null)} />}
      {bar && !error && (sunOn ? (
        <PlayBar name="Sunlight" min={sunMin} from={405} to={1155} step={5} playing={playing} onPlay={togglePlay} onScrub={(m) => { setPlaying(false); setSunMin(m); }} onPanel={() => setShowInfo(true)} onStop={() => setSunOn(false)} />
      ) : chores ? chore && (
        <PlayBar name="Maintenance" time={`${Math.ceil(routineMin * 60)} s`} min={routineMin} from={0} to={chore.to} step={0.01} playing={playing} onPlay={togglePlay} onScrub={(m) => { setPlaying(false); scrub(m); }} onPanel={() => setShowInfo(true)} onStop={() => setRoutineOn(false)}>
          <ChoreNow chore={chore} min={routineMin} at={chores.at} of={choreList.length} watchFrom={watchFrom} onTask={nextChore} onStep={scrub} />
        </PlayBar>
      ) : plan && (
        <PlayBar name="Morning routine" min={routineMin} from={plan.from} to={plan.to} step={0.25} playing={playing} onPlay={togglePlay} onScrub={(m) => { setPlaying(false); scrub(m); }} onPanel={() => setShowInfo(true)} onStop={() => setRoutineOn(false)}>
          <div className="play-who">
            {plan.people.map((p, i) => {
              const now = personAt(plan, i, routineMin);
              return (
                <button key={i} className={follow === i ? "on" : ""} aria-pressed={follow === i} onClick={() => { if (walk) { setPov(i); setFollow(i); } else setFollow(follow === i ? null : i); }} title={walk ? `See through ${p.name}'s eyes` : `Follow ${p.name}`}>
                  <i style={{ background: COLOURS[i] }} /><b>{p.name}</b> <span>{!now ? "Nothing yet" : now.out ? "👋 Out" : `${now.act.icon} ${now.act.label}`}</span>
                </button>
              );
            })}
          </div>
          {watchFrom}
        </PlayBar>
      ))}
      {mouseHeld && <div className="walk-dot" ref={dot} aria-hidden="true" />}
      {!guide && !bar && !trying && <footer className="tour-foot">
        <span>{measure ? (pending ? "Tap the other end · Shift keeps it straight · Esc to let go" : "Tap a point to start measuring · drag to turn the view") : viewNow === "top" ? "Drag to move the plan · pinch or scroll to zoom" : arrange ? "Drag a piece to move it · drag elsewhere to turn the view" : walk ? (matchMedia("(pointer: coarse)").matches ? "Drag to look around · push the stick to walk" : mouseHeld ? "Move the mouse to look around · W A S D to walk (Shift: faster) · scroll to zoom · P to render this view · Esc frees the mouse" : roaming ? "Click the view to look around with the mouse · W A S D to walk (Shift: faster) · + − to zoom" : "W A S D to walk (Shift: faster) · Q E to turn · R F to look up, down · + − to zoom · or drag to look around") : viewNow === "eye" ? "Drag to look around" : "Drag to turn · pinch or scroll to zoom · right-drag or two fingers to move"}{!measure && !arrange && showFurniture && shown.length > 0 ? " · tap doors, drawers and curtains to open them · tap furniture for its details and shop link" : ""}</span>
        <span className="muted">Measured from a SketchUp model of HDB's plan</span>
      </footer>}
      {walk && !error && <ZoomButtons onZoom={(k) => api.current?.zoom(k)} canIn={zoomEnd !== "in"} canOut={zoomEnd !== "out"} />}
      {walk && !error && !bar && !trying && !isGuest() && (
        <div className="walk-as" role="group" aria-label="Walk as">
          <span>👁 Walk as</span>
          {routine.people.map((p, i) => <button key={i} className={pov === i ? "on" : ""} aria-pressed={pov === i} title={`From ${p.name}'s eye level`} onClick={() => setPov(pov === i ? null : i)}>{p.name}</button>)}
        </div>
      )}
      {walk && !error && !routineOn && <Stick to={stick.current} />}
      {renderId && <RenderNote renderId={renderId} hidden={shotOpen} byKey={mouseHeld} onOpen={() => setShotOpen(true)} onDrop={() => setRenderId(null)} />}
      {error && <div className="tour-wait"><p className="callout bad">{error}</p></div>}
    </div>
    {adding && <AddFurniture room={at === WHOLE_FLAT || at === "r_entrance" || at === "r_corridor" ? undefined : at} onClose={closeAdding} onPlaced={showPlaced} />}
    {library && <Library replacing={library.replacing} type={library.replacing && replaceType(library.replacing)} pieces={furniture.placed} onClose={closeLibrary} onOwn={() => { setLibrary(null); setAdding(true); }}
      onPick={(i, set) => { setLibrary(null); if (library.replacing) replaceWith(library.replacing, i, set); else addItem(i); }}
      onOurs={(p, d) => { setLibrary(null); putOurs(p, d, library.replacing); }} onOriginal={(set) => { setLibrary(null); putOriginal(library.replacing!, set); }} />}
    {shot && shotOpen && <ViewRender shot={shot} roomId={shot.room} renderId={renderId} onStarted={setRenderId} onAgain={() => setRenderId(null)} onClose={closeShot} />}
    {updating && <UpdateLayout placed={furniture.placed} off={off} yardOpen={yardOpen} onClose={closeUpdate} />}
    {touring && <Tour startRoom={touring} onClose={() => setTimeout(() => setTouring(null))} />}
  </>);
}

/** Rooms the kitchen top can be seen from. */
const KITCHEN = ["r_kitchen", "r_service_yard", "r_living_dining"];

/** An on-screen joystick: writes how far it's pushed (-1..1 each way, y down) into `to`. */
function Stick({ to }: { to: { x: number; y: number } }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const push = (x: number, y: number) => { Object.assign(to, { x, y }); setKnob({ x, y }); };
  useEffect(() => () => { Object.assign(to, { x: 0, y: 0 }); }, [to]);
  const aim = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1, far = Math.max(1, Math.hypot(x, y));
    push(x / far, y / far);
  };
  return (
    <div className="walk-stick" aria-hidden="true"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); aim(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) aim(e); }}
      onPointerUp={() => push(0, 0)} onPointerCancel={() => push(0, 0)}>
      <span style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
    </div>
  );
}

/** The two names seen most on what's been added, in order. */
function whoWeAre({ worries, products, ideas, todos }: Pick<AppState, "worries" | "products" | "ideas" | "todos">) {
  const count = new Map<string, number>();
  for (const { by } of [...worries, ...products, ...ideas, ...todos] as { by?: string }[]) if (by) count.set(by, (count.get(by) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name]) => name).sort().map((n) => n.slice(0, 20));
}

const singaporeDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
const today = () => { const d = new Date(); return Math.min(365, dayOf(d.getMonth(), d.getDate())); };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SUN_DAYS: [string, number][] = [["21 Mar", dayOf(2, 21)], ["21 Jun", dayOf(5, 21)], ["21 Sep", dayOf(8, 21)], ["21 Dec", dayOf(11, 21)]];
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

/** Picks the day and time, and lists which windows the sun shines into: now, through the day and over the year. */
/** The windows to look out of, with the block each one faces, and what shows outside. */
function LookOutPanel({ windows, storey, known, onStand, estate, onEstate, blocks, onBlocks }: {
  windows: SunWindow[]; storey: number; known: boolean; onStand: (w: SunWindow) => void;
  estate: boolean; onEstate: (on: boolean) => void; blocks: boolean; onBlocks: (on: boolean) => void;
}) {
  // The bathrooms and the yard only look onto the corridor side.
  const seen = useMemo(() => windows.filter((w) => w.out[1] < 0).map((w) => ({ w, to: facing(w, storey) })), [windows, storey]);
  return (
    <div className="arr look-out">
      <p>{known ? `From ${isGuest() ? "the flat's" : "our"} floor (storey ${storey}), about ${Math.round(floorHeight(storey))} m up.` : `From storey ${storey}. Put the unit number in the address on the Home tab to use yours.`}</p>
      <ul>
        {seen.map(({ w, to }) => (
          <li key={w.name}><button onClick={() => onStand(w)}>🪟 {w.name}<small>{to ? `${to.name ? `Blk ${to.name}` : "A block"} straight ahead, about ${to.metres} m away` : "Open straight ahead"}</small></button></li>
        ))}
      </ul>
      <label><input type="checkbox" checked={estate} onChange={(e) => onEstate(e.target.checked)} /> Show the estate outside</label>
      <label><input type="checkbox" checked={blocks} disabled={!estate} onChange={(e) => onBlocks(e.target.checked)} /> Block names</label>
      <p className="tour-plan-note">Block shapes are from OneMap; storeys, linkways and gardens from HDB&apos;s site plan. Heights, colours and most trees are approximate. The land to the west is set aside for future high-rise, which HDB hasn&apos;t drawn yet, so it&apos;s shown empty.</p>
    </div>
  );
}

function SunPanel({ day, min, north, northSet, windows, onDay, onMin, playing, onPlay }: {
  day: number; min: number; north: number; northSet: boolean; windows: SunWindow[]; onDay: (d: number) => void; onMin: (m: number) => void; playing: boolean; onPlay: () => void;
}) {
  const sun = sunAt(day, min), dir = sunDir(sun, north);
  const times = useMemo(() => windows.map((w) => sunnyTimes(w, day, north)), [windows, day, north]);
  const year = useMemo(() => windows.map((w) => MONTHS.map((_, i) => sunnyHours(w, dayOf(i, 21), north, 15))), [windows, north]);
  return (
    <div className="arr sunp">
      <label>Day <b>{dateOf(day)}</b><input type="range" min={1} max={365} value={day} onChange={(e) => onDay(+e.target.value)} /></label>
      <div className="arr-actions">
        <button className={day === today() ? "on" : ""} onClick={() => onDay(today())}>Today</button>
        {SUN_DAYS.map(([name, d]) => <button key={name} className={day === d ? "on" : ""} onClick={() => onDay(d)}>{name}</button>)}
      </div>
      <label>Time <b>{clock(min)}</b><input type="range" min={405} max={1155} step={5} value={min} onChange={(e) => onMin(+e.target.value)} /></label>
      <div className="arr-actions"><button onClick={onPlay}>{playing ? "⏸ Pause" : "▶ Play the day"}</button></div>
      <p>{sun.altitude > 0 ? <>Sun in the <b>{COMPASS[Math.round(sun.azimuth / 45) % 8]}</b>, {Math.round(sun.altitude)}° up</> : "The sun is down"}</p>

      <h4>Direct sun on {dateOf(day)}</h4>
      <ul>
        {windows.map((w, i) => {
          const on = isLit(litShare(w, dir));
          return (
            <li key={i} className={on ? "lit" : ""}>
              <span aria-hidden="true">{on ? "☀️" : "·"}</span>
              <div>{w.name}{on && <b> (now)</b>}<br />
                {times[i].length ? times[i].map(([a, b]) => <button key={a} className="link" onClick={() => onMin(Math.round((a + b) / 10) * 5)}>{clock(a)} – {clock(b)}</button>) : <span className="muted">none</span>}
              </div>
            </li>
          );
        })}
      </ul>

      <h4>Hours of sun a day, over the year</h4>
      <div className="sunp-year">
        <table>
          <thead><tr><th>Window</th>{MONTHS.map((mo, i) => <th key={mo}><button className="link" onClick={() => onDay(dayOf(i, 21))} aria-label={`Show 21 ${mo}`}>{mo}</button></th>)}</tr></thead>
          <tbody>
            {windows.map((w, i) => (
              <tr key={i}><th>{w.name}</th>{year[i].map((h, k) => (
                <td key={k} title={`${w.name}, 21 ${MONTHS[k]}: about ${h.toFixed(1)} h`} style={{ background: h ? `rgba(242, 153, 0, ${(0.12 + Math.min(1, h / 6) * 0.55).toFixed(2)})` : undefined }}>{h ? h.toFixed(h < 1 ? 1 : 0) : "–"}</td>
              ))}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">Clear sky, on the 21st of each month. Our own walls and window fins are counted; nearby blocks aren't, so real hours may be shorter.</p>
      <p className="muted">{northSet ? "Uses the north set on the floor plan. Check it with a compass on key day." : "North isn't set yet, so this takes it as the top of the plan. Set it on the floor plan (Feng shui)."}</p>
    </div>
  );
}

/** A piece's details, by where it was held: what the Buy list says about it, its size, and a button to hide it. */
function PieceCard({ piece, product: p, room, at, host, onClose, onHide, onReplace, stone, onStone, heater, onHeater, onChoose }: {
  /** Choosing and moving the coffee machine or dispenser, from its card. */ onChoose?: () => void;
  /** The water heater's colour, on its card. */ heater?: HeaterColour; onHeater?: () => void;
  /** The stone on its top (null = plain white), if it has one. */ stone?: Stone | null; onStone?: () => void;
  piece: Piece; product?: Product; room: string; at: { x: number; y: number }; host: HTMLElement | null; onClose: () => void; onHide: () => void; onReplace?: () => void;
}) {
  const W = host?.clientWidth ?? innerWidth, H = host?.clientHeight ?? innerHeight, wide = Math.min(300, W - 24);
  const left = at.x + 16 + wide < W - 12 ? at.x + 16 : Math.max(12, at.x - 16 - wide), low = at.y > H / 2;
  const rows: [string, React.ReactNode][] = [
    ["Brand", p?.brand ?? piece.lib?.brand], ["Type", piece.lib && LIB_TYPES[piece.lib.type].label], ["Instead of", piece.was], ["Model", p?.model], ["Price", p && !(isGuest() && !cost(p)) && <PriceText p={p} />], ["Status", p && PRODUCT_STATUS[p.status]],
    ["Size in 3D", `${cm(piece.w)} × ${cm(piece.d)} × ${cm(piece.h - (piece.z0 ?? 0))} cm${piece.approx ? " (≈)" : ""}`], ["Colour", heater ? `${heater.name} (${heater.shop})` : p?.colour ?? piece.lib?.colour], ["Stone", stone === null ? "Plain white" : stone && <a href={stone.page} target="_blank" rel="noreferrer">{stoneName(stone)} ↗</a>], ["Supplier", p?.supplier], ["Warranty", p?.warranty], ["Room", room],
  ];
  const specs = specLines(p?.specs), source = piece.src && SOURCE[piece.src];
  return (
    <div className="piece-card" role="dialog" aria-label={`Details: ${piece.label}`} style={{ left, width: wide, ...(low ? { bottom: Math.max(12, H - at.y - 40) } : { top: Math.max(12, at.y - 40) }), maxHeight: low ? at.y : H - at.y }}>
      <div className="tour-plan-head"><b>{piece.label}</b><span className="grow" /><button className="icon" onClick={onClose} aria-label="Close details">✕</button></div>
      <dl>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {specs.length > 0 && <ul>{specs.map((l) => <li key={l}>{l}</li>)}</ul>}
      {(piece.note && piece.note !== p?.size || source) && <p className="muted">{[piece.note !== p?.size && piece.note, source && `Placed: ${source}`].filter(Boolean).join(" · ")}</p>}
      {piece.lib && <p className="muted">Its maker's own 3D model, at its true size. Listed on {piece.lib.shop}; it may not ship to Singapore or may be discontinued.</p>}
      {!p && !piece.lib && !piece.shop && !piece.rom && !isGuest() && <p className="muted">No brand or price yet. Add “{listName(piece)}” to the Buy list and they'll show here.</p>}
      <div className="arr-actions">
        {onReplace && <button className="primary" onClick={onReplace}>⇄ Replace</button>}
        {stone !== undefined && onStone && <button className="primary" onClick={onStone}>🪨 Change stone</button>}
        {onChoose && <button className="primary" onClick={onChoose}>⇄ Choose or move</button>}
        {heater && onHeater && <button className="primary" onClick={onHeater}>🎨 Change colour</button>}
        {piece.lib && <a className="button-like" href={shopLink(piece.lib)} target="_blank" rel="noreferrer">Shop page ↗</a>}
        {piece.lib && <a className="button-like" href={similarLink(piece.lib)} target="_blank" rel="noreferrer">Similar in SG ↗</a>}
        {piece.lib && !isGuest() && <a className="button-like" href={piece.cad} download={`${piece.lib.name}.glb`}>⬇ 3D file</a>}
        <button className={onReplace || heater || onChoose ? "" : "primary"} onClick={onHide}>Hide</button>
        {(p || piece.shop) && !isGuest() && <button onClick={() => downloadDxf3d(piece.parts, piece.shop ? piece.label : p!.name)}>⬇ 3D CAD</button>}
        {(piece.shop || p?.link) && <a className="button-like" href={piece.shop ?? href(p!.link!)} target="_blank" rel="noreferrer">Shop page ↗</a>}
      </div>
    </div>
  );
}

const cm = (mm: number) => Math.round(mm) / 10;

function readOff(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem("reno.3dOff") ?? "[]") as string[]); } catch { return new Set(); }
}

const SOURCE: Record<Source, string> = { plan: "on our plan", meeting: "from our notes", guess: "a guess" };

/** Everything in the room (or the flat) by kind, each with a tick to show or hide it; its name lights it up. */
function LayersPanel({ pieces, off, onOff, sel, onSelect, yardOpen, onYardOpen, wind, onWind, cool, onCool, film, onFilm, onDxf }: {
  pieces: Piece[]; off: Set<string>; onOff: (off: Set<string>) => void; sel: string | null; onSelect: (key: string | null) => void;
  yardOpen: boolean; onYardOpen: (open: boolean) => void; wind: boolean; onWind: (on: boolean) => void; cool: boolean; onCool: (on: boolean) => void; film: boolean; onFilm: (on: boolean) => void; onDxf: () => void;
}) {
  const show = (list: Piece[], on: boolean) => {
    const next = new Set(off);
    for (const p of list) { if (on) next.delete(p.key); else next.add(p.key); }
    onOff(next);
  };
  const groups = CATEGORIES.map((cat) => ({ cat, items: pieces.filter((p) => p.cat === cat) })).filter((g) => g.items.length);
  return (
    <div className="arr layers">
      <div className="arr-actions">
        <button onClick={() => show(pieces, true)}>Show all</button>
        <button onClick={() => show(pieces, false)}>Hide all</button>
        <button onClick={onDxf}>⬇ CAD file (.dxf)</button>
      </div>
      <label className="ruler-snap"><input type="checkbox" checked={yardOpen} onChange={(e) => onYardOpen(e.target.checked)} /> Yard wall taken out (as marked; needs HDB's approval)</label>
      <label className="ruler-snap"><input type="checkbox" checked={wind} onChange={(e) => onWind(e.target.checked)} /> Wind from the floor fans</label>
      {wind && <p className="wind-key"><span aria-hidden="true" />Strong at the fan, faint at 8.5 m; a line every metre (an estimate)</p>}
      <label className="ruler-snap"><input type="checkbox" checked={cool} onChange={(e) => onCool(e.target.checked)} /> Cold air from the aircon</label>
      {cool && <p className="wind-key cool"><span aria-hidden="true" />Strong at the unit, sinking to seat height; faint at 5.5–8 m by size (an estimate)</p>}
      <label className="ruler-snap"><input type="checkbox" checked={film} onChange={(e) => onFilm(e.target.checked)} /> 🎆 New Year film on the TV</label>
      {groups.map(({ cat, items }) => {
        const on = items.filter((p) => !off.has(p.key)).length;
        return (
          <details key={cat}>
            <summary>
              <input type="checkbox" aria-label={`Show ${cat}`} checked={on === items.length} ref={(el) => { if (el) el.indeterminate = on > 0 && on < items.length; }}
                onClick={(e) => e.stopPropagation()} onChange={() => show(items, on < items.length)} />
              <b>{cat}</b> <span className="muted">{on}/{items.length}</span>
            </summary>
            <ul>
              {items.map((p) => (
                <li key={p.key}>
                  <input type="checkbox" aria-label={`Show ${p.label}`} checked={!off.has(p.key)} onChange={(e) => show([p], e.target.checked)} />
                  <div>
                    <button className={`link${p.key === sel ? " on" : ""}`} onClick={() => onSelect(p.key === sel ? null : p.key)}>{p.label}</button>
                    {p.key === sel && <p className="muted">{cm(p.w)} × {cm(p.d)} × {cm(p.h - (p.z0 ?? 0))} cm (W × D × H){p.src ? ` · ${SOURCE[p.src]}` : ""}{p.note && !p.product ? `. ${p.note}` : ""}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
      <p className="muted">Tap a name to light it up and see its size. What you hide is remembered on this device only.</p>
    </div>
  );
}

/** The doors layer: everything opened or shut at once, and what hits what. Tapping one opens just those doors. */
function DoorsPanel({ count, clashes, now, names, many, onPick, onAll }: { count: number; clashes: Clash[]; now: Clash | null; names: (id: string) => string; /** More than one room in view. */ many: boolean; onPick: (c: Clash | null) => void; onAll: (open: boolean) => void }) {
  if (!count) return <p className="muted">Nothing here opens. Pick another room, or the whole flat.</p>;
  const hits = clashes.filter((c) => c.kind !== "cross").length;
  return (
    <div className="arr doors-panel">
      <div className="arr-actions">
        <button onClick={() => onAll(true)}>Open all</button>
        <button onClick={() => onAll(false)}>Shut all</button>
      </div>
      <p className="doors-key"><span><i style={{ background: TONES.clear }} />Clear</span><span><i style={{ background: TONES.hit }} />Hits something</span><span><i style={{ background: TONES.cross }} />Only while both move</span></p>
      <p>{hits ? <b>{hits} to sort out</b> : <b>Nothing collides</b>} <span className="muted">· {count} doors and drawers</span></p>
      {clashes.length > 0 && <ul>
        {clashes.map((c) => (
          <li key={c.key} style={{ borderColor: TONES[toneOf(c.kind)] }}>
            <button className={c === now ? "on" : ""} aria-pressed={c === now} onClick={() => onPick(c === now ? null : c)}>
              <b>{c.title}</b>
              <span>{many && `${c.rooms.map(names).join(", ")} · `}{c.text}</span>
            </button>
          </li>
        ))}
      </ul>}
      <p className="muted">{clashes.length > 0 && "Tap one to open just those doors. "}Hinge sides and sizes are as drawn here, so check them with the ID. Chairs, stools and other loose things count too.</p>
    </div>
  );
}

/** The ruler's measurements: each one's length, and how much of it is across and how much up or down. */
function MeasurePanel({ snap, onSnap, rulers, pending, onRemove, onClear }: { snap: boolean; onSnap: (on: boolean) => void; rulers: Ruler[]; pending: boolean; onRemove: (i: number) => void; onClear: () => void }) {
  const mm = (v: number) => Math.round(v * 1000).toLocaleString();
  return (
    <div className="arr">
      <p className="muted">{pending ? "Now tap the other end." : "Tap one end, then the other: on a wall, the floor or furniture. Hold Shift to keep it straight."}</p>
      <label className="ruler-snap"><input type="checkbox" checked={snap} onChange={(e) => onSnap(e.target.checked)} /> Snap to corners and edges</label>
      {rulers.length > 0 && (
        <>
          <ol className="ruler-list">
            {rulers.map((r, i) => {
              const d = r.b.clone().sub(r.a), across = Math.hypot(d.x, d.z), up = Math.abs(d.y);
              return (
                <li key={i}>
                  <b>{m(r.a.distanceTo(r.b) * 1000)} m</b> <span className="muted">({mm(r.a.distanceTo(r.b))} mm{up > 0.01 && across > 0.01 ? `: ${mm(across)} across, ${mm(up)} ${d.y > 0 ? "up" : "down"}` : ""})</span>
                  <button className="icon" onClick={() => onRemove(i)} aria-label={`Remove measurement ${i + 1}`}>✕</button>
                </li>
              );
            })}
          </ol>
          <div className="arr-actions"><button onClick={onClear}>Clear all</button></div>
        </>
      )}
      <p className="muted">Measurements aren't saved; they go when you change room or close the view.</p>
    </div>
  );
}

/** W × D × H in cm, saved on the Buy list item when all three are filled in. */
function DimsInput({ dims, onSave }: { dims: Dims | null; onSave: (d: Dims) => void }) {
  const [v, setV] = useState(() => (dims ? [dims.w, dims.d, dims.h].map(cm).map(String) : ["", "", ""]));
  useEffect(() => { if (dims) setV([dims.w, dims.d, dims.h].map(cm).map(String)); }, [dims?.w, dims?.d, dims?.h]);
  const commit = (next: string[]) => {
    const [w, d, h] = next.map((x) => Math.round(parseFloat(x) * 10));
    if (w >= 50 && d >= 50 && h >= 10 && (!dims || w !== dims.w || d !== dims.d || h !== dims.h)) onSave({ w, d, h });
  };
  return (
    <span className="arr-dims">
      {["W", "D", "H"].map((t, i) => (
        <input key={t} inputMode="numeric" aria-label={`${t} (cm)`} placeholder={t} value={v[i]}
          onChange={(e) => setV(v.map((x, k) => (k === i ? e.target.value.replace(/[^\d.]/g, "") : x)))}
          onBlur={() => commit(v)} onKeyDown={(e) => { if (e.key === "Enter") commit(v); }} />
      ))}
      <span className="muted">cm</span>
    </span>
  );
}

type Confirmed = { product: Product; dims: Dims | null; place: Place3D | null };

function ArrangePanel(props: {
  room: string; names: (id: string) => string; pieces: Piece[]; removed: Piece[]; confirmed: Confirmed[]; sel: Piece | null;
  onSelect: (key: string | null) => void; onTurn: (p: Piece) => void; onPlace: (p: Piece, patch: Partial<Place3D>) => void;
  onReset: (p: Piece) => void; onRemove: (p: Piece) => void; onPutHere: (p: Product, d: Dims, instead?: Piece) => void; onDims: (p: Product, d: Dims) => void; onReplace: (p: Piece) => void;
}) {
  const { room, names, pieces, removed, confirmed, sel } = props;
  const g = sel && gaps(sel), f = sel && footprint(sel);
  const swaps = confirmed.filter((c) => c.dims && c.place?.room !== room);
  const name = (p: Piece) => `${p.approx ? "≈ " : ""}${p.label}`;
  return (
    <div className="arr">
      {sel ? (
        <div className="arr-sel">
          <b>{name(sel)}</b>
          <p className="muted">{m(f!.w)} × {m(f!.d)} m{sel.product ? ` · ${sel.product.status}` : sel.lib || !sel.approx ? " · true size" : " · rough, for scale"}</p>
          <p className="arr-gaps" title="Gaps to the walls, as on the plan">
            To the walls: ↑ {m(g!.top)} · ↓ {m(g!.bottom)} · ← {m(g!.left)} · → {m(g!.right)} m
          </p>
          <div className="arr-actions">
            <button onClick={() => props.onTurn(sel)}>⟳ Turn</button>
            {replaceType(sel) && <button onClick={() => props.onReplace(sel)}>⇄ Replace</button>}
            {!sel.product && sel.start && (sel.x !== sel.start?.x || sel.y !== sel.start?.y || sel.rot !== sel.start?.rot || sel.lib) ? <button onClick={() => props.onReset(sel)}>↺ Reset</button> : null}
            <button onClick={() => props.onRemove(sel)}>{sel.product ? "Take out" : "Remove"}</button>
            <button onClick={() => props.onSelect(null)}>Done</button>
          </div>
          {!sel.product && !sel.rom && swaps.length > 0 && (
            <label className="arr-swap">Swap for a confirmed item:{" "}
              <select value="" onChange={(e) => { const c = swaps.find((s) => s.product.id === e.target.value); if (c) props.onPutHere(c.product, c.dims!, sel); }}>
                <option value="">Choose…</option>
                {swaps.map((c) => <option key={c.product.id} value={c.product.id}>{c.product.name}</option>)}
              </select>
            </label>
          )}
        </div>
      ) : <p className="tour-plan-note">Drag a piece to move it, or tap one to turn, swap or remove it.</p>}

      <h4>In this room</h4>
      {pieces.length ? (
        <ul>{pieces.map((p) => <li key={p.key}><button className={`link${p.key === sel?.key ? " on" : ""}`} onClick={() => props.onSelect(p.key)}>{name(p)}</button></li>)}</ul>
      ) : <p className="muted">Nothing yet.</p>}
      {removed.length > 0 && (
        <p className="muted">Removed: {removed.map((p, i) => <span key={p.key}>{i ? ", " : ""}{p.label} <button className="link" onClick={() => props.onReset(p)}>put back</button></span>)}</p>
      )}

      <h4>From the Buy list</h4>
      {confirmed.length === 0 && <p className="muted">Nothing here yet. Add one with 🛒 Furniture from online; items marked Decided, Ordered or Delivered show up here too.</p>}
      <ul className="arr-list">
        {confirmed.map(({ product: p, dims, place }) => (
          <li key={p.id}>
            <b>{p.name}</b>{p.brand ? ` · ${p.brand}` : ""} <span className="muted">({p.status}{p.size ? `, ${p.size}` : ""})</span>
            <div className="arr-row">
              <DimsInput dims={dims} onSave={(d) => props.onDims(p, d)} />
              {!dims ? <span className="muted">Add its size to place it</span>
                : place?.room === room ? <button className="link" onClick={() => props.onSelect(`p:${p.id}`)}>Here ✓</button>
                : <button onClick={() => props.onPutHere(p, dims)}>{place ? `Move here (in ${names(place.room)})` : "Place here"}</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
