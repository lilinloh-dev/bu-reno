import { useEffect, useMemo, useState } from "react";
import { isGuest, load, remove, save, uid, useApp } from "../store";
import { changesBetween, firstVersion, inOrder, layoutPieces, type Change } from "../layouts";
import { FLAT, openingsFor, type Pt } from "../model3d";
import type { Piece } from "../furniture3d";
import type { LayoutPiece, LayoutVersion } from "../types";
import { Field, Modal } from "../ui";

const KIND: Record<Change["kind"], string> = { added: "Added", removed: "Removed", moved: "Changed", hidden: "Hidden", shown: "Shown" };
const path = (p: Pt[]) => `M${p.map(([x, y]) => `${x} ${y}`).join("L")}Z`;
const WALLS = [FLAT.outer, ...FLAT.holes].map(path).join("");
const when = (t: number) => new Date(t).toLocaleString("en-SG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Version 1 is saved the first time either of you opens the 3D view or the mood board. */
export function useFirstVersion() {
  const { layouts } = useApp(), none = !layouts?.length;
  useEffect(() => { if (none && !isGuest()) firstVersion().then((v) => v && load()).catch(() => {}); }, [none]);
}

const Box = ({ p, className }: { p: LayoutPiece; className: string }) => <rect className={className} x={-p.w / 2} y={-p.d / 2} width={p.w} height={p.d} transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`} />;

/** The layout from above, with what changed drawn over it and numbered as in the list. */
function LayoutPlan({ version, changes, active, onActive }: { version: Pick<LayoutVersion, "pieces" | "yardOpen">; changes: Change[]; active: number | null; onActive: (i: number | null) => void }) {
  const changed = new Set(changes.map((c) => c.to?.k));
  // Anything overhead would hide what's under it.
  const still = version.pieces.filter((p) => !p.off && !changed.has(p.k) && p.cat !== "Ceiling & lights" && p.cat !== "Aircon & fans").sort((a, b) => b.w * b.d - a.w * a.d);
  return (
    <svg className="lay-plan" viewBox="-250 -250 15300 10300" role="img" aria-label={`Layout plan with ${changes.length} changes marked`}>
      <defs><marker id="lay-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" /></marker></defs>
      <path className="lay-floor" d={path(FLAT.outer)} />
      {still.map((p) => <Box key={p.k} p={p} className="lay-still" />)}
      <path className="lay-wall" d={WALLS} fillRule="evenodd" />
      {openingsFor(version.yardOpen).map((o, i) => <rect key={i} className={`lay-open ${o.kind}`} x={o.x0} y={o.y0} width={o.x1 - o.x0} height={o.y1 - o.y0} />)}
      {changes.map((c, i) => {
        const { from, to } = c, p = to ?? from;
        if (!p) return null;
        const far = from && to && Math.hypot(to.x - from.x, to.y - from.y) > 250;
        const mark = far ? from : p; // the arrow runs from the number to the new place
        return (
          <g key={i} className={`lay-change ${c.kind}${active === i ? " on" : ""}${active !== null && active !== i ? " dim" : ""}`} onMouseEnter={() => onActive(i)} onMouseLeave={() => onActive(null)} onClick={() => onActive(i)}>
            <title>{`${c.label}: ${c.text}`}</title>
            {from && c.kind !== "hidden" && c.kind !== "shown" && <Box p={from} className="was" />}
            {to && <Box p={to} className="now" />}
            {far && <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} markerEnd="url(#lay-arrow)" />}
            <circle cx={mark.x} cy={mark.y} r={190} /><text x={mark.x} y={mark.y}>{i + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}

function ChangeList({ changes, active, onActive }: { changes: Change[]; active?: number | null; onActive?: (i: number | null) => void }) {
  return (
    <ol className="lay-list">
      {changes.map((c, i) => (
        <li key={i} className={active === i ? "on" : ""} onMouseEnter={() => onActive?.(i)} onMouseLeave={() => onActive?.(null)}>
          <span className={`lay-tag ${c.kind}`}>{KIND[c.kind]}</span> <b>{c.label}</b><br /><span className="muted">{c.text}</span>
        </li>
      ))}
    </ol>
  );
}

const useNames = () => {
  const { rooms } = useApp();
  return useMemo(() => { const by = new Map(rooms.map((r) => [r.id, r.name])); return (id: string) => by.get(id) ?? id.replace(/^r_/, "").replace(/_/g, " "); }, [rooms]);
};

/** In the mood board: every saved layout, and what each changed, on the plan and in words. */
export default function LayoutHistory({ onOpen3d }: { onOpen3d: () => void }) {
  const { layouts } = useApp();
  useFirstVersion();
  const names = useNames(), versions = useMemo(() => inOrder(layouts), [layouts]);
  const [picked, setPicked] = useState<string | null>(null);
  const [against, setAgainst] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const at = Math.max(0, picked ? versions.findIndex((v) => v.id === picked) : versions.length - 1), version = versions[at];
  const before = versions.slice(0, at).find((v) => v.id === against) ?? versions[at - 1];
  const changes = useMemo(() => (version && before ? changesBetween(before, version, names) : []), [version, before, names]);
  const counts = useMemo(() => versions.map((v, i) => (i ? changesBetween(versions[i - 1], v, names).length : 0)), [versions, names]);
  if (!version) return null;
  const pick = (id: string) => { setPicked(id); setAgainst(null); setActive(null); };
  const last = at === versions.length - 1 && at > 0;
  return (
    <section className="card lay">
      <div className="bar tight">
        <div className="grow"><h2>Layout versions</h2><p className="muted">{isGuest() ? "How our layout has changed, version by version." : "Save a new one from the 3D view with “Update layout in mood board”."}</p></div>
        <button onClick={onOpen3d}>🧊 Open 3D view</button>
      </div>
      <div className="lay-tabs" role="group" aria-label="Versions">
        {versions.map((v, i) => (
          <button key={v.id} className={i === at ? "on" : ""} aria-pressed={i === at} onClick={() => pick(v.id)}>
            <b>Version {i + 1}{i === versions.length - 1 ? " (latest)" : ""}</b>
            <small>{when(v.createdAt)}{v.by ? ` · ${v.by}` : ""}</small>
            <small>{i ? `${counts[i]} change${counts[i] === 1 ? "" : "s"}` : `${v.pieces.length} pieces`}</small>
          </button>
        )).reverse()}
      </div>
      <div className="lay-body">
        <LayoutPlan version={version} changes={changes} active={active} onActive={setActive} />
        <div>
          <h3>Version {at + 1}</h3>
          {version.note && <p>{version.note}</p>}
          {before ? (
            <>
              <label className="lay-vs">What changed since{" "}
                <select className="compact" value={before.id} onChange={(e) => { setAgainst(e.target.value); setActive(null); }}>
                  {versions.slice(0, at).map((v, i) => <option key={v.id} value={v.id}>version {i + 1}</option>).reverse()}
                </select>
              </label>
              {changes.length ? <ChangeList changes={changes} active={active} onActive={setActive} /> : <p className="muted">Nothing: the two are the same.</p>}
              {changes.length > 0 && <p className="lay-key muted"><span className="added" /> added <span className="moved" /> changed <span className="removed" /> removed or where it was <span className="hidden" /> hidden</p>}
            </>
          ) : <p className="muted">The first version, with {version.pieces.length} pieces. Later versions show what changed from here.</p>}
          {last && !isGuest() && <button className="link danger" onClick={() => { if (window.confirm(`Delete version ${at + 1} from the history? The 3D view stays as it is.`)) { remove("layouts", version.id); setPicked(null); } }}>Delete this version</button>}
        </div>
      </div>
    </section>
  );
}

/** From the 3D view: shows what changed since the last version, and saves the layout as the next one. */
export function UpdateLayout({ placed, off, yardOpen, onClose }: { placed: Piece[]; off: Set<string>; yardOpen: boolean; onClose: () => void }) {
  const { layouts, user } = useApp();
  const names = useNames();
  const [note, setNote] = useState("");
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const versions = inOrder(layouts), last = versions[versions.length - 1];
  const now = { pieces: layoutPieces(placed, off), yardOpen };
  const changes = last ? changesBetween(last, now, names) : [];
  const go = async () => {
    setBusy(true);
    const ok = await save("layouts", { id: uid(), createdAt: Date.now(), by: user.name, ...(note.trim() ? { note: note.trim() } : {}), ...now });
    setBusy(false);
    if (ok) setDone(versions.length + 1);
  };
  return (
    <div className="over-3d">
      <Modal title="Update layout in mood board" onClose={onClose} footer={done || !changes.length ? <button className="primary" onClick={onClose}>Done</button> : <><button onClick={onClose}>Cancel</button><button className="primary" disabled={busy} onClick={go}>Save as version {versions.length + 1}</button></>}>
        {done ? <p>Saved as version {done}. See it in Rooms → Mood board, under Layout versions.</p>
          : !last ? <p>Version 1 is still being saved. Try again in a moment.</p>
          : !changes.length ? <p>Nothing has changed since version {versions.length}. Move, hide or place something first.</p>
          : <>
            <p>{changes.length} change{changes.length > 1 ? "s" : ""} since version {versions.length}:</p>
            <ChangeList changes={changes} />
            <Field label="Note (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Sofa closer to the TV" /></Field>
          </>}
      </Modal>
    </div>
  );
}
