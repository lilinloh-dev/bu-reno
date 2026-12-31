import { useEffect, useRef, useState, type DragEvent } from "react";
import { imgUrl, remove, save, uid, useApp } from "../store";
import type { CheckItem, CheckOption, CheckQuestion, CheckState, Idea, Product, Room } from "../types";
import { confirmDelete, EditableText } from "../ui";
import { kindFor, questionsFor, renamed, suggestOptions, templateFor } from "../checklist";
import { choiceOf, choicesFor, isAnswered, pointsOf, verdicts } from "../choices";
import { inRoom } from "./Products";

const newOption = (name: string): CheckOption => ({ id: uid(), name, state: "open" });

/** Drag type for an idea card dragged onto the checklist. */
export const IDEA_DRAG = "application/x-reno-idea";
const isIdeaDrag = (e: DragEvent) => e.dataTransfer.types.includes(IDEA_DRAG);

/** Link an idea to a checklist item (optionId undefined) or one of its types; unlink with on = false. */
export function linkIdea(item: CheckItem, optionId: string | undefined, ideaId: string, on = true) {
  const set = (ids: string[] | undefined) => (on ? [...new Set([...(ids || []), ideaId])] : (ids || []).filter((x) => x !== ideaId));
  return save("checklist", optionId
    ? { ...item, options: item.options.map((o) => (o.id === optionId ? { ...o, ideaIds: set(o.ideaIds) } : o)) }
    : { ...item, ideaIds: set(item.ideaIds) });
}

/** Where an idea is linked in the checklist: "Bed frame → Storage bed", or just "Bed frame". */
export function ideaLinks(checklist: CheckItem[], ideaId: string) {
  const out: { item: CheckItem; option?: CheckOption; label: string }[] = [];
  for (const item of checklist) {
    if (item.ideaIds?.includes(ideaId)) out.push({ item, label: item.title });
    for (const o of item.options) if (o.ideaIds?.includes(ideaId)) out.push({ item, option: o, label: `${item.title} → ${o.name}` });
  }
  return out;
}

/** The ideas linked to a checklist item or type, as small chips: tap to open, × to unlink. */
function Linked({ ids, ideas, onOpen, onUnlink }: { ids?: string[]; ideas: Idea[]; onOpen?: (i: Idea) => void; onUnlink: (id: string) => void }) {
  const list = (ids || []).map((id) => ideas.find((i) => i.id === id)).filter((i): i is Idea => !!i);
  if (!list.length) return null;
  return (
    <span className="ck-ideas">
      {list.map((i) => (
        <span key={i.id} className="ck-idea">
          <button type="button" className="ck-idea-open" title={`Open idea: ${i.title}`} onClick={() => onOpen?.(i)}>
            {i.images[0] ? <img src={imgUrl(i.images[0])} alt="" loading="lazy" /> : <i aria-hidden>💡</i>}<span>{i.title || "Untitled idea"}</span>
          </button>
          <button type="button" className="ck-idea-x" aria-label={`Unlink ${i.title}`} title="Unlink" onClick={() => onUnlink(i.id)}>×</button>
        </span>
      ))}
    </span>
  );
}

/** Tick / strike-out pair. Pressing the one already on sets it back to undecided. */
function Marks({ state, onChange, label, small }: { state: CheckState; onChange: (s: CheckState) => void; label: string; small?: boolean }) {
  return (
    <span className={`ck-marks${small ? " small" : ""}`}>
      <button type="button" className={`ck-mark yes${state === "yes" ? " on" : ""}`} aria-pressed={state === "yes"} title="We want this" aria-label={`Tick ${label}`} onClick={() => onChange(state === "yes" ? "open" : "yes")}>✓</button>
      <button type="button" className={`ck-mark no${state === "no" ? " on" : ""}`} aria-pressed={state === "no"} title="Not having this" aria-label={`Strike out ${label}`} onClick={() => onChange(state === "no" ? "open" : "no")}>✕</button>
    </span>
  );
}

/** Name for the furniture list: the option alone if it says what it is, else "Item (option)". */
const productName = (item: CheckItem, o: CheckOption) => {
  const key = item.title.toLowerCase().split(/\s+/).pop() || "";
  return o.name.toLowerCase().includes(key) ? o.name : `${item.title} (${o.name})`;
};

