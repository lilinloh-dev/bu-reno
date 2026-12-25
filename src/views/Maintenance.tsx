import { useRef, useState } from "react";
import { allTasks, AREAS, EVERY, everyLabel, KINDS, nextDue, roomsOf, SPOT_KEYS, SPOTS, spotsOf, STARTERS } from "../maintenance";
import { PLAN_ROOMS } from "../plan";
import { reportError, save, remove, uid, useApp } from "../store";
import type { Every, MaintenanceKind, MaintenanceTask } from "../types";
import { confirmDelete, Empty, Field, Modal } from "../ui";
import FloorPlan from "./FloorPlan";
import { UpkeepKey } from "./UpkeepLayer";

const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
const short = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-SG", { day: "numeric", month: "short", year: d.slice(0, 4) === todayStr().slice(0, 4) ? undefined : "numeric" });
const isStarter = (id: string) => STARTERS.some((s) => s.id === id);
const ABOUT: Record<MaintenanceKind, string> = { maintenance: "Things to do, again and again.", prevention: "Habits that stop problems before they start." };

function TaskForm({ task, areas, onClose }: { task: MaintenanceTask; areas: string[]; onClose: () => void }) {
  const { maintenance, user } = useApp();
  const isNew = !isStarter(task.id) && !maintenance.some((t) => t.id === task.id);
  const [d, setD] = useState(task);
  const up = (p: Partial<MaintenanceTask>) => setD((x) => ({ ...x, ...p }));
  const submit = () => {
    if (!d.title.trim()) return reportError("What's the task?");
    save("maintenance", { ...d, title: d.title.trim(), area: d.area.trim() || "General", by: d.by || user.name });
    onClose();
  };
  const del = () => {
    // A starter would come back from the app's own list, so it's kept as removed instead.
    if (isStarter(d.id)) save("maintenance", { ...task, hidden: true });
    else if (confirmDelete(`"${task.title}"`)) remove("maintenance", d.id);
    else return;
    onClose();
  };
  return (
    <Modal title={isNew ? "New task" : "Edit task"} onClose={onClose} footer={
      <>
        {!isNew && <button className="danger ghost" onClick={del}>{isStarter(d.id) ? "Remove" : "Delete"}</button>}
        <span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" onClick={submit}>Save</button>
      </>
    }>
      <Field label="Task"><input autoFocus={isNew} value={d.title} onChange={(e) => up({ title: e.target.value })} placeholder="Aircon servicing" /></Field>
      <div className="row">
        <Field label="Type"><select value={d.kind} onChange={(e) => { const kind = e.target.value as MaintenanceKind; up({ kind, every: kind === "maintenance" && d.every === "always" ? "monthly" : d.every }); }}><option value="maintenance">Maintenance (do it)</option><option value="prevention">Prevention (a habit)</option></select></Field>
        <Field label="How often"><select value={d.every} onChange={(e) => up({ every: e.target.value as Every })}>{EVERY.filter((e) => e.key !== "always" || d.kind === "prevention").map((e) => <option key={e.key} value={e.key}>{e.label}</option>)}</select></Field>
      </div>
      <div className="row">
        <Field label="Area"><input list="maint-areas" value={d.area} onChange={(e) => up({ area: e.target.value })} /><datalist id="maint-areas">{areas.map((a) => <option key={a} value={a} />)}</datalist></Field>
        {d.every !== "always" && <Field label="Last done"><input type="date" max={todayStr()} value={d.lastDone || ""} onChange={(e) => up({ lastDone: e.target.value })} /></Field>}
      </div>
      <Field label="How"><textarea rows={3} value={d.notes || ""} onChange={(e) => up({ notes: e.target.value })} /></Field>
      <div className="field"><span>Highlight on the floor plan</span>
        <div className="checks">
          {SPOT_KEYS.map((k) => <label className="check" key={k}><input type="checkbox" checked={d.spots.includes(k)} onChange={(e) => up({ spots: e.target.checked ? [...d.spots, k] : d.spots.filter((x) => x !== k) })} /><span>{SPOTS[k].label}</span></label>)}
        </div>
      </div>
    </Modal>
  );
}

function TaskRow({ t, on, onShow, onEdit }: { t: MaintenanceTask; on: boolean; onShow: () => void; onEdit: () => void }) {
  const today = todayStr(), due = nextDue(t), done = t.lastDone === today;
  const tick = () => save("maintenance", done ? { ...t, lastDone: t.prevDone || "", prevDone: "" } : { ...t, lastDone: today, prevDone: t.lastDone || "" });
  return (
    <li className={on ? "on" : ""}>
      <div className="mt-head">
        <button className="row-open" onClick={onEdit} title="Edit"><b>{t.title}</b></button>
        <span className={`pill mt-every ${t.kind}`}>{everyLabel(t.every)}</span>
      </div>
      {t.notes && <p className="pre">{t.notes}</p>}
      <div className="mt-foot">
        <small className="muted">{t.area}{t.every !== "always" && <> · {!t.lastDone ? "Not done yet" : <>Last {short(t.lastDone)} · {due < today ? <span className="mt-late">due since {short(due)}</span> : `next ${short(due)}`}</>}</>}</small>
        <span className="grow" />
        {spotsOf(t).length > 0 && <button className="link" aria-pressed={on} onClick={onShow}>{on ? "Show all" : "📍 On plan"}</button>}
        {t.every !== "always" && <button className={`mt-done${done ? " on" : ""}`} aria-pressed={done} title={done ? "Tap to undo" : undefined} onClick={tick}>{done ? "✓ Done today" : "Mark done"}</button>}
      </div>
    </li>
  );
}

