import { useState } from "react";
import { idQuestions } from "../idquestions";
import { saveHome, uid, useApp } from "../store";
import type { IdQuestion } from "../types";
import { confirmDelete, EditableText, Modal } from "../ui";

/** The standing list of questions to ask, to open at every meeting with an ID. */
export default function IdQuestions({ onClose }: { onClose: () => void }) {
  const { home } = useApp();
  const list = idQuestions(home);
  const groups = [...new Set(list.map((q) => q.group))];
  const put = (idQuestions: IdQuestion[]) => saveHome({ idQuestions });
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const add = () => {
    const t = text.trim();
    if (!t) return;
    put([...list, { id: uid(), text: t, group: (group === "+" ? newGroup.trim() : group) || groups[0] || "General" }]);
    setText("");
    if (group === "+" && newGroup.trim()) { setGroup(newGroup.trim()); setNewGroup(""); }
  };
  return (
    <Modal title="Questions to ask the ID" onClose={onClose} wide>
      <p className="muted small">Ask every ID the same, so their answers compare. Tap a question to change it.</p>
      <div className="idq">
        {groups.map((g) => (
          <section key={g}>
            <h3>{g}</h3>
            <ol>
              {list.filter((q) => q.group === g).map((q) => (
                <li key={q.id}>
                  <div>
                    <EditableText value={q.text} label="Question" onSave={(t) => put(list.map((x) => (x.id === q.id ? { ...x, text: t } : x)))} />
                    <button type="button" className="icon ck-del" aria-label={`Remove: ${q.text}`} title="Remove" onClick={() => { if (confirmDelete(`"${q.text}"`)) put(list.filter((x) => x.id !== q.id)); }}>×</button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <div className="idq-add">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a question to ask…" aria-label="New question" />
        <select className="compact" value={group || groups[0] || ""} onChange={(e) => setGroup(e.target.value)} aria-label="Section">
          {groups.map((g) => <option key={g}>{g}</option>)}
          <option value="+">New section…</option>
        </select>
        {group === "+" && <input value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="Section name" aria-label="Section name" />}
        <button type="button" disabled={!text.trim()} onClick={add}>Add</button>
      </div>
    </Modal>
  );
}