/** Drag type for moving a checklist item by its handle. */
const ITEM_DRAG = "application/x-reno-check";
let draggingItem: string | null = null; // the item being moved (drag data can't be read until the drop)
type Where = "before" | "after" | "inside";

const parentOf = (all: CheckItem[], c: CheckItem) => (c.parentId && all.some((x) => x.id === c.parentId) ? c.parentId : "");
const childrenOf = (all: CheckItem[], id: string) => all.filter((c) => parentOf(all, c) === id).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
/** True if `id` is `of` or nested anywhere under it (an item can't go inside itself). */
const within = (all: CheckItem[], id: string, of: string): boolean => {
  for (let c = all.find((x) => x.id === id); c; c = all.find((x) => x.id === parentOf(all, c!))) if (c.id === of) return true;
  return false;
};

/** Move an item inside another (as its last sub-item), or just before or after it, among its siblings. */
function moveItem(all: CheckItem[], id: string, target: CheckItem, where: Where) {
  const item = all.find((c) => c.id === id);
  if (!item || within(all, target.id, id)) return;
  if (where === "inside") {
    const kids = childrenOf(all, target.id).filter((c) => c.id !== id);
    return save("checklist", { ...item, parentId: target.id, order: kids.length ? kids[kids.length - 1].order + 1 : 1 });
  }
  const parentId = parentOf(all, target);
  const sibs = childrenOf(all, parentId).filter((c) => c.id !== id);
  const i = sibs.findIndex((c) => c.id === target.id);
  const next = where === "before" ? sibs[i - 1] : sibs[i + 1];
  const order = next ? (target.order + next.order) / 2 : target.order + (where === "before" ? -1 : 1);
  save("checklist", { ...item, parentId, order });
}

