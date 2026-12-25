import type { ReactNode } from "react";
import { m, PLAN_IMAGE, PLAN_OTHER, PLAN_ROOMS, PLAN_SIZE } from "../plan";
import { BaguaLayer, ClimateLayer, NorthArrow, type PlanOverlay } from "./PlanOverlays";
import UpkeepLayer from "./UpkeepLayer";
import type { SpotKey } from "../maintenance";
import type { MaintenanceTask } from "../types";

const PAD = 500;
type Pt = [number, number];
const centre = (poly: Pt[]) => [poly.reduce((n, p) => n + p[0], 0) / poly.length, poly.reduce((n, p) => n + p[1], 0) / poly.length];
const pts = (poly: Pt[]) => poly.map((p) => p.join(",")).join(" ");
/** Where a room's label sits: its centre, except for the L-shaped rooms. */
const labelAt = (id: string, poly: Pt[]) => (id === "r_living_dining" ? [2880, 4100] : id === "r_master_bedroom" ? [13190, 2000] : centre(poly));

/** Where a room's count sits: its top-right corner, inside the main part of the L-shaped living room. */
const badgeAt = (id: string, poly: Pt[]) => (id === "r_living_dining"
  ? [5755 - 330, 1530 + 330]
  : [Math.max(...poly.map((p) => p[0])) - 330, Math.min(...poly.map((p) => p[1])) + 330]);

/**
 * The flat's floor plan with each room's size. Tap a room to pick it; the picked room is highlighted.
 * `name` overrides a room's label, `badge` puts a count in its top-right corner, `tip` is its hover text.
 * `photo` draws HDB's own plan drawing underneath, with the rooms as see-through boxes on top and no labels of ours.
 * `overlay` lays feng shui and/or sun & wind over the plan, with a north arrow (see usePlanOverlay).
 * `upkeep` highlights where maintenance tasks happen, in one room or all (the overlay's 🧽 switch shows the picked room's).
 * `children` are drawn on top, in the plan's units (mm).
 */
export default function FloorPlan({ selected, onPick, name, badge, tip, sizes = true, overall = true, photo = false, tight = false, overlay, upkeep = overlay?.upkeep, children }: {
  selected?: string; onPick: (id: string) => void;
  name?: (id: string) => string | undefined; badge?: (id: string) => number; tip?: (id: string) => string | undefined;
  sizes?: boolean; overall?: boolean; photo?: boolean; /** Cuts off the drawing's dimension lines, so the flat itself is bigger. */ tight?: boolean; overlay?: PlanOverlay; upkeep?: { tasks: MaintenanceTask[]; small?: boolean; room?: string; only?: SpotKey }; children?: ReactNode;
}) {
  const I = PLAN_IMAGE;
  const fs = !!overlay?.fengShui, clim = !!overlay?.climate, extra = fs || clim;
  // Room around the plan for the north arrow, and for the winds and sun outside the walls.
  const padY = clim ? 2900 : fs ? 1300 : PAD, padX = clim ? padY + 900 : padY;
  const box = extra ? `${-padX} ${-padY} ${PLAN_SIZE.w + padX * 2} ${PLAN_SIZE.h + padY * 2}`
    : photo && !tight ? `${I.x} ${I.y} ${I.w} ${I.h}` : `${-PAD} ${-PAD} ${PLAN_SIZE.w + PAD * 2} ${PLAN_SIZE.h + PAD * 2}`;
  if (extra) { sizes = false; overall = false; }
  return (
    <svg className={`floor-plan${photo ? " photo" : ""}${extra ? " overlaid" : ""}${upkeep ? " lit" : ""}`} viewBox={box} role="img" aria-label="Floor plan">
      {photo && <image href={I.src} x={I.x} y={I.y} width={I.w} height={I.h} preserveAspectRatio="none" />}
      {!photo && PLAN_OTHER.map((o) => {
        const [cx, cy] = centre(o.poly);
        return <g key={o.label} className="plan-other"><polygon points={pts(o.poly)} /><text x={cx} y={cy}>{o.label}</text></g>;
      })}
      {Object.entries(PLAN_ROOMS).map(([id, r]) => {
        const [cx, cy] = labelAt(id, r.poly);
        const on = id === selected;
        const right = Math.max(...r.poly.map((p) => p[0]));
        const hint = tip?.(id);
        // A name too long for a small room falls back to the plan's short label.
        const own = name?.(id);
        const label = own && own.length * 200 < Math.min(r.w, right - Math.min(...r.poly.map((p) => p[0]))) - 150 ? own : r.label;
        return (
          <g key={id} className={`plan-room${on ? " on" : ""}`} onClick={() => onPick(id)} role="button" aria-label={own || r.label} aria-pressed={on}>
            {hint && <title>{hint}</title>}
            <polygon points={pts(r.poly)} />
            {!photo && !fs && <text x={cx} y={sizes ? cy - 120 : cy}>{label}</text>}
            {sizes && !photo && <text className="dim" x={cx} y={cy + 380}>{r.approx ? "≈" : ""}{m(r.w)}×{m(r.d)}</text>}
          </g>
        );
      })}
      {upkeep && <UpkeepLayer {...upkeep} room={upkeep === overlay?.upkeep && !upkeep.only ? selected : upkeep.room} photo={photo} />}
      {fs && <BaguaLayer north={overlay!.north} tell={overlay!.tell} />}
      {clim && <ClimateLayer north={overlay!.north} tell={overlay!.tell} />}
      {extra && <NorthArrow north={overlay!.north} x={-padX + 750} y={-padY + 900} tell={overlay!.tell} />}
      {/* Counts go on top of every room (the L-shaped living room's corner would sit under Bedroom 2), and let taps through. */}
      <g className="plan-badges">
        {Object.entries(PLAN_ROOMS).map(([id, r]) => {
          const n = badge?.(id) || 0;
          if (!n) return null;
          const [x, y] = badgeAt(id, r.poly);
          return <g key={id} className={`plan-badge${id === selected ? " on" : ""}`}><circle cx={x} cy={y} r={240} /><text x={x} y={y + 15}>{n}</text></g>;
        })}
      </g>
      {overall && !photo && (
        <g className="plan-overall">
          <line x1={0} y1={-260} x2={PLAN_SIZE.w} y2={-260} />
          <text x={PLAN_SIZE.w / 2} y={-330}>14.82 m</text>
          <line x1={PLAN_SIZE.w + 260} y1={0} x2={PLAN_SIZE.w + 260} y2={PLAN_SIZE.h} />
          <text x={PLAN_SIZE.w + 330} y={PLAN_SIZE.h / 2} transform={`rotate(90 ${PLAN_SIZE.w + 330} ${PLAN_SIZE.h / 2})`}>9.60 m</text>
        </g>
      )}
      {children}
    </svg>
  );
}
