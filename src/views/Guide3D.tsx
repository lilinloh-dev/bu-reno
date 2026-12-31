import { useEffect, useRef, useState, type MutableRefObject } from "react";

/**
 * "How to move": a hands-on guide to the 3D view, one gesture at a time, in the look of the live demo
 * (src/views/LiveDemo.tsx). A step waits for you to do the thing for real, says well done, then shows the next.
 * It starts by itself the first time the 3D view is opened on a device, and again from Tools » 👆 How to move.
 */

/** What you can do in the view that a step may be waiting for. */
export type Move = "turn" | "zoom" | "pan" | "hold" | "door" | "walk" | "step";
/** The 3D view calls this when you do something, with how much of a step it's worth (1 = all of it). */
export type OnMove = (what: Move, amount?: number) => void;
/** Somewhere on screen to try the step on. */
export type Spot = { x: number; y: number } | null;

type Step = { does?: Move; title: string; touch: string; mouse?: string; done?: string };

const STEPS: Step[] = [
  { does: "turn", title: "Turn the view", touch: "Drag with one finger.", mouse: "Drag with the mouse." },
  { does: "zoom", title: "Zoom", touch: "Pinch with two fingers.", mouse: "Scroll, or pinch on a trackpad." },
  { does: "pan", title: "Slide the view", touch: "Drag with two fingers together.", mouse: "Hold the right button and drag." },
  { does: "hold", title: "See what something is", touch: "Hold your finger on a piece of furniture.", mouse: "Press and hold on a piece of furniture.", done: "Here are its details. Close the card to go on." },
  { does: "door", title: "Open and shut doors", touch: "Tap a door, drawer or curtain.", mouse: "Click a door, drawer or curtain.", done: "Do it again to swing it back." },
  { does: "walk", title: "Go inside", touch: "Tap Walk through, under Tools ».", mouse: "Click Walk through, at the top." },
  { does: "step", title: "Walk around", touch: "Push the stick. Drag the view to look around.", mouse: "Hold W, or push the stick. Drag the view to look around." },
  { title: "You're ready", touch: "Find this again under Tools » 👆 How to move.", mouse: "While walking, the view now follows your mouse; Esc frees it. Find this again under Tools » 👆 How to move." },
];
const WALKING = STEPS.findIndex((s) => s.does === "step");
const PRAISE_MS = 1300;

/** Not over the Portfolio demo's own tour (its card is always on the page). */
export const guideIsNew = () => localStorage.getItem("reno.3dGuide") !== "done" && !document.querySelector(".dt-card");

export default function Guide3D({ onMove, walk, cardOpen, onView, onFurniture, spotFor, onEnd }: {
  onMove: MutableRefObject<OnMove>;
  walk: boolean;
  /** A piece's details are showing. */
  cardOpen: boolean;
  onView: (v: "overview" | "walk") => void;
  /** Makes sure there's furniture to try things on. */
  onFurniture: () => void;
  spotFor: (what: "hold" | "door") => Spot;
  onEnd: () => void;
}) {
  const [i, setI] = useState(0);
  const [amount, setAmount] = useState(0);
  const [spot, setSpot] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [touch] = useState(() => matchMedia("(pointer: coarse)").matches);
  const step = STEPS[i], done = !!step.does && amount >= 1, last = i === STEPS.length - 1;

  const go = (n: number) => { setAmount(0); setSpot(null); setI(n); };

  useEffect(() => {
    onMove.current = (what, by = 1) => { if (what === step.does) setAmount((a) => Math.min(1, a + by)); };
    return () => { onMove.current = () => {}; };
  }, [onMove, step]);

  // Each step starts in the view it's for (also after Back or Skip).
  useEffect(() => {
    if (i === WALKING && !walk) onView("walk");
    if (i < WALKING && walk) onView("overview");
    if (step.does === "hold" || step.does === "door") onFurniture();
  }, [i]);

  // Going inside: that's the "Go inside" step done, or a jump ahead to walking.
  const walked = useRef(walk);
  useEffect(() => {
    const now = walk && !walked.current;
    walked.current = walk;
    if (!now || i >= WALKING) return;
    if (step.does === "walk") setAmount(1); else go(WALKING);
  }, [walk]);

  // Done: a moment to enjoy it, then the next one. Details stay up until you've read and closed them.
  const waiting = step.does === "hold" && cardOpen;
  useEffect(() => {
    if (!done || waiting) return;
    const t = setTimeout(() => go(i + 1), step.does === "hold" ? 300 : PRAISE_MS);
    return () => clearTimeout(t);
  }, [done, waiting, i]);

  // The ring round what to try it on follows the view as it moves.
  useEffect(() => {
    const what = step.does;
    if (done || !what || !["hold", "door", "walk", "step"].includes(what)) { setSpot(null); return; }
    const look = () => {
      if (what === "hold" || what === "door") {
        const at = spotFor(what);
        return setSpot(at && { x: at.x - 28, y: at.y - 28, w: 56, h: 56 });
      }
      const el = document.querySelector(what === "step" ? ".walk-stick" : "[data-guide=walk]") ?? document.querySelector(".room3d .tools-btn");
      const r = el?.getBoundingClientRect();
      setSpot(r ? { x: r.x - 5, y: r.y - 5, w: r.width + 10, h: r.height + 10 } : null);
    };
    look();
    const t = setInterval(look, 120);
    return () => clearInterval(t);
  }, [i, done]);

  const lost = !done && !spot && (step.does === "hold" || step.does === "door");
  return (
    <>
      {spot && <div className={`guide-ring${step.does === "hold" ? " hold" : ""}`} aria-hidden="true" style={{ left: spot.x, top: spot.y, width: spot.w, height: spot.h }} />}
      <section className={`guide-card${i >= WALKING ? " up" : ""}`} aria-label="How to move in the 3D view">
        <div className="dt-bar"><i className="guide-fill" style={{ width: `${(step.does ? amount : 1) * 100}%` }} /></div>
        <div className="guide-body" aria-live="polite">
          <span className={`guide-hand ${done ? "ok" : step.does ?? "ok"}`} aria-hidden="true">{done || !step.does ? "✓" : <><i /><i /></>}</span>
          <div>
            <div className="dt-step">{i + 1} / {STEPS.length}</div>
            <p className="dt-title">{done ? "Nice!" : step.title}</p>
            <p className="dt-text">{done ? step.done ?? "You've got it." : (!touch && step.mouse) || step.touch}{lost && " Turn or zoom until you see one."}</p>
          </div>
        </div>
        <div className="dt-ctrl">
          <button aria-label="Back" disabled={i === 0} onClick={() => go(i - 1)}>←</button>
          {last ? <button className="dt-play" onClick={onEnd}>Done</button> : <button onClick={() => go(i + 1)}>{done ? "Next" : "Skip"} →</button>}
          <span className="grow" />
          <span className="dt-dots" aria-hidden="true">{STEPS.map((s, n) => <i key={s.title} className={n === i ? "on" : n < i ? "seen" : ""} />)}</span>
          <button className="dt-x" aria-label="Close guide" onClick={onEnd}>✕</button>
        </div>
      </section>
    </>
  );
}
