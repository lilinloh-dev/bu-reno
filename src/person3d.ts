import * as THREE from "three";
import type { Pose } from "./routine3d";
import { isLong, type Job } from "./howto";
import { makeTool, WORK, type Held } from "./tools3d";

/** The two of us as simple figures for the routine (src/routine3d.ts), jointed at the hips, knees, shoulders and elbows; they face -z.
 *  They're built 1.65 m tall and scaled to their height. */

const HIP = 0.87, THIGH = 0.42, UPPER = 0.27;
/** Angles in radians (forwards is positive) and the hips' height in metres. */
type Joints = { hip: number; tilt: number; lean: number; legL: number; legR: number; kneeL: number; kneeR: number; armL: number; armR: number; elbowL: number; elbowR: number };
const STAND: Joints = { hip: HIP, tilt: 0, lean: 0, legL: 0, legR: 0, kneeL: 0, kneeR: 0, armL: 0.05, armR: 0.05, elbowL: 0.15, elbowR: 0.15 };

/** Walking, by how far they've gone in metres. */
function stride(far: number): Joints {
  const a = (far / 1.3) * 2 * Math.PI, s = Math.sin(a), bend = (x: number) => -0.75 * Math.max(0, Math.cos(x)) - 0.08;
  return { ...STAND, hip: HIP - 0.025 * Math.abs(s), lean: -0.04, legL: 0.48 * s, legR: -0.48 * s, kneeL: bend(a), kneeR: bend(a + Math.PI), armL: -0.42 * s, armR: 0.42 * s, elbowL: 0.4, elbowR: 0.4 };
}

/** What a pose looks like, moving with real time `t` (seconds). `seat` is what's sat or lain on, m off the floor. */
function joints(pose: Pose, seat: number | undefined, t: number): Joints {
  const s = Math.sin(t * 3.2), quick = Math.sin(t * 14);
  const base: Joints = seat === undefined ? STAND : { ...STAND, hip: seat + 0.09, legL: 1.5, legR: 1.5, kneeL: -1.45, kneeR: -1.45, armL: 0.45, armR: 0.45, elbowL: 0.7, elbowR: 0.7 };
  switch (pose) {
    case "lie": return { ...STAND, hip: (seat ?? 0) + 0.12, tilt: Math.PI / 2 };
    case "reach": return { ...base, lean: -0.08, armL: 0.85 - 0.15 * s, armR: 0.95 + 0.2 * s, elbowL: 0.5, elbowR: 0.55 };
    case "brush": return { ...base, lean: -0.08, armR: 0.95, elbowR: 1.75 + 0.1 * quick };
    case "shower": return { ...base, armL: 2.3 + 0.12 * s, armR: 2.3 - 0.12 * s, elbowL: 1.5 + 0.2 * s, elbowR: 1.5 - 0.2 * s };
    case "dress": return { ...base, armL: 1.6 + 0.7 * s, armR: 1.6 + 0.7 * s, elbowL: 1.1, elbowR: 1.1 };
    case "eat": { const up = Math.max(0, Math.sin(t * 1.6)); return { ...base, lean: -0.06, armL: 0.6, elbowL: 0.95, armR: 0.6 + 0.25 * up, elbowR: 0.95 + 0.95 * up }; }
    case "type": return { ...base, armL: 0.65, armR: 0.65, elbowL: 0.95 + 0.04 * quick, elbowR: 0.95 - 0.04 * quick };
    case "shoes": return { ...base, lean: -0.75, armL: 0.95, armR: 0.95 + 0.1 * s, elbowL: 0.35, elbowR: 0.35 };
    case "exercise": { const d = (1 + s) / 2, leg = 1.15 * d; return { ...base, hip: HIP - THIGH * (1 - Math.cos(leg)) * 1.9, lean: -0.35 * d, legL: leg, legR: leg, kneeL: -2 * leg * 0.95, kneeR: -2 * leg * 0.95, armL: 1.5 * d, armR: 1.5 * d, elbowL: 0.1, elbowR: 0.1 }; }
    default: return base;
  }
}

