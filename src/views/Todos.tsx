import { useMemo, useState } from "react";
import { remove, save, uid, useApp } from "../store";
import type { Todo } from "../types";
import { confirmDelete, Empty, Field, Modal } from "../ui";

const DAY = 86400000;
const toTime = (d: string) => new Date(d + "T00:00:00").getTime();
const short = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-SG", { day: "numeric", month: "short" });
const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
/** "3 Feb" or "3 Feb – 10 Mar". */
const span = (t: Todo) => t.start && t.due && t.start !== t.due ? `${short(t.start)} – ${short(t.due)}` : t.due ? short(t.due) : t.start ? `from ${short(t.start)}` : "";

function TodoForm({ todo, groups, onClose }: { todo: Todo; groups: string[]; onClose: () => void }) {
  const [d, setD] = useState(todo);
  const up = (p: Partial<Todo>) => setD((x) => ({ ...x, ...p }));
  return (
    <Modal title="Edit to-do" onClose={onClose} footer={
      <>
        <button className="danger ghost" onClick={() => { if (confirmDelete("this to-do")) { remove("todos", d.id); onClose(); } }}>Delete</button>
        <span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button>
        <button className="primary" onClick={() => { save("todos", { ...d, group: d.group.trim() || "General", start: d.start || undefined, due: d.due || undefined }); onClose(); }}>Save</button>
      </>
    }>
      <Field label="To-do" hint="Keep it short; the detail goes below."><input value={d.title} onChange={(e) => up({ title: e.target.value })} /></Field>
      <div className="row">
        <Field label="Section"><input list="todo-groups" value={d.group} onChange={(e) => up({ group: e.target.value })} /><datalist id="todo-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist></Field>
        <Field label="Who"><input value={d.assignee || ""} onChange={(e) => up({ assignee: e.target.value })} placeholder="Name" /></Field>
      </div>
      <div className="row">
        <Field label="Start" hint="Optional: for things that take a while."><input type="date" value={d.start || ""} onChange={(e) => up({ start: e.target.value })} /></Field>
        <Field label="Due"><input type="date" value={d.due || ""} onChange={(e) => up({ due: e.target.value })} /></Field>
      </div>
      <Field label="Details" hint="Steps, tips and why. One step per line."><textarea rows={6} value={d.notes || ""} onChange={(e) => up({ notes: e.target.value })} /></Field>
    </Modal>
  );
}

/** The details under a to-do's +: lines starting "-", "•" or "1." become a list. */
function Details({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const isStep = (l: string) => /^([-•*]|\d+[.)])\s+/.test(l);
  const out: JSX.Element[] = [];
  let steps: string[] = [];
  const flush = () => { if (steps.length) out.push(<ul key={out.length}>{steps.map((s, i) => <li key={i}>{s}</li>)}</ul>); steps = []; };
  lines.forEach((l) => { if (isStep(l)) steps.push(l.replace(/^([-•*]|\d+[.)])\s+/, "")); else { flush(); out.push(<p key={out.length}>{l}</p>); } });
  flush();
  return <div className="todo-details">{out}</div>;
}

function TodoRow({ t, today, onEdit }: { t: Todo; today: string; onEdit: () => void }) {
  const [open, setOpen] = useState(false);
  const when = span(t);
  const late = !t.done && !!t.due && t.due < today;
  return (
    <li className={t.done ? "done" : ""}>
      <input type="checkbox" checked={t.done} onChange={(e) => save("todos", { ...t, done: e.target.checked })} aria-label={t.title} />
      <div className="todo-text">
        <div className="todo-line">
          <span className="todo-title">{t.title}</span>
          {when && <b className={"todo-when" + (late ? " overdue" : "")}>{when}</b>}
          <button className={"todo-more" + (open ? " on" : "")} aria-expanded={open} aria-label={open ? "Hide details" : "Show details"} onClick={() => setOpen(!open)}>{open ? "−" : "+"}</button>
        </div>
        {open && <div className="todo-open">
          {t.notes ? <Details text={t.notes} /> : <p className="muted">No details yet.</p>}
          <small>{t.assignee && <span>Who: {t.assignee}</span>}{when && <span>When: {when}</span>}<button className="link" onClick={onEdit}>Edit</button></small>
        </div>}
      </div>
    </li>
  );
}

