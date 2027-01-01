import { createPortal } from "react-dom";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { api, imgUrl, load, remove, reportError, save, uid, useApp } from "../store";
import type { Idea, IdeaStatus, Render, Room, Worry } from "../types";
import { confirmDelete, EditableText, Empty, Field, Images, Lightbox, Modal, when } from "../ui";
import { hasTour, needsMirror, TOUR_SOURCE, tourViews } from "../tour";
import Tour from "./Tour";
import FloorPlan from "./FloorPlan";
import { usePlanOverlay } from "./PlanOverlays";
import MoodBoard from "./MoodBoard";
import Checklist, { announceIdeaDrag, DropTray, IDEA_DRAG, ideaLinks, linkIdea } from "./Checklist";
import Products, { RoomFurniture } from "./Products";
import { area, metres, PLAN_ROOMS } from "../plan";
import { hasModel } from "../model3d";

const Room3D = lazy(() => import("./Room3D"));

const STATUS: Record<IdeaStatus, string> = { considering: "Considering", decided: "Decided", rejected: "Dropped" };

/** Link an idea to a checklist item or type without dragging (phones): links show with × to remove. */
function ChecklistLinks({ idea, roomId, empty }: { idea: Idea; roomId: string; empty?: boolean }) {
  const { checklist } = useApp();
  const links = ideaLinks(checklist, idea.id);
  const items = checklist.filter((c) => c.roomId === roomId && c.state !== "no").sort((a, b) => a.order - b.order);
  if (!items.length && !links.length) return empty ? <p className="muted">This room has no checklist items yet. Add some in the Checklist section first.</p> : null;
  const add = (v: string) => {
    const [itemId, optId] = v.split("|");
    const item = checklist.find((c) => c.id === itemId);
    if (item) linkIdea(item, optId || undefined, idea.id);
  };
  return (
    <Field label="Checklist" hint="Or drag the idea card onto a type in the room's checklist">
      {links.length > 0 && <div className="buy-tags">{links.map((l) => (
        <span key={l.label} className="pill plat">{l.label} <button type="button" className="ck-idea-x" aria-label={`Unlink from ${l.label}`} onClick={() => linkIdea(l.item, l.option?.id, idea.id, false)}>×</button></span>
      ))}</div>}
      {items.length > 0 && <select value="" onChange={(e) => e.target.value && add(e.target.value)} aria-label="Link to a checklist item">
        <option value="">Link to…</option>
        {items.map((c) => (
          <optgroup key={c.id} label={c.title}>
            <option value={c.id}>{c.title} (any type)</option>
            {c.options.filter((o) => o.state !== "no").map((o) => <option key={o.id} value={`${c.id}|${o.id}`}>{o.name}</option>)}
          </optgroup>
        ))}
      </select>}
    </Field>
  );
}

