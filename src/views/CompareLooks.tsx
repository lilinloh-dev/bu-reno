import { useState, type MutableRefObject, type PointerEvent } from "react";
import type { Pair } from "../compare3d";
import { THEMES, themeOf } from "../theme3d";

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** The line between two looks: drag it, or use the arrow keys. `at` (0 to 1 across) is read by the 3D view as it draws. */
export function CompareLine({ pair, at }: { pair: Pair; at: MutableRefObject<number> }) {
  const [x, setX] = useState(at.current), [left, right] = [themeOf(pair.left), themeOf(pair.right)];
  const move = (to: number) => setX((at.current = clamp(to)));
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget, view = el.parentElement!.getBoundingClientRect();
    if (e.type === "pointerdown") el.setPointerCapture(e.pointerId);
    else if (!el.hasPointerCapture(e.pointerId)) return;
    move((e.clientX - view.left) / view.width);
  };
  return (
    <div className="tour-split look-split" style={{ left: `${x * 100}%` }} onPointerDown={drag} onPointerMove={drag}
      role="slider" aria-label={`Line between ${left.name} and ${right.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x * 100)} aria-valuetext={`${Math.round(x * 100)}% ${left.name}`}
      tabIndex={0} onKeyDown={(e) => { const by = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); move(x + by); } }}>
      <span className="tour-split-knob" aria-hidden>‹ ›</span>
      <span className="look-tag left" aria-hidden>{left.name}</span>
      <span className="look-tag right" aria-hidden>{right.name}</span>
    </div>
  );
}

/** Which look is on which side, in a bar under the view. `onKeep` saves one as the flat's look (not on the share link). */
export function CompareBar({ pair, now, onPair, onKeep, onClose }: { pair: Pair; now?: string | null; onPair: (p: Pair) => void; onKeep?: (id: string) => void; onClose: () => void }) {
  // Picking the look that's on the other side swaps the two.
  const pick = (side: keyof Pair, id: string) => {
    const other = side === "left" ? "right" : "left";
    onPair({ ...pair, [other]: pair[other] === id ? pair[side] : pair[other], [side]: id });
  };
  return (
    <section className="play-bar stone-bar look-bar" aria-label="Compare two looks">
      <div className="stone-now">
        <div><b>Compare looks</b><span>Drag the line. Turn, zoom or walk as usual: both sides move together.</span></div>
        <button className="icon" onClick={onClose} aria-label="Stop comparing">✕</button>
      </div>
      <div className="look-sides">
        {(["left", "right"] as const).map((side) => (
          <div key={side}>
            <label>{side === "left" ? "Left" : "Right"}
              <select value={pair[side]} onChange={(e) => pick(side, e.target.value)}>
                {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}{t.zh ? ` · ${t.zh}` : ""}</option>)}
              </select>
            </label>
            {onKeep && (themeOf(now).id === pair[side] ? <small>✓ Our look now</small> : <button type="button" onClick={() => onKeep(pair[side])}>Use this look</button>)}
          </div>
        ))}
      </div>
    </section>
  );
}
