import { useState } from "react";
import { BRIEF_KINDS, briefGroups, briefSummary, briefText } from "../brief";
import { reportError, saveHome, uid, useApp } from "../store";
import type { BriefFact, BriefItem, BriefKind, Product } from "../types";
import { confirmDelete, EditableText } from "../ui";
import { inRoom, PRODUCT_STATUS } from "./Products";

const KINDS = Object.keys(BRIEF_KINDS) as BriefKind[];

/** The key facts for an ID, at the top: tap a name or value to change it, add and remove rows. */
function Summary() {
  const { home } = useApp();
  const facts = briefSummary(home);
  const put = (briefSummary: BriefFact[]) => saveHome({ briefSummary });
  const change = (id: string, patch: Partial<BriefFact>) => put(facts.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  return (
    <div className="brief-facts">
      <h2>Summary</h2>
      <ul>
        {facts.map((f) => (
          <li key={f.id}>
            <EditableText className="brief-fact-name" value={f.k} label="Name" onSave={(k) => change(f.id, { k })} />
            <input key={f.v} defaultValue={f.v} placeholder="Tap to fill in" aria-label={f.k} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== f.v) change(f.id, { v }); }} />
            <button type="button" className="icon ck-del" aria-pressed={!!f.private} aria-label={`Leave out when copying: ${f.k}`} title={f.private ? "Left out when copying. Tap to include it" : "Tap to leave this out when copying"} onClick={() => change(f.id, { private: !f.private })}>{f.private ? "🔒" : "🔓"}</button>
            <button type="button" className="icon ck-del" aria-label={`Remove: ${f.k}`} title="Remove" onClick={() => { if (confirmDelete(`"${f.k}"`)) put(facts.filter((y) => y.id !== f.id)); }}>×</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => put([...facts, { id: uid(), k: "New detail", v: "" }])}>+ Add a detail</button>
    </div>
  );
}

