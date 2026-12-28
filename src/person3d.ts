import * as THREE from "three";
import type { Pose } from "./routine3d";

/** A simple figure for the routine (src/routine3d.ts), 1.65 m tall and jointed at the hips, knees, shoulders and elbows; it faces -z. */

const HIP = 0.87, THIGH = 0.42, UPPER = 0.27, SKIN = "#d8a884", HAIR = "#2f2621";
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

export type Figure = { root: THREE.Group; /** Puts them in a pose: `k` of the way into it from standing, or walking once they've `walked` some way (m). */ set: (pose: Pose, seat: number | undefined, k: number, walked: number | null, t: number) => void; dress: (dressed: boolean) => void; mug: THREE.Object3D };

export function makeFigure(colour: string): Figure {
  const cloth = new THREE.MeshStandardMaterial({ roughness: 0.9 }), trousers = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.7 }), hair = new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.9 }), shoe = new THREE.MeshStandardMaterial({ color: "#f4f1ea", roughness: 0.8 });
  const group = (into: THREE.Object3D, x: number, y: number, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); into.add(g); return g; };
  const add = (into: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; m.raycast = () => {}; m.userData.edges = [];
    into.add(m);
    return m;
  };
  /** A limb hanging from its joint. */
  const limb = (into: THREE.Object3D, r: number, long: number, mat: THREE.Material) => add(into, new THREE.CapsuleGeometry(r, long - r, 4, 12), mat, 0, -long / 2);

  const root = new THREE.Group(), hips = group(root, 0, HIP), torso = group(hips, 0, 0);
  add(hips, new THREE.CapsuleGeometry(0.115, 0.08, 4, 14).rotateZ(Math.PI / 2), trousers, 0, 0.02).scale.z = 0.85;
  add(torso, new THREE.CapsuleGeometry(0.15, 0.24, 6, 16), cloth, 0, 0.27).scale.z = 0.68;
  add(torso, new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12), skin, 0, 0.53);
  add(torso, new THREE.SphereGeometry(0.112, 20, 16), skin, 0, 0.66).scale.y = 1.12;
  add(torso, new THREE.SphereGeometry(0.121, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.675, 0.012).rotation.x = 0.42;
  for (const x of [-0.04, 0.04]) add(torso, new THREE.SphereGeometry(0.012, 8, 8), hair, x, 0.665, -0.107);
  const leg = (x: number) => { const top = group(hips, x, 0); limb(top, 0.072, THIGH, trousers); const knee = group(top, 0, -THIGH); limb(knee, 0.055, 0.4, trousers); add(knee, new THREE.CapsuleGeometry(0.042, 0.13, 4, 10).rotateX(Math.PI / 2), shoe, 0, -0.41, -0.045); return { top, knee }; };
  const arm = (x: number) => { const top = group(torso, x, 0.45); limb(top, 0.045, UPPER, cloth); const elbow = group(top, 0, -UPPER); limb(elbow, 0.036, 0.23, skin); add(elbow, new THREE.SphereGeometry(0.045, 12, 10), skin, 0, -0.26); return { top, elbow }; };
  const [legL, legR, armL, armR] = [leg(-0.085), leg(0.085), arm(-0.195), arm(0.195)];
  const mug = add(armR.elbow, new THREE.CylinderGeometry(0.04, 0.035, 0.09, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#fdfbf6", roughness: 0.4 }), 0, -0.29, -0.05);
  mug.visible = false;
  // A duvet up to the chest while lying down.
  const duvet = add(hips, new THREE.CapsuleGeometry(0.27, 0.85, 6, 18), new THREE.MeshStandardMaterial({ color: "#eef0f3", roughness: 1 }), 0, -0.3, 0);
  duvet.scale.z = 0.62;

  const dress = (dressed: boolean) => {
    cloth.color.set(colour); trousers.color.set("#3b4152");
    if (!dressed) { cloth.color.lerp(new THREE.Color("#ffffff"), 0.5); trousers.color.copy(cloth.color); }
  };
  dress(false);
  return {
    root, dress, mug,
    set(pose, seat, k, walked, t) {
      const from = walked === null ? STAND : stride(walked), to = k > 0 ? joints(pose, seat === undefined ? undefined : seat / 1000, t) : from;
      const j = Object.fromEntries((Object.keys(from) as (keyof Joints)[]).map((n) => [n, from[n] + (to[n] - from[n]) * k])) as Joints;
      hips.position.y = j.hip; hips.rotation.x = j.tilt; torso.rotation.x = j.lean;
      legL.top.rotation.x = j.legL; legR.top.rotation.x = j.legR; legL.knee.rotation.x = j.kneeL; legR.knee.rotation.x = j.kneeR;
      armL.top.rotation.x = j.armL; armR.top.rotation.x = j.armR; armL.elbow.rotation.x = j.elbowL; armR.elbow.rotation.x = j.elbowR;
      duvet.visible = pose === "lie" && k > 0.9;
    },
  };
}
