import { useEffect, useRef, useState } from "react";
import { isGuest, saveHome, useApp } from "../store";
import { PLAN_ROOMS } from "../plan";
import { allTasks, everyLabel, SPOT_KEYS, SPOTS, spotsOf, type SpotKey } from "../maintenance";
import type { MaintenanceTask } from "../types";
import { UpkeepKey } from "./UpkeepLayer";
import { at, CENTRE, CENTRE_R, dirName, edgeAt, ELEMENTS, EXPLAIN, explainElement, explainSector, explainWind, explainWindow, FLAT_POLYS, flags, iconSpot, roomCentre, SECTORS, SUN_COLOR, SUN_ICON, wedge, WEDGE_R, WINDS, windows, type Element, type Explain } from "../fengshui";

const pts = (poly: [number, number][]) => poly.map((p) => p.join(",")).join(" ");

type Tell = (e: Explain) => void;
/** Props that make an icon on the plan tappable: it explains itself instead of picking the room under it. */
const tap = (tell: Tell | undefined, e: Explain, cls: string) => tell ? {
  className: `${cls} tap`, role: "button", "aria-label": e.title,
  onClick: (ev: { stopPropagation: () => void }) => { ev.stopPropagation(); tell(e); },
} : { className: cls };

/** Feng shui on the plan: the bagua's eight sectors, with icons for element and part of life, and badges on key rooms. */
export function BaguaLayer({ north, tell }: { north: number; tell?: Tell }) {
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
          <g key={s.dir} {...tap(tell, explainSector(i), "fs-spot")}>
            <title>{`${s.dir} · ${ELEMENTS[s.el].name} · ${s.area}`}</title>
            <circle cx={x} cy={y} r={520} style={{ stroke: ELEMENTS[s.el].color }} />
            <text x={x} y={y - 120} className="fs-icon">{s.icon}</text>
            <text x={x} y={y + 300} className="fs-el">{ELEMENTS[s.el].icon}</text>
          </g>
        );
      })}
      <g {...tap(tell, EXPLAIN.centre, "fs-centre")}><title>Centre · Earth · Health</title><circle cx={CENTRE[0]} cy={CENTRE[1]} r={CENTRE_R} /><text x={CENTRE[0]} y={CENTRE[1]}>☯</text></g>
      {flags(north).map((f) => {
        const [x, y] = roomCentre(f.roomId);
        return (
          <g key={f.roomId} transform={`translate(${x - 700} ${y - 500})`} {...tap(tell, { icon: `${f.icon}${f.ok === null ? "" : f.ok ? "✓" : "!"}`, title: f.why, text: `${f.ok === true ? "A good spot for it in feng shui." : f.ok === false ? "A spot feng shui worries about; the tip after the colon is the usual fix." : "Just where it falls on the compass."} ${EXPLAIN.flagKey}` }, `fs-flag ${f.ok === null ? "" : f.ok ? "ok" : "bad"}`)}>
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
export function ClimateLayer({ north, tell }: { north: number; tell?: Tell }) {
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
          <g key={w.from} {...tap(tell, explainWind(w), "clim-wind")}>
            <title>{`${w.name} · ${w.months}`}</title>
            <line {...a} markerEnd="url(#clim-head)" />
            <text x={lx} y={ly}>🌬️ {w.months}</text>
          </g>
        );
      })}
      <g {...tap(tell, EXPLAIN.am, "clim-sun am")}><title>Morning sun · gentle</title><text x={ex} y={ey}>🌅</text><text className="clim-t" x={ex} y={ey + 520}>AM</text></g>
      <g {...tap(tell, EXPLAIN.pm, "clim-sun pm")}><title>Afternoon sun · hot</title><text x={wx} y={wy}>🌇</text><text className="clim-t" x={wx} y={wy + 520}>PM</text></g>
      {windows(north).map((w, i) => (
        <g key={i} {...tap(tell, explainWindow(PLAN_ROOMS[w.roomId]?.label || "", w), "clim-win")}>
          <title>{`${PLAN_ROOMS[w.roomId]?.label || ""} window · faces ${dirName(w.facing)} · ${w.sun === "am" ? "morning sun" : w.sun === "pm" ? "hot afternoon sun" : "little direct sun"}${w.breeze ? " · catches the monsoon breeze" : ""}`}</title>
          <line x1={w.a[0]} y1={w.a[1]} x2={w.b[0]} y2={w.b[1]} style={{ stroke: SUN_COLOR[w.sun] }} />
          <text x={w.out[0]} y={w.out[1]}>{SUN_ICON[w.sun]}{w.breeze ? "🌬️" : ""}</text>
        </g>
      ))}
    </g>
  );
}