/** Our needs and wants for the home, by room: read it at a meeting, or copy it to send to an ID. */
export default function Brief() {
  const { home, rooms, products } = useApp();
  const list = home.brief || [];
  const groups = briefGroups(list);
  const sections = [...new Set([...groups, ...[...rooms].sort((a, b) => a.order - b.order).map((r) => r.name)])];
  const put = (brief: BriefItem[]) => saveHome({ brief });
  const change = (id: string, patch: Partial<BriefItem>) => put(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  /** What we're buying for a section: the Buy list items in the room of the same name. */
  const toBuy = (g: string): Product[] => {
    const room = rooms.find((x) => x.name === g);
    if (!room) return [];
    const id = g === "Whole home" ? "home" : room.id;
    return products.filter((p) => p.status !== "dropped" && (inRoom(p, id) || inRoom(p, room.id))).sort((a, b) => (a.necessity === "need" ? 0 : 1) - (b.necessity === "need" ? 0 : 1) || a.name.localeCompare(b.name));
  };
  /** The one area shown; "" = all of them. */
  const [picked, setArea] = useState("");
  const area = groups.includes(picked) ? picked : "";
  const [show, setShow] = useState<BriefKind | "all">("all");
  const [text, setText] = useState("");
  const [kind, setKind] = useState<BriefKind>("need");
  const [group, setGroup] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const [copied, setCopied] = useState(false);
  const inArea = list.filter((x) => !area || x.group === area);
  const facts = area ? [] : briefSummary(home);
  const hasPrivate = inArea.some((x) => x.private) || facts.some((f) => f.private && f.v);
  const [withPrivate, setWithPrivate] = useState(false);
  const add = () => {
    const t = text.trim();
    if (!t) return;
    const g = (group === "+" ? newGroup.trim() : group) || area || sections[0] || "General";
    put([...list, { id: uid(), group: g, kind, text: t }]);
    setText("");
    if (group === "+") { setGroup(g); setNewGroup(""); }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(briefText(inArea, withPrivate, facts));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      reportError("Couldn't copy here. Try again, or open the app in your browser.");
    }
  };
  const seen = inArea.filter((x) => show === "all" || x.kind === show);
  return (
    <section>
      <h1>Our brief</h1>
      <p className="lede">What we need, want and haven't decided, for every ID to quote on. Tap a line to change it.</p>
      <Summary />
      <div className="chips" role="group" aria-label="Area">
        {["", ...groups].map((g) => (
          <button key={g} type="button" className={`chip${area === g ? " on" : ""}`} aria-pressed={area === g} onClick={() => { setArea(g); setGroup(g); }}>
            {g || "All areas"}<span>{g ? list.filter((x) => x.group === g).length : list.length}</span>
          </button>
        ))}
      </div>
      <div className="bar brief-bar">
        <select className="compact" value={show} onChange={(e) => setShow(e.target.value as typeof show)} aria-label="Show">
          <option value="all">Show all ({inArea.length})</option>
          {KINDS.map((k) => <option key={k} value={k}>{BRIEF_KINDS[k]} ({inArea.filter((x) => x.kind === k).length})</option>)}
        </select>
        <span className="grow" />
        {hasPrivate && <label className="check"><input type="checkbox" checked={withPrivate} onChange={(e) => setWithPrivate(e.target.checked)} />Include 🔒 lines</label>}
        <button type="button" disabled={!inArea.length} onClick={copy}>{copied ? "Copied ✓" : area ? `Copy ${area}` : "Copy to send"}</button>
      </div>
      <div className="idq brief">
        {briefGroups(seen).map((g) => (
          <section key={g}>
            <h3>{g}</h3>
            <ul>
              {seen.filter((x) => x.group === g).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)).map((x) => (
                <li key={x.id}>
                  <div>
                    <select className={`compact brief-kind ${x.kind}`} value={x.kind} onChange={(e) => change(x.id, { kind: e.target.value as BriefKind })} aria-label={`Type: ${x.text}`}>
                      {KINDS.map((k) => <option key={k} value={k}>{BRIEF_KINDS[k]}</option>)}
                    </select>
                    <EditableText value={x.text} label="Brief line" onSave={(t) => change(x.id, { text: t })} />
                    <button type="button" className="icon ck-del" aria-pressed={!!x.private} aria-label={`Leave out when copying: ${x.text}`} title={x.private ? "Left out when copying. Tap to include it" : "Tap to leave this out when copying"} onClick={() => change(x.id, { private: !x.private })}>{x.private ? "🔒" : "🔓"}</button>
                    <button type="button" className="icon ck-del" aria-label={`Remove: ${x.text}`} title="Remove" onClick={() => { if (confirmDelete(`"${x.text}"`)) put(list.filter((y) => y.id !== x.id)); }}>×</button>
                  </div>
                </li>
              ))}
            </ul>
            {show === "all" && toBuy(g).length > 0 && (
              <div className="brief-buy">
                <h4>🛒 Appliances & furniture</h4>
                <ul>{toBuy(g).map((p) => (
                  <li key={p.id}><span><b>{p.name}</b>{(p.brand || p.model) && <small className="muted"> {[p.brand, p.model].filter(Boolean).join(" ")}</small>}</span>
                    <span className="muted small">{p.necessity === "nice" ? "Nice to have" : "Need"} · {PRODUCT_STATUS[p.status]}</span></li>
                ))}</ul>
              </div>
            )}
          </section>
        ))}
        {!seen.length && <p className="muted">{list.length ? "Nothing of this type yet." : "Nothing in the brief yet. Add the first line below, or ask Claude to fill it in."}</p>}
      </div>
      <div className="idq-add brief-add">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a need or want…" aria-label="New brief line" />
        <select className="compact" value={kind} onChange={(e) => setKind(e.target.value as BriefKind)} aria-label="Type">
          {KINDS.map((k) => <option key={k} value={k}>{BRIEF_KINDS[k]}</option>)}
        </select>
        <select className="compact" value={group || area || sections[0] || ""} onChange={(e) => setGroup(e.target.value)} aria-label="Section">
          {sections.map((g) => <option key={g}>{g}</option>)}
          <option value="+">New section…</option>
        </select>
        {group === "+" && <input value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="Section name" aria-label="Section name" />}
        <button type="button" disabled={!text.trim()} onClick={add}>Add</button>
      </div>
    </section>
  );
}