/** Shirt: short black hair, a black short-sleeved shirt, khakis and tan slip-ons. Dress: long dark hair, a coral dress and white shoes. */
type Look = { label: string; tall: number; /** Width of the body and limbs. */ build: number; skin: string; hair: string; top: string; legs: string; shoe: string; night: string };
export const FIGURES: Record<"shirt" | "dress", Look> = {
  shirt: { label: "Black shirt, short hair", tall: 1.76, build: 1.24, skin: "#dba680", hair: "#17130f", top: "#26232a", legs: "#c0ab87", shoe: "#e3b878", night: "#8fa3b8" },
  dress: { label: "Coral dress, long hair", tall: 1.63, build: 0.92, skin: "#e2b08c", hair: "#2a1a13", top: "#e8566a", legs: "#e2b08c", shoe: "#f7f2ea", night: "#efc4c6" },
};

const OUT = { top: new THREE.Vector3(0, 1, 0), up: new THREE.Vector3(0, -1, 0), front: new THREE.Vector3(0, 0, 1) };
/** How far below the top of the head the eyes are, m. */
const BROW = 0.11;
export const eyesOf = (which: "shirt" | "dress") => FIGURES[which].tall - BROW;
/** Where their eyes are in a pose: how high (m), how far behind the hips (m) and how far up they look. */
export function eyesIn(which: "shirt" | "dress", pose: Pose, seat: number | undefined, k: number) {
  const up = eyesOf(which), sit = seat === undefined ? up : seat / 1000 + 0.09 + up - (HIP * FIGURES[which].tall) / 1.65;
  const lying = pose === "lie", to = lying ? (seat ?? 0) / 1000 + 0.3 : sit;
  return { high: up + (to - up) * k, back: lying ? 0.66 * k : 0, tilt: lying ? 0.75 * k : -0.1 - (seat === undefined ? 0 : 0.12 * k) };
}

export type Figure = { root: THREE.Group; /** Hidden when we look through their eyes. */ head: THREE.Object3D; tall: number; /** Puts them in a pose: `k` of the way into it from standing, or walking once they've `walked` some way (m). */ set: (pose: Pose, seat: number | undefined, k: number, walked: number | null, t: number) => void; dress: (dressed: boolean) => void; mug: THREE.Object3D; /** After `set`: puts them to a job, `k` of the way in, with their hands on `at` (in the world). */ work: (job: Job | null, at: THREE.Vector3, k: number, t: number) => void; };

