import type { RefObject } from "react";
import { FLAT, openingsFor, ROOMS3D, type Pt } from "../model3d";
import { PLAN_OTHER } from "../plan";

const REACH = 2300; // how far the view cone is drawn, mm
const path = (poly: Pt[]) => `M${poly.map((p) => p.join(" ")).join("L")}Z`;

/** The view cone for a field of view (degrees), looking up the plan from (0, 0). */
export function conePath(fov: number) {
  const a = (Math.min(150, fov) * Math.PI) / 360, x = Math.sin(a) * REACH, y = -Math.cos(a) * REACH;
  return `M0 0L${-x} ${y}A${REACH} ${REACH} 0 0 1 ${x} ${y}Z`;
}

/**
 * The small floor plan in the corner while walking through: the room you're in shaded, a dot where you stand and
 * a cone where you're looking (`you` and `cone` are moved by the walk itself, every frame). Tap a room to go there.
 */
export default function MiniMap({ here, yardOpen, names, onPick, you, cone, people }: {
  here: string; yardOpen: boolean; names: (id: string) => string; onPick: (id: string) => void;
  you: RefObject<SVGGElement>; cone: RefObject<SVGPathElement>;
  /** The routine's people, a dot each, moved by the view too. */ people: { ref: RefObject<SVGGElement>; colours: string[] } | null;
}) {
  return (
    <svg className="mini-map" viewBox="-150 -250 15150 10250" role="group" aria-label={`Map: you are in ${names(here)}`}>
      {PLAN_OTHER.filter((o) => o.label === "A/C ledge").map((o) => <path key={o.label} className="mini-room" d={path(o.poly)} />)}
      <path className="mini-wall" fillRule="evenodd" d={[FLAT.outer, ...FLAT.holes].map(path).join("")} />
      {Object.entries(ROOMS3D).map(([id, r]) => (
        <path key={id} className={`mini-room${id === here ? " on" : ""}`} d={path(r.outline)} onClick={() => onPick(id)} role="button" aria-label={names(id)} aria-pressed={id === here}><title>{names(id)}</title></path>
      ))}
      {openingsFor(yardOpen).map((o, i) => <rect key={i} className={o.kind === "window" ? "mini-window" : "mini-door"} x={o.x0} y={o.y0} width={o.x1 - o.x0} height={o.y1 - o.y0} />)}
      {people && <g ref={people.ref}>{people.colours.map((c) => <circle key={c} className="mini-person" r={300} fill={c} />)}</g>}
      <g ref={you} className="mini-you"><path ref={cone} d={conePath(90)} /><circle r={330} /></g>
    </svg>
  );
}
