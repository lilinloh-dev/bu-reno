import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { imgUrl, saveHome, useApp } from "../store";
import { arrivalYaw, baseFaces, FACE_FOV, needsMirror, TOUR, TOUR_ROOMS } from "../tour";
import { Pano, project, type FloorDecal, type View } from "../pano";
import { floorDecal, gridDecal, hasFloorSizes } from "../floor";
import type { Render } from "../types";
import { when } from "../ui";
import { area, m, metres, PLAN_OTHER, PLAN_ROOMS, PLAN_SIZE } from "../plan";
import { at, CENTRE, CENTRE_R, dirName, edgeAt, ELEMENTS, FLAT_POLYS, flags, iconSpot, roomCentre, SECTORS, SUN_COLOR, SUN_ICON, wedge, WEDGE_R, WINDS, windows } from "../fengshui";

const centre = (poly: [number, number][]) => [poly.reduce((n, p) => n + p[0], 0) / poly.length, poly.reduce((n, p) => n + p[1], 0) / poly.length];
const pts = (poly: [number, number][]) => poly.map((p) => p.join(",")).join(" ");

/** Feng shui on the plan: the bagua's eight sectors, with icons for element and part of life, and badges on key rooms. */
function BaguaLayer({ north }: { north: number }) {
  return (
    <g className="fs">
      <defs>
        <clipPath id="fs-flat">{FLAT_POLYS.map((p, i) => <polygon key={i} points={pts(p)} />)}</clipPath>
      </defs>
      <g clipPath="url(#fs-flat)">
        {SECTORS.map((s, i) => <polygon key={s.dir} className="fs-wedge" points={pts(wedge(i, north))} style={{ fill: ELEMENTS[s.el].color }}><title>{`${s.dir} · ${ELEMENTS[s.el].name} · ${s.area}`}</title></polygon>)}
        {SECTORS.map((s, i) => { const [x, y] = at(i * 45 + 22.5, WEDGE_R, north); return <line key={s.dir} className="fs-ray" x1={CENTRE[0]} y1={CENTRE[1]} x2={x} y2={y} />; })}
      </g>
      {SECTORS.map((s, i) => {
        const [x, y] = iconSpot(i, north);
        return (
          <g key={s.dir} className="fs-spot">
            <title>{`${s.dir} · ${ELEMENTS[s.el].name} · ${s.area}`}</title>
            <circle cx={x} cy={y} r={520} style={{ stroke: ELEMENTS[s.el].color }} />
            <text x={x} y={y - 120} className="fs-icon">{s.icon}</text>
            <text x={x} y={y + 300} className="fs-el">{ELEMENTS[s.el].icon}</text>
          </g>
        );
      })}
      <g className="fs-centre"><title>Centre · Earth · Health</title><circle cx={CENTRE[0]} cy={CENTRE[1]} r={CENTRE_R} /><text x={CENTRE[0]} y={CENTRE[1]}>☯</text></g>
      {flags(north).map((f) => {
        const [x, y] = roomCentre(f.roomId);
        return (
          <g key={f.roomId} className={`fs-flag ${f.ok === null ? "" : f.ok ? "ok" : "bad"}`} transform={`translate(${x - 700} ${y - 500})`}>
            <title>{f.why}</title>
            <circle r={380} /><text y={20}>{f.icon}</text>
            {f.ok !== null && <text className="fs-mark" x={330} y={-300}>{f.ok ? "✓" : "!"}</text>}
          </g>
        );
      })}
    </g>
  );
}

