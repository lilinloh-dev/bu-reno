import * as THREE from "three";

/**
 * Comparing two looks in the 3D view: one scene, drawn twice from the same spot, each look on its own side of a line.
 * What changes colour between them carries both colours, and is switched over between the two drawings, so the walls,
 * furniture, doors, people and shadows are the same ones on either side.
 */
export type Pair = { left: string; right: string };
export type Side = 0 | 1;

/** A mesh's colour in the look on the right (`userData.alt`), if it has another there; `glow` when it also shines in it. */
export type Alt = { color: THREE.Color; glow: boolean };

/** Everything under `root` that differs between the two looks, as switches to either side. */
export function switches(root: THREE.Object3D): ((side: Side) => void)[] {
  const out: ((side: Side) => void)[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh, alt = o.userData.alt as Alt | undefined, tints = o.userData.tints as THREE.BufferAttribute[] | undefined;
    if (!alt && !tints) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (tints) out.push((side) => { mesh.geometry.setAttribute("color", tints[side]); });
    if (alt) {
      // (Meshes joined by corner colours are white themselves: only their glow changes.)
      const colors = tints ? null : [mat.color.clone(), alt.color], glows = alt.glow ? [mat.emissive.clone(), alt.color] : null;
      out.push((side) => { if (colors) mat.color.copy(colors[side]); if (glows) mat.emissive.copy(glows[side]); });
    }
  });
  return out;
}

/** Draws the left look up to `at` (0 to 1 across) and the right one from there on. */
export function drawBoth(renderer: THREE.WebGLRenderer, at: number, wear: (side: Side) => void, draw: () => void) {
  const { x: w, y: h } = renderer.getSize(new THREE.Vector2()), cut = Math.round(w * at);
  renderer.setScissorTest(true);
  for (const side of [0, 1] as const) {
    const from = side ? cut : 0, wide = side ? w - cut : cut;
    if (!wide) continue;
    wear(side);
    renderer.setScissor(from, 0, wide, h);
    draw();
  }
  renderer.setScissorTest(false);
  wear(0); // as they were made, so a piece kept while others change still knows its left colours
}
