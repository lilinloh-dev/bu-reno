import { useState } from "react";
import { save, uid, useApp } from "../store";
import type { Designer, PlanStep } from "../types";
import { confirmDelete, Empty, Field, Modal } from "../ui";
import Gantt, { fromDay, short, toDay, todayStr } from "./Gantt";

/** Phases, in the order they usually happen. Steps can use others too. */
export const PHASES = ["Design & quote", "Contract", "Keys & defects", "Permits", "Renovation works", "Handover"];

const sortSteps = (p: PlanStep[]) => [...p].sort((a, b) => (a.start || a.due || "").localeCompare(b.start || b.due || ""));
const lo = (p: PlanStep[]) => p.map((s) => s.start || s.due).filter(Boolean).sort()[0];
const hi = (p: PlanStep[]) => p.map((s) => s.due || s.start).filter(Boolean).sort().pop();

/** "12 Dec – 2 May", or "" when nothing is dated. */
export function planSpan(p?: PlanStep[]) {
  const a = p && lo(p), b = p && hi(p);
  return a && b ? (a === b ? short(a) : `${short(a)} – ${short(b)}`) : "";
}

/** A typical ID timeline, from today and our key collection date, to adjust by dragging. */
function typical(d: Designer, keys: string): PlanStep[] {
  const t = toDay(todayStr()), k = toDay(keys), w = k + 14; // works start two weeks after keys
  const commit = d.offerBy ? toDay(d.offerBy) : t + 45;
  const step = (group: string, title: string, a: number, b = a, notes?: string): PlanStep => ({ id: uid(), group, title, start: fromDay(a), due: fromDay(b), notes, done: false });
  return [
    step("Design & quote", "Layout & 3D design", t + 7, t + 28),
    step("Design & quote", "Itemised quote", t + 28, t + 35),
    step("Contract", d.offerBy ? "Commit (offer deadline)" : "Commit / booking fee", commit),
    step("Contract", "Sign contract", commit + 5),
    step("Keys & defects", "Collect keys", k),
    step("Keys & defects", "Defect checks & fixes", k, k + 28, "HDB fixes reported defects within 14 working days; often 2 rounds."),
    step("Permits", "Renovation permit", k, k + 14),
    step("Renovation works", "Site protection", w, w + 2),
    step("Renovation works", "Electrical & plumbing", w + 7, w + 20),
    step("Renovation works", "Carpentry in factory", w + 21, w + 34),
    step("Renovation works", "Painting", w + 28, w + 34),
    step("Renovation works", "Carpentry install", w + 35, w + 48),
    step("Renovation works", "Cleaning & handover", w + 49, w + 55),
    step("Handover", "Defects walk-through & fixes", w + 56, w + 69),
  ];
}