export function IdeaForm({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const { rooms, ideas, user } = useApp();
  const isNew = !ideas.some((i) => i.id === idea.id);
  const [d, setD] = useState<Idea>(idea);
  const up = (p: Partial<Idea>) => setD((x) => ({ ...x, ...p }));
  const submit = () => {
    if (!d.title.trim()) return reportError("Give the idea a name");
    save("ideas", { ...d, title: d.title.trim(), by: d.by || user.name });
    onClose();
  };
  return (
    <Modal title={isNew ? "New idea" : "Edit idea"} onClose={onClose} footer={
      <>
        {!isNew && <button className="danger ghost" onClick={() => { if (confirmDelete(`"${d.title}"`)) { remove("ideas", d.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        <button className="ghost" onClick={onClose}>Cancel</button>
        <button className="primary" onClick={submit}>Save</button>
      </>
    }>
      <Field label="Idea"><input autoFocus={isNew} value={d.title} onChange={(e) => up({ title: e.target.value })} placeholder="e.g. Hidden switches" /></Field>
      <div className="row">
        <Field label="Room">
          <select value={d.roomId} onChange={(e) => up({ roomId: e.target.value })}>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select value={d.status} onChange={(e) => up({ status: e.target.value as IdeaStatus })}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Details"><textarea rows={3} value={d.details || ""} onChange={(e) => up({ details: e.target.value })} placeholder="What it is: size, material, model, where it goes" /></Field>
      <Field label="Motivation"><textarea rows={2} value={d.motivation || ""} onChange={(e) => up({ motivation: e.target.value })} placeholder="Why we want it" /></Field>
      <Field label="Worries"><textarea rows={2} value={d.worries || ""} onChange={(e) => up({ worries: e.target.value })} placeholder="What could go wrong, and possible fixes" /></Field>
      <Field label="Still to decide"><textarea rows={2} value={d.pending || ""} onChange={(e) => up({ pending: e.target.value })} /></Field>
      <Field label="Photos"><Images ids={d.images} onChange={(images) => up({ images })} /></Field>
      {!isNew && <ChecklistLinks idea={d} roomId={d.roomId} />}
      <Field label="Source link"><input type="url" value={d.sourceUrl || ""} onChange={(e) => up({ sourceUrl: e.target.value })} placeholder="TikTok / Instagram / shop link" /></Field>
      <label className="check"><input type="checkbox" checked={!!d.offBoard} onChange={(e) => up({ offBoard: e.target.checked })} />Keep off the mood board we share with IDs</label>
    </Modal>
  );
}

export const blankIdea = (roomId: string): Idea => ({ id: uid(), roomId, title: "", status: "considering", images: [], createdAt: Date.now() });

function IdeaCard({ idea, onEdit }: { idea: Idea; onEdit: () => void }) {
  const { checklist } = useApp();
  const [open, setOpen] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [linking, setLinking] = useState(false);
  const links = ideaLinks(checklist, idea.id);
  return (
    <article className={`card idea ${idea.status}${idea.archived ? " archived" : ""}${dragging ? " dragging" : ""}`} draggable
      title="Drag onto a type in the checklist to link it"
      onDragStart={(e) => { e.dataTransfer.setData(IDEA_DRAG, idea.id); e.dataTransfer.setData("text/plain", idea.title); e.dataTransfer.effectAllowed = "link"; setDragging(true); announceIdeaDrag(idea.id); }}
      onDragEnd={() => { setDragging(false); announceIdeaDrag(null); }}>
      {idea.images.length > 0 && (
        <div className="idea-cover" onClick={() => setOpen(0)}>
          <img src={imgUrl(idea.images[0])} alt="" loading="lazy" />
          {idea.images.length > 1 && <span className="badge">+{idea.images.length - 1}</span>}
        </div>
      )}
      <div className="idea-body" onClick={onEdit}>
        <div className="idea-head">
          <h3>{idea.title}</h3>
          {idea.archived ? <span className="pill rejected">Archived</span> : <span className={`pill ${idea.status}`}>{STATUS[idea.status]}</span>}
        </div>
        {idea.details && <p className="pre">{idea.details}</p>}
        {idea.motivation && <div className="note why"><b>Motivation</b><p className="pre">{idea.motivation}</p></div>}
        {idea.worries && <div className="note worry"><b>Worries</b><p className="pre">{idea.worries}</p></div>}
        {idea.pending && <div className="note pending"><b>Still to decide</b><p className="pre">{idea.pending}</p></div>}
        {!idea.details && !idea.motivation && !idea.worries && !idea.pending && <p className="muted">Nothing filled in yet. Tap to add details.</p>}
        {links.length > 0 && <div className="buy-tags idea-links">{links.map((l) => <span key={l.label} className="pill plat" title="Linked in the checklist">☑ {l.label}</span>)}</div>}
      </div>
      <div className="idea-foot">
        {idea.sourceUrl && <a href={idea.sourceUrl} target="_blank" rel="noreferrer">Open source ↗</a>}
        <button className="link" title="Link to a type in the room's checklist" onClick={() => setLinking(true)}>☑ Link</button>
        <button className="link" title={idea.archived ? "Show it with the room's ideas again" : "Hide it from the room's ideas without deleting it"} onClick={() => save("ideas", { ...idea, archived: !idea.archived })}>{idea.archived ? "Unarchive" : "Archive"}</button>
        <button className="link danger" onClick={() => confirmDelete(`"${idea.title || "this idea"}"`) && remove("ideas", idea.id)}>Remove</button>
      </div>
      {open !== null && <Lightbox ids={idea.images} start={open} onClose={() => setOpen(null)} />}
      {linking && createPortal(
        <Modal title={`Link “${idea.title}” to the checklist`} onClose={() => setLinking(false)} footer={<><span className="grow" /><button className="primary" onClick={() => setLinking(false)}>Done</button></>}>
          <ChecklistLinks idea={idea} roomId={idea.roomId} empty />
        </Modal>, document.body,
      )}
    </article>
  );
}

/** Parts people often worry about, offered as suggestions alongside parts this room already has. */
const COMMON_PARTS = ["Whole room", "Bed", "Floor", "Wardrobe", "Window", "Walls", "Ceiling", "Lighting", "Aircon", "Door", "Storage", "Desk", "Sink & tap", "Shower", "Toilet", "Cabinets", "Countertop"];

export const blankWorry = (roomId: string, part = ""): Worry => ({ id: uid(), roomId, part, worry: "", status: "open", createdAt: Date.now() });

function WorryForm({ worry, onClose }: { worry: Worry; onClose: () => void }) {
  const { rooms, ideas, worries, user } = useApp();
  const isNew = !worries.some((w) => w.id === worry.id);
  const [d, setD] = useState<Worry>(worry);
  const up = (p: Partial<Worry>) => setD((x) => ({ ...x, ...p }));
  const parts = [...new Set([...worries.filter((w) => w.roomId === d.roomId).map((w) => w.part), ...COMMON_PARTS])];
  const roomIdeas = ideas.filter((i) => i.roomId === d.roomId);
  const submit = () => {
    if (!d.worry.trim()) return reportError("Write down the worry");
    save("worries", { ...d, worry: d.worry.trim(), part: d.part.trim() || "Whole room", ideaId: roomIdeas.some((i) => i.id === d.ideaId) ? d.ideaId : "", by: d.by || user.name });
    onClose();
  };
  return (
    <Modal title={isNew ? "New worry" : "Edit worry"} onClose={onClose} footer={
      <>
        {!isNew && <button className="danger ghost" onClick={() => { if (confirmDelete("this worry")) { remove("worries", d.id); onClose(); } }}>Delete</button>}
        <span className="grow" />
        <button className="ghost" onClick={onClose}>Cancel</button>
        <button className="primary" onClick={submit}>Save</button>
      </>
    }>
      <div className="row">
        <Field label="Room">
          <select value={d.roomId} onChange={(e) => up({ roomId: e.target.value })}>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        <Field label="Part of the room">
          <input list="worry-parts" value={d.part} onChange={(e) => up({ part: e.target.value })} placeholder="e.g. Bed" />
          <datalist id="worry-parts">{parts.map((p) => <option key={p} value={p} />)}</datalist>
        </Field>
      </div>
      <Field label="Worry"><textarea autoFocus={isNew} rows={3} value={d.worry} onChange={(e) => up({ worry: e.target.value })} placeholder="e.g. I keep kicking the bed frame leg. If the frame is flush to the floor, how do we clean under it?" /></Field>
      <Field label="Answer & fixes" hint="What we found out, e.g. pasted from a Claude chat"><textarea rows={6} value={d.answer || ""} onChange={(e) => up({ answer: e.target.value })} /></Field>
      <div className="row">
        <Field label="Status">
          <select value={d.status} onChange={(e) => up({ status: e.target.value as Worry["status"] })}>
            <option value="open">Open</option><option value="sorted">Sorted</option>
          </select>
        </Field>
        <Field label="About an idea">
          <select value={d.ideaId || ""} onChange={(e) => up({ ideaId: e.target.value })}>
            <option value="">None</option>
            {roomIdeas.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Source link"><input type="url" value={d.sourceUrl || ""} onChange={(e) => up({ sourceUrl: e.target.value })} placeholder="Claude chat, article…" /></Field>
    </Modal>
  );
}

function WorriesSection({ room, onEdit }: { room: Room; onEdit: (w: Worry) => void }) {
  const { worries, ideas } = useApp();
  const [showSorted, setShowSorted] = useState(false);
  const all = worries.filter((w) => w.roomId === room.id);
  const sortedCount = all.filter((w) => w.status === "sorted").length;
  const shown = all.filter((w) => showSorted || w.status !== "sorted").sort((a, b) => a.createdAt - b.createdAt);
  const byPart = new Map<string, Worry[]>();
  for (const w of shown) byPart.set(w.part || "Whole room", [...(byPart.get(w.part || "Whole room") || []), w]);
  const parts = [...byPart.keys()].sort((a, b) => (a === "Whole room" ? -1 : b === "Whole room" ? 1 : a.localeCompare(b)));
  return (
    <>
      <div className="bar tour-head" data-tour="worries">
        <h2 className="section">Worries</h2>
        <span className="grow" />
        {sortedCount > 0 && <button className="link" onClick={() => setShowSorted(!showSorted)}>{showSorted ? "Hide" : "Show"} {sortedCount} sorted</button>}
        <button className="primary" onClick={() => onEdit(blankWorry(room.id))}>+ Worry</button>
      </div>
      {parts.length === 0 ? <p className="muted">{all.length ? "All sorted." : "Nothing noted yet. Add a worry about any part of the room, here or by telling Claude."}</p> : (
        <div className="worry-parts">
          {parts.map((part) => (
            <div key={part} className="card worry-part">
              <div className="idea-head"><h3>{part}</h3><button className="link" onClick={() => onEdit(blankWorry(room.id, part))}>+ Add</button></div>
              {byPart.get(part)!.map((w) => {
                const idea = w.ideaId && ideas.find((i) => i.id === w.ideaId);
                return (
                  <div key={w.id} className={`worry-item ${w.status}`} onClick={() => onEdit(w)}>
                    <div className="note worry"><b>Worry{w.status === "sorted" ? " · sorted" : ""}</b><p className="pre">{w.worry}</p></div>
                    {w.answer && <div className="note why"><b>Answer & fixes</b><p className="pre">{w.answer}</p></div>}
                    <p className="muted worry-meta">
                      {idea ? `About: ${idea.title} · ` : ""}{w.by ? `${w.by} · ` : ""}{when(w.createdAt)}
                      {w.sourceUrl && <> · <a href={w.sourceUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Source ↗</a></>}
                    </p>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function RenderDialog({ room, tour, onClose }: { room: Room; tour?: boolean; onClose: () => void }) {
  const { ideas, home, ai } = useApp();
  const roomIdeas = ideas.filter((i) => i.roomId === room.id);
  const [picked, setPicked] = useState<string[]>(roomIdeas.filter((i) => i.status !== "rejected" && !i.archived).map((i) => i.id));
  const [note, setNote] = useState("");
  const [aspect, setAspect] = useState("16:9");
  const [busy, setBusy] = useState(false);
  const photos = roomIdeas.filter((i) => picked.includes(i.id)).reduce((n, i) => n + i.images.length, 0);
  const go = async () => {
    setBusy(true);
    try {
      await api<Render>("/api/render", { method: "POST", body: JSON.stringify({ roomId: room.id, ideaIds: picked, note, aspect, kind: tour ? "tour" : undefined }) });
      await load();
      onClose();
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Could not start the render");
      setBusy(false);
    }
  };
  return (
    <Modal title={tour ? `Render ${room.name} in 360°` : `Render ${room.name}`} onClose={onClose} footer={
      <><span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" disabled={busy} onClick={go}>{busy ? "Starting…" : ai.ready ? "Generate render" : "Write brief"}</button></>
    }>
      {tour && <p className="callout">Redesigns HDB's six 360° photos of this room (front, right, back, left, ceiling, floor) with the ideas you pick, one after another, so the walls, windows and doors stay where they are. Takes a few minutes. It shows up in the 360° tour when it's done.</p>}
      {!ai.ready && <p className="callout">Image generation isn't switched on yet (no Gemini key in Cloudflare). You'll get the written brief, which you can paste into any image tool.</p>}
      <Field label="Ideas to show">
        <div className="checks">
          {roomIdeas.length === 0 && <span className="muted">No ideas in this room yet. The render will use the room and home style only.</span>}
          {roomIdeas.map((i) => (
            <label key={i.id} className="check">
              <input type="checkbox" checked={picked.includes(i.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, i.id] : picked.filter((x) => x !== i.id))} />
              <span>{i.title}{i.status === "rejected" && <em> (dropped)</em>}{i.images.length > 0 && <small> · {i.images.length} photo{i.images.length > 1 ? "s" : ""}</small>}</span>
            </label>
          ))}
        </div>
      </Field>
      <Field label="Extra direction" hint={`Uses ${photos} idea photo${photos === 1 ? "" : "s"}${!tour && home.floorPlanImageId ? " and your floor plan" : ""}. Home style: ${home.style || "not set (add it on the Home tab)"}`}>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. view from the doorway, evening lighting, walnut instead of oak" />
      </Field>
      {!tour && <Field label="Shape">
        <select value={aspect} onChange={(e) => setAspect(e.target.value)}>
          <option value="16:9">Wide (16:9)</option><option value="4:3">Standard (4:3)</option><option value="1:1">Square</option><option value="3:4">Tall (3:4)</option><option value="9:16">Phone (9:16)</option>
        </select>
      </Field>}
    </Modal>
  );
}

function RenderCard({ render, onOpenTour }: { render: Render; onOpenTour: () => void }) {
  const [open, setOpen] = useState(false);
  const [refine, setRefine] = useState("");
  const [busy, setBusy] = useState(false);
  const doRefine = async () => {
    if (!refine.trim() || !render.imageId) return;
    setBusy(true);
    try {
      await api<Render>("/api/render", { method: "POST", body: JSON.stringify({ roomId: render.roomId, ideaIds: render.ideaIds, note: refine, aspect: render.aspect, viewImageId: render.viewImageId, parentImageId: render.imageId, parentPrompt: render.prompt }) });
      setRefine("");
      await load();
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Could not start the render");
    } finally {
      setBusy(false);
    }
  };
  if (render.kind === "tour") return (
    <article className="card render">
      {render.status === "done" && render.faces?.[0] && (
        <div className="render-360" onClick={onOpenTour}>
          <img className={`render-img${needsMirror(render) ? " mirrored" : ""}`} src={imgUrl(render.faces[0])} alt="360° render, front view" loading="lazy" />
          <span className="badge">360° · open tour</span>
        </div>
      )}
      {render.status === "pending" && <div className="render-wait"><span className="spinner" />Rendering 360°… {render.progress || 0} of 6 views done. Takes a few minutes.</div>}
      {render.status === "error" && <div className="render-err">{render.error}{render.progress ? ` (stopped after ${render.progress} of 6 views)` : ""}</div>}
      <div className="render-meta">
        <span className="muted">360° · {when(render.createdAt)}{render.by ? ` · ${render.by}` : ""}</span>
        <span className="grow" />
        {render.status === "done" && <button className="link" onClick={onOpenTour}>Open in tour</button>}
        <button className="link" onClick={() => navigator.clipboard?.writeText(render.prompt)}>Copy brief</button>
        <button className="link danger" onClick={() => confirmDelete("this 360° render") && remove("renders", render.id)}>Delete</button>
      </div>
      <details><summary>Brief{render.note ? `: ${render.note}` : ""}</summary><p className="pre muted">{render.prompt}</p></details>
    </article>
  );
  return (
    <article className="card render">
      {render.status === "done" && render.imageId && <img className="render-img" src={imgUrl(render.imageId)} alt="Room render" loading="lazy" onClick={() => setOpen(true)} />}
      {render.status === "pending" && <div className="render-wait"><span className="spinner" />Generating… usually under a minute</div>}
      {render.status === "error" && <div className="render-err">{render.error}</div>}
      <div className="render-meta">
        <span className="muted">{when(render.createdAt)}{render.by ? ` · ${render.by}` : ""}{render.viewImageId ? " · from the 3D view" : ""}{render.parentImageId ? " · refined" : ""}</span>
        <span className="grow" />
        <button className="link" onClick={() => navigator.clipboard?.writeText(render.prompt)}>Copy brief</button>
        <button className="link danger" onClick={() => confirmDelete("this render") && remove("renders", render.id)}>Delete</button>
      </div>
      <details><summary>Brief{render.note ? `: ${render.note}` : ""}</summary><p className="pre muted">{render.prompt}</p></details>
      {render.status === "done" && (
        <div className="refine">
          <input value={refine} onChange={(e) => setRefine(e.target.value)} placeholder="Change something… e.g. make the cabinets darker" onKeyDown={(e) => e.key === "Enter" && doRefine()} />
          <button disabled={busy || !refine.trim()} onClick={doRefine}>Refine</button>
        </div>
      )}
      {open && render.imageId && <Lightbox ids={[render.imageId, ...(render.viewImageId ? [render.viewImageId] : [])]} start={0} onClose={() => setOpen(false)} />}
    </article>
  );
}

/** The room as handed over, from HDB's show-flat tour: four views, and buttons for the 360° tour. */
function TourSection({ roomId, onWalk, onRender }: { roomId: string; onWalk: () => void; onRender: () => void }) {
  const views = tourViews(roomId);
  const [open, setOpen] = useState<number | null>(null);
  if (!views.length) return null;
  return (
    <>
      <div className="bar tour-head" data-tour="tour360">
        <h2 className="section">Virtual tour</h2>
        <span className="grow" />
        <button onClick={onRender}>✦ Render 360°</button>
        <button className="primary" onClick={onWalk}>Walk through in 360°</button>
      </div>
      <p className="muted tour-note">The room as HDB hands it over, from the show-flat tour (<a href={TOUR_SOURCE} target="_blank" rel="noreferrer">HDB's original ↗</a>). 360° renders of your design replace it in the walk-through.</p>
      <div className="tour-views">
        {views.map((v, i) => (
          <figure key={v.src} onClick={() => setOpen(i)}>
            <img src={v.thumb} alt={`${v.label} view`} loading="lazy" />
            <figcaption>{v.label}</figcaption>
          </figure>
        ))}
      </div>
      {open !== null && <Lightbox ids={views.map((v) => v.src)} start={open} toUrl={(u) => u} onClose={() => setOpen(null)} />}
    </>
  );
}

export default function Rooms() {
  const { rooms, ideas, renders, worries, checklist } = useApp();
  const sorted = useMemo(() => [...rooms].sort((a, b) => a.order - b.order), [rooms]);
  const [roomId, setRoomId] = useState(() => localStorage.getItem("reno.room") || "");
  const room = sorted.find((r) => r.id === roomId) || sorted[0];
  const [editing, setEditing] = useState<Idea | null>(null);
  const [editingWorry, setEditingWorry] = useState<Worry | null>(null);
  const [rendering, setRendering] = useState<"flat" | "tour" | null>(null);
  const planOverlay = usePlanOverlay();
  const [touring, setTouring] = useState<{ room: string; render?: string } | null>(null);
  const [filter, setFilter] = useState<"all" | IdeaStatus>("all");
  const [showArchived, setShowArchived] = useState(false);
  type View = "plan" | "board" | "furniture";
  const [view, setView] = useState<View>(() => { const v = localStorage.getItem("reno.roomsView"); return v === "board" || v === "furniture" ? v : "plan"; });
  const pickView = (v: View) => { setView(v); localStorage.setItem("reno.roomsView", v); };
  const detail = useRef<HTMLDivElement>(null);
  const [viewing3d, setViewing3d] = useState<string | null>(null);

  useEffect(() => { if (room) localStorage.setItem("reno.room", room.id); }, [room?.id]);

  // While a render is cooking, check back every few seconds.
  const waiting = renders.some((r) => r.status === "pending");
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => load().catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [waiting]);

  const addRoom = () => {
    const name = window.prompt("Room name")?.trim();
    if (!name) return;
    const r = { id: uid(), name, order: Math.max(0, ...rooms.map((x) => x.order)) + 1 };
    save("rooms", r);
    setRoomId(r.id);
  };

  /** Tap a room on the plan: open its ideas (adding the room if it isn't in the list yet). */
  const pickOnPlan = (id: string) => {
    if (!rooms.some((r) => r.id === id)) save("rooms", { id, name: PLAN_ROOMS[id].label, order: Math.max(0, ...rooms.map((x) => x.order)) + 1 });
    setRoomId(id);
    requestAnimationFrame(() => {
      const top = detail.current?.getBoundingClientRect().top ?? 0;
      if (top > window.innerHeight * 0.6) detail.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name;
  const ideaTitles = (id: string) => ideas.filter((i) => i.roomId === id && i.status !== "rejected" && !i.archived).map((i) => `• ${i.title}`);
  const offPlan = sorted.filter((r) => !PLAN_ROOMS[r.id]);

  const views = (
    <div className="seg rooms-view" role="tablist" aria-label="View">
      <button role="tab" aria-selected={view === "plan"} className={view === "plan" ? "on" : ""} onClick={() => pickView("plan")}>Plan & ideas</button>
      <button role="tab" aria-selected={view === "board"} className={view === "board" ? "on" : ""} onClick={() => pickView("board")}>Mood board</button>
      <button role="tab" aria-selected={view === "furniture"} className={view === "furniture" ? "on" : ""} onClick={() => pickView("furniture")}>Furniture</button>
    </div>
  );
  if (view === "furniture") return (
    <section>
      <div className="bar tight rooms-top"><h1>Furniture & appliances</h1><span className="grow" />{views}</div>
      <Products embedded />
    </section>
  );
  if (view === "board" && ideas.length) return (
    <section>
      <div className="bar tight rooms-top"><h1>Rooms & ideas</h1><span className="grow" />{views}</div>
      <MoodBoard onEdit={setEditing} />
      {editing && <IdeaForm idea={editing} onClose={() => setEditing(null)} />}
    </section>
  );

  if (!room) return <section><h1>Rooms & ideas</h1><Empty>No rooms yet.<br /><button className="primary" onClick={addRoom}>Add your first room</button></Empty></section>;

  const plan = PLAN_ROOMS[room.id];
  const archivedCount = ideas.filter((i) => i.roomId === room.id && i.archived).length;
  const roomIdeas = ideas.filter((i) => i.roomId === room.id && !!i.archived === showArchived && (filter === "all" || i.status === filter)).sort((a, b) => a.createdAt - b.createdAt);
  const roomRenders = renders.filter((r) => r.roomId === room.id).sort((a, b) => b.createdAt - a.createdAt);
  const deleteRoom = () => {
    if (ideas.some((i) => i.roomId === room.id)) return reportError("Move or delete this room's ideas first");
    if (worries.some((w) => w.roomId === room.id)) return reportError("Move or delete this room's worries first");
    const checks = checklist.filter((c) => c.roomId === room.id);
    if (confirmDelete(`the room "${room.name}"${checks.length ? ` and its ${checks.length} checklist items` : ""}`)) { checks.forEach((c) => remove("checklist", c.id)); remove("rooms", room.id); }
  };

  return (
    <section>
      <div className="bar tight rooms-top"><h1>Rooms & ideas</h1><span className="grow" />{views}</div>
      <div className="plan-board" data-tour="plan">
        <FloorPlan
          selected={room.id}
          onPick={pickOnPlan}
          photo
          name={nameOf}
          badge={(id) => ideas.filter((i) => i.roomId === id && i.status !== "rejected" && !i.archived).length}
          tip={(id) => { const t = ideaTitles(id); return `${nameOf(id) || PLAN_ROOMS[id].label}\n${t.length ? t.join("\n") : "No ideas yet"}`; }}
          overlay={planOverlay.overlay}
        />
        {planOverlay.foot}
        <p className="muted plan-board-hint">{planOverlay.toggles} Tap a room to see its ideas. The number is how many ideas it has. <button className="link" onClick={() => setViewing3d("flat")}>🧊 Whole flat in 3D</button></p>
      </div>
      <div className="chips" role="tablist" aria-label="Other rooms">
        {offPlan.length > 0 && <span className="muted chips-label">Not on the plan:</span>}
        {offPlan.map((r) => {
          const n = ideas.filter((i) => i.roomId === r.id && !i.archived).length;
          return <button key={r.id} role="tab" aria-selected={r.id === room.id} className={`chip${r.id === room.id ? " on" : ""}`} onClick={() => setRoomId(r.id)}>{r.name}{n > 0 && <span>{n}</span>}</button>;
        })}
        <button className="chip dashed" onClick={addRoom}>+ Room</button>
      </div>

      <div ref={detail} className="room-detail" />
      <div className="bar">
        <EditableText as="h2" value={room.name} label="Room name" onSave={(name) => save("rooms", { ...room, name })} />
        {plan && <span className="muted room-size">{plan.approx ? "≈ " : ""}{metres(plan.w, plan.d)} · about {area(plan.poly)} m²</span>}
        <button className="link danger" onClick={deleteRoom}>Delete</button>
        <span className="grow" />
        {hasModel(room.id) && <button onClick={() => setViewing3d(room.id)}>🧊 3D view</button>}
        <button data-tour="render" onClick={() => setRendering("flat")}>✦ Render room</button>
      </div>

      <Checklist room={room} onOpenIdea={setEditing} />
      <DropTray room={room} />

      <RoomFurniture room={room} />

      <div className="bar tour-head">
        <h2 className="section">Ideas</h2>
        <span className="grow" />
        {(archivedCount > 0 || showArchived) && <button className="link" aria-pressed={showArchived} onClick={() => setShowArchived(!showArchived)}>{showArchived ? "Back to current ideas" : `Show ${archivedCount} archived`}</button>}
        <select className="compact" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter ideas">
          <option value="all">All ideas</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="primary" onClick={() => setEditing(blankIdea(room.id))}>+ Idea</button>
      </div>

      {roomIdeas.length === 0 ? <Empty>{showArchived ? "No archived ideas in this room." : archivedCount ? "No current ideas here. The rest are archived." : "No ideas here yet."}</Empty> : (
        <div className="grid" data-tour="ideas">{roomIdeas.map((i) => <IdeaCard key={i.id} idea={i} onEdit={() => setEditing(i)} />)}</div>
      )}

      <WorriesSection room={room} onEdit={setEditingWorry} />

      <TourSection roomId={room.id} onWalk={() => setTouring({ room: room.id })} onRender={() => setRendering("tour")} />

      {roomRenders.length > 0 && <>
        <h2 className="section">Renders</h2>
        <div className="grid renders">{roomRenders.map((r) => <RenderCard key={r.id} render={r} onOpenTour={() => hasTour(r.roomId) && setTouring({ room: r.roomId, render: r.id })} />)}</div>
      </>}

      {editingWorry && <WorryForm worry={editingWorry} onClose={() => setEditingWorry(null)} />}
      {editing && <IdeaForm idea={editing} onClose={() => setEditing(null)} />}
      {rendering && <RenderDialog room={room} tour={rendering === "tour"} onClose={() => setRendering(null)} />}
      {viewing3d && (
        <Suspense fallback={<div className="tour"><div className="tour-wait"><span className="spinner big" /></div></div>}>
          <Room3D roomId={viewing3d} onClose={() => setViewing3d(null)} />
        </Suspense>
      )}
      {touring && <Tour startRoom={touring.room} startRender={touring.render} onClose={() => setTouring(null)} />}
    </section>
  );
}
