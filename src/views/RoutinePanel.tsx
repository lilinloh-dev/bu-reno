import { ACTIVITIES, COLOURS, type Plan } from "../routine3d";
import { FIGURES } from "../person3d";
import { clock } from "../sun3d";
import type { ReactNode } from "react";
import type { Routine, RoutineStep } from "../types";

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** The morning routine: play it, and set who does what when. Changes are saved for both of you. */
export default function RoutinePanel({ watchFrom, routine, isExample, plan, min, playing, fast, daylight, onPlay, onScrub, onFast, onDaylight, onChange }: {
  /** The choice of whose eyes to see it through. */ watchFrom: ReactNode; routine: Routine; isExample: boolean; plan: Plan; min: number; playing: boolean; fast: boolean; daylight: boolean;
  onPlay: () => void; onScrub: (min: number) => void; onFast: (on: boolean) => void; onDaylight: (on: boolean) => void; onChange: (r: Routine | null) => void;
}) {
  const edit = (who: number, patch: Partial<Routine["people"][number]>) => onChange({ people: routine.people.map((p, i) => (i === who ? { ...p, ...patch } : p)) });
  const editStep = (who: number, n: number, patch: Partial<RoutineStep> | null) => edit(who, { steps: routine.people[who].steps.flatMap((s, i) => (i !== n ? [s] : patch ? [{ ...s, ...patch }] : [])) });
  return (
    <div className="arr routine">
      {isExample && <p>This is an <b>example</b> morning. Change the times and steps to yours; it saves for both of you.</p>}
      <label>Time <b>{clock(Math.floor(min))}</b><input type="range" min={plan.from} max={plan.to} step={0.25} value={min} onChange={(e) => onScrub(+e.target.value)} /></label>
      {watchFrom}
      <div className="arr-actions">
        <button className="on" onClick={onPlay}>{playing ? "⏸ Pause" : "▶ Play the morning"}</button>
        <button className={fast ? "on" : ""} aria-pressed={fast} onClick={() => onFast(!fast)}>2× speed</button>
      </div>
      <label className="routine-check"><input type="checkbox" checked={daylight} onChange={(e) => onDaylight(e.target.checked)} /> Real daylight for the time (dark before sunrise)</label>
      {plan.clashes.map((c) => <p key={c} className="routine-clash">⚠️ {c}</p>)}
      {routine.people.map((p, who) => (
        <section key={who}>
          <h4><i style={{ background: COLOURS[who] }} /><input aria-label={`Name of person ${who + 1}`} key={p.name} defaultValue={p.name} maxLength={20} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== p.name) edit(who, { name }); }} /></h4>
          <label className="routine-look">Looks like <select value={p.look} onChange={(e) => edit(who, { look: e.target.value as "shirt" | "dress" })}>{(["shirt", "dress"] as const).map((l) => <option key={l} value={l}>{FIGURES[l].label}</option>)}</select></label>
          <ol>
            {p.steps.map((s, n) => (
              <li key={`${n}/${s.at}/${s.act}`}>
                <input type="time" aria-label="Time" defaultValue={hhmm(s.at)} onBlur={(e) => { const [h, m] = e.target.value.split(":").map(Number), at = h * 60 + m; if (Number.isFinite(at) && at !== s.at) editStep(who, n, { at }); }} />
                <select aria-label="What" value={s.act} onChange={(e) => editStep(who, n, { act: e.target.value })}>
                  {ACTIVITIES.map((a) => <option key={a.id} value={a.id}>{a.icon} {a.label}</option>)}
                </select>
                <button className="icon" aria-label={`Remove ${hhmm(s.at)}`} onClick={() => editStep(who, n, null)}>✕</button>
              </li>
            ))}
          </ol>
          <button onClick={() => { const last = p.steps.at(-1); edit(who, { steps: [...p.steps, { at: Math.min(1439, (last?.at ?? 415) + 5), act: "settee" }] }); }}>+ Add a step</button>
        </section>
      ))}
      {!isExample && <button className="link" onClick={() => onChange(null)}>Back to the example</button>}
      <p className="tour-plan-note">They walk round the furniture as it stands now. A step whose furniture is hidden in 👁 Layers is skipped. Their heights are a guess.</p>
    </div>
  );
}
