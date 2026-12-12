import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { save } from "../store";
import type { Todo } from "../types";
import { Empty, Field, Modal } from "../ui";

/* Dates are handled as whole days (UTC midnight) so a day is always 86 400 000 ms. */
export const DAY = 86400000;
export const toDay = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY;
export const fromDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const fmt = (n: number, o: Intl.DateTimeFormatOptions) => new Date(n * DAY).toLocaleDateString("en-SG", { timeZone: "UTC", ...o });
export const short = (d: string) => fmt(toDay(d), { day: "numeric", month: "short" });
export const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
/** "3 Feb" or "3 Feb – 10 Mar". */
export const span = (t: Pick<Todo, "start" | "due">) => t.start && t.due && t.start !== t.due ? `${short(t.start)} – ${short(t.due)}` : t.due ? short(t.due) : t.start ? `from ${short(t.start)}` : "";
const days = (t: Pick<Todo, "start" | "due">) => t.start && t.due ? toDay(t.due) - toDay(t.start) + 1 : 1;

/** The details of a to-do: lines starting "-", "•" or "1." become a list. */
export function Details({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const step = /^([-•*]|\d+[.)])\s+/;
  const out: JSX.Element[] = [];
  let steps: string[] = [];
  const flush = () => { if (steps.length) out.push(<ul key={out.length}>{steps.map((s, i) => <li key={i}>{s}</li>)}</ul>); steps = []; };
  lines.forEach((l) => { if (step.test(l)) steps.push(l.replace(step, "")); else { flush(); out.push(<p key={out.length}>{l}</p>); } });
  flush();
  return <div className="todo-details">{out}</div>;
}

const COLORS = ["#8a5a3b", "#4f7a57", "#5b6fa8", "#b07a2a", "#8b5a8c", "#3f8582", "#a2563f", "#6f7340", "#6a6f8a", "#9a6b5a", "#4d7a8c", "#7c6a3c", "#86506a", "#5e7d5e", "#7a5a9a"];
const ZOOMS = { week: { px: 30, label: "Weeks" }, month: { px: 11, label: "Months" }, all: { px: 4.5, label: "Overview" } } as const;
type Zoom = keyof typeof ZOOMS;
type Drag = { id: string; mode: "move" | "start" | "end"; x0: number; s0: number; e0: number; ranged: boolean; moved: boolean; d: number };

const stored = <T,>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) || "") as T; } catch { return fallback; } };

/** What a bar needs: to-dos, or the steps of an ID's timeline. */
export type Bar = Pick<Todo, "id" | "title" | "group" | "start" | "due" | "notes" | "done" | "assignee">;
const saveTodos = (ts: Bar[]) => ts.forEach((t) => save("todos", t as Todo));

