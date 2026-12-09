import { useEffect, useMemo, useRef, useState } from "react";
import { imgUrl, useApp } from "../store";
import { arrivalYaw, baseFaces, FACE_FOV, TOUR, TOUR_ROOMS } from "../tour";
import { Pano, project, type View } from "../pano";
import type { Render } from "../types";
import { when } from "../ui";

/** The newest finished 360° render of each room comes first. */
export function tourRenders(renders: Render[], roomId: string) {
  return renders.filter((r) => r.kind === "tour" && r.roomId === roomId).sort((a, b) => b.createdAt - a.createdAt);
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * Full-screen 360° walk-through. Shows each room's newest 360° render when there is one ("Our
 * design"), or HDB's photos of the room as handed over. Arrows on the floor walk to the next room.
 */
export default function Tour({ startRoom, startRender, onClose }: { startRoom: string; startRender?: string; onClose: () => void }) {
  const { rooms, renders } = useApp();
  const [roomId, setRoomId] = useState(TOUR[startRoom] ? startRoom : TOUR_ROOMS[0]);
  const [design, setDesign] = useState(true);
  const [picked, setPicked] = useState<Record<string, string>>(() => (startRender ? { [startRoom]: startRender } : {}));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [, setTick] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pano = useRef<Pano | null>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const view = useRef<View>({ yaw: TOUR[roomId]?.start ?? 0, pitch: 0, fov: 85 });

  const name = (id: string) => rooms.find((r) => r.id === id)?.name || id.replace(/^r_/, "").replace(/_/g, " ");
  const all = useMemo(() => tourRenders(renders, roomId), [renders, roomId]);
  const done = all.filter((r) => r.status === "done" && r.faces?.length === 6);
  const pending = all.find((r) => r.status === "pending");
  const chosen = done.find((r) => r.id === picked[roomId]) || done[0];
  const showing = design && chosen ? chosen : null;
  const urls = showing ? showing.faces!.map(imgUrl) : baseFaces(roomId);
  const key = urls.join("|");

  const redraw = () => { pano.current?.draw(); setTick((t) => t + 1); };

  useEffect(() => {
    try {
      pano.current = new Pano(canvas.current!, () => view.current);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the 360° viewer");
    }
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("resize", onResize); document.body.style.overflow = ""; pano.current?.destroy(); };
  }, []);

  useEffect(() => {
    if (!pano.current) return;
    setLoading(true);
    pano.current.show(urls, showing ? showing.fov || FACE_FOV : FACE_FOV)
      .then((ok) => { if (ok) { setLoading(false); setError(""); redraw(); } })
      .catch((e) => { setLoading(false); setError(e instanceof Error ? e.message : "Couldn't load this room"); });
  }, [key]);

  // Drag to look around, pinch or scroll to zoom, arrow keys too.
  useEffect(() => {
    const el = canvas.current!;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const v = view.current;
      if (pts.size === 1) {
        const k = v.fov / el.clientHeight;
        v.yaw -= (e.clientX - prev.x) * k;
        v.pitch = clamp(v.pitch + (e.clientY - prev.y) * k, -89, 89);
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) v.fov = clamp(v.fov * (pinch / d), 35, 105);
        pinch = d;
      }
      redraw();
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); view.current.fov = clamp(view.current.fov * Math.exp(e.deltaY * 0.001), 35, 105); redraw(); };
    const key = (e: KeyboardEvent) => {
      const v = view.current;
      if (e.key === "Escape") close.current();
      else if (e.key === "ArrowLeft") v.yaw -= 10;
      else if (e.key === "ArrowRight") v.yaw += 10;
      else if (e.key === "ArrowUp") v.pitch = clamp(v.pitch + 10, -89, 89);
      else if (e.key === "ArrowDown") v.pitch = clamp(v.pitch - 10, -89, 89);
      else return;
      redraw();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    document.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      document.removeEventListener("keydown", key);
    };
  }, []);

  const goTo = (to: string, yaw?: number) => {
    view.current = { yaw: yaw ?? arrivalYaw(roomId, to), pitch: 0, fov: view.current.fov };
    setRoomId(to);
    redraw();
  };

  const el = canvas.current;
  const aspect = el ? el.clientWidth / Math.max(1, el.clientHeight) : 1;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={`360° tour: ${name(roomId)}`}>
      <canvas ref={canvas} className="tour-canvas" />

      {!loading && TOUR[roomId].links.map((l) => {
        const at = project(view.current, aspect, l.yaw, l.pitch);
        if (!at) return null;
        return (
          <button key={l.to} className="tour-spot" style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%` }} onClick={() => goTo(l.to)}>
            <span className="tour-arrow" aria-hidden>➜</span>
            <span className="tour-spot-label">{name(l.to)}</span>
          </button>
        );
      })}

      <header className="tour-bar">
        <select value={roomId} onChange={(e) => goTo(e.target.value, TOUR[e.target.value].start)} aria-label="Room">
          {TOUR_ROOMS.map((id) => <option key={id} value={id}>{name(id)}</option>)}
        </select>
        {done.length > 0 && (
          <div className="seg" role="group" aria-label="What to show">
            <button className={showing ? "" : "on"} onClick={() => setDesign(false)}>As handed over</button>
            <button className={showing ? "on" : ""} onClick={() => setDesign(true)}>Our design</button>
          </div>
        )}
        {showing && done.length > 1 && (
          <select value={showing.id} onChange={(e) => setPicked({ ...picked, [roomId]: e.target.value })} aria-label="Version">
            {done.map((r, i) => <option key={r.id} value={r.id}>{i === 0 ? "Latest" : "Earlier"} · {when(r.createdAt)}{r.note ? ` · ${r.note.slice(0, 30)}` : ""}</option>)}
          </select>
        )}
        <span className="grow" />
        <button className="icon tour-close" onClick={onClose} aria-label="Close tour">✕</button>
      </header>

      <footer className="tour-foot">
        {pending ? <span><span className="spinner" /> Rendering a new 360° design… {pending.progress || 0} of 6 views done</span>
          : showing ? <span>Our design · {when(showing.createdAt)}{showing.by ? ` · ${showing.by}` : ""}</span>
          : <span>As handed over (HDB show flat)</span>}
        <span className="muted">Drag to look around · tap the arrows to walk</span>
      </footer>

      {loading && !error && <div className="tour-wait"><span className="spinner big" /></div>}
      {error && <div className="tour-wait"><p className="callout bad">{error}</p></div>}
    </div>
  );
}