/** Each section as a row of bars from start to due, by week, with a line for today. */
function Timeline({ todos, groups, today, hideDone, onEdit }: { todos: Todo[]; groups: string[]; today: string; hideDone: boolean; onEdit: (t: Todo) => void }) {
  const dated = todos.filter((t) => (t.due || t.start) && (!hideDone || !t.done));
  const undated = todos.filter((t) => !t.due && !t.start && !t.done).length;
  if (!dated.length) return <Empty>No to-dos have dates yet. Give them a start or due date and they'll show here.</Empty>;
  const startOf = (t: Todo) => toTime(t.start || t.due!);
  const endOf = (t: Todo) => toTime(t.due || t.start!);
  const lo0 = Math.min(...dated.map(startOf), toTime(today));
  const hi0 = Math.max(...dated.map(endOf), toTime(today));
  const lo = new Date(lo0); lo.setDate(1);
  const hi = new Date(hi0); hi.setMonth(hi.getMonth() + 1, 1);
  const from = lo.getTime(), total = hi.getTime() - from;
  const pct = (ms: number) => `${((ms - from) / total) * 100}%`;
  const months: { label: string; at: number }[] = [];
  for (const m = new Date(lo); m < hi; m.setMonth(m.getMonth() + 1)) months.push({ label: m.toLocaleDateString("en-SG", { month: "short", year: m.getMonth() === 0 || !months.length ? "numeric" : undefined }), at: m.getTime() });
  const width = Math.max(720, months.length * 140);
  const sections = groups
    .map((g) => ({ g, items: dated.filter((t) => t.group === g).sort((a, b) => startOf(a) - startOf(b) || endOf(a) - endOf(b)) }))
    .filter((s) => s.items.length)
    .sort((a, b) => startOf(a.items[0]) - startOf(b.items[0]));
  return (
    <>
      <div className="card tl-wrap">
        <div className="tl" style={{ minWidth: width }}>
          <div className="tl-head">
            {months.map((m) => <span key={m.at} style={{ left: pct(m.at) }}>{m.label}</span>)}
          </div>
          <div className="tl-body">
            {months.map((m) => <i key={m.at} className="tl-grid" style={{ left: pct(m.at) }} />)}
            <i className="tl-today" style={{ left: pct(toTime(today)) }} title={`Today, ${short(today)}`} />
            {sections.map(({ g, items }) => (
              <div key={g} className="tl-section">
                <h4>{g}</h4>
                {items.map((t) => {
                  const s = startOf(t), e = endOf(t) + DAY;
                  const late = !t.done && !!t.due && t.due < today;
                  const left = (s - from) / total;
                  const gap = e - s <= DAY ? 14 : 6;
                  return (
                    <div key={t.id} className="tl-row">
                      <button className={"tl-bar" + (t.done ? " done" : "") + (late ? " late" : "") + (e - s <= DAY ? " point" : "")}
                        style={{ left: pct(s), width: `max(10px, ${((e - s) / total) * 100}%)` }}
                        title={`${t.title} · ${span(t)}`} onClick={() => onEdit(t)} />
                      <span className={"tl-label" + (left > 0.62 ? " before" : "")} style={left > 0.62 ? { right: `calc(${100 - left * 100}% + ${gap}px)` } : { left: `calc(${pct(e)} + ${gap}px)` }} onClick={() => onEdit(t)}>
                        {t.done ? "✓ " : ""}{t.title} <small>{span(t)}</small>
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      {undated > 0 && <p className="muted">{undated} open to-do{undated === 1 ? " has" : "s have"} no date yet, so {undated === 1 ? "it isn't" : "they aren't"} on the timeline.</p>}
    </>
  );
}

export default function Todos() {
  const { todos } = useApp();
  const [editing, setEditing] = useState<Todo | null>(null);
  const [hideDone, setHideDone] = useState(false);
  const [view, setView] = useState<"list" | "timeline">(() => (localStorage.getItem("todos-view") === "timeline" ? "timeline" : "list"));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newGroup, setNewGroup] = useState("");
  const pickView = (v: "list" | "timeline") => { setView(v); localStorage.setItem("todos-view", v); };

  const groups = useMemo(() => {
    const order: string[] = [];
    [...todos].sort((a, b) => a.order - b.order).forEach((t) => { if (!order.includes(t.group)) order.push(t.group); });
    return order;
  }, [todos]);
  const done = todos.filter((t) => t.done).length;
  const today = todayStr();

  const add = (group: string) => {
    const title = (drafts[group] || "").trim();
    if (!title) return;
    save("todos", { id: uid(), title, group, done: false, order: Math.max(0, ...todos.map((t) => t.order)) + 1, createdAt: Date.now() });
    setDrafts({ ...drafts, [group]: "" });
  };
  const addGroup = () => {
    const g = newGroup.trim();
    if (!g) return;
    save("todos", { id: uid(), title: "First step", group: g, done: false, order: Math.max(0, ...todos.map((t) => t.order)) + 1, createdAt: Date.now() });
    setNewGroup("");
  };

  return (
    <section>
      <h1>To-do</h1>
      <div className="bar">
        <div className="progress" aria-label={`${done} of ${todos.length} done`}><div style={{ width: `${todos.length ? (done / todos.length) * 100 : 0}%` }} /></div>
        <span className="muted nowrap">{done} / {todos.length} done</span>
        <label className="check"><input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} /><span>Hide done</span></label>
        <div className="seg" role="group" aria-label="View">
          <button className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={() => pickView("list")}>List</button>
          <button className={view === "timeline" ? "on" : ""} aria-pressed={view === "timeline"} onClick={() => pickView("timeline")}>Timeline</button>
        </div>
      </div>
      {view === "timeline" ? <Timeline todos={todos} groups={groups} today={today} hideDone={hideDone} onEdit={setEditing} /> : <>
        {groups.length === 0 && <Empty>Nothing to do yet. Add a section below.</Empty>}
        {groups.map((g) => {
          const all = todos.filter((t) => t.group === g).sort((a, b) => a.order - b.order);
          const items = all.filter((t) => !hideDone || !t.done);
          return (
            <div className="card todo-group" key={g}>
              <h3>{g}<span className="muted"> {all.filter((t) => t.done).length}/{all.length}</span></h3>
              <ul>{items.map((t) => <TodoRow key={t.id} t={t} today={today} onEdit={() => setEditing(t)} />)}</ul>
              <form className="inline-add" onSubmit={(e) => { e.preventDefault(); add(g); }}>
                <input value={drafts[g] || ""} onChange={(e) => setDrafts({ ...drafts, [g]: e.target.value })} placeholder="Add a to-do…" />
                <button disabled={!(drafts[g] || "").trim()}>Add</button>
              </form>
            </div>
          );
        })}
        <form className="inline-add standalone" onSubmit={(e) => { e.preventDefault(); addGroup(); }}>
          <input value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="New section, e.g. Defects check" />
          <button disabled={!newGroup.trim()}>Add section</button>
        </form>
      </>}
      {editing && <TodoForm todo={editing} groups={groups} onClose={() => setEditing(null)} />}
    </section>
  );
}
