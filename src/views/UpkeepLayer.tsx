import { useId } from "react";
import { isBig, planY, shapesOf, SPOT_KEYS, spotsOf, type SpotKey } from "../maintenance";
import type { MaintenanceTask } from "../types";

/** Where the given tasks happen, in light colours on the floor plan: one for maintenance, one for prevention. */
export default function UpkeepLayer({ tasks, small, room, only, photo }: { tasks: MaintenanceTask[]; /** Leave out big places like floors, for when many tasks show at once. */ small?: boolean; /** Only this room's places. */ room?: string; /** Only this kind of place. */ only?: SpotKey; photo: boolean }) {
  const uid = useId().replace(/:/g, "");
  const Y = (y: number) => planY(y, photo);
  const pts = (p: [number, number][]) => p.map(([x, y]) => `${x},${Y(y)}`).join(" ");
  const kindOf = (k: SpotKey) => { const on = tasks.filter((t) => spotsOf(t).includes(k)); return on.length ? (on.some((t) => t.kind === "maintenance") ? "maintenance" : "prevention") : null; };
  return (
    <g className="upkeep">
      {SPOT_KEYS.map((k) => {
        const kind = (only ? only === k : !small || !isBig(k)) && kindOf(k);
        if (!kind) return null;
        return (
          <g key={k} className={`up-${kind}`}>
            {shapesOf(k).filter((s) => !room || s.room === room).map((s, i) => {
              if ("area" in s) return <polygon key={i} className={k === "tileFloor" || k === "vinylFloor" ? "up-floor" : "up-area"} points={pts(s.area)} />;
              if ("line" in s) return <polyline key={i} className="up-line" points={pts(s.line)} />;
              if ("dot" in s) return <circle key={i} className="up-dot" cx={s.dot[0]} cy={Y(s.dot[1])} r={s.r ?? 95} />;
              const id = `${uid}-${k}-${i}`, [x, y] = s.tiles[0], [w, h] = s.size;
              return (
                <g key={i}>
                  <pattern id={id} patternUnits="userSpaceOnUse" x={x} y={Y(y)} width={w} height={h}><path className="up-joint" d={`M0 0H${w}M0 0V${h}`} /></pattern>
                  <polygon points={pts(s.tiles)} fill={`url(#${id})`} />
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

export function UpkeepKey() {
  return <span className="up-key"><i className="maintenance" />Maintenance<i className="prevention" />Prevention</span>;
}