/** One ID's own timeline for our reno, as a Gantt chart. Separate from our to-dos. */
export default function IdTimeline({ id, onClose }: { id: string; onClose: () => void }) {
  const { designers, todos } = useApp();
  const d = designers.find((x) => x.id === id);
  const [editing, setEditing] = useState<PlanStep | null>(null);
  if (!d) return null;
  const plan = d.plan || [];
  const keys = todos.find((t) => /collect keys/i.test(t.title) && t.due)?.due || "2027-03-01";
  const groups = [...PHASES, ...plan.map((s) => s.group).filter((g) => !PHASES.includes(g))].filter((g, i, a) => a.indexOf(g) === i);

  const put = (changed: PlanStep[]) => {
    const byId = new Map(changed.map((s) => [s.id, s]));
    const next = plan.map((s) => byId.get(s.id) || s);
    changed.forEach((s) => { if (!plan.some((p) => p.id === s.id)) next.push(s); });
    save("designers", { ...d, plan: sortSteps(next) });
  };
  const drop = (sid: string) => save("designers", { ...d, plan: plan.filter((s) => s.id !== sid) });
  const blank = (): PlanStep => ({ id: uid(), title: "", group: PHASES[0], start: todayStr(), due: todayStr(), done: false });
  const works = plan.filter((s) => s.group === "Renovation works");
  const weeks = works.length && lo(works) && hi(works) ? Math.round((toDay(hi(works)!) - toDay(lo(works)!) + 1) / 7) : 0;

  return (
    <Modal wide title={`${d.firm}: their timeline`} onClose={editing ? () => setEditing(null) : onClose} footer={editing ? undefined : <>
      {plan.length > 0 && <button className="danger ghost" onClick={() => { if (confirmDelete("their whole timeline")) save("designers", { ...d, plan: [] }); }}>Clear</button>}
      <span className="grow" />
      <button onClick={() => setEditing(blank())}>+ Add step</button>
      <button className="primary" onClick={onClose}>Done</button>
    </>}>
      <div className="id-plan">{editing ? (
        <StepForm step={editing} groups={groups} isNew={!plan.some((s) => s.id === editing.id)} onSave={(s) => { put([s]); setEditing(null); }} onDelete={() => { drop(editing.id); setEditing(null); }} onCancel={() => setEditing(null)} />
      ) : (
        <>
          <p className="muted">
            What {d.firm} proposes for our reno, step by step. This is kept apart from our own to-do timeline, so we can compare IDs.
            {plan.length > 0 && <> <b>{planSpan(plan)}</b>{weeks ? ` · works about ${weeks} week${weeks === 1 ? "" : "s"}` : ""}.</>}
          </p>
          {plan.length ? (
            <Gantt todos={plan} groups={groups} hideDone={false} noun="step" shiftLabel="Shift steps…" onEdit={(s) => setEditing(s)} onSave={put} />
          ) : (
            <Empty>
              No timeline yet. Add their steps as they explain them, or start from a typical one (from today and key collection on {short(keys)}) and drag the bars to match.
              <div className="row" style={{ justifyContent: "center", marginTop: 12 }}>
                <button className="primary" onClick={() => save("designers", { ...d, plan: typical(d, keys) })}>Fill in typical steps</button>
                <button onClick={() => setEditing(blank())}>+ Add a step</button>
              </div>
            </Empty>
          )}
        </>
      )}</div>
    </Modal>
  );
}

function StepForm({ step, groups, isNew, onSave, onDelete, onCancel }: { step: PlanStep; groups: string[]; isNew: boolean; onSave: (s: PlanStep) => void; onDelete: () => void; onCancel: () => void }) {
  const [s, setS] = useState(step);
  const up = (p: Partial<PlanStep>) => setS({ ...s, ...p });
  const ok = s.title.trim() && s.group.trim();
  return (
    <div className="id-step-form">
      <h3>{isNew ? "New step" : "Edit step"}</h3>
      <div className="row">
        <Field label="Step"><input autoFocus value={s.title} onChange={(e) => up({ title: e.target.value })} placeholder="e.g. Carpentry install" /></Field>
        <Field label="Phase"><input list="id-phases" value={s.group} onChange={(e) => up({ group: e.target.value })} /></Field>
        <datalist id="id-phases">{groups.map((g) => <option key={g} value={g} />)}</datalist>
      </div>
      <div className="row">
        <Field label="Start"><input type="date" value={s.start || ""} onChange={(e) => up({ start: e.target.value || undefined })} /></Field>
        <Field label="End" hint="Same as start for a one-day milestone."><input type="date" value={s.due || ""} onChange={(e) => up({ due: e.target.value || undefined })} /></Field>
      </div>
      <Field label="Details"><textarea rows={4} value={s.notes || ""} onChange={(e) => up({ notes: e.target.value })} placeholder="What happens, who does it, what they need from us. One per line." /></Field>
      <label className="check"><input type="checkbox" checked={s.done} onChange={(e) => up({ done: e.target.checked })} />Done</label>
      <div className="row id-step-actions">
        {!isNew && <button className="danger ghost" onClick={onDelete}>Delete step</button>}
        <span className="grow" />
        <button className="ghost" onClick={onCancel}>Cancel</button>
        <button className="primary" disabled={!ok} onClick={() => onSave({ ...s, title: s.title.trim(), group: s.group.trim(), due: s.due && s.start && s.due < s.start ? s.start : s.due })}>Save step</button>
      </div>
    </div>
  );
}