/** Sun on each window wall, the two monsoon winds blowing in, and the sun's east-to-west arc. */
function ClimateLayer({ north }: { north: number }) {
  const arrow = (from: number) => { const [x1, y1] = edgeAt(from, 1900, north), [x2, y2] = edgeAt(from, 250, north); return { x1, y1, x2, y2 }; };
  const [ex, ey] = edgeAt(90, 1500, north), [wx, wy] = edgeAt(270, 1500, north);
  return (
    <g className="clim">
      <defs>
        <marker id="clim-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="3" markerHeight="3" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#4a8fc7" /></marker>
      </defs>
      {WINDS.map((w) => {
        const a = arrow(w.from), [lx, ly] = edgeAt(w.from, 2350, north);
        return (
          <g key={w.from} className="clim-wind">
            <title>{`${w.name} · ${w.months}`}</title>
            <line {...a} markerEnd="url(#clim-head)" />
            <text x={lx} y={ly}>🌬️ {w.months}</text>
          </g>
        );
      })}
      <g className="clim-sun am"><title>Morning sun · gentle</title><text x={ex} y={ey}>🌅</text><text className="clim-t" x={ex} y={ey + 520}>AM</text></g>
      <g className="clim-sun pm"><title>Afternoon sun · hot</title><text x={wx} y={wy}>🌇</text><text className="clim-t" x={wx} y={wy + 520}>PM</text></g>
      {windows(north).map((w, i) => (
        <g key={i} className="clim-win">
          <title>{`${PLAN_ROOMS[w.roomId]?.label || ""} window · faces ${dirName(w.facing)} · ${w.sun === "am" ? "morning sun" : w.sun === "pm" ? "hot afternoon sun" : "little direct sun"}${w.breeze ? " · catches the monsoon breeze" : ""}`}</title>
          <line x1={w.a[0]} y1={w.a[1]} x2={w.b[0]} y2={w.b[1]} style={{ stroke: SUN_COLOR[w.sun] }} />
          <text x={w.out[0]} y={w.out[1]}>{SUN_ICON[w.sun]}{w.breeze ? "🌬️" : ""}</text>
        </g>
      ))}
    </g>
  );
}

/** North arrow, turned to where north is on the plan. */
function NorthArrow({ north, x, y }: { north: number; x: number; y: number }) {
  return (
    <g className="north" transform={`translate(${x} ${y}) rotate(${north})`}>
      <title>North</title>
      <circle r={520} />
      <path d="M0 -440 L170 120 L0 40 L-170 120 z" />
      <text y={-600} transform={`rotate(${-north} 0 -600)`}>N</text>
    </g>
  );
}

