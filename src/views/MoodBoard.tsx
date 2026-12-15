import { useCallback, useEffect, useMemo, useState } from "react";
import { api, HttpError, imgUrl, reportError, useApp } from "../store";
import { buildBoard, DEFAULT_BOARD, type Board, type BoardIdea, type BoardShare } from "../board";
import type { Idea, IdeaStatus } from "../types";
import { Lightbox } from "../ui";
import FloorPlan from "./FloorPlan";
import { PLAN_ROOMS } from "../plan";

const STATUS: Record<IdeaStatus, string> = { considering: "Considering", decided: "Decided", rejected: "Dropped" };
type Spot = "top" | "left" | "right" | "bottom";

/** Rooms that aren't drawn on the plan sit beside the one they belong to. */
const near = (name: string) => (/shoe/i.test(name) ? "r_entrance" : /study/i.test(name) ? "r_living_dining" : undefined);
const centre = (id: string) => {
  const p = PLAN_ROOMS[id].poly;
  return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length];
};

/**
 * Where each room's ideas go around the plan: rooms at the far left of the flat on the left, the far right
 * on the right, and those in the middle to whichever side has fewer ideas so far, top to bottom.
 */
function layout(board: Board) {
  const n = (id: string) => board.ideas.filter((i) => i.roomId === id).length;
  const placed = board.rooms.map((r) => {
    const anchor = PLAN_ROOMS[r.id] ? r.id : near(r.name);
    const [x, y] = anchor ? centre(anchor) : [0, r.order];
    return { room: r, anchor, x, y: y + (anchor && anchor !== r.id ? 1 : 0), spot: (/whole/i.test(r.name) ? "top" : "bottom") as Spot };
  });
  const load = { left: 0, right: 0 };
  const onPlan = placed.filter((p) => p.anchor);
  for (const p of onPlan.filter((p) => p.x < 5000 || p.x > 10500)) { p.spot = p.x < 5000 ? "left" : "right"; load[p.spot] += n(p.room.id) + 1; }
  for (const p of onPlan.filter((p) => p.x >= 5000 && p.x <= 10500).sort((a, b) => a.x - b.x)) {
    p.spot = load.left <= load.right ? "left" : "right";
    load[p.spot] += n(p.room.id) + 1;
  }
  return placed;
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
  const more = !!(idea.worries || idea.pending);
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
        {more && (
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

/** The board itself: the plan in the middle, each room's ideas beside where the room is. */
export function BoardView({ board, img, onEdit }: { board: Board; img: (id: string) => string; onEdit?: (id: string) => void }) {
  const [status, setStatus] = useState<"all" | IdeaStatus>("all");
  const [active, setActive] = useState<string | undefined>();
  const [drawing, setDrawing] = useState(true);
  const spots = useMemo(() => layout(board), [board]);
  const ideas = board.ideas.filter((i) => status === "all" || i.status === status);
  const counts = (s: IdeaStatus) => board.ideas.filter((i) => i.status === s).length;

  const pick = (id: string) => {
    setActive(id);
    const g = spots.find((s) => s.room.id === id) || spots.find((s) => s.anchor === id);
    if (g) document.getElementById(`mb-${g.room.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const column = (spot: Spot) => spots
    .filter((s) => s.spot === spot)
    .sort((a, b) => a.y - b.y || a.room.order - b.room.order)
    .map((s) => {
      const list = ideas.filter((i) => i.roomId === s.room.id);
      if (!list.length) return null;
      return (
        <section key={s.room.id} id={`mb-${s.room.id}`} className={`mb-room${s.anchor && s.anchor === active ? " on" : ""}`}
          onMouseEnter={() => s.anchor && setActive(s.anchor)} onFocus={() => s.anchor && setActive(s.anchor)}>
          <h3>{s.room.name}<span>{list.length}</span></h3>
          <div className="mb-cards">{list.map((i) => <Card key={i.id} idea={i} img={img} onEdit={onEdit && (() => onEdit(i.id))} />)}</div>
        </section>
      );
    });

  return (
    <>
      <div className="chips" aria-label="Show">
        {(["all", "decided", "considering", "rejected"] as const).map((k) => {
          const n = k === "all" ? board.ideas.length : counts(k);
          if (k === "rejected" && !n) return null;
          return <button key={k} className={`chip${status === k ? " on" : ""}`} aria-pressed={status === k} onClick={() => setStatus(k)}>{k === "all" ? "Everything" : STATUS[k]}<span>{n}</span></button>;
        })}
      </div>
      <div className="mb">
        <div className="mb-top">{column("top")}</div>
        <div className="mb-side mb-left">{column("left")}</div>
        <figure className="mb-plan">
          <FloorPlan
            selected={active}
            onPick={pick}
            photo={!drawing}
            name={(id) => board.rooms.find((r) => r.id === id)?.name}
            badge={(id) => ideas.filter((i) => i.roomId === id || spots.some((s) => s.anchor === id && s.room.id === i.roomId)).length}
          />
          <figcaption>
            <span className="muted">Tap a room to jump to its ideas.</span>
            <span className="seg">
              <button className={drawing ? "on" : ""} onClick={() => setDrawing(true)}>With sizes</button>
              <button className={drawing ? "" : "on"} onClick={() => setDrawing(false)}>HDB plan</button>
            </span>
          </figcaption>
        </figure>
        <div className="mb-side mb-right">{column("right")}</div>
        <div className="mb-top mb-bottom">{column("bottom")}</div>
      </div>
      {!ideas.length && <p className="muted">No ideas with that status.</p>}
    </>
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
      <BoardView board={board} img={imgUrl} onEdit={(id) => { const i = ideas.find((x) => x.id === id); if (i) onEdit(i); }} />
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
  const h = board.home;
  return (
    <main className="mb-page">
      <header className="mb-hero">
        <h1>Our renovation ideas</h1>
        <p>{[h.type, h.area, h.style].filter(Boolean).join(" · ")}</p>
        <p className="muted">Each room's ideas sit beside it on the floor plan. Open a card for our concerns and what we still need to decide. Updated {new Date(board.updatedAt || Date.now()).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })}.</p>
      </header>
      {error && <p className="callout">{error}</p>}
      <BoardView board={board} img={img} />
    </main>
  );
}
