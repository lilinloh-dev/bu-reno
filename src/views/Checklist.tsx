import { useState } from "react";
import { remove, save, uid, useApp } from "../store";
import type { CheckItem, CheckOption, CheckState, Product, Room } from "../types";
import { confirmDelete } from "../ui";
import { kindFor, suggestOptions, templateFor } from "../checklist";

const newOption = (name: string): CheckOption => ({ id: uid(), name, state: "open" });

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

function Row({ item, room, products }: { item: CheckItem; room: Room; products: Product[] }) {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState("");
  const [notes, setNotes] = useState<string | null>(null);
  const put = (p: Partial<CheckItem>) => save("checklist", { ...item, ...p });
  const expanded = item.state === "yes" ? !open : open; // ticked items open by default; the chevron flips it
  const picked = item.options.filter((o) => o.state === "yes");
  const struck = item.state === "no";
  const setOpt = (id: string, p: Partial<CheckOption>) => put({ options: item.options.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const addOption = () => {
    const name = adding.trim();
    if (!name) return;
    put({ options: [...item.options, newOption(name)] });
    setAdding("");
  };
  const rename = () => { const t = window.prompt("Rename", item.title)?.trim(); if (t) put({ title: t }); };
  const listed = (o: CheckOption) => products.find((p) => p.name.toLowerCase() === productName(item, o).toLowerCase());
  const toFurniture = (o: CheckOption) => {
    const name = productName(item, o);
    save("products", { id: uid(), name, kind: kindFor(`${item.title} ${o.name}`), roomId: room.id, status: "considering", necessity: "need", images: [], by: user.name, createdAt: Date.now() });
  };

  return (
    <li className={`ck-item ${item.state}`}>
      <div className="ck-row">
        <Marks state={item.state} label={item.title} onChange={(state) => { put({ state }); setOpen(false); }} />
        <button type="button" className="ck-title" aria-expanded={expanded} onClick={() => setOpen(!open)}>
          <span className="ck-name">{item.title}</span>
          {!struck && picked.length > 0 && <span className="ck-picked">{picked.map((o) => o.name).join(", ")}</span>}
          {struck && <span className="ck-picked">Not having</span>}
          <span className="ck-count muted">{item.options.length ? `${item.options.length} option${item.options.length === 1 ? "" : "s"}` : ""} {expanded ? "▴" : "▾"}</span>
        </button>
      </div>
      {expanded && (
        <div className="ck-body">
          {item.options.length > 0 && (
            <ul className={`ck-options${struck ? " struck" : ""}`}>
              {item.options.map((o) => {
                const inList = o.state === "yes" && !struck && listed(o);
                return (
                  <li key={o.id} className={`ck-opt ${struck ? "no" : o.state}`}>
                    <Marks small state={struck ? "no" : o.state} label={o.name} onChange={(state) => (struck ? put({ state: "yes", options: item.options.map((x) => (x.id === o.id ? { ...x, state } : x)) }) : setOpt(o.id, { state }))} />
                    <span className="ck-opt-name">{o.name}</span>
                    {o.state === "yes" && !struck && (inList
                      ? <span className="pill nice" title="Already on the furniture list">On list</span>
                      : <button type="button" className="link ck-add-buy" title="Add to this room's furniture list" onClick={() => toFurniture(o)}>+ Furniture</button>)}
                    <button type="button" className="icon ck-del" aria-label={`Remove ${o.name}`} title="Remove" onClick={() => put({ options: item.options.filter((x) => x.id !== o.id) })}>×</button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="ck-add">
            <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addOption()} placeholder={`Add a type of ${item.title.toLowerCase()}…`} aria-label={`Add an option to ${item.title}`} />
            <button type="button" disabled={!adding.trim()} onClick={addOption}>Add</button>
          </div>
          <textarea className="ck-notes" rows={notes !== null || item.notes ? 2 : 1} value={notes ?? item.notes ?? ""} placeholder="Notes: what to consider, sizes, what we agreed…"
            onChange={(e) => setNotes(e.target.value)} onBlur={() => { if (notes !== null && notes !== (item.notes || "")) put({ notes }); setNotes(null); }} aria-label={`Notes on ${item.title}`} />
          <div className="ck-tools">
            <button type="button" className="link" onClick={rename}>Rename</button>
            {item.options.some((o) => o.state !== "open") && <button type="button" className="link" onClick={() => put({ options: item.options.map((o) => ({ ...o, state: "open" })) })}>Clear choices</button>}
            <button type="button" className="link danger" onClick={() => confirmDelete(`"${item.title}" from the checklist`) && remove("checklist", item.id)}>Remove item</button>
          </div>
        </div>
      )}
    </li>
  );
}

/** A room's checklist: decisions to make (Fan, Bed frame…), each with the types to choose between. */
export default function Checklist({ room }: { room: Room }) {
  const { checklist, products, user } = useApp();
  const [adding, setAdding] = useState("");
  const [hideStruck, setHideStruck] = useState(() => localStorage.getItem("reno.ckHide") === "1");
  const [picking, setPicking] = useState(false);
  const items = checklist.filter((c) => c.roomId === room.id).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  const roomProducts = products.filter((p) => p.roomId === room.id);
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
  const shown = hideStruck ? items.filter((i) => i.state !== "no") : items;

  return (
    <div className="ck" data-tour="checklist">
      <div className="bar tour-head">
        <h2 className="section">Checklist</h2>
        {items.length > 0 && <span className="muted ck-sum">{decided} of {items.length} decided · ✓ {yes} · ✕ {no}</span>}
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

      {shown.length > 0 && <ul className="card ck-list">{shown.map((i) => <Row key={i.id} item={i} room={room} products={roomProducts} />)}</ul>}

      <div className="ck-add ck-add-item">
        <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustom()} placeholder="Add a decision, e.g. Fan, Bed frame, Curtains…" aria-label="Add a checklist item" />
        <button type="button" disabled={!adding.trim()} onClick={addCustom}>Add</button>
      </div>
    </div>
  );
}
