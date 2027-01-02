import { FLOWERS, ROM_GROUPS, ROWS, seatsFor, WIDTHS, type RomBase, type romDay, type RomSetup, type RomSpot } from "../rom3d";
import { m } from "../plan";

const BASES: [RomBase, string][] = [["none", "Hidden"], ["fixed", "Built-ins only"], ["all", "All of it"]];
const ABOUT: Record<RomBase, string> = {
  none: "The bare flat: only walls, windows and doors.",
  fixed: "Carpentry, kitchen, curtains, lights and aircon stay. Loose furniture is out of the way.",
  all: "Everything as we'll live with it, so the two overlap.",
};

/** The ROM layer's panel: our layout and the ROM's setup switched on and off apart, each kind of decoration too, and where to see it from. */
export default function RomPanel({ setup: s, onSetup, day, off, onOff, onStand, onWhole, onArrange, canArrange, onDxf }: {
  setup: RomSetup; onSetup: (s: RomSetup) => void; day: ReturnType<typeof romDay> | null; off: Set<string>; onOff: (off: Set<string>) => void;
  onStand: (at: RomSpot) => void; onWhole: () => void; onArrange: () => void; canArrange: boolean; onDxf: () => void;
}) {
  const rom = day?.rom ?? [], seats = rom.filter((p) => p.rom === "Seats" && !off.has(p.key)).length;
  const away = [...new Set((day?.away ?? []).filter((p) => !off.has(p.key)).map((p) => p.label.replace(/[·(:].*$/, "").replace(/\s\d+$/, "").trim()))];
  const show = (group: string, on: boolean) => {
    const next = new Set(off);
    for (const p of rom) if (p.rom === group) { if (on) next.delete(p.key); else next.add(p.key); }
    onOff(next);
  };
  return (
    <div className="arr layers rom">
      <label className="ruler-snap"><input type="checkbox" checked={s.on} onChange={(e) => onSetup({ ...s, on: e.target.checked })} /> <b>Show the ROM setup</b></label>
      {s.on ? <>
        <h4>Our current layout</h4>
        <div className="seg" role="group" aria-label="Our current layout">
          {BASES.map(([id, name]) => <button key={id} className={s.base === id ? "on" : ""} aria-pressed={s.base === id} onClick={() => onSetup({ ...s, base: id })}>{name}</button>)}
        </div>
        <p className="muted">{ABOUT[s.base]}</p>

        <h4>See it from</h4>
        <div className="arr-actions">
          <button onClick={onWhole}>Above</button>
          <button onClick={() => onStand("door")}>Front door</button>
          <button onClick={() => onStand("aisle")}>Down the aisle</button>
          <button onClick={() => onStand("front")}>Our view of guests</button>
        </div>

        <h4>Guest seats</h4>
        <div className="seg" role="group" aria-label="Guest seats">
          {ROWS.map((r) => <button key={r} className={s.rows === r ? "on" : ""} aria-pressed={s.rows === r} onClick={() => onSetup({ ...s, rows: r })}>{seatsFor(r)}</button>)}
        </div>
        <p className="muted">{seats} showing, witnesses included. Aisle {m(WIDTHS.aisle)} m; way in from the door {m(WIDTHS.wayIn)} m.</p>

        <h4>Flowers</h4>
        <div className="seg" role="group" aria-label="Flower colours">
          {FLOWERS.map((f) => <button key={f.id} className={s.flowers === f.id ? "on" : ""} aria-pressed={s.flowers === f.id} onClick={() => onSetup({ ...s, flowers: f.id })}>{f.name}</button>)}
        </div>

        <h4>Show</h4>
        <ul className="rom-groups">
          {ROM_GROUPS.map((g) => {
            const items = rom.filter((p) => p.rom === g), on = items.filter((p) => !off.has(p.key)).length;
            return items.length ? (
              <li key={g}><label><input type="checkbox" checked={on === items.length} ref={(el) => { if (el) el.indeterminate = on > 0 && on < items.length; }} onChange={() => show(g, on < items.length)} /> {g}</label></li>
            ) : null;
          })}
        </ul>
        <div className="arr-actions">
          {canArrange && <button onClick={onArrange}>✋ Move things</button>}
          <button onClick={onDxf}>⬇ CAD file (.dxf)</button>
        </div>
        {s.base !== "all" && away.length > 0 && <p className="muted">{s.base === "fixed" ? `To store for the day: ${away.join(", ").toLowerCase()}.` : `${away.length} kinds of things from our layout are hidden.`}</p>}
        <p className="muted">A first idea, with typical sizes. Moves are saved for both of you; the switches are for this device.</p>
      </> : <p className="muted">Off: this is our normal layout.</p>}
    </div>
  );
}
