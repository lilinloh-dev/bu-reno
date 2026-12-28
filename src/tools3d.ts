import * as THREE from "three";
import type { Move, Tool } from "./howto";

/** What's in their hands while they look after the flat (src/howto.ts), and how it moves. Metres; facing -z. */

/** Where the hands are from the middle of the spot at a time: across, up (or away from them on a level top) and out from it, and any turning or tipping. */
type Motion = { u: number; v: number; off: number; turn?: number; tip?: number };
const { sin, cos, abs, max, min, PI } = Math;
export const WORK: Record<Move, (t: number, w: number) => Motion> = {
  wipe: (t, w) => ({ u: w * 0.85 * sin(t * 2.6), v: min(0.09, w * 0.5) * sin(t * 0.7), off: 0 }),
  scrub: (t, w) => ({ u: w * 0.6 * sin(t * 0.6) + 0.022 * cos(t * 11), v: min(0.05, w * 0.4) * cos(t * 0.45) + 0.022 * sin(t * 11), off: 0 }),
  sweep: (t, w) => ({ u: w * 0.7 * sin(t * 0.5), v: 0.17 * sin(t * 2.1), off: 0 }),
  down: (t, w) => { const k = (t * 0.45) % 1, strip = (Math.floor(t * 0.45) % 3) - 1; return { u: strip * w * 0.65, v: k < 0.8 ? 0.3 - k * 0.8 : -0.34 + (k - 0.8) * 3.2, off: k < 0.8 ? 0 : 0.05 }; },
  press: (t, w) => ({ u: min(w, 0.12) * 0.5 * sin(t * 0.55), v: 0, off: 0.05 * max(0, sin(t * 2.4)) }),
  twist: (t) => ({ u: 0, v: 0, off: 0, turn: ((t * 0.9) % 1) * 1.7 - 0.8 }),
  pull: (t) => { const k = (t * 0.35) % 1; return { u: 0, v: 0.03 * k, off: 0.15 * (k < 0.7 ? k / 0.7 : (1 - k) / 0.3) }; },
  pour: (t) => ({ u: 0.01 * sin(t), v: 0, off: 0, tip: 0.95 + 0.25 * sin(t * 1.2) }),
  look: (t, w) => ({ u: min(w, 0.2) * 0.6 * sin(t * 0.8), v: 0.03 * sin(t * 0.5), off: 0.1 }),
  hold: (t) => ({ u: 0.006 * sin(t * 1.3), v: 0.006 * sin(t), off: 0.02 }),
};

export type Held = {
  root: THREE.Group;
  /** Where the hands go: the right one, and the left if it takes two. */ grips: (tip: THREE.Vector3, out: THREE.Vector3, chest: THREE.Vector3) => THREE.Vector3[];
  /** Turns it to the surface, moving. */ pose: (out: THREE.Vector3, m: Motion, at: THREE.Vector3) => void;
};

