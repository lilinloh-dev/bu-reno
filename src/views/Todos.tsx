import { useMemo, useState } from "react";
import { remove, save, uid, useApp } from "../store";
import type { Todo } from "../types";
import { confirmDelete, Empty, Field, Modal } from "../ui";
import Gantt, { Details, span, todayStr } from "./Gantt";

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
    // Sections with the soonest open to-do first; sections with no open dated to-dos keep their order at the end.
    const next = (g: string) => todos.filter((t) => t.group === g && !t.done).map((t) => t.start || t.due || "").filter(Boolean).sort()[0] || "9999";
    return order.map((g, i) => ({ g, i, n: next(g) })).sort((a, b) => a.n.localeCompare(b.n) || a.i - b.i).map((x) => x.g);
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
      {view === "timeline" ? <Gantt todos={todos} groups={groups} hideDone={hideDone} onEdit={setEditing} /> : <>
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