/** The floor plan with dimensions; the room you're in is highlighted with its width and depth. Tap a room to walk there. */
function PlanPanel({ roomId, onGo, onClose }: { roomId: string; onGo: (id: string) => void; onClose: () => void }) {
  const { home } = useApp();
  const here = PLAN_ROOMS[roomId];
  const [fs, setFs] = useState(() => localStorage.getItem("reno.planFengShui") === "on");
  const [clim, setClim] = useState(() => localStorage.getItem("reno.planClimate") === "on");
  useEffect(() => { localStorage.setItem("reno.planFengShui", fs ? "on" : "off"); }, [fs]);
  useEffect(() => { localStorage.setItem("reno.planClimate", clim ? "on" : "off"); }, [clim]);
  const [north, setNorth] = useState(home.northDeg ?? 0);
  useEffect(() => { setNorth(home.northDeg ?? 0); }, [home.northDeg]);
  const timer = useRef(0);
  const turn = (deg: number) => {
    const d = ((Math.round(deg) % 360) + 360) % 360;
    setNorth(d);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => saveHome({ northDeg: d }), 700);
  };
  const extra = fs || clim;
  const PAD = extra ? (clim ? 2900 : 1300) : 500, PADX = clim ? PAD + 900 : PAD;
  return (
    <aside className="tour-plan" aria-label="Floor plan with dimensions">
      <div className="tour-plan-head">
        <b>{here ? here.label : "Floor plan"}</b>
        <span className="grow" />
        <button className={`icon fs-toggle${fs ? " on" : ""}`} onClick={() => setFs(!fs)} aria-pressed={fs} aria-label="Feng shui" title="Feng shui">☯</button>
        <button className={`icon fs-toggle${clim ? " on" : ""}`} onClick={() => setClim(!clim)} aria-pressed={clim} aria-label="Sun and wind" title="Sun & wind">☀️</button>
        <button className="icon" onClick={onClose} aria-label="Hide floor plan">✕</button>
      </div>
      {here && (
        <p className="tour-plan-size">
          {here.approx ? "≈ " : ""}{here.w.toLocaleString()} × {here.d.toLocaleString()} mm <span>({metres(here.w, here.d)} · about {area(here.poly)} m²)</span>
        </p>
      )}
      <svg viewBox={`${-PADX} ${-PAD} ${PLAN_SIZE.w + PADX * 2} ${PLAN_SIZE.h + PAD * 2}`} role="img" aria-label="Floor plan">
        {PLAN_OTHER.map((o) => {
          const [cx, cy] = centre(o.poly);
          return <g key={o.label} className="plan-other"><polygon points={pts(o.poly)} /><text x={cx} y={cy}>{o.label}</text></g>;
        })}
        {Object.entries(PLAN_ROOMS).map(([id, r]) => {
          const [cx, cy] = id === "r_living_dining" ? [2880, 4100] : id === "r_master_bedroom" ? [13190, 2000] : centre(r.poly);
          const on = id === roomId;
          return (
            <g key={id} className={`plan-room${on ? " on" : ""}${extra ? " quiet" : ""}`} onClick={() => !on && onGo(id)}>
              <polygon points={pts(r.poly)} />
              {!fs && <text x={cx} y={cy - 120}>{r.label}</text>}
              {!extra && <text className="dim" x={cx} y={cy + 380}>{r.approx ? "≈" : ""}{m(r.w)}×{m(r.d)}</text>}
            </g>
          );
        })}
        {fs && <BaguaLayer north={north} />}
        {clim && <ClimateLayer north={north} />}
        {extra ? <NorthArrow north={north} x={-PADX + 750} y={-PAD + 900} /> : (
          <g className="plan-overall">
            <line x1={0} y1={-260} x2={PLAN_SIZE.w} y2={-260} />
            <text x={PLAN_SIZE.w / 2} y={-330}>14.82 m</text>
            <line x1={PLAN_SIZE.w + 260} y1={0} x2={PLAN_SIZE.w + 260} y2={PLAN_SIZE.h} />
            <text x={PLAN_SIZE.w + 330} y={PLAN_SIZE.h / 2} transform={`rotate(90 ${PLAN_SIZE.w + 330} ${PLAN_SIZE.h / 2})`}>9.60 m</text>
          </g>
        )}
      </svg>
      {extra && (
        <div className="fs-foot">
          <label className={`fs-north${home.northDeg === undefined ? " unset" : ""}`} title="Where north is on the plan">
            <span>🧭</span>
            <input type="range" min={0} max={355} step={5} value={north} onChange={(e) => turn(Number(e.target.value))} aria-label="Turn north" />
            <b>{north}°</b>
          </label>
          {fs && <div className="fs-legend" aria-label="Elements">{(Object.keys(ELEMENTS) as (keyof typeof ELEMENTS)[]).map((k) => <span key={k} title={ELEMENTS[k].name} style={{ background: ELEMENTS[k].color }}>{ELEMENTS[k].icon}</span>)}</div>}
          {clim && <div className="fs-legend clim-legend"><span title="Morning sun · gentle" style={{ background: SUN_COLOR.am }}>🌅</span><span title="Afternoon sun · hot" style={{ background: SUN_COLOR.pm }}>🌇</span><span title="Little direct sun" style={{ background: SUN_COLOR.shade }}>⛅</span><span title="Catches the monsoon breeze" style={{ background: "#4a8fc7" }}>🌬️</span></div>}
        </div>
      )}
    </aside>
  );
}

