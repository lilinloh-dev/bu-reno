import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { m } from "../plan";
import { modelFor, roomSize, type Block, type Opening } from "../model3d";

/**
 * A 3D model of one room, built from the dimensioned floor plan (src/plan.ts) and src/model3d.ts.
 * The scene is in metres: plan x → x, plan y → z, height → y. Walls nearest the camera are cut down
 * so you can see in (like a doll's house); standing at eye level shows them all, with the ceiling.
 */

type Pt = [number, number];
type ViewName = "overview" | "top" | "eye";

const T = 0.1; // wall thickness where a room has no measured outline, m (centred on the plan's lines)
const STUB = 0.12; // height of a cut-away wall
const WALL = "#f3f1ec", FLOOR_OAK = "#a87b4f", FRAME_WINDOW = "#4a4340", FRAME_DOOR = "#8a5a33";
const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

function inside([x, y]: Pt, poly: Pt[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Vinyl planks (1216 × 180 mm, Royal Oak) as a repeating texture: 2 planks long, 8 rows, joints staggered. */
function plankTexture() {
  const W = 1216 * 2, H = 180 * 8, s = 0.5;
  const c = document.createElement("canvas");
  c.width = W * s; c.height = H * s;
  const g = c.getContext("2d")!;
  for (let r = 0; r < 8; r++) {
    const off = ((r * 3) % 8) * 152;
    for (let k = -1; k < 3; k++) {
      const x = (off + k * 1216) * s, shade = 0.9 + ((r * 7 + k * 3 + 8) % 5) * 0.035;
      const base = new THREE.Color(FLOOR_OAK).multiplyScalar(shade);
      g.fillStyle = `#${base.getHexString()}`;
      g.fillRect(x, r * 180 * s, 1216 * s, 180 * s);
      g.strokeStyle = "rgba(60,35,15,.35)"; g.lineWidth = 1.5;
      g.strokeRect(x, r * 180 * s, 1216 * s, 180 * s);
      // A little grain.
      g.strokeStyle = "rgba(70,40,15,.12)"; g.lineWidth = 1;
      for (let q = 0; q < 4; q++) {
        const y = (r * 180 + 30 + q * 38 + ((k + r) % 3) * 6) * s;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 400 * s, y - 6, x + 800 * s, y + 6, x + 1216 * s, y); g.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / ((1216 * 2) / 1000), 1 / ((180 * 8) / 1000));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A text label that always faces the camera, `h` metres tall. */
function label(text: string, h = 0.16, strong = false, onTop = false) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, px = 64;
  g.font = `${strong ? 700 : 600} ${px}px ${FONT}`;
  const w = Math.ceil(g.measureText(text).width) + px;
  c.width = w; c.height = Math.round(px * 1.6);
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

function box(w: number, h: number, d: number, color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

type Wall = { full: THREE.Group; stub: THREE.Group; tags: THREE.Group; mid: THREE.Vector3; out: THREE.Vector3 };

function buildRoom(roomId: string) {
  const { plan, model } = modelFor(roomId)!;
  // A measured clear outline has walls built outwards from it; the plan's outline has walls centred on it.
  const measured = !!model.outline;
  const poly = model.outline ?? plan.poly;
  const thick = (i: number) => (measured ? (model.thickness?.[(i + poly.length) % poly.length] ?? 100) / 1000 : T);
  const H = model.height / 1000;
  const size3d = roomSize(plan, model);
  let area2 = 0;
  poly.forEach(([x, y], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; area2 += x * y2 - x2 * y; });
  /** Whether the room's corner at poly[i] points outwards (walls there overlap outside the room). */
  const convex = (i: number) => {
    const [a, b, c] = [poly[(i - 1 + poly.length) % poly.length], poly[i], poly[(i + 1) % poly.length]];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    return Math.sign(cross) === Math.sign(area2);
  };
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2000, cz = (minY + maxY) / 2000;
  // Scene coordinates centred on the room.
  const P = (x: number, y: number) => new THREE.Vector3(x / 1000 - cx, 0, y / 1000 - cz);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#2a231d");
  const labels = new THREE.Group(), furniture = new THREE.Group(), ceiling = new THREE.Group();
  scene.add(labels, furniture, ceiling);

  scene.add(new THREE.HemisphereLight("#fffaf0", "#8a7560", 1.4), new THREE.AmbientLight("#fff6ea", 0.5));
  const sun = new THREE.DirectionalLight("#fff4e0", 1.6);
  sun.position.set(-2, 6, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // Floor, from the room's outline.
  const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x / 1000 - cx, -(y / 1000 - cz))));
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.7, side: THREE.DoubleSide }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: "#fbfaf7", emissive: "#e9e4da", emissiveIntensity: 0.55, side: THREE.DoubleSide }));
  ceil.rotation.x = -Math.PI / 2;
  ceil.position.y = H;
  ceiling.add(ceil);
  ceiling.visible = false;

  // Walls: one per edge of the outline, cut around the doors and windows on it.
  const wallMat = new THREE.MeshStandardMaterial({ color: WALL, roughness: 0.95 });
  const walls: Wall[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const A = P(...a), B = P(...b);
    const len = A.distanceTo(B), dir = B.clone().sub(A).normalize();
    // Which side is the room? Step a little off the middle of the edge and see if it's inside.
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, n: Pt = [-(b[1] - a[1]) / (len * 1000), (b[0] - a[0]) / (len * 1000)];
    const inSign = inside([mx + n[0] * 50, my + n[1] * 50], poly) ? 1 : -1;
    const out = new THREE.Vector3(-n[0] * inSign, 0, -n[1] * inSign);
    const angle = Math.atan2(-dir.z, dir.x);
    // Wall thickness, how far its middle sits from the outline (outwards), and how far it runs past each end to close the corners.
    const t = thick(i);
    const zOff = measured ? out.dot(new THREE.Vector3(-dir.z, 0, dir.x)) * (t / 2) : 0;
    const ext0 = measured ? (convex(i) ? thick(i - 1) : 0) : T / 2;
    const ext1 = measured ? (convex((i + 1) % poly.length) ? thick(i + 1) : 0) : T / 2;

    const full = new THREE.Group(), stub = new THREE.Group();
    const place = (g: THREE.Group) => { g.position.copy(A); g.rotation.y = angle; return g; };
    place(full); place(stub);
    // Pieces along the edge (local x from -ext0 to len + ext1, so corners close), y up.
    const piece = (g: THREE.Group, x0: number, x1: number, y0: number, y1: number, mat = wallMat) => {
      if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, t), mat);
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, zOff);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    };
    const ops = model.openings.filter((o) => o.edge === i).sort((p, q) => p.from - q.from);
    let x = -ext0;
    for (const o of ops) {
      const o0 = o.from / 1000, o1 = o.to / 1000, bot = o.bottom / 1000, top = o.top / 1000;
      piece(full, x, o0, 0, H); piece(stub, x, o0, 0, STUB);
      piece(full, o0, o1, 0, bot); piece(stub, o0, o1, 0, Math.min(bot, STUB));
      piece(full, o0, o1, top, H);
      addOpening(full, o, o0, o1, bot, top, t, zOff);
      x = o1;
    }
    piece(full, x, len + ext1, 0, H); piece(stub, x, len + ext1, 0, STUB);
    stub.visible = false;
    scene.add(full, stub);
    const tags = new THREE.Group();
    labels.add(tags);
    walls.push({ full, stub, tags, mid: A.clone().add(B).multiplyScalar(0.5), out });

    // Labels for what's in this wall.
    for (const o of ops) {
      const along = (o.from + o.to) / 2000, w = (o.to - o.from) / 1000;
      const s = label(`${o.label} · ${o.approx ? "≈ " : ""}${m(o.to - o.from)} m`, 0.13);
      s.position.copy(A).addScaledVector(dir, along).addScaledVector(out, -0.35);
      s.position.y = o.kind === "window" ? o.top / 1000 + 0.2 : 2.3;
      if (w > 0) tags.add(s);
    }
  });

  // Doors and windows: frames in the wall opening, glass in windows.
  function addOpening(g: THREE.Group, o: Opening, x0: number, x1: number, bot: number, top: number, t: number, zOff: number) {
    const f = 0.05, depth = t + 0.02, color = o.kind === "window" ? FRAME_WINDOW : FRAME_DOOR;
    const bar = (bx0: number, bx1: number, by0: number, by1: number) => {
      const mesh = box(bx1 - bx0, by1 - by0, depth, color, { roughness: 0.6 });
      mesh.position.set((bx0 + bx1) / 2, (by0 + by1) / 2, zOff);
      g.add(mesh);
    };
    bar(x0, x0 + f, bot, top); bar(x1 - f, x1, bot, top); bar(x0, x1, top - f, top);
    if (o.kind === "window") {
      bar(x0, x1, bot, bot + f);
      // A 3 × 3 grid like the tour photos: two mullions, two transoms.
      for (const t of [1 / 3, 2 / 3]) {
        const mx = x0 + (x1 - x0) * t;
        bar(mx - f / 2, mx + f / 2, bot, top);
      }
      for (const t of [0.22, 0.75]) {
        const my = bot + (top - bot) * t;
        bar(x0, x1, my - f / 2, my + f / 2);
      }
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, top - bot),
        new THREE.MeshStandardMaterial({ color: "#cfe3ee", transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide }));
      glass.position.set((x0 + x1) / 2, (bot + top) / 2, zOff);
      g.add(glass);
    }
  }

  const addBlock = (parent: THREE.Group, b: Block) => {
    const z0 = (b.z0 ?? 0) / 1000, z1 = b.z1 / 1000;
    const mesh = box((b.x1 - b.x0) / 1000, z1 - z0, (b.y1 - b.y0) / 1000, b.color);
    const c = P((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    mesh.position.set(c.x, (z0 + z1) / 2, c.z);
    parent.add(mesh);
    if (!b.quiet) {
      const s = label(`${b.approx ? "≈ " : ""}${b.label}`, 0.12);
      s.position.set(c.x, z1 + 0.35, c.z);
      labels.add(s);
    }
  };
  const fixtures = new THREE.Group();
  scene.add(fixtures);
  model.fixtures.forEach((b) => addBlock(fixtures, b));
  model.furniture.forEach((b) => addBlock(furniture, b));

  // Overall sizes, on the floor just outside the room: width along the top (from the right-hand wall), depth down the right.
  const dims = new THREE.Group();
  const dimLine = (from: THREE.Vector3, to: THREE.Vector3, text: string) => {
    const mat = new THREE.LineBasicMaterial({ color: "#fff" });
    const tick = to.clone().sub(from).normalize().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(0.12);
    for (const [p, q] of [[from, to], [from.clone().add(tick), from.clone().sub(tick)], [to.clone().add(tick), to.clone().sub(tick)]]) {
      dims.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, q]), mat));
    }
    const s = label(text, 0.2, true, true);
    s.position.copy(from).add(to).multiplyScalar(0.5);
    s.position.y = 0.15;
    dims.add(s);
  };
  const y = 0.01, gap = 0.45 + (measured ? 0.25 : 0);
  dimLine(P(Math.max(minX, maxX - size3d.w), minY).setY(y).add(new THREE.Vector3(0, 0, -gap)), P(maxX, minY).setY(y).add(new THREE.Vector3(0, 0, -gap)), `${size3d.approx ? "≈ " : ""}${m(size3d.w)} m`);
  dimLine(P(maxX, minY).setY(y).add(new THREE.Vector3(gap, 0, 0)), P(maxX, maxY).setY(y).add(new THREE.Vector3(gap, 0, 0)), `${size3d.approx ? "≈ " : ""}${m(size3d.d)} m`);
  scene.add(dims);

  const size = Math.max(maxX - minX, maxY - minY) / 1000;
  const eye = P(model.eye.x, model.eye.y).setY(1.6);
  const look = (model.eye.look * Math.PI) / 180;
  const eyeDir = new THREE.Vector3(Math.sin(look), 0, -Math.cos(look));
  const isInside = (v: THREE.Vector3) => inside([(v.x + cx) * 1000, (v.z + cz) * 1000], poly) && v.y < H;
  return { scene, walls, labels, dims, furniture, ceiling, H, size, eye, eyeDir, isInside, plan, model };
}

