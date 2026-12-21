import { useEffect, useRef, useState } from "react";
import { saveHome, useApp } from "../store";
import { PLAN_ROOMS } from "../plan";
import { at, CENTRE, CENTRE_R, dirName, edgeAt, ELEMENTS, FLAT_POLYS, flags, iconSpot, roomCentre, SECTORS, SUN_COLOR, SUN_ICON, wedge, WEDGE_R, WINDS, windows } from "../fengshui";

const pts = (poly: [number, number][]) => poly.map((p) => p.join(",")).join(" ");

/** Feng shui on the plan: the bagua's eight sectors, with icons for element and part of life, and badges on key rooms. */
export function BaguaLayer({ north }: { north: number }) {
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
export function ClimateLayer({ north }: { north: number }) {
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
export function NorthArrow({ north, x, y }: { north: number; x: number; y: number }) {
  return (
    <g className="north" transform={`translate(${x} ${y}) rotate(${north})`}>
      <title>North</title>
      <circle r={520} />
      <path d="M0 -440 L170 120 L0 40 L-170 120 z" />
      <text y={-600} transform={`rotate(${-north} 0 -600)`}>N</text>
    </g>
  );
}

export type PlanOverlay = { fengShui: boolean; climate: boolean; north: number };

/**
 * The ☯ feng shui and ☀️ sun & wind switches for a floor plan, and the 🧭 north slider with a legend.
 * North is saved on the home; the switches are remembered on this device.
 */
export function usePlanOverlay() {
  const { home } = useApp();
  const [fengShui, setFs] = useState(() => localStorage.getItem("reno.planFengShui") === "on");
  const [climate, setClim] = useState(() => localStorage.getItem("reno.planClimate") === "on");
  useEffect(() => { localStorage.setItem("reno.planFengShui", fengShui ? "on" : "off"); }, [fengShui]);
  useEffect(() => { localStorage.setItem("reno.planClimate", climate ? "on" : "off"); }, [climate]);
  const [north, setNorth] = useState(home.northDeg ?? 0);
  useEffect(() => { setNorth(home.northDeg ?? 0); }, [home.northDeg]);
  const timer = useRef(0);
  const turn = (deg: number) => {
    const d = ((Math.round(deg) % 360) + 360) % 360;
    setNorth(d);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => saveHome({ northDeg: d }), 700);
  };
  const overlay: PlanOverlay = { fengShui, climate, north };
  const toggles = (
    <span className="fs-toggles">
      <button className={`icon fs-toggle${fengShui ? " on" : ""}`} onClick={() => setFs(!fengShui)} aria-pressed={fengShui} aria-label="Feng shui" title="Feng shui">☯</button>
      <button className={`icon fs-toggle${climate ? " on" : ""}`} onClick={() => setClim(!climate)} aria-pressed={climate} aria-label="Sun and wind" title="Sun & wind">☀️</button>
    </span>
  );
  const foot = (fengShui || climate) && (
    <div className="fs-foot">
      <label className={`fs-north${home.northDeg === undefined ? " unset" : ""}`} title="Where north is on the plan">
        <span>🧭</span>
        <input type="range" min={0} max={355} step={5} value={north} onChange={(e) => turn(Number(e.target.value))} aria-label="Turn north" />
        <b>{north}°</b>
      </label>
      {fengShui && <div className="fs-legend" aria-label="Elements">{(Object.keys(ELEMENTS) as (keyof typeof ELEMENTS)[]).map((k) => <span key={k} title={ELEMENTS[k].name} style={{ background: ELEMENTS[k].color }}>{ELEMENTS[k].icon}</span>)}</div>}
      {climate && <div className="fs-legend"><span title="Morning sun · gentle" style={{ background: SUN_COLOR.am }}>🌅</span><span title="Afternoon sun · hot" style={{ background: SUN_COLOR.pm }}>🌇</span><span title="Little direct sun" style={{ background: SUN_COLOR.shade }}>⛅</span><span title="Catches the monsoon breeze" style={{ background: "#4a8fc7" }}>🌬️</span></div>}
    </div>
  );
  return { overlay, toggles, foot };
}
