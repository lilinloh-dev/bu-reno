import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

/**
 * Mirrors that really reflect, up close: the flat is drawn once more from behind the glass. That costs as much as the
 * view itself, so only one mirror at a time does it, the nearest in view; the rest keep their plain glass.
 *
 * Glass is a mesh with `userData.mirror`: 1 or -1 for a sheet facing its own +z or -z, or for a model whose glass is
 * part of one textured mesh, where the glass is on its picture: [left, top, right, bottom], 0 to 1.
 */
export type Glass = 1 | -1 | [number, number, number, number];

/** The library's mirrors: where the glass is on each model's picture. */
export const LIB_GLASS: Record<string, Glass> = {
  B0718ZKL8B: [0.57, 0.115, 0.827, 0.9], B073WH17GW: [0.54, 0.5, 0.683, 1], B071YPWDKL: [0.555, 0, 0.84, 1],
  B071V8GJX9: [0.355, 0.13, 0.53, 0.485], B071V8DQTL: [0.266, 0.63, 0.53, 0.835],
};

const FAR = 6; // m: further off, a mirror stays plain
const AHEAD = new THREE.Vector3(0, 0, 1);

const vertexShader = `
  uniform mat4 textureMatrix; uniform mat3 picture; varying vec4 vAt; varying vec2 vPic;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vAt = textureMatrix * vec4(position, 1.0); vPic = (picture * vec3(uv, 1.0)).xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`;
