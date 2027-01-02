import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Part } from "./furniture3d";

/** Furniture parts as three.js shapes, shared by the 3D view, the model preview and the 3D CAD file. */

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

/** A text label that always faces the camera, `h` metres tall. */
export function label(text: string, h = 0.16, strong = false, onTop = false) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, px = 64;
  g.font = `${strong ? 700 : 600} ${px}px ${FONT}`;
  c.width = Math.ceil(g.measureText(text).width) + px; c.height = Math.round(px * 1.6);
  g.font = `${strong ? 700 : 600} ${px}px ${FONT}`;
  g.fillStyle = "rgba(255,253,249,.94)";
  g.beginPath(); g.roundRect(0, 0, c.width, c.height, c.height / 2); g.fill();
  g.fillStyle = "#3b2f26"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2 + 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: !onTop, transparent: true }));
  sprite.scale.set((h * c.width) / c.height, h, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** A headboard w × h standing on y = 0: straight sides, wide round shoulders and a shallow dip between two humps. */
function headboardOutline(w: number, h: number) {
  const W = w / 2, s = new THREE.Shape(), shoulder = h * 0.68, dip = h * 0.95;
  s.moveTo(W, 0);
  s.lineTo(W, shoulder);
  s.bezierCurveTo(W, h * 0.9, W * 0.84, h, W * 0.62, h);
  s.bezierCurveTo(W * 0.38, h, W * 0.24, dip, 0, dip);
  s.bezierCurveTo(-W * 0.24, dip, -W * 0.38, h, -W * 0.62, h);
  s.bezierCurveTo(-W * 0.84, h, -W, h * 0.9, -W, shoulder);
  s.lineTo(-W, 0);
  return s;
}

/** A part's shape in metres, centred on itself (three's y is up, z is plan y). */
export function partGeometry(b: Part): THREE.BufferGeometry {
  const w = (b.x1 - b.x0) / 1000, h = (b.z1 - b.z0) / 1000, d = (b.y1 - b.y0) / 1000;
  if (b.shape === "cylY" || b.shape === "cylX") {
    const along = b.shape === "cylY" ? d : w, r = Math.min(h, b.shape === "cylY" ? w : d) / 2;
    const g = new THREE.CylinderGeometry(r, r, along, 32);
    return b.shape === "cylY" ? g.rotateX(Math.PI / 2) : g.rotateZ(Math.PI / 2);
  }
  if (b.shape === "cylZ") return new THREE.CylinderGeometry(0.5 * (b.taper ?? 1), 0.5, h, 32).scale(w, 1, d);
  if (b.shape === "prismZ") {
    // Drawn with plan y running backwards, then laid flat, so it comes out the right way up.
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const pts = (o: [number, number][]) => o.map(([x, y]) => new THREE.Vector2((x - cx) / 1000, (cy - y) / 1000));
    const shape = new THREE.Shape(pts(b.outline!));
    if (b.hole) shape.holes.push(new THREE.Path(pts(b.hole)));
    return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).translate(0, 0, -h / 2).rotateX(-Math.PI / 2);
  }
  if (b.shape === "prismX" || b.shape === "prismY") {
    // prismX is drawn with y running backwards, then turned, so its thickness runs along x.
    const X = b.shape === "prismX", mid = X ? (b.y0 + b.y1) / 2 : (b.x0 + b.x1) / 2, midZ = (b.z0 + b.z1) / 2;
    const pts = (o: [number, number][]) => o.map(([a, z]) => new THREE.Vector2(((X ? -1 : 1) * (a - mid)) / 1000, (z - midZ) / 1000));
    const shape = new THREE.Shape(pts(b.outline!)), depth = X ? w : d;
    for (const h of [...(b.hole ? [b.hole] : []), ...(b.holes ?? [])]) shape.holes.push(new THREE.Path(pts(h)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
    return X ? g.rotateY(Math.PI / 2) : g;
  }
  if (b.shape === "lathe") {
    const mid = (b.y0 + b.y1) / 2;
    return new THREE.LatheGeometry(b.outline!.map(([r, y]) => new THREE.Vector2(r / 1000, (y - mid) / 1000)), 72).rotateX(Math.PI / 2);
  }
  if (b.shape === "tube") {
    const c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(b.path!.map(([x, y, z]) => new THREE.Vector3((x - c[0]) / 1000, (z - c[2]) / 1000, (y - c[1]) / 1000))), Math.min(120, 12 * b.path!.length), (b.r ?? 10) / 1000, (b.r ?? 10) < 8 ? 8 : 12);
  }
  if (b.shape === "bloom") {
    // Petals: every other corner of a ball drawn in a little.
    const g = new THREE.IcosahedronGeometry(0.5, 1), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const k = Math.round(Math.abs(pos.getX(i) * 7.3 + pos.getY(i) * 13.1 + pos.getZ(i) * 5.7) * 10) % 2 ? 0.8 : 1; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k); }
    g.computeVertexNormals();
    return g.scale(w, h, d);
  }
  if (b.shape === "ball") return new THREE.SphereGeometry(0.5, 28, 20).scale(w, h, d);
  if (b.shape === "pebbles") {
    // One low dome per point, its size, turn and height varied by its number.
    const N = 9, ROWS = 3, at: number[] = [], up: number[] = [], uv: number[] = [], faces: number[] = [], cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    b.outline!.forEach(([x, y], i) => {
      const long = 23 + ((i * 7) % 6), short = long * (0.68 + ((i * 5) % 7) / 25), turn = i * 2.4, high = (b.z1 - b.z0) * (0.72 + ((i * 3) % 5) * 0.07), from = at.length / 3;
      for (let r = 0; r <= ROWS; r++) for (let k = 0; k <= N; k++) {
        const t = (r / ROWS) * (Math.PI / 2), a = (k / N) * Math.PI * 2, u = Math.cos(a) * Math.cos(t), v = Math.sin(a) * Math.cos(t);
        const px = u * long * Math.cos(turn) - v * short * Math.sin(turn), py = u * long * Math.sin(turn) + v * short * Math.cos(turn);
        at.push((x - cx + px) / 1000, (b.z0 + high * Math.sin(t) - (b.z0 + b.z1) / 2) / 1000, (y - cy + py) / 1000);
        const nl = new THREE.Vector3(px / (long * long), (Math.sin(t) + 0.15) / high, py / (short * short)).normalize();
        up.push(nl.x, nl.y, nl.z); uv.push(k / N, r / ROWS);
        if (r < ROWS && k < N) { const p = from + r * (N + 1) + k; faces.push(p, p + N + 1, p + 1, p + 1, p + N + 1, p + N + 2); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(up, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    return g;
  }
  if (b.shape === "bowed") {
    // Rows up the front, each as wide as the rounded corners leave it; then its edge, back to y0.
    const r = b.r ?? 0, half = (b.x1 - b.x0) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2, line = b.outline!;
    const depth = (z: number) => { const i = Math.max(1, line.findIndex((p) => p[1] >= z)), [y0, z0] = line[i - 1], [y1, z1] = line[i]; return y0 + (y1 - y0) * Math.min(1, Math.max(0, (z - z0) / (z1 - z0))); };
    const arc = Array.from({ length: 13 }, (_, i) => r * (1 - Math.cos((i * Math.PI) / 24)));
    const rows = [...new Set([...arc.map((a) => b.z0 + a), ...line.map((p) => p[1]), ...arc.map((a) => b.z1 - a)])].sort((p, q) => p - q);
    const wide = (z: number) => { const k = Math.max(0, r - Math.min(z - b.z0, b.z1 - z)); return half - r + Math.sqrt(Math.max(0, r * r - k * k)); };
    const at = (x: number, y: number, z: number) => [x / 1000, (z - cz) / 1000, (y - cy) / 1000];
    const sheet = (pts: number[][], across: number) => {
      const g = new THREE.BufferGeometry(), idx: number[] = [];
      for (let i = 0; i + across < pts.length; i += across) for (let k = 0; k < across - 1; k++) idx.push(i + k, i + k + 1, i + across + k, i + k + 1, i + across + k + 1, i + across + k);
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(pts.flatMap(([x, z]) => [(x * 1000) / (2 * half) + 0.5, z / h + 0.5]), 2));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const front = sheet(rows.flatMap((z) => [-1, 1].map((s) => at(s * wide(z), depth(z), z))), 2);
    const rim = [...rows.map((z) => [wide(z), z]), ...[...rows].reverse().map((z) => [-wide(z), z])];
    return mergeGeometries([front, sheet([...rim, rim[0]].flatMap(([x, z]) => [at(x, depth(z), z), at(x, b.y0, z)]), 2)])!;
  }
  if (b.shape === "panel") return new THREE.PlaneGeometry(w, h);
  if (b.shape === "panelX") return new THREE.PlaneGeometry(d, h).rotateY(-Math.PI / 2);
  if (b.shape === "headboard" || b.shape === "piping") {
    const r = (b.r ?? 20) / 1000, outline = headboardOutline(d, h);
    // Drawn flat, then turned to stand across plan y with its thickness along x.
    if (b.shape === "headboard") {
      return new THREE.ExtrudeGeometry(outline, { depth: w - 2 * r, bevelSize: r, bevelOffset: -r, bevelThickness: r, bevelSegments: 6, curveSegments: 24 })
        .translate(0, -h / 2, r - w / 2).rotateY(Math.PI / 2);
    }
    const k = 1 - (0.6 * r) / d, cords = [-1, 1].map((s) => {
      const at = outline.getSpacedPoints(160).slice(0, -1).map((p) => new THREE.Vector3(p.x * k, p.y * k - h / 2, s * (w / 2 - 0.3 * r)));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 320, 0.004, 6);
    });
    return mergeGeometries(cords)!.rotateY(Math.PI / 2);
  }
  if (b.shape === "round") return new RoundedBoxGeometry(w, h, d, (b.r ?? 30) < 15 ? 2 : 4, Math.min((b.r ?? 30) / 1000, w / 2, h / 2, d / 2) * 0.999);
  return new THREE.BoxGeometry(w, h, d);
}

/** Where a part sits in its piece: metres, y up, the piece's middle on the floor at 0. */
export function placePart(o: THREE.Object3D, b: Part) {
  o.position.set((b.x0 + b.x1) / 2000, (b.z0 + b.z1) / 2000, (b.y0 + b.y1) / 2000);
  if (b.tilt) o.rotation.x = -(b.tilt * Math.PI) / 180;
}

/**
 * A piece as a 3D CAD file: DXF (AutoCAD R12) faces in millimetres, 1:1, standing on z = 0 with its front towards
 * -y, like the plan's CAD file (src/dxf.ts).
 */
export function partsDxf3d(parts: Part[], name: string): string {
  const layer = name.normalize("NFKD").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 31) || "FURNITURE";
  const n = (v: number) => (Math.round(v * 100) / 100).toString(), out: string[] = [], at = new THREE.Object3D(), v = new THREE.Vector3();
  for (const b of parts) {
    at.rotation.set(0, 0, 0);
    placePart(at, b);
    at.updateMatrix();
    const raw = partGeometry(b), geo = raw.index ? raw.toNonIndexed() : raw, pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      let s = `0\n3DFACE\n8\n${layer}\n`;
      // A face has four corners in DXF: a triangle repeats its last.
      for (let k = 0; k < 4; k++) {
        v.fromBufferAttribute(pos, i + Math.min(k, 2)).applyMatrix4(at.matrix);
        s += `${10 + k}\n${n(v.x * 1000)}\n${20 + k}\n${n(-v.z * 1000)}\n${30 + k}\n${n(v.y * 1000)}\n`;
      }
      out.push(s);
    }
    geo.dispose(); raw.dispose();
  }
  return "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n"
    + `0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n1\n0\nLAYER\n2\n${layer}\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nENDTAB\n0\nENDSEC\n`
    + `0\nSECTION\n2\nENTITIES\n${out.join("")}0\nENDSEC\n0\nEOF\n`;
}

export function downloadDxf3d(parts: Part[], name: string) {
  const url = URL.createObjectURL(new Blob([partsDxf3d(parts, name)], { type: "application/dxf" }));
  Object.assign(document.createElement("a"), { href: url, download: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "furniture"}-3d.dxf` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
