import { HEATER, HEATER_COLOURS, HEATER_LABEL, heaterColour, heaterPage } from "../heater3d";

/** The gas water heater's colours, in a bar under the 3D view so the heater stays in sight. Tapping one changes it. */
export default function HeaterBar({ now, onPick, onClose }: { now?: string | null; onPick: (id: string) => void; onClose: () => void }) {
  const on = heaterColour(now);
  return (
    <section className="play-bar stone-bar" aria-label="Water heater colours">
      <div className="stone-now">
        <div>
          <b>{HEATER_LABEL}: {on.name.toLowerCase()}</b>
          <span>City Energy calls it {on.shop} · {HEATER.w} × {HEATER.d} × {HEATER.h} mm</span>
        </div>
        <a href={heaterPage(on)} target="_blank" rel="noreferrer">City Energy ↗</a>
        <button className="icon" onClick={onClose} aria-label="Close water heater colours">✕</button>
      </div>
      <div className="stone-row">
        {HEATER_COLOURS.map((c) => (
          <button key={c.id} type="button" className={c === on ? "on" : ""} aria-pressed={c === on} onClick={() => onPick(c.id)}>
            <i style={{ background: c.hex }} /><span>{c.name}</span><small>{c.shop}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
