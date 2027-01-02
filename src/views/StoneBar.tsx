import { useEffect, useRef, useState } from "react";
import { PLAIN, STONES, STONE_TONES, stoneName, stoneOf, type StoneTone } from "../stones";

/** Sintered stone colours for the kitchen top and the wall behind it, in a bar under the 3D view so the kitchen stays in sight. Tapping one puts it on. */
export default function StoneBar({ now, onPick, onClose }: { now?: string | null; onPick: (id: string) => void; onClose: () => void }) {
  const [tone, setTone] = useState<StoneTone | null>(null);
  const on = stoneOf(now), list = STONES.filter((s) => !tone || s.tone === tone);
  const row = useRef<HTMLDivElement>(null);
  // Starts at the one that's on.
  useEffect(() => { row.current?.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest" }); }, []);
  return (
    <section className="play-bar stone-bar" aria-label="Kitchen top colours">
      <div className="stone-now">
        <div>
          <b>{on ? stoneName(on) : "Kitchen top: plain white"}</b>
          <span>{on ? [on.look, `${on.finish} finish`, on.price].filter(Boolean).join(" · ") : "Tap a stone to try it on"}</span>
        </div>
        <div className="lib-chips" role="group" aria-label="Colour">
          {[null, ...STONE_TONES].map((t) => <button key={t ?? "All"} type="button" className={`chip${tone === t ? " on" : ""}`} aria-pressed={tone === t} onClick={() => setTone(t)}>{t ?? "All"}</button>)}
        </div>
        {on && <a href={on.page} target="_blank" rel="noreferrer">{on.supplier} ↗</a>}
        <button className="icon" onClick={onClose} aria-label="Close kitchen top colours">✕</button>
      </div>
      <div className="stone-row" ref={row}>
        {!tone && <button type="button" className={on ? "" : "on"} aria-pressed={!on} onClick={() => onPick(PLAIN)}><i style={{ background: "#f2efea" }} /><span>Plain white</span></button>}
        {list.map((s) => (
          <button key={s.id} type="button" className={on?.id === s.id ? "on" : ""} aria-pressed={on?.id === s.id} title={`${stoneName(s)}, ${s.supplier}`} onClick={() => onPick(s.id)}>
            <i style={{ background: s.hex }}>{s.slab && <img src={s.slab.small} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true; }} />}</i>
            <span>{s.name.replace(/^\d+ /, "")}</span><small>{s.brand}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
