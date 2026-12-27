import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { downloadDxf3d, label, partGeometry, placePart } from "../mesh3d";
import type { Dims, Part } from "../furniture3d";

/** One piece of furniture in 3D with its measurements, to turn round by dragging, and its CAD file. */
export default function ModelPreview({ parts, dims, name }: { parts: Part[]; dims: Dims; name: string }) {
  const host = useRef<HTMLDivElement>(null);
  const show = useRef<((parts: Part[], d: Dims) => void) | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setError("This browser can't show 3D (WebGL is off)."); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100), piece = new THREE.Group();
    const sun = new THREE.DirectionalLight("#fff4e0", 2);
    sun.position.set(-2, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005;
    scene.add(new THREE.HemisphereLight("#ffffff", "#b5a58f", 1.8), sun, piece);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.maxPolarAngle = Math.PI / 2;
    const draw = () => renderer.render(scene, camera);
    controls.addEventListener("change", draw);
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
    };
    const empty = () => {
      piece.traverse((o) => { const x = o as THREE.Mesh; x.geometry?.dispose(); for (const m of ([] as THREE.Material[]).concat(x.material ?? [])) { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); } });
      piece.clear();
    };
    let framed = 0;
    show.current = (list, d) => {
      empty();
      for (const b of list) {
        const mesh = new THREE.Mesh(partGeometry(b), new THREE.MeshStandardMaterial({ color: b.color, roughness: b.rough ?? 0.85, metalness: b.metal ?? 0 }));
        placePart(mesh, b);
        mesh.castShadow = mesh.receiveShadow = true;
        piece.add(mesh);
      }
      const [w, dd, h] = [d.w / 1000, d.d / 1000, d.h / 1000], size = Math.max(w, dd, h), t = size * 0.055;
      const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, dd)), new THREE.LineBasicMaterial({ color: "#c2571a", transparent: true, opacity: 0.55 }));
      box.position.y = h / 2;
      piece.add(box);
      const tag = (text: string, x: number, y: number, z: number) => { const s = label(text, t, true, true); s.position.set(x, y, z); piece.add(s); };
      const cm = (mm: number) => `${Math.round(mm) / 10} cm`;
      tag(`W ${cm(d.w)}`, 0, 0, dd / 2 + t); tag(`D ${cm(d.d)}`, w / 2 + t * 1.6, 0, 0); tag(`H ${cm(d.h)}`, -w / 2 - t * 1.4, h / 2, dd / 2);
      // Framed afresh when its size changes, not for a new colour.
      if (Math.abs(framed - (w + dd * 7 + h * 49)) > 1e-6) {
        framed = w + dd * 7 + h * 49;
        controls.target.set(0, h / 2, 0);
        const r = Math.hypot(w, dd, h) / 2 + t;
        camera.position.set(0.55, 0.45, 1).normalize().multiplyScalar(r / Math.sin((16 * Math.PI) / 180)).add(controls.target);
        controls.minDistance = r; controls.maxDistance = r * 8;
        Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix();
        controls.update();
      }
      draw();
    };
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => { watch.disconnect(); show.current = null; empty(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); };
  }, []);
  useEffect(() => { show.current?.(parts, dims); }, [parts, dims]);

  return (
    <div className="mp">
      <div ref={host} className="mp-view" role="img" aria-label={`3D model of ${name}, ${dims.w / 10} by ${dims.d / 10} by ${dims.h / 10} cm`}>{error && <p className="muted">{error}</p>}</div>
      <p className="muted mp-foot">Drag to turn · <button type="button" className="link" onClick={() => downloadDxf3d(parts, name)}>⬇ 3D CAD file (.dxf)</button></p>
    </div>
  );
}
