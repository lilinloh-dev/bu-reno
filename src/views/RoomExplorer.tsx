import { useMemo, useRef, useState, type ReactNode } from "react";
import FloorPlan from "./FloorPlan";
import { PLAN_ROOMS } from "../plan";

/**
 * The floor plan with a tile per room around it, and the picked room's contents underneath, one room at a
 * time with Previous / Next. Used by the mood board (ideas) and the buy list (furniture and appliances).
 */
export type ExplorerRoom = { id: string; name: string; order: number };
type Side = "left" | "right" | "under";

/** Rooms that aren't drawn on the plan sit beside the one they belong to. */
const near = (name: string) => (/shoe/i.test(name) ? "r_entrance" : /study/i.test(name) ? "r_living_dining" : undefined);
const centre = (id: string) => {
  const p = PLAN_ROOMS[id].poly;
  return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length];
};

/**
 * Each room's tile: rooms at the far left of the flat on the left, the far right on the right, those in the
 * middle to whichever side has fewer, top to bottom; rooms off the plan go under it. `order` is the order
 * Previous / Next walks through: Whole home first, then down the left, the right, then the rest.
 */
function layout(rooms: ExplorerRoom[]) {
  const placed = rooms.map((r) => {
    const anchor = PLAN_ROOMS[r.id] ? r.id : near(r.name);
    const [x, y] = anchor ? centre(anchor) : [0, r.order];
    return { room: r, anchor, x, y: y + (anchor && anchor !== r.id ? 1 : 0), side: "under" as Side, whole: /whole/i.test(r.name) };
  });
  const count = { left: 0, right: 0, under: 0 };
  const onPlan = placed.filter((p) => p.anchor);
  for (const p of onPlan.filter((p) => p.x < 5000 || p.x > 10500)) { p.side = p.x < 5000 ? "left" : "right"; count[p.side]++; }
  for (const p of onPlan.filter((p) => p.x >= 5000 && p.x <= 10500).sort((a, b) => a.x - b.x)) { p.side = count.left <= count.right ? "left" : "right"; count[p.side]++; }
  const by = (side: Side) => placed.filter((p) => p.side === side).sort((a, b) => (side === "under" ? Number(b.whole) - Number(a.whole) || a.room.order - b.room.order : a.y - b.y));
  const sides = { left: by("left"), right: by("right"), under: by("under") };
  const order = [...sides.under.filter((p) => p.whole), ...sides.left, ...sides.right, ...sides.under.filter((p) => !p.whole)];
  return { sides, order };
}

/** A room's label on the plan: the plan's own short name, or its last word where even that won't fit (Service yard → Yard). */
function planLabel(id: string) {
  const r = PLAN_ROOMS[id];
  return r.label.length * 170 <= r.w - 200 ? r.label : r.label.split(" ").pop()!.replace(/^./, (c) => c.toUpperCase());
}

export default function RoomExplorer({ rooms, stat, hint, remember, colours = [], children }: {
  /** Only rooms with something to show. */
  rooms: ExplorerRoom[];
  /** Per room: how many things, a line under its name, and a photo for its tile. */
  stat: (id: string) => { count: number; sub: string; cover?: string };
  hint: string;
  /** localStorage key to reopen the last room picked. */
  remember?: string;
  /** Tiles without a photo get one of these colours. */
  colours?: string[];
  /** The picked room's contents. */
  children: (room: ExplorerRoom, summary: string) => ReactNode;
}) {
  const { sides, order } = useMemo(() => layout(rooms), [rooms]);
  const [picked, setPicked] = useState<string | undefined>(() => (remember ? localStorage.getItem(remember) || undefined : undefined));
  const [drawing, setDrawing] = useState(true);
  const view = useRef<HTMLElement>(null);
  const current = order.find((p) => p.room.id === picked) || order[0];

  const pick = (id: string) => {
    setPicked(id);
    if (remember) localStorage.setItem(remember, id);
    requestAnimationFrame(() => {
      const top = view.current?.getBoundingClientRect().top ?? 0;
      if (top > window.innerHeight * 0.75 || top < 0) view.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  /** Tapping the plan opens that room, or the off-plan room drawn beside it. */
  const pickOnPlan = (id: string) => { const p = order.find((x) => x.room.id === id) || order.find((x) => x.anchor === id); if (p) pick(p.room.id); };

  if (!current) return null;
  const tile = (p: (typeof order)[number]) => {
    const s = stat(p.room.id);
    const on = p.room.id === current.room.id;
    return (
      <button key={p.room.id} type="button" className={`mb-tile${on ? " on" : ""}`} aria-pressed={on} onClick={() => pick(p.room.id)}>
        {s.cover ? <img src={s.cover} alt="" loading="lazy" /> : <span className="mb-tile-blank" style={{ background: colours[order.indexOf(p) % Math.max(1, colours.length)] }} />}
        <span className="mb-tile-text"><b>{p.room.name}</b><small>{s.sub}</small></span>
      </button>
    );
  };
  const at = order.indexOf(current);
  const step = (d: number) => pick(order[(at + d + order.length) % order.length].room.id);

  return (
    <>
      <div className="mb-explore">
        <div className="mb-tiles mb-left">{sides.left.map(tile)}</div>
        <figure className="mb-plan">
          <FloorPlan
            selected={current.anchor}
            onPick={pickOnPlan}
            photo={!drawing}
            sizes={false}
            overall={false}
            name={planLabel}
            badge={(id) => order.filter((p) => p.anchor === id).reduce((n, p) => n + stat(p.room.id).count, 0)}
          />
          <figcaption>
            <span className="muted">{hint}</span>
            <span className="seg">
              <button className={drawing ? "on" : ""} onClick={() => setDrawing(true)}>Simple</button>
              <button className={drawing ? "" : "on"} onClick={() => setDrawing(false)}>HDB plan</button>
            </span>
          </figcaption>
        </figure>
        <div className="mb-tiles mb-right">{sides.right.map(tile)}</div>
        {sides.under.length > 0 && <div className="mb-tiles mb-under">{sides.under.map(tile)}</div>}
      </div>

      <section ref={view} className="mb-roomview" aria-live="polite">
        <div className="mb-roomhead">
          <button type="button" className="mb-step" onClick={() => step(-1)} aria-label="Previous room">‹</button>
          <div className="grow">
            <h2>{current.room.name}</h2>
            <p className="muted">{at + 1} of {order.length} rooms · {stat(current.room.id).sub}</p>
          </div>
          <button type="button" className="mb-step" onClick={() => step(1)} aria-label="Next room">›</button>
        </div>
        <div key={current.room.id}>{children(current.room, stat(current.room.id).sub)}</div>
        {order.length > 1 && (
          <div className="mb-roomfoot">
            <button type="button" onClick={() => step(-1)}>‹ {order[(at - 1 + order.length) % order.length].room.name}</button>
            <button type="button" onClick={() => step(1)}>{order[(at + 1) % order.length].room.name} ›</button>
          </div>
        )}
      </section>
    </>
  );
}