export function makeFigure(which: "shirt" | "dress"): Figure {
  const look = FIGURES[which], b = look.build, size = look.tall / 1.65, gown = which === "dress";
  const mat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
  const cloth = mat(look.top), sleeve = mat(look.top), legs = mat(look.legs), skin = mat(look.skin, 0.65), hair = mat(look.hair, 0.55), shoe = mat(look.shoe, 0.8), sole = mat("#f6f0e4"), dark = mat("#1d1715", 0.4);
  const group = (into: THREE.Object3D, x: number, y: number, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); into.add(g); return g; };
  const add = (into: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.raycast = () => {}; mesh.userData.edges = [];
    into.add(mesh);
    return mesh;
  };
  /** A limb hanging from its joint, thinner towards the end. */
  const limb = (into: THREE.Object3D, r: number, end: number, long: number, m: THREE.Material, from = 0) => {
    add(into, new THREE.SphereGeometry(r, 14, 12), m, 0, -from); add(into, new THREE.CylinderGeometry(r, end, long - from, 16), m, 0, -(long + from) / 2);
  };
  /** Turned round the body's middle, from [radius, height] points. */
  const lathe = (into: THREE.Object3D, pts: [number, number][], m: THREE.Material, deep: number, y = 0) => { const o = add(into, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 28), m, 0, y); o.scale.z = deep; return o; };

  const root = new THREE.Group(), body = group(root, 0, 0), hips = group(body, 0, HIP), torso = group(hips, 0, 0);
  body.scale.setScalar(size);
  add(hips, new THREE.CapsuleGeometry(gown ? 0.1 : 0.108, gown ? 0.08 : 0.1, 6, 16).rotateZ(Math.PI / 2), gown ? cloth : legs, 0, gown ? 0.02 : -0.005).scale.z = 0.95;
  if (gown) lathe(torso, [[0.118, 0], [0.108, 0.1], [0.103, 0.16], [0.122, 0.27], [0.132, 0.34], [0.125, 0.41], [0.075, 0.47], [0.04, 0.485]], cloth, 0.74);
  else {
    lathe(torso, [[0.186, -0.1], [0.187, 0.02], [0.185, 0.12], [0.188, 0.24], [0.19, 0.34], [0.178, 0.41], [0.135, 0.465], [0.075, 0.5], [0.045, 0.515]], cloth, 0.76);
    // Collar, buttons down the front.
    for (const s of [-1, 1]) add(torso, new THREE.BoxGeometry(0.07, 0.035, 0.012), cloth, s * 0.035, 0.482, -0.075).rotation.set(0.5, 0, s * 0.5);
    for (const y of [0.1, 0.2, 0.3, 0.4]) add(torso, new THREE.SphereGeometry(0.006, 8, 6), dark, 0, y, y > 0.38 ? -0.137 : -0.143);
  }
  // The skirt, swung forwards with the legs when they sit.
  const skirt = group(hips, 0, 0.1);
  if (gown) {
    const pts: THREE.Vector2[] = [[0.107, 0.05], [0.135, -0.04], [0.17, -0.18], [0.215, -0.36]].map(([r, y]) => new THREE.Vector2(r, y)), geo = new THREE.LatheGeometry(pts, 40), at = geo.getAttribute("position");
    // Soft folds, deeper towards the hem.
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i), k = 1 + 0.07 * Math.sin(Math.atan2(z, x) * 8) * Math.max(0, -at.getY(i) / 0.36); at.setX(i, x * k); at.setZ(i, z * k * 0.82); }
    geo.computeVertexNormals();
    cloth.side = THREE.DoubleSide;
    add(skirt, geo, cloth, 0, 0);
  }

  const wide = b > 1 ? 1.09 : 1, neck = group(torso, 0, 0.5);
  add(neck, new THREE.CylinderGeometry(0.042 * b, 0.05 * b, 0.12, 14), skin, 0, 0.02);
  const head = group(neck, 0, 0.17);
  add(head, new THREE.SphereGeometry(0.105, 28, 22), skin, 0, 0).scale.set(0.93 * wide, 1.12, 0.98);
  add(head, new THREE.SphereGeometry(0.075, 20, 16), skin, 0, -0.055, -0.018).scale.set(0.98 * wide, 0.9, 0.98); // jaw
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.022, 10, 10), skin, s * 0.1 * wide, -0.005, 0.005).scale.set(0.5, 1.2, 0.9);
    add(head, new THREE.SphereGeometry(0.0115, 12, 10), dark, s * 0.036, 0.008, -0.095).scale.set(1.25, 0.8, 0.6);
    const brow = add(head, new THREE.CapsuleGeometry(gown ? 0.0032 : 0.0052, 0.028, 3, 8).rotateZ(Math.PI / 2), hair, s * 0.037, 0.035, -0.097); brow.rotation.z = -s * 0.12;
    add(head, new THREE.SphereGeometry(0.02, 12, 10), mat(gown ? "#e6a68d" : "#dba07d"), s * 0.054 * wide, -0.03, -0.079).scale.z = 0.35;
  }
  add(head, new THREE.SphereGeometry(0.0125, 12, 10), skin, 0, -0.014, -0.107).scale.set(1.05, 0.85, 0.9);
  // A smile.
  add(head, new THREE.TorusGeometry(0.03, 0.0042, 8, 18, Math.PI * 0.8).rotateZ(Math.PI * 1.1), mat(gown ? "#c2544f" : "#a85a4c", 0.5), 0, -0.036, -0.093).rotation.x = -0.15;
  if (gown) {
    // Swept back from the forehead, half up, the rest down past the shoulders.
    add(head, new THREE.SphereGeometry(0.113, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 0.01, 0.008).rotation.x = 0.62;
    head.children.at(-1)!.scale.set(0.97, 1.1, 1);
    const long = add(head, new THREE.CapsuleGeometry(0.088, 0.24, 6, 20), hair, 0, -0.13, 0.062); long.scale.set(1, 1, 0.48); long.rotation.x = -0.05;
    for (const s of [-1, 1]) add(head, new THREE.CapsuleGeometry(0.017, 0.2, 4, 10), hair, s * 0.09, -0.11, 0.032).rotation.z = s * 0.05;
    add(head, new THREE.SphereGeometry(0.03, 14, 12), hair, 0, 0.045, 0.112);
    add(neck, new THREE.TorusGeometry(0.05, 0.0018, 6, 28).rotateX(Math.PI / 2 - 0.35), mat("#d9b45a", 0.3), 0, -0.018, -0.008);
  } else {
    // Short at the sides, brushed up on top.
    const cap = add(head, new THREE.SphereGeometry(0.108, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.47), hair, 0, 0.012, 0.01); cap.rotation.x = 0.5; cap.scale.set(1, 1.12, 1);
    for (let i = 0; i < 63; i++) {
      const u = ((i % 9) - 4 + (Math.floor(i / 9) % 2) * 0.4) / 4, v = Math.floor(i / 9) / 6;
      const tuft = add(head, new THREE.CapsuleGeometry(0.0115, 0.022, 3, 7), hair, u * 0.074, 0.121 - 0.03 * u * u - 0.032 * v * v - 0.012 * (1 - v), -0.068 + v * 0.13); tuft.rotation.set(-0.45 + 0.35 * v, 0, -u * 0.35);
    }
  }

  const shins: THREE.MeshStandardMaterial[] = [];
  const leg = (x: number) => {
    const top = group(hips, x, 0), knee = group(top, 0, -THIGH), shin = gown ? legs : legs.clone(); shins.push(shin);
    limb(top, gown ? 0.07 : 0.088, gown ? 0.047 : 0.07, THIGH, legs); limb(knee, gown ? 0.048 : 0.07, gown ? 0.029 : 0.055, gown ? 0.4 : 0.36, shin);
    if (!gown) add(knee, new THREE.CylinderGeometry(0.036, 0.036, 0.06, 12), skin, 0, -0.38);
    add(knee, new THREE.CapsuleGeometry(gown ? 0.034 : 0.046, 0.14, 6, 14).rotateX(Math.PI / 2), shoe, 0, -0.412, -0.045).scale.set(1, 0.95, 1);
    if (!gown) add(knee, new THREE.CapsuleGeometry(0.048, 0.145, 4, 14).rotateX(Math.PI / 2), sole, 0, -0.436, -0.045).scale.y = 0.3;
    return { top, knee };
  };
  const arm = (x: number) => {
    const top = group(torso, x, gown ? 0.425 : 0.43), elbow = group(top, 0, -UPPER);
    if (gown) limb(top, 0.036, 0.028, UPPER, sleeve);
    else { limb(top, 0.054, 0.045, UPPER, skin); limb(top, 0.062, 0.07, 0.2, sleeve); }
    limb(elbow, gown ? 0.028 : 0.044, gown ? 0.02 : 0.032, 0.23, skin);
    add(elbow, new THREE.SphereGeometry(gown ? 0.032 : 0.042, 14, 12), skin, 0, -0.262).scale.set(0.75, 1.25, 1);
    if (gown && x < 0) { add(elbow, new THREE.CylinderGeometry(0.0245, 0.0245, 0.014, 16), dark, 0, -0.21); add(elbow, new THREE.CylinderGeometry(0.014, 0.014, 0.008, 16).rotateZ(Math.PI / 2), mat("#e9e4da", 0.3), -0.025, -0.21); }
    return { top, elbow };
  };
  const at = gown ? 0.126 : 0.193, apart = gown ? 0.072 : 0.095, legL = leg(-apart), legR = leg(apart), armL = arm(-at), armR = arm(at);
  const mug = add(armR.elbow, new THREE.CylinderGeometry(0.04, 0.035, 0.09, 14).rotateX(-Math.PI / 2), mat("#fdfbf6", 0.4), 0, -0.29, -0.05);
  mug.visible = false;
  // A duvet up to the chest while lying down.
  const duvet = add(hips, new THREE.CapsuleGeometry(0.27, 0.85, 6, 18), mat("#eef0f3", 1), 0, -0.3, 0);
  duvet.scale.z = 0.62;

  // For high things: a step stool of 1 m, squashed to the height it's needed at.
  const stool = group(root, 0, 0), steel = mat("#cfd2d3", 0.4);
  add(stool, new THREE.BoxGeometry(0.42, 0.04, 0.3), mat("#3a3a3c", 0.8), 0, 0.98);
  for (const x of [-0.19, 0.19]) for (const z of [-0.13, 0.13]) add(stool, new THREE.BoxGeometry(0.03, 0.97, 0.03), steel, x, 0.48, z);
  add(stool, new THREE.BoxGeometry(0.4, 0.03, 0.12), steel, 0, 0.5, 0.14);
  stool.visible = false;
  let inHand: Job["tool"] = null, held: Held | null = null;
  const spot = new THREE.Vector3();

  /** Dressed for the day, or in pyjamas and barefoot. */
  const dress = (dressed: boolean) => {
    cloth.color.set(dressed ? look.top : look.night); skirt.visible = dressed;
    sleeve.color.set(dressed ? (gown ? look.skin : look.top) : look.night);
    for (const m of [legs, ...shins]) m.color.set(dressed ? look.legs : look.night);
    shoe.color.set(dressed ? look.shoe : look.skin); sole.color.set(dressed ? "#f6f0e4" : look.skin);
  };
  dress(false);
  return {
    root, head, dress, mug, tall: look.tall,
    set(pose, seat, k, walked, t) {
      const from = walked === null ? STAND : stride(walked), to = k > 0 ? joints(pose, seat === undefined ? undefined : seat / 1000 / size, t) : from;
      const j = Object.fromEntries((Object.keys(from) as (keyof Joints)[]).map((n) => [n, from[n] + (to[n] - from[n]) * k])) as Joints;
      hips.position.y = j.hip; hips.rotation.x = j.tilt; torso.rotation.x = j.lean;
      legL.top.rotation.x = j.legL; legR.top.rotation.x = j.legR; legL.knee.rotation.x = j.kneeL; legR.knee.rotation.x = j.kneeR;
      armL.top.rotation.set(j.armL, 0, 0); armR.top.rotation.set(j.armR, 0, 0); armL.elbow.rotation.x = j.elbowL; armR.elbow.rotation.x = j.elbowR;
      armL.top.rotation.z = gown ? -0.13 : -0.12; armR.top.rotation.z = -armL.top.rotation.z;
      const up = Math.max(0, (j.legL + j.legR) / 2), wide = Math.abs(j.legL - j.legR) / 2;
      skirt.rotation.x = up * 0.88; skirt.scale.set(1, 1, 1 + wide * 0.5 - up * 0.2);
      duvet.visible = pose === "lie" && k > 0.9;
      body.position.y = 0; stool.visible = false;
      if (held) held.root.visible = false;
    },
    work(job, at, k, t) {
      if (!job) return;
      if (job.tool !== inHand) {
        if (held) { root.remove(held.root); held.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); }); }
        inHand = job.tool; held = job.tool && makeTool(job.tool, isLong(job));
        if (held) root.add(held.root);
      }
      if (k <= 0) return;
      root.updateMatrixWorld(true);
      const p = root.worldToLocal(spot.copy(at)), long = isLong(job), low = !long && p.y < 0.66;
      // High up they stand on a stool; low down they kneel; otherwise they lean in until it's within reach.
      const up = job.side === "up" || p.y > 1.9 * size ? Math.max(0, Math.min(1, p.y - (1.3 * size + (job.move === "look" ? 0.75 : 0.36)))) : 0, raise = up > 0.06 ? up : 0;
      stool.visible = raise > 0; stool.scale.y = Math.max(0.001, raise); body.position.y = raise * k;
      if (low) {
        hips.position.y += (0.47 - hips.position.y) * k;
        const to = [[legL.top, 1.45], [legL.knee, -1.45], [legR.top, -0.05], [legR.knee, -1.5]] as const;
        for (const [o, a] of to) o.rotation.x += (a - o.rotation.x) * k;
        skirt.rotation.x = 0.62 * k;
      }
      // Where the tool is just now, and the hands on it.
      const n = job.side === "top" ? OUT.top : job.side === "up" ? OUT.up : OUT.front, w = job.w / 1000, move = WORK[job.move](t, w);
      const over = job.side === "front" ? move.v : 0, deep = job.side === "front" ? 0 : -move.v;
      const tip = new THREE.Vector3(p.x + move.u, p.y + over, p.z + deep).addScaledVector(n, move.off);
      const hipY = hips.position.y * size + body.position.y, reach = (UPPER + 0.25) * size, side = gown ? 0.126 : 0.193;
      const grip = held ? held.grips(tip, n, new THREE.Vector3(0, hipY + 0.32, -0.3)) : [tip.clone().addScaledVector(n, 0.03)];
      let lean = low ? -0.12 : -0.04;
      const shoulder = (l: number, x: number) => new THREE.Vector3(x * size, hipY + 0.43 * size * Math.cos(l), 0.43 * size * Math.sin(l));
      const most = job.move === "look" && !low ? -0.35 : low ? -1.1 : -1;
      while (lean > most && shoulder(lean, side).distanceTo(grip[0]) > reach * 0.93) lean -= 0.04;
      torso.rotation.x += (lean - torso.rotation.x) * k;
      root.updateMatrixWorld(true);
      const hand = (arm: typeof armR, to: THREE.Vector3) => {
        const from = arm.top.getWorldPosition(new THREE.Vector3()), goal = root.localToWorld(to.clone()), a = UPPER * size, b = 0.262 * size;
        const d = Math.max(0.12, Math.min(a + b - 0.004, from.distanceTo(goal))), bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
        const dir = goal.sub(from).normalize(), turned = arm.top.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
        const rest = new THREE.Vector3(0, -a - b * Math.cos(bend), -b * Math.sin(bend)).normalize(), aim = new THREE.Quaternion().setFromUnitVectors(rest, dir.applyQuaternion(turned));
        arm.top.quaternion.slerp(aim, k); arm.elbow.rotation.x += (bend - arm.elbow.rotation.x) * k;
        arm.elbow.updateWorldMatrix(true, false);
        return root.worldToLocal(arm.elbow.localToWorld(new THREE.Vector3(0, -0.262, 0)));
      };
      const got = hand(armR, grip[0]);
      if (grip[1]) hand(armL, grip[1]);
      else if (low) { armL.top.rotation.x += (0.75 - armL.top.rotation.x) * k; armL.elbow.rotation.x += (0.5 - armL.elbow.rotation.x) * k; }
      if (held) {
        held.root.visible = k > 0.25;
        // Out of reach, it stays in the hand.
        const short = got.sub(grip[0]);
        held.root.position.copy(long ? tip : tip.add(short.multiplyScalar(short.length() > 0.02 ? 1 : 0)));
        held.pose(n, move, p);
      }
    },
  };
}