/** Home → Maintenance: what to do and how often, split from habits that prevent trouble, with the places lit up on the plan. */
export default function Maintenance() {
  const { maintenance, rooms } = useApp();
  const tasks = allTasks(maintenance);
  const [every, setEvery] = useState<Every | "">("");
  const [area, setArea] = useState("");
  const [kind, setKind] = useState<MaintenanceKind | "">("");
  const [room, setRoom] = useState("");
  const [solo, setSolo] = useState("");
  const [editing, setEditing] = useState<MaintenanceTask | null>(null);
  const [lit, setLit] = useState(() => localStorage.getItem("reno.homeUpkeep") !== "off");
  const plan = useRef<HTMLDivElement>(null);
  const light = (v: boolean) => { setLit(v); localStorage.setItem("reno.homeUpkeep", v ? "on" : "off"); };

  const areas = [...new Set([...AREAS, ...tasks.map((t) => t.area)])];
  // Each filter's counts reflect the other filters, so a chip never promises tasks that won't show.
  const match = (t: MaintenanceTask, skip = "") => (skip === "every" || !every || t.every === every) && (skip === "area" || !area || t.area === area) && (skip === "kind" || !kind || t.kind === kind) && (!room || roomsOf(t).has(room));
  const shown = tasks.filter((t) => match(t));
  const alone = shown.find((t) => t.id === solo);
  const removed = maintenance.filter((t) => t.hidden && isStarter(t.id));
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name || PLAN_ROOMS[id].label;
  const chip = (key: string, label: string, n: number, on: boolean, pick: () => void) => <button key={key} className={`chip${on ? " on" : ""}`} aria-pressed={on} onClick={pick}>{label}<span>{n}</span></button>;
  const show = (id: string) => {
    if (solo === id) return setSolo("");
    setSolo(id); light(true);
    const r = plan.current?.getBoundingClientRect();
    if (r && (r.bottom < 120 || r.top < -r.height / 2)) plan.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="maintenance" className="mt" data-tour="maintenance">
      <div className="bar">
        <h2>Maintenance</h2><span className="grow" />
        <button onClick={() => setEditing({ id: uid(), title: "", kind: kind || "maintenance", area: area || "General", every: every && every !== "always" ? every : "monthly", spots: [], createdAt: Date.now() })}>+ Task</button>
      </div>
      <div className="mt-filters">
        <div className="chips" role="group" aria-label="How often">
          {chip("all", "Any time", tasks.filter((t) => match(t, "every")).length, !every, () => setEvery(""))}
          {EVERY.filter((e) => e.key === every || tasks.some((t) => t.every === e.key)).map((e) => chip(e.key, e.label, tasks.filter((t) => t.every === e.key && match(t, "every")).length, every === e.key, () => setEvery(every === e.key ? "" : e.key)))}
        </div>
        <div className="chips" role="group" aria-label="Area">
          {chip("all", "All areas", tasks.filter((t) => match(t, "area")).length, !area, () => setArea(""))}
          {areas.filter((a) => a === area || tasks.some((t) => t.area === a)).map((a) => chip(a, a, tasks.filter((t) => t.area === a && match(t, "area")).length, area === a, () => setArea(area === a ? "" : a)))}
        </div>
        <div className="seg" role="group" aria-label="Type">
          {(["", "maintenance", "prevention"] as const).map((k) => <button key={k} className={kind === k ? "on" : ""} aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? KINDS[k] : "Both"}</button>)}
        </div>
      </div>

      <div className="mt-grid">
        <div className="card mt-plan" ref={plan}>
          <FloorPlan photo tight selected={room} onPick={(id) => { setRoom(room === id ? "" : id); setSolo(""); }} name={nameOf} tip={nameOf}
            upkeep={lit ? { tasks: alone ? [alone] : shown, room: room || undefined } : undefined} />
          <div className="mt-planfoot">
            <label className="check"><input type="checkbox" checked={lit} onChange={(e) => light(e.target.checked)} /><span>Highlight places</span></label>
            {lit && <UpkeepKey />}
          </div>
          <p className="muted mt-hint">
            {alone ? <>Showing <b>{alone.title}</b>: {spotsOf(alone).map((k) => SPOTS[k].label.toLowerCase()).join(", ")}. <button className="link" onClick={() => setSolo("")}>Show all</button></>
              : room ? <>Only <b>{nameOf(room)}</b>. <button className="link" onClick={() => setRoom("")}>Whole flat</button></>
                : "Tap a room for its tasks only. Fixtures are where our marked-up plan has them; the tile grid is approximate."}
          </p>
        </div>
        <div className="mt-lists">
          {shown.length === 0 && <Empty>No tasks match these filters.<br /><button onClick={() => { setEvery(""); setArea(""); setKind(""); setRoom(""); }}>Clear filters</button></Empty>}
          {(["maintenance", "prevention"] as const).map((k) => {
            const list = shown.filter((t) => t.kind === k);
            return list.length > 0 && (
              <div className={`card mt-list ${k}`} key={k}>
                <h3>{KINDS[k]} <span className="muted">{list.length}</span></h3>
                <p className="muted mt-about">{ABOUT[k]}</p>
                <ul>{list.map((t) => <TaskRow key={t.id} t={t} on={alone?.id === t.id} onShow={() => show(t.id)} onEdit={() => setEditing(t)} />)}</ul>
              </div>
            );
          })}
          {removed.length > 0 && <button className="link" onClick={() => removed.forEach((t) => save("maintenance", { ...t, hidden: false }))}>Bring back {removed.length} removed</button>}
        </div>
      </div>
      {editing && <TaskForm task={editing} areas={areas} onClose={() => setEditing(null)} />}
    </section>
  );
}
