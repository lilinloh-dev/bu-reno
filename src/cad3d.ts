import { LIB_GLASS, type Glass } from "./mirror3d";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { imgUrl } from "./store";
import type { Dims } from "./furniture3d";

/** 3D model files (GLB): the furniture library's and ones we uploaded, loaded once each. */

type Model = { scene: THREE.Object3D; box: THREE.Box3 };
const models = new Map<string, Promise<Model>>(), ready = new Map<string, Model>();
let loader: GLTFLoader | null = null;
const getLoader = () => (loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));

function prepare(scene: THREE.Object3D): Model {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene, true);
  if (box.isEmpty()) throw new Error("Nothing in that model");
  return { scene, box };
}
function load(cad: string): Promise<Model> {
  let m = models.get(cad);
  if (!m) {
    m = getLoader().loadAsync(cad.startsWith("img:") ? imgUrl(cad.slice(4)) : cad).then((g) => { const model = prepare(g.scene); ready.set(cad, model); return model; });
    m.catch(() => models.delete(cad)); // tried again next time
    models.set(cad, m);
  }
  return m;
}

/** A model stood on the floor, centred, and filling exactly this size (mm). `glow` tints it as selected. */
function stand({ scene, box }: Model, d: Dims, selected: boolean, glass?: Glass): THREE.Group {
  const g = new THREE.Group(), body = scene.clone(true), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  g.add(body);
  body.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z));
  g.scale.set(d.w / 1000 / size.x, d.h / 1000 / size.y, d.d / 1000 / size.z);
  g.updateMatrixWorld(true);
  let outlined = false;
  body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = ([] as THREE.Material[]).concat(mesh.material).map((x) => {
      const mat = x.clone() as THREE.MeshStandardMaterial;
      if ("metalness" in mat) {
        // With nothing around to reflect, bare metal and mirrors would come out black.
        const mirror = !mat.metalnessMap && mat.metalness > 0.8 && mat.roughness < 0.15;
        mat.metalness = Math.min(mat.metalness, 0.25);
        if (mirror) mat.color.set("#dfe7ea");
      }
      if (selected && mat.emissive) { mat.emissive.set("#ff8a3d"); mat.emissiveMap = null; mat.emissiveIntensity = 0.18; }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? list : list[0];
    mesh.castShadow = mesh.receiveShadow = true;
    if (glass && !Array.isArray(mesh.material)) mesh.userData.mirror = glass;
    // The ruler snaps to the box round it, carried by one of its meshes.
    mesh.userData.edges = outlined ? [] : boxEdges(d, mesh);
    outlined = true;
  });
  return g;
}
function boxEdges(d: Dims, mesh: THREE.Mesh): THREE.Vector3[] {
  const box = new THREE.BoxGeometry(d.w / 1000, d.h / 1000, d.d / 1000).translate(0, d.h / 2000, 0), edges = new THREE.EdgesGeometry(box);
  const at = edges.getAttribute("position"), back = mesh.matrixWorld.clone().invert(), out: THREE.Vector3[] = [];
  for (let i = 0; i < at.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(back));
  box.dispose(); edges.dispose();
  return out;
}

/** Puts the model in `into`: at once if it's loaded, otherwise over the stand-in there (whose place it takes) once it is. */
export function addCad(into: THREE.Group, cad: string, dims: Dims, opts: { selected?: boolean; standIn: () => THREE.Object3D[]; done?: () => void }) {
  const now = ready.get(cad), glass = Object.entries(LIB_GLASS).find(([id]) => cad.includes(id))?.[1];
  if (now) { into.add(stand(now, dims, !!opts.selected, glass)); return; }
  const old = opts.standIn();
  for (const o of old) into.add(o);
  load(cad).then((m) => {
    if (into.userData.gone) return;
    for (const o of old) { into.remove(o); o.traverse((x) => { (x as THREE.Mesh).geometry?.dispose(); }); }
    into.add(stand(m, dims, !!opts.selected, glass));
    opts.done?.();
  }).catch(() => { /* the stand-in stays */ });
}

/** The size of a model file someone picked, in mm: files are in metres, though some come out in cm or mm. */
export async function readCad(file: File): Promise<Dims> {
  const { scene } = await getLoader().parseAsync(await file.arrayBuffer(), "").catch(() => { throw new Error("Couldn't read that file. It needs to be a .glb model without Draco compression"); });
  const s = prepare(scene).box.getSize(new THREE.Vector3()), big = Math.max(s.x, s.y, s.z), k = big > 100 ? 1 : big > 8 ? 10 : 1000;
  return { w: Math.round(s.x * k), d: Math.round(s.z * k), h: Math.round(s.y * k) };
}
