import { COUNTER, PRICED, type CounterKind, type Machine } from "../counter3d";
import { footprint, isConfirmed, type Piece } from "../furniture3d";
import type { Product } from "../types";

const cm = (mm: number) => `${Math.round(mm / 10)} cm`;

/** The coffee machines or water dispensers to choose from, and where the one chosen stands, in a bar under the 3D view. It can also be dragged along the counter. */
export default function CounterBar({ kind, on, product, piece, others, onPick, onMove, onTurn, onReset, onClose }: {
  kind: CounterKind; /** The one chosen. */ on: Machine; /** Its item on the Buy list. */ product?: Product; /** The machine as it stands (or is being dragged). */ piece: Piece; others: Piece[];
  onPick: (id: string) => void; /** Along the counter, to this spot on the plan (mm). */ onMove: (y: number) => void; onTurn: () => void; onReset: () => void; onClose: () => void;
}) {
  const decided = (m: Machine) => !!product && isConfirmed(product) && `${product.name} ${product.brand ?? ""} ${product.model ?? ""}`.toLowerCase().includes(m.name.toLowerCase()), f = footprint(piece), start = piece.start;
  // Anything else standing on the counter that it's pushed into.
  const hit = others.find((p) => {
    const g = footprint(p);
    return p.key !== piece.key && p.h > COUNTER.top + 20 && Math.abs(p.h - COUNTER.top) < 600 && (p.cat === "Appliances" || !!p.product) && Math.abs(p.x - piece.x) < (f.w + g.w) / 2 && Math.abs(p.y - piece.y) < (f.d + g.d) / 2;
  });
  const left = piece.y - f.d / 2 - COUNTER.y0, right = COUNTER.y1 - (piece.y + f.d / 2);
  const moved = start && (piece.x !== start.x || piece.y !== start.y || piece.rot !== start.rot);
  return (
    <section className="play-bar stone-bar" aria-label={kind.label}>
      <div className="stone-now">
        <div>
          <b>{on.name} ({on.colour}){decided(on) ? " ✓ decided" : ""}</b>
          <span>{on.w / 10} × {on.d / 10} × {on.h / 10} cm · {on.about}</span>
        </div>
        <a href={on.page} target="_blank" rel="noreferrer">{on.shop} ↗</a>
        <button className="icon" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="coffee-row">
        <div className="coffee-pick" role="group" aria-label="Which one">
          {kind.list.map((m) => (
            <button key={m.id} type="button" className={m === on ? "on" : ""} aria-pressed={m === on} onClick={() => onPick(m.id)} title={`Price at ${m.shop}, ${PRICED}`}>
              <i style={{ background: m.hex }} /><span>{m.name}{decided(m) ? " ✓" : ""}</span><small>{m.price}</small>
            </button>
          ))}
        </div>
        <div className="coffee-move" role="group" aria-label="Move it">
          <button type="button" onClick={() => onMove(piece.y - 50)} disabled={left < 10} aria-label="Move left 5 cm">◀</button>
          <button type="button" onClick={() => onMove(piece.y + 50)} disabled={right < 10} aria-label="Move right 5 cm">▶</button>
          <button type="button" onClick={onTurn}>⟳ Turn</button>
          {moved && <button type="button" onClick={onReset}>↺ Reset</button>}
        </div>
      </div>
      <p className={`coffee-where${hit ? " bad" : ""}`} role="status">{hit ? `⚠ Bumps into the ${hit.label.replace(/:.*/, "").toLowerCase()}` : `Drag it along the counter · ${cm(left)} from the left end, ${cm(right)} from the right`}</p>
    </section>
  );
}