/** The newest finished 360° render of each room comes first. */
export function tourRenders(renders: Render[], roomId: string) {
  return renders.filter((r) => r.kind === "tour" && r.roomId === roomId).sort((a, b) => b.createdAt - a.createdAt);
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * Compare mode: the 360° render on its own canvas laid over the room as handed over, turning with it.
 * "Fade" shows it see-through; "Split" shows the design to the right of a line you drag.
 */
function DesignLayer({ render, panoRef, getView, decal, style, onReady }: {
  render: Render; panoRef: { current: Pano | null }; getView: () => View; decal: FloorDecal | null;
  style: CSSProperties; onReady: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => {
    let p: Pano | null = null;
    try { p = panoRef.current = new Pano(canvas.current!, getView); } catch { /* the main viewer shows the error */ }
    return () => { p?.destroy(); if (panoRef.current === p) panoRef.current = null; };
  }, []);
  useEffect(() => {
    panoRef.current?.show(render.faces!.map(imgUrl), render.fov || FACE_FOV, needsMirror(render)).then((ok) => ok && ready.current()).catch(() => ready.current());
  }, [render.id]);
  useEffect(() => { panoRef.current?.setDecal(decal); }, [decal]);
  return <canvas ref={canvas} className="tour-canvas tour-layer" style={style} aria-hidden />;
}

/**
 * Full-screen 360° walk-through. Shows each room's newest 360° render when there is one ("Our
 * design"), or HDB's photos of the room as handed over. Arrows on the floor walk to the next room.
 */
export default function Tour({ startRoom, startRender, onClose }: { startRoom: string; startRender?: string; onClose: () => void }) {
  const { rooms, renders } = useApp();
  const [roomId, setRoomId] = useState(TOUR[startRoom] ? startRoom : TOUR_ROOMS[0]);
  const [design, setDesign] = useState(true);
  const [compare, setCompare] = useState(false);
  const [cmpMode, setCmpMode] = useState<"fade" | "split">(() => (localStorage.getItem("reno.tourCompare") === "split" ? "split" : "fade"));
  useEffect(() => { localStorage.setItem("reno.tourCompare", cmpMode); }, [cmpMode]);
  const [mix, setMix] = useState(0.5);
  const [layerLoading, setLayerLoading] = useState(false);
  const layer = useRef<Pano | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>(() => (startRender ? { [startRoom]: startRender } : {}));
  const [loading, setLoading] = useState(true);
  const [showPlan, setShowPlan] = useState(() => localStorage.getItem("reno.tourPlan") !== "off");
  useEffect(() => { localStorage.setItem("reno.tourPlan", showPlan ? "on" : "off"); }, [showPlan]);
  const [showDims, setShowDims] = useState(() => localStorage.getItem("reno.tourDims") !== "off");
  useEffect(() => { localStorage.setItem("reno.tourDims", showDims ? "on" : "off"); }, [showDims]);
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
  // Comparing: the room as handed over underneath, the design laid over it (DesignLayer).
  const comparing = compare && !!chosen;
  const showing = !comparing && design && chosen ? chosen : null;
  const urls = showing ? showing.faces!.map(imgUrl) : baseFaces(roomId);
  const mirror = !!showing && needsMirror(showing);
  const key = urls.join("|") + (mirror ? "|m" : "");

  const redraw = () => { pano.current?.draw(); layer.current?.draw(); setTick((t) => t + 1); };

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

  // Length and breadth drawn on the floor.
  const decal = useMemo(() => {
    const debug = localStorage.getItem("reno.floorDebug"); // calibration only: an angle in degrees
    return debug ? gridDecal(Number(debug)) : showDims ? floorDecal(roomId, view.current.yaw) : null;
  }, [roomId, showDims]);
  useEffect(() => { pano.current?.setDecal(decal); }, [decal]);
  useEffect(() => { if (comparing) setLayerLoading(true); }, [comparing, chosen?.id]);

  useEffect(() => {
    if (!pano.current) return;
    setLoading(true);
    pano.current.show(urls, showing ? showing.fov || FACE_FOV : FACE_FOV, mirror)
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

  // Drag the split line.
  const dragSplit = (e: ReactPointerEvent) => {
    const el = e.currentTarget as Element;
    if (e.type === "pointerdown") el.setPointerCapture(e.pointerId);
    else if (!el.hasPointerCapture(e.pointerId)) return;
    setMix(clamp(e.clientX / window.innerWidth, 0, 1));
  };

  const el = canvas.current;
  const aspect = el ? el.clientWidth / Math.max(1, el.clientHeight) : 1;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={`360° tour: ${name(roomId)}`}>
      <canvas ref={canvas} className="tour-canvas" />
      {comparing && (
        <DesignLayer
          key={chosen.id}
          render={chosen}
          panoRef={layer}
          getView={() => view.current}
          decal={decal}
          onReady={() => { setLayerLoading(false); redraw(); }}
          style={cmpMode === "fade" ? { opacity: mix } : { clipPath: `inset(0 0 0 ${mix * 100}%)` }}
        />
      )}
      {comparing && cmpMode === "split" && (
        <div className="tour-split" style={{ left: `${mix * 100}%` }} onPointerDown={dragSplit} onPointerMove={dragSplit}
          role="slider" aria-label="Split between as handed over and our design" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mix * 100)}
          tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.stopPropagation(); setMix(clamp(mix + (e.key === "ArrowLeft" ? -0.05 : 0.05), 0, 1)); } }}>
          <span className="tour-split-knob" aria-hidden>‹ ›</span>
        </div>
      )}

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
            <button className={!comparing && !showing ? "on" : ""} onClick={() => { setCompare(false); setDesign(false); }}>As handed over</button>
            <button className={showing ? "on" : ""} onClick={() => { setCompare(false); setDesign(true); }}>Our design</button>
            <button className={comparing ? "on" : ""} onClick={() => setCompare(true)}>Compare</button>
          </div>
        )}
        {(showing || comparing) && done.length > 1 && (
          <select value={chosen!.id} onChange={(e) => setPicked({ ...picked, [roomId]: e.target.value })} aria-label="Version">
            {done.map((r, i) => <option key={r.id} value={r.id}>{i === 0 ? "Latest" : "Earlier"} · {when(r.createdAt)}{r.note ? ` · ${r.note.slice(0, 30)}` : ""}</option>)}
          </select>
        )}
        {PLAN_ROOMS[roomId] && <span className="tour-size">{PLAN_ROOMS[roomId].approx ? "≈ " : ""}{metres(PLAN_ROOMS[roomId].w, PLAN_ROOMS[roomId].d)}</span>}
        <span className="grow" />
        {hasFloorSizes(roomId) && <button className={`tour-plan-btn${showDims ? " on" : ""}`} onClick={() => setShowDims(!showDims)} aria-pressed={showDims}>📏 Sizes</button>}
        <button className={`tour-plan-btn${showPlan ? " on" : ""}`} onClick={() => setShowPlan(!showPlan)} aria-pressed={showPlan}>📐 Plan</button>
        <button className="icon tour-close" onClick={onClose} aria-label="Close tour">✕</button>
        {comparing && (
          <div className="tour-compare">
            <div className="seg" role="group" aria-label="How to compare">
              <button className={cmpMode === "fade" ? "on" : ""} onClick={() => setCmpMode("fade")}>Fade</button>
              <button className={cmpMode === "split" ? "on" : ""} onClick={() => setCmpMode("split")}>Split</button>
            </div>
            {cmpMode === "fade" ? (
              <label className="tour-mix">
                <span>Handed over</span>
                <input type="range" min={0} max={100} value={Math.round(mix * 100)} onChange={(e) => setMix(Number(e.target.value) / 100)} aria-label="How much of our design to show" />
                <span>Our design</span>
              </label>
            ) : <span className="tour-mix">Drag the line · left handed over, right our design</span>}
            {layerLoading && <span className="spinner" />}
          </div>
        )}
      </header>

      <footer className="tour-foot">
        {pending ? <span><span className="spinner" /> Rendering a new 360° design… {pending.progress || 0} of 6 views done</span>
          : comparing ? <span>Comparing our design ({when(chosen!.createdAt)}) with the room as handed over</span>
          : showing ? <span>Our design · {when(showing.createdAt)}{showing.by ? ` · ${showing.by}` : ""}</span>
          : <span>As handed over (HDB show flat)</span>}
        <span className="muted">Drag to look around · tap the arrows to walk</span>
      </footer>

      {showPlan && <PlanPanel roomId={roomId} onGo={(id) => goTo(id, TOUR[id].start)} onClose={() => setShowPlan(false)} />}

      {loading && !error && <div className="tour-wait"><span className="spinner big" /></div>}
      {error && <div className="tour-wait"><p className="callout bad">{error}</p></div>}
    </div>
  );
}
