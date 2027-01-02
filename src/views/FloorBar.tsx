import { FLOORS, floorOf } from "../floors";

/** Vinyl floor colours, in a bar under the 3D view so the floor stays in sight. Tapping one lays it in every vinyl room. */
export default function FloorBar({ now, onPick, onClose }: { now?: string | null; onPick: (id: string) => void; onClose: () => void }) {
  const on = floorOf(now);
  return (
    <section className="play-bar stone-bar" aria-label="Vinyl floor colours">
      <div className="stone-now">
        <div>
          <b>Vinyl floor: {on.name}</b>
          <span>{on.about} · living, dining, corridor and bedrooms</span>
        </div>
        <button className="icon" onClick={onClose} aria-label="Close vinyl floor colours">✕</button>
      </div>
      <div className="stone-row">
        {FLOORS.map((f) => (
          <button key={f.id} type="button" className={f === on ? "on" : ""} aria-pressed={f === on} onClick={() => onPick(f.id)}>
            <i style={{ background: f.hex }} /><span>{f.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
