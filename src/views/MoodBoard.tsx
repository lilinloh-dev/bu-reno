import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, HttpError, imgUrl, reportError, saveHome, useApp } from "../store";
import { buildBoard, cleanPalette, DEFAULT_BOARD, inkOn, type Board, type BoardIdea, type BoardShare } from "../board";
import type { Idea, IdeaStatus, Swatch } from "../types";
import HomeMap, { SharedMap } from "./HomeMap";
import { Field, Lightbox, Modal } from "../ui";
import RoomExplorer from "./RoomExplorer";
import LayoutHistory from "./LayoutHistory";
import { hasModel } from "../model3d";

const Room3D = lazy(() => import("./Room3D"));

const STATUS: Record<IdeaStatus, string> = { considering: "Considering", decided: "Decided", rejected: "Dropped" };
/** A note written as "- " bullets becomes a list; anything else stays a paragraph. */
function Lines({ text, className }: { text?: string; className?: string }) {
  if (!text) return null;
  const lines = text.split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
  if (lines.length === 1) return <p className={className}>{lines[0]}</p>;
  return <ul className={className}>{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>;
}

function Card({ idea, img, onEdit }: { idea: BoardIdea; img: (id: string) => string; onEdit?: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <article className={`mb-card ${idea.status}`}>
      {idea.images.length > 0 && (
        <button type="button" className="mb-cover" onClick={() => setOpen(0)} aria-label={`Photos of ${idea.title}`}>
          <img src={img(idea.images[0])} alt="" loading="lazy" />
          {idea.images.length > 1 && <span className="badge">+{idea.images.length - 1}</span>}
        </button>
      )}
      <div className="mb-body">
        <div className="mb-head">
          <h4>{idea.title}</h4>
          <span className={`pill ${idea.status}`}>{STATUS[idea.status]}</span>
        </div>
        <Lines className="mb-why" text={idea.motivation} />
        <Lines text={idea.details} />
        {(idea.worries || idea.pending) && (
          <details className="mb-more">
            <summary>Concerns and open questions</summary>
            {idea.worries && <div className="note worry"><b>Our concerns</b><Lines text={idea.worries} /></div>}
            {idea.pending && <div className="note pending"><b>Still to decide</b><Lines text={idea.pending} /></div>}
          </details>
        )}
        {onEdit && <button type="button" className="link mb-edit" onClick={onEdit}>Edit</button>}
      </div>
      {open !== null && <Lightbox ids={idea.images} start={open} toUrl={img} onClose={() => setOpen(null)} />}
    </article>
  );
}

/** The look: style in words and the palette as swatches, on a dark band. */
function StyleBand({ board, title, onEditStyle }: { board: Board; title: string; onEditStyle?: () => void }) {
  const h = board.home;
  const meta = [h.type, h.area].filter(Boolean).join(" · ");
  return (
    <header className="mb-band">
      <div className="mb-band-text">
        {meta && <p className="mb-meta">{meta}</p>}
        <h1>{title}</h1>
        {h.style ? <p>{h.style}</p> : onEditStyle && <p className="mb-dim">Describe the look you're going for, and add its colours.</p>}
        {onEditStyle && <button type="button" className="mb-band-btn" onClick={onEditStyle}>{h.style || h.palette.length ? "Edit style and colours" : "Add style and colours"}</button>}
      </div>
      {h.palette.length > 0 && (
        <ul className="mb-palette" aria-label="Colours and materials">
          {h.palette.map((s, i) => (
            <li key={i} style={{ background: s.hex, color: inkOn(s.hex) }}>
              <b>{s.name}</b>{s.use && <span>{s.use}</span>}
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}

/** One room's ideas, with status chips when they're mixed. */
function RoomIdeas({ all, img, onEdit }: { all: BoardIdea[]; img: (id: string) => string; onEdit?: (id: string) => void }) {
  const [status, setStatus] = useState<"all" | IdeaStatus>("all");
  const shown = all.filter((i) => status === "all" || i.status === status);
  return (
    <>
      {new Set(all.map((i) => i.status)).size > 1 && (
        <div className="chips" aria-label="Show">
          {(["all", "decided", "considering", "rejected"] as const).map((k) => {
            const n = k === "all" ? all.length : all.filter((i) => i.status === k).length;
            if (!n) return null;
            return <button key={k} className={`chip${status === k ? " on" : ""}`} aria-pressed={status === k} onClick={() => setStatus(k)}>{k === "all" ? "All" : STATUS[k]}<span>{n}</span></button>;
          })}
        </div>
      )}
      <div className="mb-cards">{shown.map((i) => <Card key={i.id} idea={i} img={img} onEdit={onEdit && (() => onEdit(i.id))} />)}</div>
    </>
  );
}

/** The board: the look, where the home is, then the plan with a tile per room around it, then the picked room's ideas. */
export function BoardView({ board, img, title, map, onEdit, onEditStyle }: {
  board: Board; img: (id: string) => string; title: string; map?: ReactNode; onEdit?: (id: string) => void; onEditStyle?: () => void;
}) {
  const ofRoom = (id: string) => board.ideas.filter((i) => i.roomId === id);
  const stat = (id: string) => {
    const list = ofRoom(id), decided = list.filter((i) => i.status === "decided").length, cover = list.find((i) => i.images.length)?.images[0];
    return { count: list.length, cover: cover && img(cover), sub: `${list.length} idea${list.length === 1 ? "" : "s"}${decided ? ` · ${decided} decided` : ""}` };
  };
  return (
    <div className="mb-wrap">
      <StyleBand board={board} title={title} onEditStyle={onEditStyle} />
      {map}
      {board.rooms.length ? (
        <RoomExplorer rooms={board.rooms} stat={stat} hint="Tap a room to see its ideas." colours={board.home.palette.map((s) => s.hex)}>
          {(room) => <RoomIdeas all={ofRoom(room.id)} img={img} onEdit={onEdit} />}
        </RoomExplorer>
      ) : <p className="muted">No ideas on the board yet.</p>}
    </div>
  );
}

/** Edit the look: a few words on the style, and its colours and materials. */
function StyleForm({ onClose }: { onClose: () => void }) {
  const { home } = useApp();
  const [style, setStyle] = useState(home.style || "");
  const [pal, setPal] = useState<Swatch[]>(() => cleanPalette(home.palette));
  const up = (i: number, p: Partial<Swatch>) => setPal((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const submit = () => { saveHome({ style: style.trim(), palette: cleanPalette(pal.filter((s) => s.name.trim())) }); onClose(); };
  return (
    <Modal title="Style and colours" onClose={onClose} footer={<><span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" onClick={submit}>Save</button></>}>
      <Field label="Overall style" hint="Shown on the mood board and used in every room render."><textarea rows={3} value={style} onChange={(e) => setStyle(e.target.value)} placeholder="e.g. Japandi with warm oak, oatmeal walls and soft indirect light" /></Field>
      <div className="field"><span>Colours and materials</span>
        {pal.map((s, i) => (
          <div className="mb-swatch-row" key={i}>
            <input type="color" value={s.hex} onChange={(e) => up(i, { hex: e.target.value })} aria-label={`Colour of ${s.name || "swatch"}`} />
            <input value={s.name} onChange={(e) => up(i, { name: e.target.value })} placeholder="Name, e.g. Royal Oak" aria-label="Name" />
            <input value={s.use || ""} onChange={(e) => up(i, { use: e.target.value })} placeholder="Where, e.g. floors" aria-label="Where it's used" />
            <button type="button" className="icon" aria-label="Remove" onClick={() => setPal((xs) => xs.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className="ghost" onClick={() => setPal((xs) => [...xs, { name: "", hex: "#d6c3a3" }])}>+ Colour</button>
      </div>
    </Modal>
  );
}

const shareUrl = (s: BoardShare) => `${location.origin}/board/${s.token}`;

/** The share link's controls, shown above the board in the app. */
function ShareBar({ share, setShare }: { share: BoardShare | null | undefined; setShare: (s: BoardShare | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const call = async (method: string, body?: object) => {
    setBusy(true);
    try {
      const r = await api<{ share: BoardShare | null }>("/api/board-share", { method, body: body && JSON.stringify(body) });
      setShare(r.share);
    } catch (e) { reportError(e instanceof Error ? e.message : "Couldn't change the share link"); }
    finally { setBusy(false); }
  };
  if (share === undefined) return null;
  if (!share) return (
    <div className="card mb-share">
      <div className="grow">
        <b>Share with your IDs</b>
        <p className="muted">A read-only link to this board, with no sign-in needed. It stays up to date as you change your ideas.</p>
      </div>
      <button className="primary" disabled={busy} onClick={() => call("PUT", {})}>Create share link</button>
    </div>
  );
  const url = shareUrl(share);
  const copy = () => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => reportError("Couldn't copy. Select the link and copy it."));
  return (
    <div className="card mb-share on">
      <div className="mb-share-link">
        <b>Shared with IDs</b>
        <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Share link" />
        <button onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
        <a className="button-like" href={url} target="_blank" rel="noreferrer">Open ↗</a>
      </div>
      <div className="mb-share-opts">
        <label className="check"><input type="checkbox" checked={share.hidePrices} disabled={busy} onChange={(e) => call("PUT", { hidePrices: e.target.checked })} />Hide prices</label>
        <label className="check"><input type="checkbox" checked={share.showDropped} disabled={busy} onChange={(e) => call("PUT", { showDropped: e.target.checked })} />Show dropped ideas</label>
        <label className="check"><input type="checkbox" checked={!!share.showMap} disabled={busy} onChange={(e) => call("PUT", { showMap: e.target.checked })} />Show map and block address</label>
        <span className="grow" />
        <button className="ghost" disabled={busy} onClick={() => window.confirm("Make a new link? The current one stops working.") && call("PUT", { renew: true })}>New link</button>
        <button className="ghost danger" disabled={busy} onClick={() => window.confirm("Stop sharing? The link stops working.") && call("DELETE")}>Stop sharing</button>
      </div>
    </div>
  );
}

/** The board in the Rooms tab: live from the app's data, shown exactly as the share link shows it. */
export default function MoodBoard({ onEdit }: { onEdit: (idea: Idea) => void }) {
  const { home, rooms, ideas } = useApp();
  const [share, setShare] = useState<BoardShare | null | undefined>(undefined);
  const [styling, setStyling] = useState(false);
  const [viewing3d, setViewing3d] = useState<string | null>(null);
  useEffect(() => { api<{ share: BoardShare | null }>("/api/board-share").then((r) => setShare(r.share), () => setShare(null)); }, []);
  const opts = share || DEFAULT_BOARD;
  const board = useMemo(() => buildBoard(home, rooms, ideas, opts), [home, rooms, ideas, opts.hidePrices, opts.showDropped]);
  const kept = ideas.filter((i) => i.offBoard).length;
  return (
    <>
      <ShareBar share={share} setShare={setShare} />
      <p className="muted mb-note">
        This is what IDs see{opts.hidePrices ? ", without prices" : ""}{opts.showDropped ? "" : " and without dropped ideas"}.
        {kept > 0 && ` ${kept} idea${kept > 1 ? "s are" : " is"} kept off the board.`} To keep one off, edit it.
      </p>
      <div className="card mb-3d">
        <div className="bar tight">
          <div className="grow"><b>Our flat in 3D</b><p className="muted">The same model as on the plan: layers, sunlight, doors and drawers. Only you two see this, not the share link.</p></div>
          <button className="primary" onClick={() => setViewing3d("flat")}>🧊 Whole flat in 3D</button>
        </div>
        <div className="mb-3d-rooms">{rooms.filter((r) => hasModel(r.id)).sort((a, b) => a.order - b.order).map((r) => <button key={r.id} className="chip" onClick={() => setViewing3d(r.id)}>{r.name}</button>)}</div>
      </div>
      <LayoutHistory onOpen3d={() => setViewing3d("flat")} />
      <BoardView board={board} img={imgUrl} title="Our renovation ideas" map={<HomeMap note={opts.showMap ? "The share link shows this map with the block only, not our unit number." : "Only you two see this map. To show IDs the block, tick “Show map and block address” under the share link."} />} onEditStyle={() => setStyling(true)} onEdit={(id) => { const i = ideas.find((x) => x.id === id); if (i) onEdit(i); }} />
      {styling && <StyleForm onClose={() => setStyling(false)} />}
      {viewing3d && (
        <Suspense fallback={<div className="tour"><div className="tour-wait"><span className="spinner big" /></div></div>}>
          <Room3D roomId={viewing3d} onClose={() => setViewing3d(null)} />
        </Suspense>
      )}
    </>
  );
}

/** The page an ID opens from the share link: no sign-in, refreshes itself. */
export function PublicBoard({ token }: { token: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<Board>(`/api/board/${encodeURIComponent(token)}`).then((b) => { setBoard(b); setError(""); }, (e) => {
    setError(e instanceof HttpError && e.status === 404 ? "This link has been turned off. Ask us for a new one." : "Couldn't load the board. Check your connection and try again.");
  }), [token]);
  useEffect(() => {
    document.title = "Our renovation ideas";
    const m = document.createElement("meta");
    m.name = "robots"; m.content = "noindex";
    document.head.appendChild(m);
    load();
    const refresh = () => document.visibilityState === "visible" && load();
    const t = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", refresh); m.remove(); };
  }, [load]);
  const img = useCallback((id: string) => `/api/board/${encodeURIComponent(token)}/img/${id}`, [token]);

  if (!board) return <main className="signin">{error ? <p>{error}</p> : <span className="spinner big" />}</main>;
  return (
    <main className="mb-page">
      {error && <p className="callout">{error}</p>}
      <BoardView board={board} img={img} title="Our renovation ideas" map={board.home.place && <SharedMap place={board.home.place} />} />
      <p className="muted mb-updated">Updated {new Date(board.updatedAt || Date.now()).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })}. This page keeps itself up to date.</p>
    </main>
  );
}
