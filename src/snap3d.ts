import * as THREE from "three";

/**
 * Snapping for the 3D view's ruler: finds the corner or edge (of a wall, frame, fixture or piece of
 * furniture) nearest the pointer on screen, among those you can see.
 */

/** Where the ruler landed: on a corner, along an edge, or straight across from its first end (`square`). */
export type Snap = { point: THREE.Vector3; kind: "corner" | "edge" | "square"; edge: [THREE.Vector3, THREE.Vector3] };

/** A mesh's edges in its own space, as pairs of points; `round` when their ends aren't corners. */
type Edges = { pts: THREE.Vector3[]; round: boolean };
const known = new WeakMap<THREE.BufferGeometry, Edges | null>();

const pairs = (geo: THREE.BufferGeometry) => {
  const at = geo.getAttribute("position"), pts: THREE.Vector3[] = [];
  for (let i = 0; i < at.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(at, i));
  geo.dispose();
  return pts;
};

function edgesOf(mesh: THREE.Mesh): Edges | null {
  const geo = mesh.geometry;
  // Walls come with their edges, as the seams between their merged boxes aren't real ones.
  if (mesh.userData.edges) return { pts: mesh.userData.edges, round: false };
  if (known.has(geo)) return known.get(geo)!;
  let found: Edges | null = null;
  if (geo instanceof THREE.CylinderGeometry) found = { pts: pairs(new THREE.EdgesGeometry(geo, 30)), round: true };
  else if (geo instanceof THREE.BoxGeometry || geo instanceof THREE.ExtrudeGeometry) {
    // The box around it, so rounded cushions and arms measure at their full size. Thresholds are too thin to count.
    geo.computeBoundingBox();
    const size = geo.boundingBox!.getSize(new THREE.Vector3()), mid = geo.boundingBox!.getCenter(new THREE.Vector3());
    if (size.y > 0.01) {
      const box = new THREE.BoxGeometry(size.x, size.y, size.z).translate(mid.x, mid.y, mid.z);
      found = { pts: pairs(new THREE.EdgesGeometry(box)), round: false };
      box.dispose();
    }
  }
  known.set(geo, found);
  return found;
}

/** Cut away at this point (the frames above low walls). */
export const clippedAt = (mesh: THREE.Mesh, p: THREE.Vector3) =>
  ([] as THREE.Material[]).concat(mesh.material).some((mat) => mat.clippingPlanes?.some((c) => c.distanceToPoint(p) < -1e-4));

/**
 * The best snap within `reach` pixels of `at` (pixels from the canvas's top left), or null. Corners win over
 * edges; `from`, the ruler's first end, adds the spot on each edge squarely across from it.
 */
export function findSnap(
  root: THREE.Object3D, skip: (o: THREE.Object3D) => boolean, camera: THREE.PerspectiveCamera,
  at: { x: number; y: number }, view: { w: number; h: number }, reach: number, from: THREE.Vector3 | null,
): Snap | null {
  const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const f = view.h / 2 / Math.tan((camera.fov * Math.PI) / 360) * camera.zoom;
  const flat = (v: THREE.Vector3) => ({ x: view.w / 2 + (v.x / -v.z) * f, y: view.h / 2 - (v.y / -v.z) * f });
  const off = (v: THREE.Vector3) => { const p = flat(v); return Math.hypot(p.x - at.x, p.y - at.y); };
  const found: (Snap & { d: number; mesh: THREE.Mesh })[] = [];
  const near = -camera.near;

  const visit = (o: THREE.Object3D) => {
    if (!o.visible || skip(o)) return;
    const mesh = o as THREE.Mesh;
    const edges = mesh.isMesh ? edgesOf(mesh) : null;
    if (edges) {
      const world = edges.pts.map((p) => p.clone().applyMatrix4(mesh.matrixWorld));
      const seen = world.map((p) => p.clone().applyMatrix4(camera.matrixWorldInverse));
      for (let i = 0; i < world.length; i += 2) {
        const A = world[i], B = world[i + 1];
        let a = seen[i], b = seen[i + 1];
        if (a.z > near && b.z > near) continue;
        const edge: Snap["edge"] = [A, B];
        const add = (point: THREE.Vector3, kind: Snap["kind"], d: number) => { if (d <= reach) found.push({ point, kind, edge, d, mesh }); };
        if (!edges.round) {
          if (a.z < near) add(A, "corner", off(a));
          if (b.z < near) add(B, "corner", off(b));
          if (from) {
            const along = B.clone().sub(A), t = from.clone().sub(A).dot(along) / along.lengthSq();
            if (t > 0 && t < 1) {
              const foot = A.clone().addScaledVector(along, t), v = foot.clone().applyMatrix4(camera.matrixWorldInverse);
              if (v.z < near && foot.distanceTo(from) > 0.01) add(foot, "square", off(v));
            }
          }
        }
        // Keep the part in front of the camera, then the nearest point on it as drawn on screen.
        const cut = (p: THREE.Vector3, q: THREE.Vector3) => p.clone().lerp(q, (near - p.z) / (q.z - p.z));
        if (a.z > near) a = cut(a, b);
        else if (b.z > near) b = cut(b, a);
        const p = flat(a), q = flat(b), dx = q.x - p.x, dy = q.y - p.y, len = dx * dx + dy * dy;
        const t = len ? Math.max(0, Math.min(1, ((at.x - p.x) * dx + (at.y - p.y) * dy) / len)) : 0;
        const d = Math.hypot(p.x + dx * t - at.x, p.y + dy * t - at.y);
        if (d > reach) continue;
        // Halfway on screen isn't halfway along the edge: undo the perspective.
        const wa = (1 - t) / -a.z, wb = t / -b.z;
        add(a.clone().lerp(b, wb / (wa + wb)).applyMatrix4(camera.matrixWorld), "edge", d);
      }
    }
    o.children.forEach(visit);
  };
  visit(root);

  // Nearest first, corners before edges; the first one with nothing in front of it.
  found.sort((a, b) => (a.kind === "edge" ? 1 : 0) - (b.kind === "edge" ? 1 : 0) || a.d - b.d);
  const ray = new THREE.Raycaster();
  ray.camera = camera;
  const tried: THREE.Vector3[] = [];
  for (const s of found) {
    if (tried.length >= 12) break;
    if (clippedAt(s.mesh, s.point) || tried.some((p) => p.distanceTo(s.point) < 0.001)) continue;
    tried.push(s.point);
    const far = s.point.distanceTo(eye);
    ray.set(eye, s.point.clone().sub(eye).normalize());
    ray.far = far - 0.01 - far * 0.002;
    const hidden = ray.intersectObject(root, true).some((h) => {
      const mesh = h.object as THREE.Mesh;
      if (!mesh.isMesh || (mesh.material as THREE.Material).transparent || clippedAt(mesh, h.point)) return false;
      for (let o: THREE.Object3D | null = mesh; o; o = o.parent) if (!o.visible || skip(o)) return false;
      return true;
    });
    if (!hidden) return { point: s.point, kind: s.kind, edge: s.edge };
  }
  return null;
}
