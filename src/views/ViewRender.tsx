import { useEffect, useState } from "react";
import { api, imgUrl, load, reportError, uploadImage, useApp } from "../store";
import type { Render } from "../types";
import { Field, Modal } from "../ui";

/** A picture of the 3D view from where you stopped, without labels, people or marks. */
export type Shot = {
  url: string; aspect: string;
  /** What it shows: a room from inside, one room cut open from outside, or the whole flat cut open. */
  from: "inside" | "room" | "flat";
  /** The furniture in the picture, to help the image model recognise it. */
  pieces: string[];
};

const SHAPES: [string, number][] = [["16:9", 16 / 9], ["4:3", 4 / 3], ["1:1", 1], ["3:4", 3 / 4], ["9:16", 9 / 16]];
/** The shape nearest to the screen's that the image model can make. */
export const nearestShape = (aspect: number) => SHAPES.reduce((a, b) => (Math.abs(Math.log(b[1] / aspect)) < Math.abs(Math.log(a[1] / aspect)) ? b : a));

/** Turns a picture of the 3D view into a photorealistic render, then shows it beside the 3D view it came from. */
export default function ViewRender({ shot, roomId, renderId, onStarted, onAgain, onClose }: { shot: Shot; roomId: string; renderId: string | null; onStarted: (id: string) => void; onAgain: () => void; /** `seen`: it was finished, so there is nothing more to wait for. */ onClose: (seen: boolean) => void }) {
  const { rooms, ideas, renders, home, ai } = useApp();
  const known = rooms.some((r) => r.id === roomId);
  const [under, setUnder] = useState(known ? roomId : rooms.find((r) => r.id === "r_living_dining")?.id ?? rooms[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [before, setBefore] = useState(false);
  const roomIdeas = ideas.filter((i) => i.roomId === under && i.status !== "rejected" && !i.archived);
  const render = renderId ? renders.find((r) => r.id === renderId) : undefined;
  const close = () => onClose(!!renderId && render?.status !== "pending");
  const roomName = (id?: string) => rooms.find((r) => r.id === id)?.name ?? "the room";

  const go = async () => {
    setBusy(true);
    try {
      const viewImageId = await uploadImage(await (await fetch(shot.url)).blob());
      const made = await api<Render>("/api/render", { method: "POST", body: JSON.stringify({
        roomId: under, ideaIds: picked.filter((id) => roomIdeas.some((i) => i.id === id)), note, aspect: shot.aspect, viewImageId, viewFrom: shot.from, viewPieces: shot.pieces,
      }) });
      await load().catch(() => {});
      onStarted(made.id);
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Could not start the render");
    }
    setBusy(false);
  };

  if (renderId) {
    const done = render?.status === "done" && render.imageId;
    return (
      <div className="over-3d">
        <Modal wide title="Render of this view" onClose={close} footer={<>
          {render && render.status !== "pending" && <button onClick={onAgain}>Render again</button>}
          <span className="grow" />
          {done && <a className="button-like" href={imgUrl(render.imageId!)} download="render.jpg">Save image</a>}
          <button className="primary" onClick={close}>{render?.status === "pending" ? "Keep looking around" : "Done"}</button>
        </>}>
          <div className="view-shot">
            <img src={done && !before ? imgUrl(render.imageId!) : shot.url} alt={done && !before ? "The render" : "The 3D view it's made from"} />
            {render?.status === "pending" && <div className="view-wait"><span className="spinner" />Rendering… usually about a minute</div>}
          </div>
          {done && (
            <div className="seg" role="group" aria-label="Show">
              <button className={before ? "" : "on"} aria-pressed={!before} onClick={() => setBefore(false)}>Render</button>
              <button className={before ? "on" : ""} aria-pressed={before} onClick={() => setBefore(true)}>3D view</button>
            </div>
          )}
          {render?.status === "error" && <div className="render-err">{render.error} <button className="link" onClick={() => navigator.clipboard?.writeText(render.prompt)}>Copy brief</button></div>}
          {!render && <p className="muted">This render was deleted.</p>}
          {render && <p className="muted">{render.status === "pending" ? "You can close this and carry on: a note appears here when it's ready. " : ""}Kept in Rooms → {roomName(render.roomId)} → Renders{done ? ", where you can ask for changes to it" : ""}.</p>}
        </Modal>
      </div>
    );
  }
  return (
    <div className="over-3d">
      <Modal wide title="Render this view" onClose={close} footer={<>
        <span className="grow" /><button onClick={close}>Cancel</button>
        <button className="primary" disabled={busy || !under} onClick={go}>{busy ? "Starting…" : ai.ready ? "✨ Render" : "Write brief"}</button>
      </>}>
        <div className="view-shot"><img src={shot.url} alt="The 3D view to render" /></div>
        {!ai.ready && <p className="callout">Image generation isn't switched on yet (no Gemini key in Cloudflare). You'll get the written brief, which you can paste into any image tool.</p>}
        <Field label="Anything to change or add? (optional)" hint={`Keeps this angle, layout and colours. Home style: ${home.style || "not set (add it on the Home tab)"}`}>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. evening with the lights on, linen curtains, a few plants" />
        </Field>
        {!known && <Field label="Keep it under"><select value={under} onChange={(e) => setUnder(e.target.value)}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>}
        {roomIdeas.length > 0 && (
          <details>
            <summary>Also show ideas from {roomName(under)}{picked.length ? ` (${picked.length})` : ""}</summary>
            <div className="checks">
              {roomIdeas.map((i) => (
                <label key={i.id} className="check">
                  <input type="checkbox" checked={picked.includes(i.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, i.id] : picked.filter((x) => x !== i.id))} />
                  <span>{i.title}{i.images.length > 0 && <small> · {i.images.length} photo{i.images.length > 1 ? "s" : ""}</small>}</span>
                </label>
              ))}
            </div>
          </details>
        )}
      </Modal>
    </div>
  );
}

/** While the render's window is closed: how it's going, and a way back to it. Checks for news until it's finished. */
export function RenderNote({ renderId, hidden, byKey, onOpen, onDrop }: { renderId: string; hidden: boolean; /** The mouse is turning the view, so Enter opens it. */ byKey: boolean; onOpen: () => void; onDrop: () => void }) {
  const render = useApp().renders.find((r) => r.id === renderId), pending = render?.status === "pending";
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => load().catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [pending]);
  useEffect(() => {
    if (!byKey || hidden) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); onOpen(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (hidden || !render) return null;
  return (
    <div className="view-note" role="status">
      {pending ? <><span className="spinner" />Rendering your view…</> : render.status === "done" ? "✨ Your render is ready" : "The render didn't work"}
      <button className="link" onClick={onOpen}>{render.status === "done" ? "See it" : "Show"}{byKey ? " (Enter)" : ""}</button>
      {!pending && <button className="icon" onClick={onDrop} aria-label="Dismiss">✕</button>}
    </div>
  );
}
