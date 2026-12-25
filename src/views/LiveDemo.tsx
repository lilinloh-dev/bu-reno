import { useCallback, useEffect, useRef, useState } from "react";

/* Live demo: a guided tour of the app that spotlights one feature at a time, with a short card
   (title, one line, tags). Plays by itself at reading speed, or step with Back / Next.
   Same player as the Portfolio demos (Play/Pause, 1x/2x, Esc and arrow keys).
   Start it from Settings, with ?demo=1 in the URL, or window.dispatchEvent(new Event("reno:demo")). */

type Step = { tab: string; sel?: string; title: string; text: string; tags?: string[]; before?: () => void | Promise<void>; after?: () => void };

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const click = (s: string) => $(s)?.click();
/** Click a button by its text (e.g. a List / Timeline switch). */
const press = (label: string, within = ".main") => {
  const b = [...document.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((x) => x.textContent?.trim() === label);
  if (b && b.getAttribute("aria-pressed") !== "true") b.click();
};
/** Only some rooms have HDB's show-flat tour: pick the first that does if this one doesn't. */
const findTourRoom = async () => {
  if ($("[data-tour=tour360]")) return;
  for (const chip of document.querySelectorAll<HTMLButtonElement>(".main .chips [role=tab]")) {
    chip.click(); await wait(120);
    if ($("[data-tour=tour360]")) return;
  }
};
const closeModals = () => document.querySelectorAll<HTMLButtonElement>(".modal header button, .g-pop button[aria-label=Close]").forEach((b) => b.click());

const STEPS: Step[] = [
  { tab: "home", sel: ".hero", title: "Our home", text: "The flat's details in one place.", tags: ["Home"] },
  { tab: "home", sel: ".main .tiles", title: "Live totals", text: "Spend, to-dos, ideas and inbox. Tap to jump there.", tags: ["Home"] },
  { tab: "home", sel: ".main .two .card", title: "Key facts", text: "Sizes, tile specs, links and contacts.", tags: ["Home"] },
  { tab: "home", sel: "[data-tour=maintenance]", title: "Maintenance", text: "What to do and how often. See where on the plan.", tags: ["Home"], before: () => { const b = $("#maintenance .mt-fold[aria-expanded=false]"); b?.click(); } },
  { tab: "home", sel: "[data-tour=docs]", title: "Plans & documents", text: "Sort them into folders. The floor plan feeds the AI renders.", tags: ["Home"] },
  { tab: "rooms", sel: ".main .chips", title: "Room by room", text: "Ideas grouped per room.", tags: ["Rooms"] },
  { tab: "rooms", sel: "[data-tour=ideas]", title: "Idea cards", text: "Photos, why we want it, what's undecided.", tags: ["Rooms"] },
  { tab: "rooms", sel: "[data-tour=render]", title: "AI renders", text: "Chosen ideas + floor plan → a picture.", tags: ["Rooms", "AI"] },
  { tab: "rooms", sel: "[data-tour=worries]", title: "Worries", text: "Each concern, with the answer we found.", tags: ["Rooms"] },
  { tab: "rooms", sel: "[data-tour=tour360]", title: "360° walk-through", text: "Walk the flat. Compare our design.", tags: ["Rooms", "360°"], before: findTourRoom },
  { tab: "todos", sel: ".main .bar", title: "To-do progress", text: "Hide done. Switch List / Timeline.", tags: ["To-do"], before: () => press("List") },
  {
    tab: "todos", sel: ".todo-group", title: "Short to-dos", text: "Tap + for the steps and tips.", tags: ["To-do"],
    before: async () => { press("List"); await wait(120); const b = $<HTMLButtonElement>(".todo-group .todo-more"); if (b?.getAttribute("aria-expanded") === "false") b.click(); },
    after: () => { const b = $<HTMLButtonElement>(".todo-group .todo-more[aria-expanded=true]"); b?.click(); },
  },
  { tab: "todos", sel: ".gantt", title: "Gantt chart", text: "The whole plan, now to move-in.", tags: ["To-do", "Timeline"], before: () => press("Timeline") },
  { tab: "todos", sel: ".g-body .g-row:not(.g-sec) .g-bar:not(.point)", title: "Drag to reschedule", text: "Move a bar, or stretch its ends.", tags: ["Timeline"], before: () => press("Timeline") },
  { tab: "todos", sel: ".g-pop", title: "Tap for details", text: "Steps, tick off, ±1 week, edit.", tags: ["Timeline"],
    before: async () => { press("Timeline"); await wait(150); if (!$(".g-pop")) click(".g-body .g-row:not(.g-sec) .g-title"); }, after: closeModals },
  { tab: "todos", sel: ".g-tools", title: "Zoom & shift", text: "Weeks to overview. Shift all when key date moves.", tags: ["Timeline"], before: () => press("Timeline") },
  { tab: "designers", sel: ".main .tiles", title: "ID shortlist", text: "Contacted, met, quoted, engaged.", tags: ["IDs"] },
  { tab: "designers", sel: ".main .id-grid, .main .id-table", title: "Every conversation", text: "Quotes, warranty, scores, follow-ups.", tags: ["IDs"] },
  { tab: "designers", sel: ".main .compare", title: "Quotes side by side", text: "Price, timeline, payment, warranty.", tags: ["IDs"] },
  { tab: "rooms", sel: "[data-tour=checklist]", title: "Room checklist", text: "Tick or strike out each item. Pick its type.", tags: ["Rooms", "Checklist"], before: () => press("Plan & ideas") },
  { tab: "rooms", sel: "[data-tour=room-furniture]", title: "Room's furniture", text: "What's confirmed for this room.", tags: ["Rooms", "Furniture"], before: () => press("Plan & ideas") },
  { tab: "rooms", sel: ".main .tiles", title: "Furniture & appliances", text: "Considering → decided → ordered → delivered.", tags: ["Furniture"], before: () => press("Furniture") },
  { tab: "rooms", sel: ".main .buy-bar", title: "Filter & sort", text: "By room, cost, brand, supplier. Cards or table.", tags: ["Furniture"], before: () => press("Furniture"), after: () => press("Plan & ideas") },
  { tab: "spend", sel: ".main .tiles", title: "Budget vs spent", text: "Committed, paid, still owed.", tags: ["Spend"] },
  { tab: "spend", sel: ".main .cats", title: "By category", text: "Where the money goes.", tags: ["Spend"] },
  { tab: "inbox", sel: ".main .inline-add", title: "Save from TikTok & IG", text: "Share a link. AI suggests an idea.", tags: ["Inbox", "AI"] },
  { tab: "home", sel: "#feature-log", title: "Feature Log", text: "Everything the app does, and what changed.", tags: ["Settings"] },
  { tab: "home", title: "Ask Claude", text: "Claude can add to-dos, ideas, quotes and buys for you.", tags: ["Connector"] },
];

const WPM = 238;
const stepMs = (s: Step) => Math.round(Math.min(7000, Math.max(2200, 1000 + [s.title, s.text, ...(s.tags || [])].join(" ").split(/\s+/).length * 60000 / WPM)));

export default function LiveDemo({ tab, go }: { tab: string; go: (t: string) => void }) {
  const [idx, setIdx] = useState(-1);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(() => (localStorage.getItem("demo-speed") === "2" ? 2 : 1));
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [cardPos, setCardPos] = useState<{ left: number; top: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const cur = useRef({ idx: -1, tab });
  cur.current.tab = tab;
  const savedView = useRef<string | null>(null);
  const open = idx >= 0;
  const step = open ? STEPS[idx] : undefined;

  const target = useCallback(() => {
    const s = STEPS[cur.current.idx];
    if (!s?.sel) return null;
    const el = $(s.sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width || r.height ? el : null;
  }, []);

  // Spotlight the target, and put the card below it, above it, or beside it.
  const place = useCallback(() => {
    if (cur.current.idx < 0) return;
    const el = target(), vw = innerWidth, vh = innerHeight, c = card.current;
    const cw = c?.offsetWidth || 340, ch = c?.offsetHeight || 160;
    if (!el) { setRect(null); setCardPos({ left: Math.max(12, (vw - cw) / 2), top: Math.max(12, (vh - ch) / 2) }); return; }
    const r = el.getBoundingClientRect(), pad = 6;
    const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
    const w = Math.min(vw - 8, r.right + pad) - x, h = Math.min(vh - 8, r.bottom + pad) - y;
    setRect(new DOMRect(x, y, Math.max(0, w), Math.max(0, h)));
    const gap = 12;
    let top = y + h + gap + ch <= vh ? y + h + gap : y - gap - ch >= 0 ? y - gap - ch : vh - ch - 12;
    let left = Math.min(Math.max(12, x + w / 2 - cw / 2), vw - cw - 12);
    if (top === vh - ch - 12 && x + w + gap + cw <= vw) { left = x + w + gap; top = Math.min(Math.max(12, y), vh - ch - 12); }
    setCardPos({ left, top });
  }, [target]);

  const goTo = useCallback(async (n: number) => {
    if (busy.current || n < 0 || n >= STEPS.length) return;
    busy.current = true;
    setReady(false);
    const prev = STEPS[cur.current.idx], s = STEPS[n];
    try { prev?.after?.(); } catch { /* ignore */ }
    if (cur.current.tab !== s.tab) { go(s.tab); await wait(250); }
    try { await s.before?.(); } catch { /* ignore */ }
    cur.current.idx = n;
    // Wait for the feature to appear (data loads, a view switches, a card opens).
    for (let t = 0; t < 30 && s.sel && !target(); t++) await wait(50);
    await wait(s.before ? 250 : 60);
    const el = target();
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 60 || r.bottom > innerHeight - 40) { el.scrollIntoView({ block: "center", behavior: "smooth" }); await wait(420); }
    }
    setIdx(n);
    busy.current = false;
    requestAnimationFrame(() => { place(); setReady(true); });
  }, [go, place, target]);

  const start = useCallback(() => {
    if (cur.current.idx >= 0) return;
    savedView.current = localStorage.getItem("todos-view");
    setPlaying(true);
    goTo(0);
  }, [goTo]);

  const close = useCallback(() => {
    try { STEPS[cur.current.idx]?.after?.(); } catch { /* ignore */ }
    cur.current.idx = -1;
    setIdx(-1); setPlaying(false); setReady(false); setRect(null);
    // Put the To-do tab back the way it was (the demo switches it between List and Timeline).
    if (savedView.current === null) localStorage.removeItem("todos-view"); else localStorage.setItem("todos-view", savedView.current);
    go("home");
    requestAnimationFrame(() => document.getElementById("live-demo")?.scrollIntoView({ block: "center" }));
  }, [go]);

  const next = useCallback(() => (cur.current.idx >= STEPS.length - 1 ? close() : goTo(cur.current.idx + 1)), [close, goTo]);
  const back = useCallback(() => goTo(cur.current.idx - 1), [goTo]);

  // Start from Settings (an event) or ?demo=1.
  useEffect(() => {
    const on = () => start();
    window.addEventListener("reno:demo", on);
    if (/[?&](demo|tour)=1\b/.test(location.search)) setTimeout(start, 900);
    return () => window.removeEventListener("reno:demo", on);
  }, [start]);

  // Keep the spotlight on its feature while the page scrolls or resizes.
  useEffect(() => {
    if (!open) return;
    const on = () => place();
    addEventListener("resize", on); addEventListener("scroll", on, true);
    const t = setInterval(on, 400);
    return () => { removeEventListener("resize", on); removeEventListener("scroll", on, true); clearInterval(t); };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName || "")) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
      else if (e.key === " " && (document.activeElement as HTMLElement)?.closest?.(".dt-card")) { e.preventDefault(); setPlaying((p) => !p); }
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [open, close, next, back]);

  useEffect(() => { localStorage.setItem("demo-speed", String(speed)); }, [speed]);

  if (!open || !step) return null;
  const last = idx === STEPS.length - 1;
  const ms = stepMs(step) / speed;
  return (
    <>
      <div className={"dt-spot" + (rect ? "" : " dt-none")} style={rect ? { left: rect.x, top: rect.y, width: rect.width, height: rect.height } : undefined} />
      <div className="dt-card" ref={card} role="dialog" aria-live="polite" aria-label="Live demo" style={cardPos ? { left: cardPos.left, top: cardPos.top } : { visibility: "hidden" }}>
        <div className="dt-bar">
          {ready && <i key={`${idx}-${speed}`} style={{ animationDuration: `${ms}ms`, animationPlayState: playing ? "running" : "paused" }} onAnimationEnd={() => (last ? setPlaying(false) : next())} />}
        </div>
        <div className="dt-body">
          <div className="dt-step">{idx + 1} / {STEPS.length}</div>
          <p className="dt-title">{step.title}</p>
          <p className="dt-text">{step.text}</p>
          {step.tags && <div className="dt-tags">{step.tags.map((t) => <span key={t}>{t}</span>)}</div>}
        </div>
        <div className="dt-ctrl">
          <button className="dt-play" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)} autoFocus>{playing ? "❚❚" : "▶"}</button>
          <button aria-label="Back" disabled={idx === 0} onClick={back}>←</button>
          <button aria-label={last ? "Done" : "Next"} onClick={next}>{last ? "Done" : "→"}</button>
          <button className="dt-speed" aria-pressed={speed === 2} title={speed === 1 ? "Switch to 2x" : "Switch to 1x"} onClick={() => setSpeed(speed === 1 ? 2 : 1)}>{speed}x</button>
          <span className="grow" />
          <span className="dt-dots" aria-hidden>{STEPS.map((_, i) => <i key={i} className={i === idx ? "on" : i < idx ? "seen" : ""} />)}</span>
          <button className="dt-x" aria-label="Close demo" onClick={close}>✕</button>
        </div>
      </div>
    </>
  );
}

export const DEMO_STEPS = STEPS.length;
