import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, HttpError, imgUrl, reportError, saveHome, useApp } from "../store";
import { buildBoard, cleanPalette, DEFAULT_BOARD, inkOn, type Board, type BoardIdea, type BoardShare } from "../board";
import type { Idea, IdeaStatus, Swatch } from "../types";
import { Field, Lightbox, Modal } from "../ui";
import FloorPlan from "./FloorPlan";
import { PLAN_ROOMS } from "../plan";

const STATUS: Record<IdeaStatus, string> = { considering: "Considering", decided: "Decided", rejected: "Dropped" };
type Side = "left" | "right" | "under";

/** Rooms that aren't drawn on the plan sit beside the one they belong to. */
const near = (name: string) => (/shoe/i.test(name) ? "r_entrance" : /study/i.test(name) ? "r_living_dining" : undefined);
const centre = (id: string) => {
  const p = PLAN_ROOMS[id].poly;
  return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length];
};

/**
 * Each room's tile around the plan: rooms at the far left of the flat on the left, the far right on the
 * right, those in the middle to whichever side has fewer, top to bottom; rooms off the plan go under it.
 * `order` is the order Previous / Next walks through: Whole home first, then down the left, the right, the rest.
 */
function layout(board: Board) {
  const placed = board.rooms.map((r) => {
    const anchor = PLAN_ROOMS[r.id] ? r.id : near(r.name);
    const [x, y] = anchor ? centre(anchor) : [0, r.order];
    return { room: r, anchor, x, y: y + (anchor && anchor !== r.id ? 1 : 0), side: "under" as Side, whole: /whole/i.test(r.name) };
  });
  const count = { left: 0, right: 0, under: 0 };
  const onPlan = placed.filter((p) => p.anchor);
  for (const p of onPlan.filter((p) => p.x < 5000 || p.x > 10500)) { p.side = p.x < 5000 ? "left" : "right"; count[p.side]++; }
  for (const p of onPlan.filter((p) => p.x >= 5000 && p.x <= 10500).sort((a, b) => a.x - b.x)) { p.side = count.left <= count.right ? "left" : "right"; count[p.side]++; }
  const by = (side: Side) => placed.filter((p) => p.side === side).sort((a, b) => (side === "under" ? Number(b.whole) - Number(a.whole) || a.room.order - b.room.order : a.y - b.y));
  const sides = { left: by("left"), right: by("right"), under: by("under") };
  const order = [...sides.under.filter((p) => p.whole), ...sides.left, ...sides.right, ...sides.under.filter((p) => !p.whole)];
  return { sides, order };
}

/** A room's label on the plan: the plan's own short name, or its last word where even that won't fit (Service yard → Yard). */
function planLabel(id: string) {
  const r = PLAN_ROOMS[id];
  return r.label.length * 170 <= r.w - 200 ? r.label : r.label.split(" ").pop()!.replace(/^./, (c) => c.toUpperCase());
}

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