const Y = new THREE.Vector3(0, 1, 0);
export function makeTool(tool: Tool, long: boolean): Held {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const add = (geo: THREE.BufferGeometry, color: string, at: [number, number, number], more: THREE.MeshStandardMaterialParameters = {}, into: THREE.Object3D = body) => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more }));
    mesh.position.set(...at); mesh.castShadow = !more.transparent; mesh.raycast = () => {}; mesh.userData.edges = [];
    into.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), rod = (a: number, b: number, h: number) => new THREE.CylinderGeometry(a, b, h, 18), ball = (r: number) => new THREE.SphereGeometry(r, 14, 10);
  const water = { transparent: true, opacity: 0.55, roughness: 0.1 };
  const spin = new THREE.Quaternion(), lean = new THREE.Quaternion();

  if (long) {
    // The head on the floor, and a handle up to both hands.
    const mop = tool === "mop", stick = new THREE.Group();
    if (mop) { add(box(0.38, 0.025, 0.12), "#5b8fa8", [0, 0.03, 0]); add(box(0.4, 0.02, 0.14), "#f3f1ea", [0, 0.012, 0], { roughness: 1 }); }
    else { add(box(0.26, 0.06, 0.11), "#3b3d42", [0, 0.035, 0]); add(box(0.24, 0.012, 0.02), "#7ec8e3", [0, 0.05, -0.056], { emissive: "#7ec8e3", emissiveIntensity: 0.6 }); }
    body.add(stick);
    add(rod(0.013, 0.013, 1.15), mop ? "#d9dcdd" : "#b9bdc2", [0, 0.6, 0], { metalness: 0.3 }, stick);
    if (!mop) { add(rod(0.032, 0.032, 0.2), "#6d7278", [0, 0.82, -0.05], {}, stick); add(rod(0.034, 0.028, 0.05), "#c9553d", [0, 0.7, -0.05], {}, stick); }
    const along = new THREE.Vector3(), way = new THREE.Vector3();
    return {
      root,
      grips: (tip, _out, chest) => { way.subVectors(chest, tip).normalize(); return [tip.clone().addScaledVector(way, 1.02), tip.clone().addScaledVector(way, 0.74)]; },
      pose: () => { along.copy(way); stick.quaternion.setFromUnitVectors(Y, along); },
    };
  }

  // Flat on the surface, the hand behind it.
  const flat: Partial<Record<Tool, () => number>> = {
    cloth: () => { add(box(0.17, 0.014, 0.13), "#6fa8c9", [0, 0.008, 0], { roughness: 1 }); add(box(0.12, 0.014, 0.1), "#7fb6d5", [0.01, 0.02, 0.005], { roughness: 1 }).rotation.y = 0.3; return 0.045; },
    sponge: () => { add(box(0.11, 0.008, 0.07), "#4f8a55", [0, 0.004, 0], { roughness: 1 }); add(box(0.11, 0.028, 0.07), "#e7c64a", [0, 0.022, 0], { roughness: 1 }); return 0.055; },
    brush: () => { add(box(0.05, 0.022, 0.1), "#f4f1e8", [0, 0.011, 0], { roughness: 1 }); add(box(0.045, 0.02, 0.22), "#d08a4e", [0, 0.032, 0.05]); return 0.06; },
    squeegee: () => { add(box(0.28, 0.02, 0.012), "#232323", [0, 0.01, 0]); add(box(0.28, 0.018, 0.022), "#d5d8d9", [0, 0.028, 0.004], { metalness: 0.3 }); const h = add(rod(0.014, 0.014, 0.2), "#232323", [0, 0.075, 0.08]); h.rotation.x = 1.05; return 0.1; },
    duster: () => { add(new THREE.CapsuleGeometry(0.045, 0.16, 6, 14).rotateX(PI / 2), "#a9c3d6", [0, 0.04, -0.02], { roughness: 1 }); add(rod(0.01, 0.01, 0.22).rotateX(PI / 2), "#f3f3f0", [0, 0.05, 0.18]); return 0.05; },
    vacuum: () => { add(box(0.13, 0.03, 0.06), "#3b3d42", [0, 0.016, 0]); const t = add(rod(0.018, 0.018, 0.14), "#b9bdc2", [0, 0.07, 0.05]); t.rotation.x = 0.8; add(rod(0.045, 0.045, 0.24).rotateX(PI / 2), "#6d7278", [0, 0.13, 0.17]); add(rod(0.05, 0.05, 0.05).rotateX(PI / 2), "#c9553d", [0, 0.13, 0.31]); return 0.13; },
    toiletbrush: () => { add(rod(0.035, 0.03, 0.08), "#ffffff", [0, 0.04, 0], { roughness: 1 }); add(rod(0.009, 0.009, 0.32), "#c9cdd0", [0, 0.23, 0], { metalness: 0.3 }); return 0.36; },
    screwdriver: () => { add(rod(0.004, 0.004, 0.1), "#c9cdd0", [0, 0.05, 0], { metalness: 0.4 }); add(rod(0.015, 0.013, 0.095), "#d9572b", [0, 0.145, 0]); return 0.15; },
    sealant: () => { add(rod(0.012, 0.004, 0.07), "#f2f2ee", [0, 0.035, 0]); add(rod(0.024, 0.024, 0.2), "#e9e6dd", [0, 0.17, 0]); add(rod(0.0245, 0.0245, 0.06), "#4d7ea8", [0, 0.17, 0]); return 0.2; },
    battery: () => { for (const x of [-0.012, 0.012]) { add(rod(0.007, 0.007, 0.045).rotateX(PI / 2), "#2c2c2e", [x, 0.01, 0]); add(rod(0.0072, 0.0072, 0.012).rotateX(PI / 2), "#d08a3e", [x, 0.01, -0.017]); } return 0.03; },
    paper: () => { add(box(0.1, 0.002, 0.15), "#fdfdfb", [0, 0.012, 0.03], { roughness: 1 }); return 0.03; },
  };
  // A toilet brush and a squeegee keep their handles up whatever they're on.
  const made = flat[tool];
  if (made) {
    const back = made(), far = tool === "duster" || tool === "vacuum" ? 0.2 : tool === "brush" ? 0.08 : tool === "squeegee" ? 0.12 : 0;
    const turn = (out: THREE.Vector3) => (out.y > 0.5 ? lean.identity() : out.y < -0.5 ? lean.setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI * 0.8) : lean.setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2));
    return {
      root,
      grips: (tip, out) => [tip.clone().add(new THREE.Vector3(0, back, far).applyQuaternion(turn(out)))],
      pose: (out, m) => { root.quaternion.copy(turn(out)); body.quaternion.copy(spin.setFromAxisAngle(Y, m.turn ?? 0)); },
    };
  }

  // Held upright in front of the spot, in one hand or two.
  let two = false, hold = new THREE.Vector3(0, 0, 0), up = 0.1;
  const stream = new THREE.Group();
  root.add(stream);
  if (tool === "spray") { add(rod(0.032, 0.036, 0.15), "#8ec6d8", [0, -0.03, 0], water); add(rod(0.012, 0.028, 0.03), "#ffffff", [0, 0.06, 0]); add(box(0.028, 0.03, 0.09), "#e2574c", [0, 0.09, -0.02]); hold.set(0, 0.03, 0.02); up = 0.08; }
  else if (tool === "kettle") { add(rod(0.06, 0.085, 0.18), "#f2f0ea", [0, 0, 0], { roughness: 0.3 }); add(rod(0.02, 0.02, 0.02), "#232323", [0, 0.1, 0]); const s = add(rod(0.012, 0.02, 0.09), "#f2f0ea", [0, 0.03, -0.1]); s.rotation.x = -0.8; add(box(0.02, 0.14, 0.02), "#232323", [0, 0.01, 0.12]); for (const y of [-0.055, 0.075]) add(box(0.02, 0.018, 0.06), "#232323", [0, y, 0.09]); hold.set(0, 0.02, 0.12); up = 0.2; }
  else if (tool === "bottle") { add(rod(0.032, 0.036, 0.15), "#4d8fb8", [0, 0, 0], { roughness: 0.35 }); add(rod(0.015, 0.022, 0.05), "#ffffff", [0, 0.1, 0]); up = 0.16; }
  else if (tool === "cup") { add(rod(0.04, 0.032, 0.1), "#dff0f5", [0, 0, 0], water); add(rod(0.036, 0.031, 0.06), "#a9d6e6", [0, -0.015, 0], water); up = 0.13; }
  else if (tool === "torch") { add(rod(0.016, 0.016, 0.12).rotateX(PI / 2), "#2c2c2e", [0, 0, 0.04]); add(rod(0.017, 0.026, 0.04).rotateX(PI / 2), "#2c2c2e", [0, 0, -0.035]); add(ball(0.02), "#fff3c4", [0, 0, -0.05], { emissive: "#fff3c4", emissiveIntensity: 2 }); hold.set(0, 0, 0.05); up = 0.12; }
  else if (tool === "phone") { add(box(0.075, 0.155, 0.009), "#1f2024", [0, 0.02, 0], { roughness: 0.25 }); add(box(0.069, 0.145, 0.002), "#8fc1e8", [0, 0.02, 0.005], { emissive: "#8fc1e8", emissiveIntensity: 0.5 }); hold.set(0, -0.04, 0); up = 0.1; }
  else if (tool === "filter") { add(box(0.3, 0.2, 0.012), "#aeb4b8", [0, 0, 0], { metalness: 0.3 }); for (let i = 0; i < 6; i++) add(box(0.28, 0.004, 0.014), "#7e858a", [0, -0.075 + i * 0.03, 0.001]); hold.set(0.15, 0, 0); two = true; up = 0.06; }
  else if (tool === "bag") { add(new THREE.SphereGeometry(0.13, 18, 14), "#3f4650", [0, -0.16, 0], { roughness: 0.45 }).scale.set(1, 1.2, 0.8); add(rod(0.02, 0.05, 0.07), "#3f4650", [0, 0.01, 0]); up = 0.16; }
  else { add(box(0.3, 0.02, 0.2), "#8d9296", [0, 0, 0]); for (const [w, d, x, z] of [[0.3, 0.01, 0, 0.1], [0.3, 0.01, 0, -0.1], [0.01, 0.2, 0.15, 0], [0.01, 0.2, -0.15, 0]]) add(box(w, 0.05, d), "#9ba0a4", [x, 0.03, z]); hold.set(0.15, 0.03, 0.03); two = true; up = 0.1; }
  const pours = tool === "kettle" || tool === "bottle" || tool === "cup" || tool === "tray", drops = pours || tool === "spray" ? add(rod(0.004, 0.006, 1), "#9fd3e6", [0, -0.5, 0], water, stream) : null;
  const light = tool === "torch" ? add(new THREE.ConeGeometry(0.12, 1, 24, 1, true).translate(0, -0.5, 0).rotateX(PI / 2), "#fff3c4", [0, 0, 0], { transparent: true, opacity: 0.16, emissive: "#fff3c4", emissiveIntensity: 1, depthWrite: false, side: THREE.DoubleSide }, stream) : null;
  const off = (out: THREE.Vector3) => (tool === "torch" ? new THREE.Vector3(0.1, out.y > 0 ? 0.32 : 0, out.y > 0 ? 0.16 : 0.32) : out.y > 0.5 ? new THREE.Vector3(0, up + 0.02, 0.05) : out.y < -0.5 ? new THREE.Vector3(0, -up, 0.05) : new THREE.Vector3(0, tool === "bag" ? 0.05 : 0, tool === "spray" ? 0.2 : up));
  const gap = new THREE.Vector3();
  return {
    root,
    grips: (tip, out) => { gap.copy(off(out)); const at = tip.clone().add(gap); return two ? [at.clone().add(hold), at.clone().add(new THREE.Vector3(-hold.x, hold.y, hold.z))] : [at.add(hold)]; },
    pose: (_out, m) => {
      root.position.add(gap);
      body.rotation.set(-(m.tip ?? 0), m.turn ?? 0, 0);
      if (drops) {
        // Water falls from its lip to the spot; a spray goes forwards.
        const pouring = pours && !!m.tip; drops.visible = pouring || (tool === "spray" && m.off < 0.01);
        if (pouring) { stream.position.set(0, -0.02, -0.09); drops.scale.set(1, max(0.02, gap.y), 1); drops.position.y = -drops.scale.y / 2; stream.rotation.set(0, 0, 0); }
        else { stream.position.set(0, 0.09, -0.07); drops.scale.set(2.5, 0.16, 2.5); drops.position.y = -0.08; stream.rotation.set(gap.y > 0.05 ? 0.6 : PI / 2, 0, 0); }
      }
      if (light) { const to = gap.clone().negate(), l = abs(to.length()); spin.setFromUnitVectors(new THREE.Vector3(0, 0, -1), to.normalize()); body.quaternion.copy(spin); stream.quaternion.copy(spin); light.scale.set(1, 1, l); light.position.z = 0; }
    },
  };
}
