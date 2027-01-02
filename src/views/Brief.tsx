import { useState } from "react";
import { BRIEF_KINDS, briefGroups, briefText } from "../brief";
import { reportError, saveHome, uid, useApp } from "../store";
import type { BriefItem, BriefKind } from "../types";
import { confirmDelete, EditableText } from "../ui";

const KINDS = Object.keys(BRIEF_KINDS) as BriefKind[];

/** Our needs and wants for the home, by room: read it at a meeting, or copy it to send to an ID. */
export default function Brief() {
  const { home, rooms } = useApp();
  const list = home.brief || [];
  const groups = briefGroups(list);
  const sections = [...new Set([...groups, ...[...rooms].sort((a, b) => a.order - b.order).map((r) => r.name)])];
  const put = (brief: BriefItem[]) => saveHome({ brief });
  const change = (id: string, patch: Partial<BriefItem>) => put(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const [show, setShow] = useState<BriefKind | "all">("all");
  const [text, setText] = useState("");
  const [kind, setKind] = useState<BriefKind>("need");
  const [group, setGroup] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const [copied, setCopied] = useState(false);
  const hasPrivate = list.some((x) => x.private);
  const [withPrivate, setWithPrivate] = useState(false);
  const add = () => {
    const t = text.trim();
    if (!t) return;
    const g = (group === "+" ? newGroup.trim() : group) || sections[0] || "General";
    put([...list, { id: uid(), group: g, kind, text: t }]);
    setText("");
    if (group === "+") { setGroup(g); setNewGroup(""); }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(briefText(list, withPrivate));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      reportError("Couldn't copy here. Try again, or open the app in your browser.");
    }
  };
  const seen = list.filter((x) => show === "all" || x.kind === show);
  return (
    <section>
      <h1>Our brief</h1>
      <p className="lede">What we need, want and haven't decided, for every ID to quote on. Tap a line to change it.</p>
      <div className="bar brief-bar">
        <select className="compact" value={show} onChange={(e) => setShow(e.target.value as typeof show)} aria-label="Show">
          <option value="all">Show all ({list.length})</option>
          {KINDS.map((k) => <option key={k} value={k}>{BRIEF_KINDS[k]} ({list.filter((x) => x.kind === k).length})</option>)}
        </select>
        <span className="grow" />
        {hasPrivate && <label className="check"><input type="checkbox" checked={withPrivate} onChange={(e) => setWithPrivate(e.target.checked)} />Include 🔒 lines</label>}
        <button type="button" disabled={!list.length} onClick={copy}>{copied ? "Copied ✓" : "Copy to send"}</button>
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
          </section>
        ))}
        {!seen.length && <p className="muted">{list.length ? "Nothing of this type yet." : "Nothing in the brief yet. Add the first line below, or ask Claude to fill it in."}</p>}
      </div>
      <div className="idq-add brief-add">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a need or want…" aria-label="New brief line" />
        <select className="compact" value={kind} onChange={(e) => setKind(e.target.value as BriefKind)} aria-label="Type">
          {KINDS.map((k) => <option key={k} value={k}>{BRIEF_KINDS[k]}</option>)}
        </select>
        <select className="compact" value={group || sections[0] || ""} onChange={(e) => setGroup(e.target.value)} aria-label="Section">
          {sections.map((g) => <option key={g}>{g}</option>)}
          <option value="+">New section…</option>
        </select>
        {group === "+" && <input value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="Section name" aria-label="Section name" />}
        <button type="button" disabled={!text.trim()} onClick={add}>Add</button>
      </div>
    </section>
  );
}