/** The board: the look, then the plan with a tile per room around it, then the picked room's ideas. */
export function BoardView({ board, img, title, onEdit, onEditStyle }: {
  board: Board; img: (id: string) => string; title: string; onEdit?: (id: string) => void; onEditStyle?: () => void;
}) {
  const { sides, order } = useMemo(() => layout(board), [board]);
  const [picked, setPicked] = useState<string | undefined>();
  const [status, setStatus] = useState<"all" | IdeaStatus>("all");
  const [drawing, setDrawing] = useState(true);
  const view = useRef<HTMLElement>(null);
  const current = order.find((p) => p.room.id === picked) || order[0];
  const ofRoom = (id: string) => board.ideas.filter((i) => i.roomId === id);

  const pick = (id: string, scroll = true) => {
    setPicked(id);
    setStatus("all");
    if (!scroll) return;
    requestAnimationFrame(() => {
      const top = view.current?.getBoundingClientRect().top ?? 0;
      if (top > window.innerHeight * 0.75 || top < 0) view.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  /** Tapping the plan opens that room, or the off-plan room drawn beside it. */
  const pickOnPlan = (id: string) => { const p = order.find((x) => x.room.id === id) || order.find((x) => x.anchor === id); if (p) pick(p.room.id); };

  const tile = (p: (typeof order)[number]) => {
    const list = ofRoom(p.room.id);
    const cover = list.find((i) => i.images.length)?.images[0];
    const decided = list.filter((i) => i.status === "decided").length;
    const on = p.room.id === current?.room.id;
    return (
      <button key={p.room.id} type="button" className={`mb-tile${on ? " on" : ""}`} aria-pressed={on} onClick={() => pick(p.room.id)}>
        {cover ? <img src={img(cover)} alt="" loading="lazy" /> : <span className="mb-tile-blank" style={{ background: board.home.palette[order.indexOf(p) % Math.max(1, board.home.palette.length)]?.hex }} />}
        <span className="mb-tile-text"><b>{p.room.name}</b><small>{list.length} idea{list.length === 1 ? "" : "s"}{decided ? ` · ${decided} decided` : ""}</small></span>
      </button>
    );
  };

  if (!current) return <><StyleBand board={board} title={title} onEditStyle={onEditStyle} /><p className="muted">No ideas on the board yet.</p></>;
  const all = ofRoom(current.room.id);
  const shown = all.filter((i) => status === "all" || i.status === status);
  const at = order.indexOf(current);
  const step = (d: number) => pick(order[(at + d + order.length) % order.length].room.id);

  return (
    <div className="mb-wrap">
      <StyleBand board={board} title={title} onEditStyle={onEditStyle} />
      <div className="mb-explore">
        <div className="mb-tiles mb-left">{sides.left.map(tile)}</div>
        <figure className="mb-plan">
          <FloorPlan
            selected={current.anchor}
            onPick={pickOnPlan}
            photo={!drawing}
            sizes={false}
            overall={false}
            name={planLabel}
            badge={(id) => board.ideas.filter((i) => order.some((p) => p.anchor === id && p.room.id === i.roomId)).length}
          />
          <figcaption>
            <span className="muted">Tap a room to see its ideas.</span>
            <span className="seg">
              <button className={drawing ? "on" : ""} onClick={() => setDrawing(true)}>Simple</button>
              <button className={drawing ? "" : "on"} onClick={() => setDrawing(false)}>HDB plan</button>
            </span>
          </figcaption>
        </figure>
        <div className="mb-tiles mb-right">{sides.right.map(tile)}</div>
        {sides.under.length > 0 && <div className="mb-tiles mb-under">{sides.under.map(tile)}</div>}
      </div>

      <section ref={view} className="mb-roomview" aria-live="polite">
        <div className="mb-roomhead">
          <button type="button" className="mb-step" onClick={() => step(-1)} aria-label="Previous room">‹</button>
          <div className="grow">
            <h2>{current.room.name}</h2>
            <p className="muted">{at + 1} of {order.length} rooms · {all.length} idea{all.length === 1 ? "" : "s"}</p>
          </div>
          <button type="button" className="mb-step" onClick={() => step(1)} aria-label="Next room">›</button>
        </div>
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
        <div className="mb-roomfoot">
          <button type="button" onClick={() => step(-1)}>‹ {order[(at - 1 + order.length) % order.length].room.name}</button>
          <button type="button" onClick={() => step(1)}>{order[(at + 1) % order.length].room.name} ›</button>
        </div>
      </section>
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
      <BoardView board={board} img={imgUrl} title="Our renovation ideas" onEditStyle={() => setStyling(true)} onEdit={(id) => { const i = ideas.find((x) => x.id === id); if (i) onEdit(i); }} />
      {styling && <StyleForm onClose={() => setStyling(false)} />}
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
      <BoardView board={board} img={img} title="Our renovation ideas" />
      <p className="muted mb-updated">Updated {new Date(board.updatedAt || Date.now()).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })}. This page keeps itself up to date.</p>
    </main>
  );
}
