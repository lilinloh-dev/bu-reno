import type { ReactNode } from "react";
import { clock } from "../sun3d";

/** What's playing in the 3D view, in a slim bar once its panel is tucked away: the time, pause, and the way back to the panel. */
export default function PlayBar({ name, time, min, from, to, step, playing, onPlay, onScrub, onPanel, onStop, children }: {
  name: string; /** In place of the time of day. */ time?: string; min: number; from: number; to: number; step: number; playing: boolean;
  onPlay: () => void; onScrub: (min: number) => void; onPanel: () => void; onStop: () => void; children?: ReactNode;
}) {
  return (
    <section className="play-bar" aria-label={name}>
      {children}
      <div className="play-row">
        <button onClick={onPlay} aria-label={playing ? "Pause" : "Play"}>{playing ? "⏸" : "▶"}</button>
        <b>{time ?? clock(Math.floor(min))}</b>
        <input type="range" aria-label="Time" min={from} max={to} step={step} value={min} onChange={(e) => onScrub(+e.target.value)} />
        <button onClick={onPanel} aria-label="Show the panel">☰</button>
        <button onClick={onStop} aria-label={`Stop: ${name}`}>✕</button>
      </div>
    </section>
  );
}
