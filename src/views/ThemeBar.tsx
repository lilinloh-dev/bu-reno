import { THEMES, themeOf } from "../theme3d";

/** The 3D view's looks, in a bar under it so the rooms stay in sight. Tapping one changes the whole flat. */
export default function ThemeBar({ now, onPick, onCompare, onClose }: { now?: string | null; onPick: (id: string) => void; onCompare: () => void; onClose: () => void }) {
  const on = themeOf(now);
  return (
    <section className="play-bar stone-bar" aria-label="Look of the flat">
      <div className="stone-now">
        <div>
          <b>{on.name}{on.zh && <> · <span lang="zh" style={{ display: "inline", font: "inherit", opacity: 1 }}>{on.zh}</span></>}</b>
          <span>{on.about}</span>
        </div>
        <button type="button" className="chip" onClick={onCompare}>Compare side by side</button>
        <button className="icon" onClick={onClose} aria-label="Close looks">✕</button>
      </div>
      <div className="stone-row">
        {THEMES.map((t) => (
          <button key={t.id} type="button" className={t === on ? "on" : ""} aria-pressed={t === on} onClick={() => onPick(t.id)}>
            <i style={{ background: `linear-gradient(90deg, ${t.swatch.map((c, i) => `${c} ${i * 25}% ${(i + 1) * 25}%`).join(", ")})` }} /><span>{t.name}</span>{t.zh && <small lang="zh">{t.zh}</small>}
          </button>
        ))}
      </div>
    </section>
  );
}