/** North arrow, turned to where north is on the plan. */
export function NorthArrow({ north, x, y, tell }: { north: number; x: number; y: number; tell?: Tell }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${north})`} {...tap(tell, EXPLAIN.north, "north")}>
      <title>North</title>
      <circle r={520} />
      <path d="M0 -440 L170 120 L0 40 L-170 120 z" />
      <text y={-600} transform={`rotate(${-north} 0 -600)`}>N</text>
    </g>
  );
}

export type PlanOverlay = { fengShui: boolean; climate: boolean; north: number; tell: Tell; upkeep?: { tasks: MaintenanceTask[]; small?: boolean; only?: SpotKey } };

/**
 * The ☯ feng shui, ☀️ sun & wind and 🧽 maintenance switches for a floor plan, and the 🧭 north slider with a legend.
 * North is saved on the home; the switches are remembered on this device.
 */
export function usePlanOverlay() {
  const { home, maintenance } = useApp();
  const [fengShui, setFs] = useState(() => localStorage.getItem("reno.planFengShui") === "on");
  const [climate, setClim] = useState(() => localStorage.getItem("reno.planClimate") === "on");
  useEffect(() => { localStorage.setItem("reno.planFengShui", fengShui ? "on" : "off"); }, [fengShui]);
  useEffect(() => { localStorage.setItem("reno.planClimate", climate ? "on" : "off"); }, [climate]);
  const [upkeepOn, setUpkeep] = useState(() => !isGuest() && localStorage.getItem("reno.planUpkeep") === "on");
  useEffect(() => { if (!isGuest()) localStorage.setItem("reno.planUpkeep", upkeepOn ? "on" : "off"); }, [upkeepOn]);
  const [only, setOnly] = useState<SpotKey | undefined>();
  const tasks = upkeepOn ? allTasks(maintenance) : [];
  const [north, setNorth] = useState(home.northDeg ?? 0);
  useEffect(() => { setNorth(home.northDeg ?? 0); }, [home.northDeg]);
  // The card under the plan saying what the last tapped icon means.
  const [told, tell] = useState<Explain | null>(null);
  const timer = useRef(0);
  const turn = (deg: number) => {
    const d = ((Math.round(deg) % 360) + 360) % 360;
    setNorth(d);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => saveHome({ northDeg: d }), 700);
  };
  const overlay: PlanOverlay = { fengShui, climate, north, tell, upkeep: upkeepOn ? { tasks, small: true, only } : undefined };
  const flip = (on: boolean, set: (v: boolean) => void, intro: Explain) => { set(!on); tell(on ? null : intro); };
  const toggles = (
    <span className="fs-toggles">
      <button className={`icon fs-toggle${fengShui ? " on" : ""}`} onClick={() => flip(fengShui, setFs, EXPLAIN.fengShui)} aria-pressed={fengShui} aria-label="Feng shui" title="Feng shui">☯</button>
      <button className={`icon fs-toggle${climate ? " on" : ""}`} onClick={() => flip(climate, setClim, EXPLAIN.climate)} aria-pressed={climate} aria-label="Sun and wind" title="Sun & wind">☀️</button>
      {!isGuest() && <button className={`icon fs-toggle${upkeepOn ? " on" : ""}`} onClick={() => { setUpkeep(!upkeepOn); setOnly(undefined); }} aria-pressed={upkeepOn} aria-label="Maintenance places" title="Maintenance places">🧽</button>}
    </span>
  );
  const upkeepFoot = upkeepOn && (
    <div className="up-foot">
      <UpkeepKey />
      <select className="compact" value={only || ""} onChange={(e) => setOnly((e.target.value || undefined) as SpotKey | undefined)} aria-label="Which places to highlight">
        <option value="">Everything in this room</option>
        {SPOT_KEYS.filter((k) => tasks.some((t) => spotsOf(t).includes(k))).map((k) => <option key={k} value={k}>{SPOTS[k].label}</option>)}
      </select>
      {only && <ul>{tasks.filter((t) => spotsOf(t).includes(only)).map((t) => <li key={t.id}><b>{t.title}</b> ({everyLabel(t.every).toLowerCase()}){t.notes && `: ${t.notes}`}</li>)}</ul>}
    </div>
  );
  const foot = <>{upkeepFoot}{(fengShui || climate) && (
    <div className="fs-foot">
      <label className={`fs-north${home.northDeg === undefined ? " unset" : ""}`} title="Where north is on the plan">
        <button type="button" className="icon fs-compass" onClick={() => tell(EXPLAIN.north)} aria-label="What is this?">🧭</button>
        <input type="range" min={0} max={355} step={5} value={north} disabled={isGuest()} onChange={(e) => turn(Number(e.target.value))} aria-label="Turn north" />
        <b>{north}°</b>
      </label>
      {fengShui && <div className="fs-legend" aria-label="Elements">{(Object.keys(ELEMENTS) as Element[]).map((k) => <Chip key={k} e={explainElement(k)} bg={ELEMENTS[k].color} tell={tell} />)}</div>}
      {climate && <div className="fs-legend" aria-label="Sun and wind"><Chip e={EXPLAIN.am} bg={SUN_COLOR.am} tell={tell} /><Chip e={EXPLAIN.pm} bg={SUN_COLOR.pm} tell={tell} /><Chip e={EXPLAIN.shade} bg={SUN_COLOR.shade} tell={tell} /><Chip e={EXPLAIN.breeze} bg="#4a8fc7" tell={tell} /></div>}
      {told ? (
        <div className="fs-explain" role="status">
          <span className="fs-explain-icon">{told.icon}</span>
          <div><b>{told.title}</b><p>{told.text}</p></div>
          <button type="button" className="icon" onClick={() => tell(null)} aria-label="Close">✕</button>
        </div>
      ) : <p className="fs-tap-hint muted">Tap any icon on the plan or above to see what it means.</p>}
    </div>
  )}</>;
  return { overlay, toggles, foot };
}

/** A legend chip that says what it means when tapped. */
function Chip({ e, bg, tell }: { e: Explain; bg: string; tell: Tell }) {
  return <button type="button" title={e.title} aria-label={e.title} style={{ background: bg }} onClick={() => tell(e)}>{e.icon}</button>;
}