/** One question: what to consider, the answers to choose from, a note in our words (saved when you leave the box) and the types it points to. */
function Question({ q, options, onChange, onRemove }: { q: CheckQuestion; options: CheckOption[]; onChange: (p: Partial<CheckQuestion>) => void; onRemove: () => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const lean = options.some((o) => o.id === q.leanId) ? q.leanId : "";
  const choices = choicesFor(q), picked = choiceOf(q), points = pointsOf(q, options);
  const toward = points.filter((p) => p.n > 0).map((p) => p.option.name), away = points.filter((p) => p.n < 0).map((p) => p.option.name);
  return (
    <li className={`ck-q${isAnswered(q) ? " done" : ""}`}>
      <div className="ck-q-head">
        <button type="button" className={`icon ck-q-key${q.key ? " on" : ""}`} aria-pressed={!!q.key} aria-label={`Matters most: ${q.text}`} title={q.key ? "Matters most" : "Mark as mattering most"} onClick={() => onChange({ key: !q.key })}>{q.key ? "★" : "☆"}</button>
        <EditableText className="ck-q-text" value={q.text} label="Question" onSave={(text) => onChange({ text })} />
        <button type="button" className="icon ck-del" aria-label={`Remove question: ${q.text}`} title="Remove" onClick={() => { if (!isAnswered(q) || confirmDelete(`"${q.text}" and its answer`)) onRemove(); }}>×</button>
      </div>
      {q.hint && <p className="muted ck-q-hint">{q.hint}</p>}
      {choices.length > 0 && (
        <div className="ck-q-choices" role="group" aria-label={`Choose: ${q.text}`}>
          {choices.map((c) => (
            // A new pick works out where it points afresh; tapping the one that's on clears it.
            <button key={c.label} type="button" className={`chip${c === picked ? " on" : ""}`} aria-pressed={c === picked} onClick={() => onChange({ pick: c === picked ? "" : c.label, leanId: "" })}>{c.label}</button>
          ))}
        </div>
      )}
      {picked && <p className="ck-q-points">{lean ? "You set where this points." : <>
        {toward.length > 0 && <>→ <b>{toward.join(", ")}</b></>}{toward.length > 0 && away.length > 0 && " · "}{away.length > 0 && <span className="muted">against {away.join(", ")}</span>}
        {!toward.length && !away.length && <span className="muted">Doesn't favour any type</span>}</>}</p>}
      <div className="ck-q-answer">
        <textarea rows={1} value={draft ?? q.answer ?? ""} placeholder={choices.length ? "Add a note (optional)…" : "Our answer…"} aria-label={`${choices.length ? "Note" : "Our answer"}: ${q.text}`}
          onChange={(e) => setDraft(e.target.value)} onBlur={() => { if (draft !== null && draft !== (q.answer || "")) onChange({ answer: draft }); setDraft(null); }} />
        {options.length > 0 && (
          <select className="compact" value={lean} aria-label={`Points to: ${q.text}`} onChange={(e) => onChange({ leanId: e.target.value, ...(draft !== null && { answer: draft }) })}>
            <option value="">{choices.length ? "Points to: auto" : "Points to…"}</option>
            {options.map((o) => <option key={o.id} value={o.id}>→ {o.name}</option>)}
          </select>
        )}
      </div>
    </li>
  );
}

/** Questions to talk through before deciding, grouped, with a count of the types our answers point to. */
function Questions({ item, onSave }: { item: CheckItem; onSave: (questions: CheckQuestion[]) => void }) {
  const [adding, setAdding] = useState("");
  const questions = questionsFor(item);
  const groups = [...new Set(questions.map((q) => q.group || ""))];
  const found = verdicts(item);
  const add = () => {
    const text = adding.trim();
    if (!text) return;
    onSave([...questions, { id: uid(), text, group: groups[groups.length - 1] || "" }]);
    setAdding("");
  };
  return (
    <section className="ck-qs" aria-label={`Questions to help us decide on ${item.title}`}>
      <h4>Questions to help us decide {questions.length > 0 && <span className="muted">{questions.filter(isAnswered).length} of {questions.length} answered</span>}</h4>
      {found.length > 0 && (
        <div className="ck-verdict" role="status">
          {found.map(({ about, ranked, tie }) => (
            <div key={about}>
              <p><b>{about ? `${about}: ` : "Our answers point to: "}{tie ? `a tie between ${ranked.filter((r) => r.score === ranked[0].score).map((r) => r.option.name).join(" and ")}` : ranked[0].option.name}</b></p>
              <p className="ck-q-tally">{ranked.slice(0, 4).map((r) => <span key={r.option.id} className="pill nice" title={`For: ${r.why.join(" ")}${r.against.length ? ` Against: ${r.against.join(" ")}` : ""}`}>{r.option.name} · {r.score} pts</span>)}</p>
              {!tie && ranked[0].against.length > 0 && <p className="muted">But check: {ranked[0].against.join(" ")}</p>}
            </div>
          ))}
          <p className="muted">★ questions count double. A guide, not a decision: tick the type above when you're sure.</p>
        </div>
      )}
      {groups.map((g) => (
        <div key={g}>
          {g && <h5>{g}</h5>}
          <ul>
            {questions.filter((q) => (q.group || "") === g).map((q) => (
              <Question key={q.id} q={q} options={item.options} onChange={(p) => onSave(questions.map((x) => (x.id === q.id ? { ...x, ...p } : x)))} onRemove={() => onSave(questions.filter((x) => x.id !== q.id))} />
            ))}
          </ul>
        </div>
      ))}
      <div className="ck-add">
        <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a question to talk through…" aria-label={`Add a question about ${item.title}`} />
        <button type="button" disabled={!adding.trim()} onClick={add}>Add</button>
      </div>
    </section>
  );
}

function Row({ item, room, products, all, hideStruck, onOpenIdea }: { item: CheckItem; room: Room; products: Product[]; all: CheckItem[]; hideStruck: boolean; onOpenIdea?: (i: Idea) => void }) {
  const { user, ideas } = useApp();
  const [moveOver, setMoveOver] = useState<Where | null>(null);
  const kids = childrenOf(all, item.id).filter((c) => !hideStruck || c.state !== "no");
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState<string | null>(null); // "item" or an option id, while an idea is dragged over it
  const [adding, setAdding] = useState("");
  const [notes, setNotes] = useState<string | null>(null);
  const put = (p: Partial<CheckItem>) => save("checklist", { ...item, ...p });
  const expanded = item.state === "yes" ? !open : open; // ticked items open by default; the chevron flips it
  const picked = item.options.filter((o) => o.state === "yes");
  const struck = item.state === "no";
  const questions = questionsFor(item);
  const setOpt = (id: string, p: Partial<CheckOption>) => put({ options: item.options.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const addOption = () => {
    const name = adding.trim();
    if (!name) return;
    put({ options: [...item.options, newOption(name)] });
    setAdding("");
  };
  const listed = (o: CheckOption) => products.find((p) => p.name.toLowerCase() === productName(item, o).toLowerCase());
  const toFurniture = (o: CheckOption) => {
    const name = productName(item, o);
    save("products", { id: uid(), name, kind: kindFor(`${item.title} ${o.name}`), roomId: room.id, status: "considering", necessity: "need", images: [], by: user.name, createdAt: Date.now() });
  };

  // Drop targets for idea cards. Hovering a closed item opens it, so its types can be reached.
  const drop = (target: string) => ({
    onDragOver: (e: DragEvent) => { if (!isIdeaDrag(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = "link"; if (over !== target) setOver(target); },
    onDragLeave: (e: DragEvent) => { if (!(e.currentTarget as Node).contains(e.relatedTarget as Node)) setOver((x) => (x === target ? null : x)); },
    onDrop: (e: DragEvent) => {
      const id = e.dataTransfer.getData(IDEA_DRAG);
      if (!id) return;
      e.preventDefault(); e.stopPropagation(); setOver(null);
      linkIdea(item, target === "item" ? undefined : target, id);
    },
  });
  // Moving items by their handle: the middle of a row nests inside it, its top or bottom edge places before or after.
  const isItemDrag = (e: DragEvent) => e.dataTransfer.types.includes(ITEM_DRAG);
  const zone = (e: DragEvent): Where => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), y = (e.clientY - r.top) / r.height;
    return y < 0.28 ? "before" : y > 0.72 ? "after" : "inside";
  };
  const moveDrop = {
    onDragOver: (e: DragEvent) => {
      if (!isItemDrag(e) || !draggingItem || within(all, item.id, draggingItem)) return;
      e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = "move";
      const z = zone(e); if (z !== moveOver) setMoveOver(z);
    },
    onDragLeave: (e: DragEvent) => { if (!(e.currentTarget as Node).contains(e.relatedTarget as Node)) setMoveOver(null); },
    onDrop: (e: DragEvent) => {
      const id = e.dataTransfer.getData(ITEM_DRAG);
      if (!id) return;
      e.preventDefault(); e.stopPropagation(); setMoveOver(null);
      moveItem(all, id, item, zone(e));
    },
  };
  const peek = (e: DragEvent) => { if (isIdeaDrag(e) && !expanded) setOpen(item.state !== "yes"); };
  const linkedCount = new Set([...(item.ideaIds || []), ...item.options.flatMap((o) => o.ideaIds || [])].filter((id) => ideas.some((i) => i.id === id))).size;

  return (
    <li className={`ck-item ${item.state}`} onDragEnter={peek}>
      <div className={`ck-row${over === "item" || moveOver === "inside" ? " drop" : ""}${moveOver === "before" ? " ins-before" : moveOver === "after" ? " ins-after" : ""}`}
        onDragOver={(e) => (isItemDrag(e) ? moveDrop.onDragOver(e) : drop("item").onDragOver(e))}
        onDragLeave={(e) => { moveDrop.onDragLeave(e); drop("item").onDragLeave(e); }}
        onDrop={(e) => (isItemDrag(e) ? moveDrop.onDrop(e) : drop("item").onDrop(e))}>
        <span className="ck-handle" draggable title="Drag to move: onto another item to put it inside, or above / below one" aria-hidden
          onDragStart={(e) => { draggingItem = item.id; e.dataTransfer.setData(ITEM_DRAG, item.id); e.dataTransfer.setData("text/plain", item.title); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setDragImage(e.currentTarget.parentElement!, 20, 20); }}
          onDragEnd={() => { draggingItem = null; }}>⠿</span>
        <Marks state={item.state} label={item.title} onChange={(state) => { put({ state }); setOpen(false); }} />
        {expanded && <EditableText className="ck-name" value={item.title} label="Item name" onSave={(title) => put(renamed(item, title))} />}
        <button type="button" className="ck-title" aria-expanded={expanded} onClick={() => setOpen(!open)}>
          {!expanded && <span className="ck-name">{item.title}</span>}
          {!struck && picked.length > 0 && <span className="ck-picked">{picked.map((o) => o.name).join(", ")}</span>}
          {struck && <span className="ck-picked">Not having</span>}
          {linkedCount > 0 && <span className="ck-linked" title="Ideas linked">💡 {linkedCount}</span>}
          {questions.length > 0 && <span className="ck-linked" title="Questions answered">❓ {questions.filter(isAnswered).length}/{questions.length}</span>}
          {kids.length > 0 && !expanded && <span className="ck-count-sub muted">{kids.length} inside</span>}
          <span className="ck-count muted">{item.options.length ? `${item.options.length} option${item.options.length === 1 ? "" : "s"}` : ""} {expanded ? "▴" : "▾"}</span>
        </button>
      </div>
      {expanded && (
        <div className="ck-body">
          <Linked ids={item.ideaIds} ideas={ideas} onOpen={onOpenIdea} onUnlink={(id) => linkIdea(item, undefined, id, false)} />
          {item.options.length > 0 && (
            <ul className={`ck-options${struck ? " struck" : ""}`}>
              {item.options.map((o) => {
                const inList = o.state === "yes" && !struck && listed(o);
                return (
                  <li key={o.id} className={`ck-opt ${struck ? "no" : o.state}${over === o.id ? " drop" : ""}`} {...drop(o.id)}>
                    <Marks small state={struck ? "no" : o.state} label={o.name} onChange={(state) => (struck ? put({ state: "yes", options: item.options.map((x) => (x.id === o.id ? { ...x, state } : x)) }) : setOpt(o.id, { state }))} />
                    <EditableText className="ck-opt-name" value={o.name} label="Type name" onSave={(name) => setOpt(o.id, { name })} />
                    {o.state === "yes" && !struck && (inList
                      ? <span className="pill nice" title="Already on the furniture list">On list</span>
                      : <button type="button" className="link ck-add-buy" title="Add to this room's furniture list" onClick={() => toFurniture(o)}>+ Furniture</button>)}
                    <button type="button" className="icon ck-del" aria-label={`Remove ${o.name}`} title="Remove" onClick={() => put({ options: item.options.filter((x) => x.id !== o.id) })}>×</button>
                    <Linked ids={o.ideaIds} ideas={ideas} onOpen={onOpenIdea} onUnlink={(id) => linkIdea(item, o.id, id, false)} />
                  </li>
                );
              })}
            </ul>
          )}
          <div className="ck-add">
            <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addOption()} placeholder={`Add a type of ${item.title.toLowerCase()}…`} aria-label={`Add an option to ${item.title}`} />
            <button type="button" disabled={!adding.trim()} onClick={addOption}>Add</button>
          </div>
          <Questions item={item} onSave={(questions) => put({ questions })} />
          <textarea className="ck-notes" rows={notes !== null || item.notes ? 2 : 1} value={notes ?? item.notes ?? ""} placeholder="Notes: what to consider, sizes, what we agreed…"
            onChange={(e) => setNotes(e.target.value)} onBlur={() => { if (notes !== null && notes !== (item.notes || "")) put({ notes }); setNotes(null); }} aria-label={`Notes on ${item.title}`} />
          <div className="ck-tools">
            {item.options.some((o) => o.state !== "open") && <button type="button" className="link" onClick={() => put({ options: item.options.map((o) => ({ ...o, state: "open" })) })}>Clear choices</button>}
            <select className="compact ck-move" value={parentOf(all, item)} aria-label={`Put ${item.title} under another item`}
              onChange={(e) => { const p = all.find((c) => c.id === e.target.value); if (p) moveItem(all, item.id, p, "inside"); else { const top = childrenOf(all, ""); save("checklist", { ...item, parentId: "", order: top.length ? top[top.length - 1].order + 1 : 1 }); } }}>
              <option value="">Put under: nothing (top level)</option>
              {all.filter((c) => !within(all, c.id, item.id)).map((c) => <option key={c.id} value={c.id}>Put under: {c.title}</option>)}
            </select>
            <button type="button" className="link danger" onClick={() => {
              if (!confirmDelete(`"${item.title}" from the checklist`)) return;
              // Its sub-items move up a level rather than disappear.
              childrenOf(all, item.id).forEach((c) => save("checklist", { ...c, parentId: parentOf(all, item) }));
              remove("checklist", item.id);
            }}>Remove item</button>
          </div>
        </div>
      )}
      {kids.length > 0 && <ul className="ck-sub">{kids.map((c) => <Row key={c.id} item={c} room={room} products={products} all={all} hideStruck={hideStruck} onOpenIdea={onOpenIdea} />)}</ul>}
    </li>
  );
}

/** A room's checklist: decisions to make (Fan, Bed frame…), each with the types to choose between. */
export default function Checklist({ room, onOpenIdea }: { room: Room; onOpenIdea?: (i: Idea) => void }) {
  const { checklist, products, user } = useApp();
  const [adding, setAdding] = useState("");
  const [hideStruck, setHideStruck] = useState(() => localStorage.getItem("reno.ckHide") === "1");
  const [picking, setPicking] = useState(false);
  const items = checklist.filter((c) => c.roomId === room.id).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  const roomProducts = products.filter((p) => inRoom(p, room.id));
  const tpl = templateFor(room);
  const have = new Set(items.map((i) => i.title.toLowerCase()));
  const missing = tpl.items.filter(([t]) => !have.has(t.toLowerCase()));
  const nextOrder = () => Math.max(0, ...items.map((i) => i.order)) + 1;

  const add = (title: string, options: string[] = [], order = nextOrder(), t = Date.now()) =>
    save("checklist", { id: uid(), roomId: room.id, title, state: "open", options: options.map(newOption), order, by: user.name, createdAt: t });
  const addCustom = () => { const t = adding.trim(); if (t) { add(t, suggestOptions(t)); setAdding(""); } };
  const addAllMissing = () => { const o = nextOrder(), t = Date.now(); missing.forEach(([title, opts], i) => add(title, opts, o + i, t + i)); setPicking(false); };

  const yes = items.filter((i) => i.state === "yes").length, no = items.filter((i) => i.state === "no").length;
  const decided = items.filter((i) => i.state === "no" || (i.state === "yes" && (!i.options.length || i.options.some((o) => o.state === "yes")))).length;
  const shown = childrenOf(items, "").filter((i) => !hideStruck || i.state !== "no");

  return (
    <div className="ck" data-tour="checklist">
      <div className="bar tour-head">
        <h2 className="section">Checklist</h2>
        {items.length > 0 && <span className="muted ck-sum">{decided} of {items.length} decided · ✓ {yes} · ✕ {no}</span>}
        {items.length > 0 && <span className="muted ck-sum ck-hint">Drag ⠿ onto another item to put it inside · drag an idea card onto a type to link it</span>}
        <span className="grow" />
        {no > 0 && <button className="link" onClick={() => { setHideStruck(!hideStruck); localStorage.setItem("reno.ckHide", hideStruck ? "0" : "1"); }}>{hideStruck ? `Show ${no} struck out` : "Hide struck out"}</button>}
        {items.length > 0 && missing.length > 0 && <button className="link" onClick={() => setPicking(!picking)}>{picking ? "Close suggestions" : `+ Suggestions (${missing.length})`}</button>}
      </div>
      {items.length > 0 && <div className="ck-progress" aria-hidden><i style={{ width: `${(decided / items.length) * 100}%` }} /></div>}

      {items.length === 0 && (
        <div className="empty ck-empty">
          <p>Go through what this room needs: tick what we'll have and pick its type, strike out what we won't.</p>
          <button className="primary" onClick={addAllMissing}>Start with the suggested {tpl.kind} checklist ({tpl.items.length} items)</button>{" "}
          <button onClick={() => setPicking(!picking)}>Pick items</button>
        </div>
      )}

      {picking && missing.length > 0 && (
        <div className="card ck-suggest">
          <p className="muted">Suggested for a {tpl.kind}. Tap to add one, with its types.</p>
          <div className="chips">
            {missing.map(([t, opts]) => <button key={t} className="chip dashed" title={opts.join(", ")} onClick={() => add(t, opts)}>+ {t}</button>)}
          </div>
          <button className="link" onClick={addAllMissing}>Add all {missing.length}</button>
        </div>
      )}

      {shown.length > 0 && <ul className="card ck-list">{shown.map((i) => <Row key={i.id} item={i} room={room} products={roomProducts} all={items} hideStruck={hideStruck} onOpenIdea={onOpenIdea} />)}</ul>}

      <div className="ck-add ck-add-item">
        <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustom()} placeholder="Add a decision, e.g. Fan, Bed frame, Curtains…" aria-label="Add a checklist item" />
        <button type="button" disabled={!adding.trim()} onClick={addCustom}>Add</button>
      </div>
    </div>
  );
}

/** Tell the drop tray an idea is being dragged (id) or has been let go (null). */
export const announceIdeaDrag = (id: string | null) => window.dispatchEvent(new CustomEvent("reno:ideadrag", { detail: id }));

/** Scroll the page when an idea is dragged near the top or bottom edge (browsers barely do this themselves). */
function edgeScroll(e: globalThis.DragEvent) {
  const zone = 90, y = e.clientY;
  if (y < zone) window.scrollBy(0, -Math.ceil((zone - y) / 4));
  else if (y > innerHeight - zone) window.scrollBy(0, Math.ceil((y - (innerHeight - zone)) / 4));
}

/** While an idea card is dragged: a panel with the room's checklist to drop it on, so the list needn't be scrolled to. */
export function DropTray({ room }: { room: Room }) {
  const { checklist, ideas } = useApp();
  const [dragId, setDragId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<string | null>).detail;
      // Show it a tick later: changing the page inside dragstart can cancel the drag in some browsers.
      setTimeout(() => { setDragId(id); if (!id) { setOver(null); setOpenId(null); clearTimeout(timer.current); } }, id ? 0 : 150);
    };
    window.addEventListener("reno:ideadrag", on);
    return () => window.removeEventListener("reno:ideadrag", on);
  }, []);
  useEffect(() => {
    if (!dragId) return;
    document.addEventListener("dragover", edgeScroll);
    return () => document.removeEventListener("dragover", edgeScroll);
  }, [dragId]);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(""), 2500); return () => clearTimeout(t); }, [done]);

  const items = checklist.filter((c) => c.roomId === room.id && c.state !== "no").sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  const idea = ideas.find((i) => i.id === dragId);
  if (!dragId && !done) return null;
  if (!dragId) return <div className="ck-tray done" role="status">✓ {done}</div>;

  const target = (key: string, item: CheckItem, opt?: CheckOption) => ({
    // An item opens once the idea rests on it a moment, so passing over items doesn't make the list jump.
    onDragEnter: (e: DragEvent) => {
      if (!isIdeaDrag(e)) return;
      setOver(key);
      if (!opt) { clearTimeout(timer.current); timer.current = setTimeout(() => setOpenId(item.id), 450); }
    },
    onDragOver: (e: DragEvent) => { if (!isIdeaDrag(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = "link"; if (over !== key) setOver(key); },
    onDrop: (e: DragEvent) => {
      const id = e.dataTransfer.getData(IDEA_DRAG);
      if (!id) return;
      e.preventDefault(); e.stopPropagation();
      linkIdea(item, opt?.id, id);
      setDone(`Linked to ${item.title}${opt ? ` → ${opt.name}` : ""}`);
    },
  });
  // Scroll the panel's list when dragging near its ends.
  const listScroll = (e: DragEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), y = e.clientY;
    if (y < r.top + 50) e.currentTarget.scrollTop -= 12; else if (y > r.bottom - 50) e.currentTarget.scrollTop += 12;
  };
  return (
    <div className="ck-tray" aria-label="Drop the idea on a checklist type">
      <b>Drop “{idea?.title || "idea"}” on a type</b>
      <small className="muted">Rest on an item to see its types, or drop on the item itself</small>
      {items.length === 0 ? <p className="muted">No checklist items in {room.name} yet.</p> : (
        <div className="ck-tray-list" onDragOver={listScroll}>
          {items.map((c) => (
            <div key={c.id} className="ck-tray-item">
              <div className={`ck-tray-row${over === c.id ? " drop" : ""}`} {...target(c.id, c)}>
                <span>{c.title}</span><small className="muted">{openId === c.id ? "whole item" : `${c.options.filter((o) => o.state !== "no").length} types ▸`}</small>
              </div>
              {openId === c.id && c.options.filter((o) => o.state !== "no").map((o) => (
                <div key={o.id} className={`ck-tray-opt${over === o.id ? " drop" : ""}${o.state === "yes" ? " yes" : ""}`} {...target(o.id, c, o)}>{o.name}</div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