export default function Room3D({ roomId, roomName, onClose }: { roomId: string; roomName: string; onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ViewName>("overview");
  const [showFurniture, setShowFurniture] = useState(() => localStorage.getItem("reno.3dFurniture") !== "off");
  const [showLabels, setShowLabels] = useState(() => localStorage.getItem("reno.3dLabels") !== "off");
  const [showInfo, setShowInfo] = useState(() => innerWidth > 700);
  const [error, setError] = useState("");
  const api = useRef<{ setView: (v: ViewName) => void; room: ReturnType<typeof buildRoom> } | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => { localStorage.setItem("reno.3dFurniture", showFurniture ? "on" : "off"); if (api.current) api.current.room.furniture.visible = showFurniture; }, [showFurniture]);
  useEffect(() => { localStorage.setItem("reno.3dLabels", showLabels ? "on" : "off"); if (api.current) api.current.room.labels.visible = showLabels; }, [showLabels]);
  useEffect(() => { api.current?.setView(view); }, [view]);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setError("This browser can't show 3D (WebGL is off).");
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    renderer.domElement.className = "room3d-canvas";

    const room = buildRoom(roomId);
    room.furniture.visible = showFurniture;
    room.labels.visible = showLabels;
    const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;

    const setView = (v: ViewName) => {
      // Step back on tall, narrow screens so the whole room fits.
      const fit = Math.max(1, 1.05 / camera.aspect);
      controls.enableZoom = controls.enablePan = v !== "eye";
      controls.minDistance = v === "eye" ? 0 : 2;
      controls.maxDistance = v === "eye" ? Infinity : 25;
      controls.maxPolarAngle = v === "eye" ? Math.PI : Math.PI / 2 - 0.05;
      controls.rotateSpeed = v === "eye" ? -0.35 : 1;
      if (v === "eye") {
        camera.fov = 75;
        camera.position.copy(room.eye);
        controls.target.copy(room.eye).addScaledVector(room.eyeDir, 0.01);
      } else if (v === "top") {
        camera.fov = 45;
        controls.target.set(0, 0, 0);
        camera.position.set(0, (room.size * 1.9 + 2) * fit, 0.001);
      } else {
        camera.fov = 50;
        controls.target.set(0, 0.9, 0);
        camera.position.set(room.size * 0.55, room.size * 1.05, room.size * 1.25).multiplyScalar(fit).add(controls.target);
      }
      camera.updateProjectionMatrix();
      controls.update();
    };
    api.current = { setView, room };

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    setView(view);
    window.addEventListener("resize", resize);

    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      controls.update();
      // Doll's house: cut down the walls between the camera and the room, unless you're standing in it.
      const inRoom = room.isInside(camera.position);
      for (const w of room.walls) {
        const cut = !inRoom && camera.position.clone().sub(w.mid).setY(0).dot(w.out) > 0.05;
        w.full.visible = w.tags.visible = !cut; w.stub.visible = cut;
      }
      room.ceiling.visible = inRoom;
      room.dims.visible = !inRoom && room.labels.visible;
      renderer.render(room.scene, camera);
    };
    tick();

    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      controls.dispose();
      room.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const mat of ([] as THREE.Material[]).concat((mesh.material as THREE.Material) ?? [])) {
          (mat as THREE.MeshStandardMaterial).map?.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, [roomId]);

  const info = modelFor(roomId);
  if (!info) return null;
  const { plan, model } = info;
  const size = roomSize(plan, model);
  return (
    <div className="tour room3d" role="dialog" aria-modal="true" aria-label={`3D view: ${roomName}`}>
      <div ref={host} className="room3d-host" />
      <header className="tour-bar">
        <b className="room3d-title">{roomName}</b>
        <span className="tour-size">{size.approx ? "≈ " : ""}{m(size.w)} × {m(size.d)} m{size.clear ? " clear" : ""} · {model.heightApprox ? "≈ " : ""}{m(model.height)} m high</span>
        <div className="seg" role="group" aria-label="View">
          <button className={view === "overview" ? "on" : ""} onClick={() => setView("overview")}>3D</button>
          <button className={view === "top" ? "on" : ""} onClick={() => setView("top")}>From above</button>
          <button className={view === "eye" ? "on" : ""} onClick={() => setView("eye")}>Stand in it</button>
        </div>
        <span className="grow" />
        <button className={`tour-plan-btn${showFurniture ? " on" : ""}`} onClick={() => setShowFurniture(!showFurniture)} aria-pressed={showFurniture}>🛏 Furniture</button>
        <button className={`tour-plan-btn${showLabels ? " on" : ""}`} onClick={() => setShowLabels(!showLabels)} aria-pressed={showLabels}>🏷 Labels</button>
        <button className={`tour-plan-btn${showInfo ? " on" : ""}`} onClick={() => setShowInfo(!showInfo)} aria-pressed={showInfo}>ⓘ</button>
        <button className="icon tour-close" onClick={onClose} aria-label="Close 3D view">✕</button>
      </header>

      {showInfo && (
        <aside className="tour-plan room3d-info" aria-label="About this model">
          <div className="tour-plan-head">
            <b>How this is built</b>
            <span className="grow" />
            <button className="icon" onClick={() => setShowInfo(false)} aria-label="Hide">✕</button>
          </div>
          <p className="tour-plan-size">{size.w.toLocaleString()} × {size.d.toLocaleString()} mm{size.clear ? " clear" : ""} <span>(about {size.area} m²)</span></p>
          <ul>
            {model.openings.map((o) => <li key={o.label}>{o.label}: {o.approx ? "≈ " : ""}{m(o.to - o.from)} m wide{o.kind === "window" ? `, sill ${m(o.bottom)} m, top ${m(o.top)} m` : `, ${m(o.top)} m high`}</li>)}
          </ul>
          {model.notes.map((n) => <p key={n} className="tour-plan-note">{n}</p>)}
        </aside>
      )}

      <footer className="tour-foot">
        <span>{view === "eye" ? "Drag to look around" : "Drag to turn · pinch or scroll to zoom · right-drag or two fingers to move"}</span>
        <span className="muted">{model.outline ? "Measured from a SketchUp model of HDB's plan" : "From HDB's dimensioned floor plan"}</span>
      </footer>
      {error && <div className="tour-wait"><p className="callout bad">{error}</p></div>}
    </div>
  );
}