const fragmentShader = `
  uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D pic; uniform vec4 glass; uniform bool masked;
  varying vec4 vAt; varying vec2 vPic;
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    if (masked) {
      // Only the glass: inside its part of the picture, and grey (a frame's corners can cut into it).
      if (vPic.x < glass.x || vPic.y < glass.y || vPic.x > glass.z || vPic.y > glass.w) discard;
      vec3 c = texture2D(pic, vPic).rgb;
      if (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)) > 0.06 || c.g < 0.05) discard;
    }
    gl_FragColor = vec4(texture2DProj(tDiffuse, vAt).rgb * color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

type Face = { mesh: THREE.Mesh; glass: Glass; /** A point on the glass and the way it faces, in the world. */ at: THREE.Vector3; out: THREE.Vector3 };

/** Where a mirror's glass is and which way it faces; null if it can't be told. */
function faceOf(mesh: THREE.Mesh): Face | null {
  const glass = mesh.userData.mirror as Glass, geo = mesh.geometry, at = new THREE.Vector3(), out = new THREE.Vector3();
  if (typeof glass === "number") {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const box = geo.boundingBox!;
    box.getCenter(at).setZ(glass > 0 ? box.max.z : box.min.z);
    out.copy(AHEAD).multiplyScalar(glass);
  } else {
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute, pos = geo.getAttribute("position") as THREE.BufferAttribute, map = (mesh.material as THREE.MeshStandardMaterial).map;
    if (!uv || !geo.index || !map) return null;
    map.updateMatrix();
    // Its biggest flat face: the frame's corners and metalwork can share its part of the picture.
    const p = new THREE.Vector2(), tri = new THREE.Triangle(), get = geo.index;
    let most = 0;
    for (let i = 0; i < get.count; i += 3) {
      const at3 = [get.getX(i), get.getX(i + 1), get.getX(i + 2)];
      if (!at3.every((k) => { p.fromBufferAttribute(uv, k).applyMatrix3(map.matrix); return p.x > glass[0] - 0.02 && p.y > glass[1] - 0.02 && p.x < glass[2] + 0.02 && p.y < glass[3] + 0.02; })) continue;
      tri.setFromAttributeAndIndices(pos, at3[0], at3[1], at3[2]);
      const big = tri.getArea();
      if (big > most) { most = big; tri.getMidpoint(at); tri.getNormal(out); }
    }
    if (!most) return null;
  }
  mesh.updateWorldMatrix(true, false);
  out.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize();
  return { mesh, glass, at: at.applyMatrix4(mesh.matrixWorld), out };
}

/** The mesh's surface seen from that point on its glass, facing +z, as the reflector wants it. */
function surface({ mesh, at, out }: Face, frame: THREE.Quaternion) {
  const from = mesh.geometry, geo = new THREE.BufferGeometry(), v = new THREE.Vector3(), pos = from.getAttribute("position"), uv = from.getAttribute("uv");
  const to = new THREE.Matrix4().compose(at.clone().addScaledVector(out, 0.0015), frame, new THREE.Vector3(1, 1, 1)).invert().multiply(mesh.matrixWorld);
  const xyz = new Float32Array(pos.count * 3), st = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(to).toArray(xyz, i * 3);
    if (uv) { st[i * 2] = uv.getX(i); st[i * 2 + 1] = uv.getY(i); }
  }
  geo.setAttribute("position", new THREE.BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(st, 2));
  geo.setIndex(from.index);
  return geo;
}

/** Keeps the nearest mirror in `pieces` reflecting. `around` wraps each drawing of a reflection, to change what's in it. */
export function mirrors(scene: THREE.Scene, pieces: THREE.Object3D, around: (draw: () => void) => void) {
  let faces: Face[] = [], looked = -Infinity, on: { face: Face; glass: Reflector } | null = null;
  const view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(), to = new THREE.Vector3(), size = new THREE.Vector2();
  const drop = () => { if (!on) return; on.face.mesh.visible = true; scene.remove(on.glass); on.glass.geometry.dispose(); on.glass.dispose(); on = null; };
  const show = (face: Face, renderer: THREE.WebGLRenderer) => {
    drop();
    const frame = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(face.out, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
    const map = (face.mesh.material as THREE.MeshStandardMaterial).map, masked = typeof face.glass !== "number";
    renderer.getDrawingBufferSize(size).multiplyScalar(Math.min(0.8, 1400 / Math.max(size.x, size.y)));
    const glass = new Reflector(surface(face, frame), {
      textureWidth: Math.round(size.x), textureHeight: Math.round(size.y), color: "#f4f8f8", clipBias: 0.001,
      shader: {
        name: "Mirror", vertexShader, fragmentShader,
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, pic: { value: null }, picture: { value: new THREE.Matrix3() }, glass: { value: new THREE.Vector4() }, masked: { value: masked } },
      },
    });
    const { uniforms } = glass.material as THREE.ShaderMaterial;
    // In front of the plain glass, or in its place, so the two don't flicker through each other.
    if (masked) Object.assign(glass.material, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); else face.mesh.visible = false;
    if (masked) { uniforms.pic.value = map; uniforms.picture.value.copy(map!.matrix); uniforms.glass.value.fromArray(face.glass as number[]); }
    glass.position.copy(face.at).addScaledVector(face.out, 0.0015); glass.quaternion.copy(frame);
    glass.raycast = () => {}; glass.userData.edges = [];
    const draw = glass.onBeforeRender;
    glass.onBeforeRender = function (...a) { around(() => draw.apply(this, a)); };
    scene.add(glass);
    on = { face, glass };
  };
  return {
    /** Before each drawing: `close` = standing in the flat, so a mirror may reflect. */
    update(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, now: number, close: boolean) {
      if (!close || !pieces.visible) return drop();
      // Pieces come and go, and models load late: look for mirrors twice a second.
      if (now - looked > 500) {
        looked = now; faces = [];
        pieces.traverse((o) => { const f = o.userData.mirror && faceOf(o as THREE.Mesh); if (f) faces.push(f); });
        const was = on?.face, same = was && faces.find((f) => f.mesh === was.mesh && f.at.distanceToSquared(was.at) < 1e-6 && f.out.dot(was.out) > 0.99999);
        if (was && !same) drop();
      }
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let best: Face | null = null, near = FAR;
      for (const f of faces) {
        const far = to.subVectors(camera.position, f.at).length() - (on?.face.mesh === f.mesh ? 0.2 : 0);
        if (far >= near || to.dot(f.out) <= 0.01) continue;
        if (!f.mesh.geometry.boundingSphere) f.mesh.geometry.computeBoundingSphere();
        if (view.intersectsSphere(ball.copy(f.mesh.geometry.boundingSphere!).applyMatrix4(f.mesh.matrixWorld))) { best = f; near = far; }
      }
      if (best && on?.face.mesh !== best.mesh) show(best, renderer);
      else if (!best) drop();
    },
    drop,
  };
}
