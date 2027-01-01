import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { COMMON_DOORS, CORRIDOR, CORRIDOR_ROOF, inCorridor, SIDES } from "./corridor";
import { FLAT, type Pt } from "./model3d";

/**
 * The common corridor and lift lobby (src/corridor.ts) as you walk through them. Positions are from HDB's plan; the
 * finishes, heights and lights are a guess. Coloured without the scene's lights, which are set up for the flat.
 */
const ROOF = FLAT.height / 1000 - 0.02, RAIL = 1.1, THICK = 0.1, FLOOR = -0.01;
const WALL = "#f1ede4", DADO = "#cfc8ba", CAP = "#8d9297", STEEL = "#b4b9bd", FRAME = "#70767b", WOOD = "#8a6242", DARK = "#3c4043";

/** Boxes of one colour each, merged, darker on the sides that would get less light. */
function paintedBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) {
  const g = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0).translate((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2);
  const c = new THREE.Color(color), n = g.getAttribute("normal"), out: number[] = [];
  for (let i = 0; i < n.count; i++) {
    const k = n.getY(i) > 0.5 ? 1 : n.getY(i) < -0.5 ? 0.7 : Math.abs(n.getX(i)) > 0.5 ? 0.78 : 0.9;
    out.push(c.r * k, c.g * k, c.b * k);
  }
  return g.setAttribute("color", new THREE.Float32BufferAttribute(out, 3));
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** One 600 mm floor tile, lightly speckled. */
const tile = () => {
  const t = canvas(128, 128, (g) => {
    g.fillStyle = "#bdb8ae"; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.16)" : "rgba(60,55,50,.13)"; g.fillRect((i * 47.3) % 128, (i * 83.7) % 128, 2, 2); }
    g.strokeStyle = "#9d988e"; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** With the flat's plan origin at (0, 0). `storey` is null when the unit number isn't known: no numbers then. */
export function buildCorridor(storey: number | null, unit?: string) {
  const g = new THREE.Group(), boxes: THREE.BufferGeometry[] = [], lit: THREE.MeshBasicMaterial[] = [];
  const mat = (more: THREE.MeshBasicMaterialParameters) => { const made = new THREE.MeshBasicMaterial({ toneMapped: false, ...more }); lit.push(made); return made; };
  const box = (...b: Parameters<typeof paintedBox>) => boxes.push(paintedBox(...b));

  const floors = CORRIDOR.map(({ x0, y0, x1, y1 }) => {
    const f = new THREE.PlaneGeometry((x1 - x0) / 1000, (y1 - y0) / 1000).rotateX(-Math.PI / 2).translate((x0 + x1) / 2000, FLOOR, (y0 + y1) / 2000);
    const at = f.getAttribute("position"), uv = f.getAttribute("uv");
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / 0.6, at.getZ(i) / 0.6);
    return f;
  });
  g.add(new THREE.Mesh(mergeGeometries(floors), mat({ map: tile() })));
  for (const { x0, y0, x1, y1 } of CORRIDOR_ROOF) box(x0 / 1000, x1 / 1000, y0 / 1000, y1 / 1000, ROOF, ROOF + 0.01, "#ffffff");

  for (const { a, b, rail } of SIDES) {
    const alongX = a[1] === b[1], mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // Stands just off the floor, on the side you can't walk on.
    const s = inCorridor(alongX ? [mid[0], mid[1] + 50] : [mid[0] + 50, mid[1]]) ? -1 : 1, k = alongX ? 0 : 1;
    const from = Math.min(a[k], b[k]) / 1000 - THICK, to = Math.max(a[k], b[k]) / 1000 + THICK, edge = a[1 - k] / 1000;
    const put = (d0: number, d1: number, z0: number, z1: number, color: string, e = 0) => {
      const c0 = Math.min(edge + s * d0, edge + s * d1), c1 = Math.max(edge + s * d0, edge + s * d1);
      if (alongX) box(from + e, to - e, c0, c1, z0, z1, color); else box(c0, c1, from + e, to - e, z0, z1, color);
    };
    if (rail) { put(0, THICK, -0.15, RAIL - 0.12, WALL); put(0.02, 0.08, RAIL - 0.04, RAIL, CAP); for (let x = from + 0.1; x < to; x += 1.2) { const c = edge + s * 0.05; if (alongX) box(x - 0.02, x + 0.02, c - 0.02, c + 0.02, RAIL - 0.12, RAIL - 0.04, CAP); else box(c - 0.02, c + 0.02, x - 0.02, x + 0.02, RAIL - 0.12, RAIL - 0.04, CAP); } }
    else { put(0, THICK, 0, ROOF, WALL); put(-0.008, 0, FLOOR, 0.1, DADO, THICK); }
  }

  const sign = (text: string, h: number, at: Pt, z: number, out: Pt, ink = "#2b2f32", paper: string | null = null) => {
    let wide = 1;
    const map = canvas(16, 16, (q) => {
      const font = "700 96px system-ui, sans-serif";
      q.font = font;
      const c = q.canvas; c.width = Math.ceil(q.measureText(text).width) + 48; c.height = 128; wide = c.width / c.height;
      if (paper) { q.fillStyle = paper; q.fillRect(0, 0, c.width, c.height); }
      q.font = font; q.fillStyle = ink; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(text, c.width / 2, 68);
    });
    const made = new THREE.Mesh(new THREE.PlaneGeometry(h * wide, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    made.position.set(at[0] / 1000 + out[0] * 0.035, z, at[1] / 1000 + out[1] * 0.035);
    made.rotation.y = Math.atan2(out[0], out[1]);
    g.add(made);
  };
  const two = (n: number) => String(n).padStart(2, "0");
  for (const { kind, at, out, stack } of COMMON_DOORS) {
    /** A box on the wall: `u` along it from the door's middle, `d` out from it, m. */
    const on = (u0: number, u1: number, d0: number, d1: number, z0: number, z1: number, color: string) => {
      const [x, y] = [at[0] / 1000, at[1] / 1000];
      if (out[0]) box(Math.min(x + out[0] * d0, x + out[0] * d1), Math.max(x + out[0] * d0, x + out[0] * d1), y + u0, y + u1, z0, z1, color);
      else box(x + u0, x + u1, Math.min(y + out[1] * d0, y + out[1] * d1), Math.max(y + out[1] * d0, y + out[1] * d1), z0, z1, color);
    };
    const beside = (u: number): Pt => (out[0] ? [at[0], at[1] + u * 1000] : [at[0] + u * 1000, at[1]]);
    if (kind === "lift") {
      for (const s of [-1, 1]) on(Math.min(s * 0.5, s * 0.6), Math.max(s * 0.5, s * 0.6), 0, 0.04, 0, 2.2, FRAME);
      on(-0.6, 0.6, 0, 0.04, 2.1, 2.2, FRAME);
      on(-0.5, -0.004, 0, 0.015, 0, 2.1, STEEL); on(0.004, 0.5, 0, 0.015, 0, 2.1, STEEL); on(-0.004, 0.004, 0, 0.012, 0, 2.1, DARK);
      on(0.78, 0.9, 0, 0.02, 0.95, 1.25, FRAME); on(0.815, 0.865, 0.02, 0.03, 1.13, 1.18, "#ffe9b8"); on(0.815, 0.865, 0.02, 0.03, 1.03, 1.08, "#ffe9b8");
      on(-0.2, 0.2, 0, 0.03, 2.27, 2.45, DARK);
      if (storey) sign(String(storey), 0.15, at, 2.36, out, "#ff8a3d");
    } else if (kind === "stairs") {
      on(-0.52, 0.52, 0, 0.03, 0, 2.17, FRAME); on(-0.46, 0.46, 0.03, 0.04, 0.01, 2.1, "#8f979c"); on(0.34, 0.38, 0.04, 0.09, 0.95, 1.15, DARK);
      sign("STAIRS", 0.13, at, 2.33, out, "#ffffff", "#2f7d4f");
    } else {
      // A wide leaf and a narrow one, as ours, behind a plain gate.
      on(-0.66, 0.66, 0, 0.03, 0, 2.15, DARK); on(-0.6, 0.28, 0.03, 0.035, 0.02, 2.09, WOOD); on(0.3, 0.6, 0.03, 0.035, 0.02, 2.09, WOOD);
      for (let u = -0.58; u < 0.6; u += 0.145) on(u - 0.01, u + 0.01, 0.06, 0.08, 0.04, 2.07, "#d9d9d6");
      for (const z of [0.04, 1.05, 2.05]) on(-0.6, 0.6, 0.055, 0.085, z, z + 0.04, "#d9d9d6");
      if (storey && stack) sign(`${two(storey)}-${stack}`, 0.13, at, 2.3, out, "#ffffff", DARK);
      on(-0.5, 0.5, 0, 0.6, FLOOR, 0.005, ["#7d6a55", "#5f6b62", "#6a6570"][(stack ?? 0) / 2 % 3]);
    }
    if (kind === "lift" && out[0] < 0 && storey) sign(String(storey), 0.7, beside(-0.98), 1.62, out, "#c9743a");
  }
  const no = unit?.match(/#\s*(\d+-\d+)/)?.[1];
  if (no) sign(no, 0.13, [3518, 8690], 2.3, [0, 1], "#ffffff", DARK);

  g.add(new THREE.Mesh(mergeGeometries(boxes), mat({ vertexColors: true })));
  boxes.forEach((b) => b.dispose());

  // Round ceiling lights down the middle.
  const lamps: Pt[] = [[3500, 9300], [44000, 3400], [44000, 6000], [44000, 8600], ...Array.from({ length: 12 }, (_, i): Pt => [2000 + i * 4000, 10570]), [47600, 14500], [47600, 18500], [47600, 22500], [700, 13500], [700, 16500]];
  const lamp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 24), new THREE.MeshBasicMaterial({ color: "#fffbe9", toneMapped: false }), lamps.length), m = new THREE.Matrix4();
  lamps.forEach(([x, y], i) => lamp.setMatrixAt(i, m.makeTranslation(x / 1000, ROOF - 0.025, y / 1000)));
  g.add(lamp);

  // Only to walk through: the ruler and taps pass through it.
  g.traverse((o) => { o.raycast = () => {}; o.userData.edges = []; });
  return {
    group: g,
    /** Daylight for how high the sun is (its direction's up part), or as usual with `null`; the lamps carry it after dark. */
    setSky(high: number | null) {
      const day = high === null ? 1 : Math.max(0, Math.min(1, high / 0.12));
      for (const made of lit) made.color.set("#a8957a").lerp(new THREE.Color("#ffffff"), day);
    },
  };
}