export default function Gantt<T extends Bar>({ todos, groups, hideDone, onEdit, onSave = saveTodos, noun = "to-do", shiftLabel = "Shift dates…" }: {
  todos: T[]; groups: string[]; hideDone: boolean; onEdit: (t: T) => void;
  /** Save changed items (all at once, e.g. after shifting dates). Defaults to saving to-dos. */
  onSave?: (ts: T[]) => void; noun?: string; shiftLabel?: string;
}) {
  const today = toDay(todayStr());
  const [zoom, setZoomState] = useState<Zoom>(() => stored<Zoom>("gantt-zoom", "month") in ZOOMS ? stored<Zoom>("gantt-zoom", "month") : "month");
  const [collapsed, setCollapsedState] = useState<string[]>(() => stored<string[]>("gantt-collapsed", []));
  const [drag, setDrag] = useState<Drag | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [shifting, setShifting] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const px = ZOOMS[zoom].px;
  const setZoom = (z: Zoom) => { setZoomState(z); localStorage.setItem("gantt-zoom", JSON.stringify(z)); };
  const setCollapsed = (c: string[]) => { setCollapsedState(c); localStorage.setItem("gantt-collapsed", JSON.stringify(c)); };

  // While dragging, the bar shows its new dates; they're saved when let go.
  const live = (t: T): T => {
    if (!drag || drag.id !== t.id || !drag.d) return t;
    const { mode, s0, e0, ranged, d } = drag;
    if (mode === "move") return ranged ? { ...t, start: fromDay(s0 + d), due: fromDay(e0 + d) } : t.due ? { ...t, due: fromDay(e0 + d) } : { ...t, start: fromDay(s0 + d) };
    if (mode === "start") return { ...t, start: fromDay(Math.min(s0 + d, e0)) };
    return { ...t, due: fromDay(Math.max(e0 + d, s0)) };
  };
  const dated = todos.filter((t) => (t.due || t.start) && (!hideDone || !t.done)).map(live);
  const undated = todos.filter((t) => !t.due && !t.start && !t.done).length;
  const s = (t: Bar) => toDay(t.start || t.due!);
  const e = (t: Bar) => toDay(t.due || t.start!);

  // Range: from the Monday before the earliest date (or today) to a few weeks after the last.
  const [from, to] = useMemo(() => {
    const all = todos.filter((t) => t.due || t.start);
    const lo = Math.min(today, ...all.map(s)) - 7, hi = Math.max(today, ...all.map(e)) + 28;
    return [lo - ((lo + 3) % 7), hi]; // back to a Monday: day 0 (1 Jan 1970) was a Thursday
  }, [todos, today]);
  const width = (to - from) * px;
  const x = (day: number) => (day - from) * px;

  const sections = groups
    .map((g, i) => ({ g, color: COLORS[i % COLORS.length], items: dated.filter((t) => t.group === g).sort((a, b) => s(a) - s(b) || e(a) - e(b)) }))
    .filter((sec) => sec.items.length)
    .sort((a, b) => s(a.items[0]) - s(b.items[0]));

  const scrollToToday = (smooth = true) => void scroller.current?.scrollTo({ left: Math.max(0, x(today) - 160), behavior: smooth ? "smooth" : "auto" });
  useEffect(() => { scrollToToday(false); }, [zoom]);

  // Month and week labels.
  const months: { day: number; label: string }[] = [];
  for (let m = new Date(from * DAY); m.getTime() / DAY < to; m.setUTCMonth(m.getUTCMonth() + 1, 1)) {
    const day = Math.max(from, m.getTime() / DAY);
    const next = Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1) / DAY;
    if (day === from && (next - day) * px < 90) continue; // too little of the first month to label
    months.push({ day, label: fmt(day, { month: zoom === "all" ? "short" : "long", year: m.getUTCMonth() === 0 || !months.length ? "numeric" : undefined }) });
  }
  const weeks: number[] = [];
  for (let d = from; d < to; d += 7) weeks.push(d);

  const down = (ev: RPointerEvent, t: T, mode: Drag["mode"]) => {
    ev.stopPropagation();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    setDrag({ id: t.id, mode, x0: ev.clientX, s0: s(t), e0: e(t), ranged: !!(t.start && t.due), moved: false, d: 0 });
  };
  const move = (ev: RPointerEvent) => {
    if (!drag) return;
    const dx = ev.clientX - drag.x0;
    const moved = drag.moved || Math.abs(dx) > 4;
    const d = moved ? Math.round(dx / px) : 0;
    if (moved !== drag.moved || d !== drag.d) setDrag({ ...drag, moved, d });
  };
  const up = () => {
    if (!drag) return;
    const t = todos.find((x) => x.id === drag.id);
    if (t && drag.moved && drag.d) {
      const n = live(t);
      onSave([{ ...t, start: n.start, due: n.due }]);
    } else if (t && !drag.moved) setPicked(picked === t.id ? null : t.id);
    setDrag(null);
  };

  const pick = picked ? todos.find((t) => t.id === picked) : undefined;
  const nudge = (t: T, n: number) => onSave([{ ...t, start: t.start ? fromDay(toDay(t.start) + n) : undefined, due: t.due ? fromDay(toDay(t.due) + n) : undefined }]);
  const toggle = (g: string) => setCollapsed(collapsed.includes(g) ? collapsed.filter((x) => x !== g) : [...collapsed, g]);
  const dragging = drag?.moved ? dated.find((t) => t.id === drag.id) : undefined;

  if (!dated.length) return <Empty>No {noun}s have dates yet. Give them a start or due date and they'll show here.</Empty>;

  return (
    <>
      <div className="g-tools">
        <div className="seg" role="group" aria-label="Zoom">
          {(Object.keys(ZOOMS) as Zoom[]).map((z) => <button key={z} className={zoom === z ? "on" : ""} aria-pressed={zoom === z} onClick={() => setZoom(z)}>{ZOOMS[z].label}</button>)}
        </div>
        <button onClick={() => scrollToToday()}>Today</button>
        <button onClick={() => setCollapsed(collapsed.length ? [] : sections.map((x) => x.g))}>{collapsed.length ? "Expand all" : "Collapse all"}</button>
        <span className="grow" />
        <button onClick={() => setShifting(true)}>{shiftLabel}</button>
      </div>
      <p className="muted g-hint">Drag a bar to move it, drag its ends to change the start or due date, tap it for details.</p>

      <div className="gantt card" ref={scroller} style={{ ["--gpx" as string]: `${px}px` }} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)}>
        <div className="g-grid" style={{ width: `calc(var(--gname) + ${width}px)` }}>
          <div className="g-row g-head">
            <div className="g-name g-corner">{dated.length} {noun}s</div>
            <div className="g-track" style={{ width }}>
              {months.map((m) => <span key={m.day} className="g-month" style={{ left: x(m.day) }}>{m.label}</span>)}
              {zoom !== "all" && weeks.map((w) => <span key={w} className="g-week" style={{ left: x(w) }}>{fmt(w, { day: "numeric" })}</span>)}
            </div>
          </div>
          <div className="g-body">
            <i className="g-today" style={{ left: `calc(var(--gname) + ${x(today) + px / 2}px)` }}><b>Today</b></i>
            {months.map((m) => <i key={m.day} className="g-mline" style={{ left: `calc(var(--gname) + ${x(m.day)}px)` }} />)}
            {sections.map(({ g, color, items }) => {
              const closed = collapsed.includes(g);
              const lo = Math.min(...items.map(s)), hi = Math.max(...items.map(e));
              const doneN = items.filter((t) => t.done).length;
              return (
                <div key={g} className="g-section" style={{ ["--gc" as string]: color }}>
                  <div className="g-row g-sec">
                    <button className="g-name" onClick={() => toggle(g)} aria-expanded={!closed}>
                      <span className="g-caret">{closed ? "▸" : "▾"}</span><span className="g-dot" /><b>{g}</b><small>{doneN}/{items.length}</small>
                    </button>
                    <div className="g-track" style={{ width }}>
                      <div className="g-summary" style={{ left: x(lo), width: (hi - lo + 1) * px }} title={`${g}: ${short(fromDay(lo))} – ${short(fromDay(hi))}`} />
                    </div>
                  </div>
                  {!closed && items.map((t) => {
                    const a = s(t), b = e(t), point = days(t) === 1;
                    const late = !t.done && !!t.due && toDay(t.due) < today;
                    const cls = "g-bar" + (point ? " point" : "") + (t.done ? " done" : "") + (late ? " late" : "") + (picked === t.id ? " picked" : "") + (drag?.id === t.id && drag.moved ? " dragging" : "");
                    const w = (b - a + 1) * px;
                    const fits = w > span(t).length * 6.2 + 24; // room for the dates inside the bar
                    return (
                      <div key={t.id} className={"g-row" + (picked === t.id ? " on" : "")}>
                        <div className="g-name">
                          <input type="checkbox" checked={t.done} onChange={(ev) => onSave([{ ...todos.find((x) => x.id === t.id)!, done: ev.target.checked }])} aria-label={`Done: ${t.title}`} />
                          <button className={"g-title" + (t.done ? " done" : "")} onClick={() => setPicked(picked === t.id ? null : t.id)} title={t.title}>{t.title}</button>
                        </div>
                        <div className="g-track" style={{ width }}>
                          <div className={cls} style={point ? { left: x(a) + px / 2 } : { left: x(a), width: w }}
                            onPointerDown={(ev) => down(ev, t, "move")} title={`${t.title} · ${span(t)}`} role="button" aria-label={`${t.title}, ${span(t)}`} tabIndex={0}
                            onKeyDown={(ev) => { if (ev.key === "Enter") setPicked(t.id); if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { ev.preventDefault(); nudge(todos.find((x) => x.id === t.id)!, ev.key === "ArrowRight" ? 1 : -1); } }}>
                            {!point && <>
                              <span className="g-handle l" onPointerDown={(ev) => down(ev, t, "start")} aria-hidden />
                              {fits && <span className="g-in">{t.done ? "✓ " : ""}{span(t)}</span>}
                              <span className="g-handle r" onPointerDown={(ev) => down(ev, t, "end")} aria-hidden />
                            </>}
                          </div>
                          {(point || !fits) && <span className="g-out" style={{ left: x(b + 1) + (point ? 6 : 4) }}>{t.done ? "✓ " : ""}{span(t)}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
        {dragging && <div className="g-dragtip">{dragging.title}: <b>{span(dragging)}</b>{days(dragging) > 1 && <> · {days(dragging)} days</>}</div>}
      </div>
      {undated > 0 && <p className="muted">{undated} open {noun}{undated === 1 ? " has" : "s have"} no date yet, so {undated === 1 ? "it isn't" : "they aren't"} on the chart.</p>}

      {pick && (
        <div className="g-pop card" role="dialog" aria-label={pick.title}>
          <header>
            <label className="check"><input type="checkbox" checked={pick.done} onChange={(ev) => onSave([{ ...pick, done: ev.target.checked }])} /><b>{pick.title}</b></label>
            <button className="ghost" onClick={() => setPicked(null)} aria-label="Close">✕</button>
          </header>
          <small className="muted">{pick.group} · {span(pick) || "No date"}{days(pick) > 1 && ` · ${days(pick)} days`}{pick.assignee && ` · ${pick.assignee}`}</small>
          <div className="g-pop-body">{pick.notes ? <Details text={pick.notes} /> : <p className="muted">No details yet.</p>}</div>
          <footer>
            <button onClick={() => nudge(pick, -7)}>← 1 week</button>
            <button onClick={() => nudge(pick, 7)}>1 week →</button>
            <span className="grow" />
            <button className="primary" onClick={() => { onEdit(pick); setPicked(null); }}>Edit</button>
          </footer>
        </div>
      )}
      {shifting && <ShiftDates todos={todos} onSave={onSave} noun={noun} onClose={() => setShifting(false)} />}
    </>
  );
}

/** Move every open to-do from a date onwards, e.g. when the key collection date changes. */
function ShiftDates<T extends Bar>({ todos, onSave, noun, onClose }: { todos: T[]; onSave: (ts: T[]) => void; noun: string; onClose: () => void }) {
  const keys = todos.find((t) => /collect(ing)? (the )?keys|key collection/i.test(t.title) && t.due);
  const [fromDate, setFromDate] = useState(keys?.due || todayStr());
  const [n, setN] = useState(7);
  const [unit, setUnit] = useState<1 | 7>(1);
  const shift = n * unit;
  const hit = todos.filter((t) => !t.done && (t.start || t.due) && (t.start || t.due)! >= fromDate);
  const apply = () => {
    onSave(hit.map((t) => ({ ...t, start: t.start ? fromDay(toDay(t.start) + shift) : undefined, due: t.due ? fromDay(toDay(t.due) + shift) : undefined })));
    onClose();
  };
  return (
    <Modal title="Shift dates" onClose={onClose} footer={<><span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" disabled={!shift || !hit.length} onClick={apply}>Move {hit.length} {noun}{hit.length === 1 ? "" : "s"}</button></>}>
      <p className="muted">Moves every open {noun} that starts on or after a date, keeping their lengths. Handy when the key collection date changes.</p>
      <Field label={`${noun[0].toUpperCase() + noun.slice(1)}s starting on or after`}><input type="date" value={fromDate} onChange={(ev) => setFromDate(ev.target.value)} /></Field>
      <div className="row">
        <Field label="By" hint="Negative moves them earlier."><input type="number" value={n} onChange={(ev) => setN(Math.round(+ev.target.value || 0))} /></Field>
        <Field label="Unit"><select value={unit} onChange={(ev) => setUnit(+ev.target.value as 1 | 7)}><option value={1}>days</option><option value={7}>weeks</option></select></Field>
      </div>
      {hit.length > 0 && shift !== 0 && <p className="muted">e.g. “{hit[0].title}”: {span(hit[0])} → {span({ start: hit[0].start && fromDay(toDay(hit[0].start) + shift), due: hit[0].due && fromDay(toDay(hit[0].due) + shift) })}</p>}
    </Modal>
  );
}
