import type { ReactNode } from "react";
import { COLOURS } from "../routine3d";
import { choreAt, type Chore } from "../howto";
import { everyLabel, EVERY } from "../maintenance";
import type { Every, MaintenanceTask } from "../types";

export type Round = "due" | Every | "one";

/** Maintenance acted out: pick a task or a round, and who does it. */
export default function ChorePanel({ tasks, due, round, list, at, chore, min, who, names, playing, fast, done, watchFrom, onRound, onTask, onWho, onPlay, onStep, onFast, onDone }: {
  /** All that can be shown. */ tasks: MaintenanceTask[]; due: number; round: Round; /** The round, in order, and which of them it's at. */ list: MaintenanceTask[]; at: number; chore: Chore | null; min: number; who: number; names: string[];
  playing: boolean; fast: boolean; /** Ticked off today. */ done: (t: MaintenanceTask) => boolean; watchFrom: ReactNode;
  onRound: (r: Round) => void; onTask: (id: string) => void; onWho: (who: number) => void; onPlay: () => void; onStep: (min: number) => void; onFast: (on: boolean) => void; onDone: (t: MaintenanceTask) => void;
}) {
  const areas = [...new Set(tasks.map((t) => t.area))], now = chore && choreAt(chore, min), task = list[at];
  return (
    <div className="arr routine chores">
      <div className="play-pov" role="group" aria-label="Who does it">
        <span>Done by</span>
        {names.map((n, i) => <button key={i} className={who === i ? "on" : ""} aria-pressed={who === i} onClick={() => onWho(i)}><i style={{ background: COLOURS[i] }} />{n}</button>)}
      </div>
      <label className="chore-pick">Show me how to
        <select value={task?.id ?? ""} onChange={(e) => onTask(e.target.value)}>
          {!task && <option value="">Pick a task</option>}
          {areas.map((a) => <optgroup key={a} label={a}>{tasks.filter((t) => t.area === a).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</optgroup>)}
        </select>
      </label>
      <div className="play-pov" role="group" aria-label="Or a whole round">
        <span>Or a round</span>
        {due > 0 && <button className={round === "due" ? "on" : ""} onClick={() => onRound("due")}>Due ({due})</button>}
        {EVERY.filter((e) => tasks.some((t) => t.every === e.key)).map((e) => <button key={e.key} className={round === e.key ? "on" : ""} onClick={() => onRound(e.key)}>{everyLabel(e.key)}</button>)}
      </div>
      {task && !chore && <p>Can't show this one: its place is hidden in 👁 Layers.</p>}
      {chore && now && <>
        <h4>{list.length > 1 && <small>{at + 1} of {list.length}&nbsp;·&nbsp;</small>}{task.title}</h4>
        <ol className="chore-steps">{chore.people[chore.who].stops.slice(1).map((s, i) => <li key={i} className={now.i === i + 1 ? "on" : ""}><button onClick={() => onStep(s.settled)}><b>{i + 1}</b><span>{s.job!.say}</span></button></li>)}</ol>
        <div className="arr-actions">
          <button className="on" onClick={onPlay}>{playing ? "⏸ Pause" : "▶ Show me"}</button>
          <button className={fast ? "on" : ""} aria-pressed={fast} onClick={() => onFast(!fast)}>2× speed</button>
          <button onClick={() => onDone(task)} aria-pressed={done(task)}>{done(task) ? "✓ Done today" : "Mark done"}</button>
        </div>
      </>}
      {watchFrom}
      <p className="tour-plan-note">General steps. Where your appliance's manual says otherwise, follow that.</p>
    </div>
  );
}

/** Over the play bar: the step being shown, and the way to the next. */
export function ChoreNow({ chore, min, at, of, onStep, onTask, watchFrom }: { chore: Chore; min: number; at: number; of: number; onStep: (min: number) => void; onTask: (by: number) => void; watchFrom: ReactNode }) {
  const now = choreAt(chore, min), go = (by: number) => {
    const to = now.i + by;
    if (to < 1) return at > 0 ? onTask(-1) : onStep(now.stops[1].settled);
    if (to > now.of) return onTask(1);
    onStep(now.stops[to].settled);
  };
  return (
    <div className="chore-now">
      <button onClick={() => go(-1)} disabled={now.i === 1 && at === 0} aria-label="Step before">‹</button>
      <div aria-live="polite">
        <small>{of > 1 && `${at + 1}/${of} · `}{chore.task.title} · step {now.i} of {now.of}{now.walking && " · walking there"}</small>
        <b>{now.say}</b>
      </div>
      <button onClick={() => go(1)} disabled={now.i === now.of && at === of - 1} aria-label="Next step">›</button>
      {watchFrom}
    </div>
  );
}
