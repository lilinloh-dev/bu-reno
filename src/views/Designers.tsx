import { useEffect, useMemo, useRef, useState } from "react";
import { imgUrl, money, remove, reportError, save, uid, useApp } from "../store";
import { ID_CRITERIA, ID_REQUIREMENTS, scoreSummary, wisprPdfHas } from "../types";
import type { Designer, Doc, DesignerLog, DesignerStatus, Requirements, Scores, WisprNote } from "../types";
import { confirmDelete, Empty, Field, imageFiles, Images, isPdf, Lightbox, Modal, PHOTO_ACCEPT, uploadPdf, uploadPictures, usePastePictures } from "../ui";
import IdQuestions from "./IdQuestions";
import IdTimeline, { planSpan } from "./IdTimeline";

export const ID_STATUS: Record<DesignerStatus, string> = {
  contacted: "Contacted", meeting: "Meeting set", quoted: "Quote received",
  shortlisted: "Shortlisted", engaged: "Engaged", dropped: "Dropped",
};
const CHANNELS = ["WhatsApp", "Call", "Email", "Website form", "Instagram DM", "Showroom / walk-in", "Reno fair", "Referral intro"];
const SOURCES = ["Qanvast", "Renopedia", "Instagram", "TikTok", "Google", "Friend / family referral", "Showroom", "Reno fair", "Facebook group", "Other"];
const LOG_KINDS = ["Message", "Call", "Meeting", "Site visit", "Quote", "Revised quote", "Follow-up", "Other"];

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
const day = (d?: string) => (d ? new Date(d).toLocaleDateString("en-SG", { day: "numeric", month: "short" }) : "");
const waLink = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 8 ? `65${digits}` : digits}`;
};

export const blankDesigner = (): Designer => ({
  id: uid(), firm: "", status: "contacted", contactedOn: today(), channel: "WhatsApp", quoteImages: [], log: [], createdAt: Date.now(),
});

function Stars({ value, onChange }: { value?: number; onChange?: (n: number) => void }) {
  return (
    <span className="stars" role={onChange ? "radiogroup" : undefined} aria-label={`Rating ${value || 0} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => onChange
        ? <button key={n} type="button" className={n <= (value || 0) ? "on" : ""} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onChange(n === value ? 0 : n)}>★</button>
        : <i key={n} className={n <= (value || 0) ? "on" : ""}>★</i>)}
    </span>
  );
}

/** How sure we are we'd go with them, out of 10: a 1–10 picker, or a badge. */
function Sure({ value, onChange }: { value?: number; onChange?: (n: number) => void }) {
  if (!onChange) return value ? <span className={`sure s${value >= 8 ? "hi" : value >= 5 ? "mid" : "lo"}`} title="How sure we are we'd go with them"><b>{value}</b>/10</span> : dash;
  return (
    <span className="sure-pick" role="radiogroup" aria-label="How sure, out of 10">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" className={n === value ? "on" : n < (value || 0) ? "fill" : ""} aria-pressed={n === value} onClick={() => onChange(n === value ? 0 : n)}>{n}</button>
      ))}
    </span>
  );
}

const daysLeft = (d: string) => Math.round((new Date(d + "T00:00:00").getTime() - new Date(today() + "T00:00:00").getTime()) / 86400000);
/** A promo and how long is left to commit. */
function Offer({ d, compact }: { d: Designer; compact?: boolean }) {
  if (!d.offer) return compact ? dash : null;
  const left = d.offerBy ? daysLeft(d.offerBy) : undefined;
  const when = d.offerBy ? `${day(d.offerBy)}${left! < 0 ? " · ended" : left === 0 ? " · today" : ` · ${left} day${left === 1 ? "" : "s"} left`}` : "";
  return compact
    ? <span title={d.offer}><span className="clamp">{d.offer}</span>{when && <><br /><small className={left! <= 14 ? "due" : "muted"}>Commit by {when}</small></>}</span>
    : <div className={`note offer${left !== undefined && left < 0 ? " ended" : ""}`}><b>Offer{when ? ` · commit by ${when}` : ""}</b><p className="clamp" title={d.offer}>{d.offer}</p></div>;
}

/** Log notes: "### Heading" lines and "- " bullets are shown formatted; long notes fold. */
function LogNote({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const lines = text.split("\n");
  const long = lines.length > 8 || text.length > 600;
  const shown = long && !open ? lines.slice(0, 6) : lines;
  const out: JSX.Element[] = [];
  let bullets: string[] = [];
  const flush = () => { if (bullets.length) out.push(<ul key={out.length}>{bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>); bullets = []; };
  shown.forEach((raw) => {
    const l = raw.trim();
    if (!l) { flush(); return; }
    if (/^#{1,4}\s+/.test(l)) { flush(); out.push(<h4 key={out.length}>{l.replace(/^#+\s+/, "")}</h4>); }
    else if (/^[-•*]\s+/.test(l)) bullets.push(l.replace(/^[-•*]\s+/, ""));
    else { flush(); out.push(<p key={out.length}>{l}</p>); }
  });
  flush();
  return (
    <div className="log-note">
      {out}
      {long && <button type="button" className="link" onClick={() => setOpen(!open)}>{open ? "Show less" : `Show all (${lines.filter((l) => l.trim()).length} lines)`}</button>}
    </div>
  );
}

function LogEditor({ log, onChange, by }: { log: DesignerLog[]; onChange: (l: DesignerLog[]) => void; by: string }) {
  const [entry, setEntry] = useState({ date: today(), kind: "Message", note: "" });
  const add = () => {
    if (!entry.note.trim()) return reportError("Write what happened");
    onChange([...log, { id: uid(), ...entry, note: entry.note.trim(), by }]);
    setEntry({ date: today(), kind: entry.kind, note: "" });
  };
  const sorted = [...log].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return (
    <div className="id-log">
      <div className="log-add">
        <input type="date" value={entry.date} onChange={(e) => setEntry({ ...entry, date: e.target.value })} aria-label="Date" />
        <select value={entry.kind} onChange={(e) => setEntry({ ...entry, kind: e.target.value })} aria-label="Type">{LOG_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        <textarea rows={entry.kind === "Meeting" ? 6 : 2} value={entry.note} onChange={(e) => setEntry({ ...entry, note: e.target.value })} placeholder={entry.kind === "Meeting" ? "Meeting notes. Paste them in: \"### Heading\" lines and \"- \" bullets are kept" : "What was discussed, promised or sent"} aria-label="Note" />
        <button type="button" onClick={add} disabled={!entry.note.trim()}>Add to log</button>
      </div>
      {sorted.length > 0 && (
        <ul>
          {sorted.map((l) => (
            <li key={l.id}>
              <small><b>{day(l.date)}</b> · {l.kind}{l.by ? ` · ${l.by}` : ""}</small>
              <LogNote text={l.note} />
              <button type="button" className="icon" aria-label="Remove entry" onClick={() => onChange(log.filter((x) => x.id !== l.id))}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const httpLink = (u: string) => (/^https?:/i.test(u) ? u : `https://${u}`);
const blankWispr = () => ({ date: today(), title: "", link: "", summary: "", transcript: "" });

/** Wispr Flow notes: each meeting's shared-note link, its summary and the full transcript. */
function WisprEditor({ notes, onChange, by }: { notes: WisprNote[]; onChange: (n: WisprNote[]) => void; by: string }) {
  const [draft, setDraft] = useState(blankWispr);
  const [editId, setEditId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const set = (p: Partial<typeof draft>) => setDraft({ ...draft, ...p });
  const reset = () => { setDraft(blankWispr()); setEditId(null); setOpen(false); };
  const add = () => {
    const n = { date: draft.date || today(), title: draft.title.trim(), link: draft.link.trim() || undefined, summary: draft.summary.trim() || undefined, transcript: draft.transcript.trim() || undefined };
    if (!n.title && !n.link && !n.summary && !n.transcript) return reportError("Paste the Wispr link, summary or transcript");
    const note = { ...n, title: n.title || "Meeting" };
    onChange(editId ? notes.map((x) => (x.id === editId ? { ...x, ...note } : x)) : [...notes, { ...note, id: uid(), by }]);
    reset();
  };
  const edit = (w: WisprNote) => { setDraft({ date: w.date, title: w.title, link: w.link || "", summary: w.summary || "", transcript: w.transcript || "" }); setEditId(w.id); setOpen(true); };
  const sorted = [...notes].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return (
    <div className="id-log wispr">
      {!open ? <button type="button" className="ghost" onClick={() => setOpen(true)}>+ Add a Wispr note</button> : (
        <div className="log-add">
          <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} aria-label="Date" />
          <input value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. First meeting at showroom" aria-label="Title" />
          <input className="wide" value={draft.link} onChange={(e) => set({ link: e.target.value })} placeholder="Wispr note link, e.g. https://notes.wisprflow.ai/shared/…" aria-label="Wispr link" />
          <textarea rows={5} value={draft.summary} onChange={(e) => set({ summary: e.target.value })} placeholder={'Summary. Paste it in: "### Heading" lines and "- " bullets are kept'} aria-label="Summary" />
          <textarea rows={5} value={draft.transcript} onChange={(e) => set({ transcript: e.target.value })} placeholder="Full transcript" aria-label="Transcript" />
          <span className="row-actions"><button type="button" onClick={add}>{editId ? "Save note" : "Add note"}</button><button type="button" className="ghost" onClick={reset}>Cancel</button></span>
        </div>
      )}
      {sorted.length > 0 && (
        <ul>
          {sorted.map((w) => (
            <li key={w.id}>
              <small><b>{day(w.date)}</b> · {w.title}{w.by ? ` · ${w.by}` : ""}</small>
              {w.link && <a className="wispr-link" href={httpLink(w.link)} target="_blank" rel="noreferrer">Open in Wispr ↗</a>}
              {w.summary ? <LogNote text={w.summary} /> : <p className="muted">No summary</p>}
              {w.transcript && <details className="transcript"><summary>Transcript · {w.transcript.split(/\s+/).length.toLocaleString()} words</summary><pre>{w.transcript}</pre></details>}
              <span className="wispr-actions"><button type="button" className="link" onClick={() => edit(w)}>Edit</button><button type="button" className="icon" aria-label="Remove note" onClick={() => onChange(notes.filter((x) => x.id !== w.id))}>✕</button></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Scorecard({ scores, onChange }: { scores?: Scores; onChange: (s: Scores) => void }) {
  const sum = scoreSummary(scores);
  return (
    <div className="scorecard">
      {ID_CRITERIA.map((c) => (
        <div key={c.key} className="score-row">
          <div><b>{c.label}</b><small>{c.hint}</small></div>
          <span className="score-pick" role="radiogroup" aria-label={c.label}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={scores?.[c.key] === n} className={scores?.[c.key] === n ? "on" : ""}
                onClick={() => onChange({ ...scores, [c.key]: scores?.[c.key] === n ? null : n })}>{n}</button>
            ))}
          </span>
        </div>
      ))}
      <p className="score-total">{sum.count ? <>Score <b>{sum.avg.toFixed(1)}</b> / 5 <span className="muted">· {sum.count} of {sum.of} scored</span></> : <span className="muted">Score each line 1–5 straight after meeting them. Tap a number again to clear it.</span>}</p>
    </div>
  );
}

function ScoreBadge({ scores }: { scores?: Scores }) {
  const s = scoreSummary(scores);
  if (!s.count) return <span className="muted">Not scored</span>;
  const tone = s.avg >= 4 ? "good" : s.avg >= 3 ? "ok" : "low";
  return <span className="score-badge"><b className={tone}>{s.avg.toFixed(1)}</b><span className="muted"> / 5 · {s.count}/{s.of}</span></span>;
}

export function DesignerForm({ designer, onClose }: { designer: Designer; onClose: () => void }) {
  const { designers, user } = useApp();
  const isNew = !designers.some((x) => x.id === designer.id);
  const [d, setD] = useState<Designer>({ ...designer, quoteImages: designer.quoteImages || [], log: designer.log || [] });
  const [quote, setQuote] = useState(designer.quote ? String(designer.quote) : "");
  const up = (p: Partial<Designer>) => setD((x) => ({ ...x, ...p }));
  const submit = () => {
    if (!d.firm.trim()) return reportError("Add the firm or designer's name");
    const q = quote.trim() ? Number(quote.replace(/[,$\s]/g, "")) : undefined;
    if (q !== undefined && (!Number.isFinite(q) || q < 0)) return reportError("The quote should be a number");
    save("designers", { ...d, firm: d.firm.trim(), quote: q, by: d.by || user.name });
    onClose();
  };
  return (
    <Modal wide title={isNew ? "Log an ID" : d.firm || "Edit ID"} onClose={onClose} footer={
      <>
        {!isNew && <button className="danger ghost" onClick={() => { if (confirmDelete(`"${d.firm}"`)) { remove("designers", d.id); onClose(); } }}>Delete</button>}
        <span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" onClick={submit}>Save</button>
      </>
    }>
      <h3>Who</h3>
      <div className="row">
        <Field label="Firm"><input autoFocus={isNew} value={d.firm} onChange={(e) => up({ firm: e.target.value })} placeholder="e.g. Studio Something Pte Ltd" /></Field>
        <Field label="Designer"><input value={d.designer || ""} onChange={(e) => up({ designer: e.target.value })} placeholder="Person we spoke to" /></Field>
      </div>
      <div className="row">
        <Field label="Phone"><input type="tel" value={d.phone || ""} onChange={(e) => up({ phone: e.target.value })} /></Field>
        <Field label="Email"><input type="email" value={d.email || ""} onChange={(e) => up({ email: e.target.value })} /></Field>
      </div>
      <Field label="Website / Instagram / Qanvast page"><input value={d.link || ""} onChange={(e) => up({ link: e.target.value })} /></Field>

      <h3>Contact</h3>
      <div className="row">
        <Field label="Date contacted"><input type="date" value={d.contactedOn || ""} onChange={(e) => up({ contactedOn: e.target.value })} /></Field>
        <Field label="How"><select value={d.channel || ""} onChange={(e) => up({ channel: e.target.value })}><option value="">—</option>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <div className="row">
        <Field label="Found via"><select value={d.source || ""} onChange={(e) => up({ source: e.target.value })}><option value="">—</option>{SOURCES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Status"><select value={d.status} onChange={(e) => up({ status: e.target.value as DesignerStatus })}>{Object.entries(ID_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      </div>
      <div className="row">
        <Field label="Meeting / site visit"><input type="date" value={d.meetingOn || ""} onChange={(e) => up({ meetingOn: e.target.value })} /></Field>
        <label className="check" style={{ alignSelf: "end" }}><input type="checkbox" checked={!!d.siteVisit} onChange={(e) => up({ siteVisit: e.target.checked })} />Site visit done</label>
      </div>

      <h3>Quote</h3>
      <div className="row">
        <Field label="Quoted price (S$)"><input inputMode="decimal" value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="e.g. 48000" /></Field>
        <Field label="Quote date"><input type="date" value={d.quoteOn || ""} onChange={(e) => up({ quoteOn: e.target.value })} /></Field>
      </div>
      <Field label="What the quote covers"><textarea rows={2} value={d.scope || ""} onChange={(e) => up({ scope: e.target.value })} placeholder="Carpentry, hacking, electrical… and what's excluded" /></Field>
      <div className="row">
        <Field label="Timeline"><input value={d.timeline || ""} onChange={(e) => up({ timeline: e.target.value })} placeholder="e.g. 10–12 weeks, start Feb" /></Field>
        <Field label="Payment terms"><input value={d.paymentTerms || ""} onChange={(e) => up({ paymentTerms: e.target.value })} placeholder="e.g. 10/40/45/5" /></Field>
      </div>
      <Field label="Warranty"><input value={d.warranty || ""} onChange={(e) => up({ warranty: e.target.value })} placeholder="e.g. 1 year workmanship, 5 years carpentry" /></Field>
      <div className="row">
        <Field label="Offer / promo"><textarea rows={2} value={d.offer || ""} onChange={(e) => up({ offer: e.target.value })} placeholder="e.g. GST waived if we commit by end Jan; $500 booking fee" /></Field>
        <Field label="Commit by"><input type="date" value={d.offerBy || ""} onChange={(e) => up({ offerBy: e.target.value })} /></Field>
      </div>
      <Field label="Quotation photos / PDFs"><Images ids={d.quoteImages} onChange={(quoteImages) => up({ quoteImages })} /></Field>

      <h3>Credentials & impressions</h3>
      <div className="row">
        <label className="check"><input type="checkbox" checked={!!d.caseTrust} onChange={(e) => up({ caseTrust: e.target.checked })} />CaseTrust accredited</label>
        <label className="check"><input type="checkbox" checked={!!d.hdbLicensed} onChange={(e) => up({ hdbLicensed: e.target.checked })} />HDB-licensed renovator</label>
      </div>
      <div className="row">
        <Field label="Experience / portfolio"><input value={d.experience || ""} onChange={(e) => up({ experience: e.target.value })} placeholder="Years, similar projects seen" /></Field>
        <Field label="Our rating"><Stars value={d.rating} onChange={(rating) => up({ rating })} /></Field>
      </div>
      <Field label="How sure are we we'd go with them?" hint="Out of 10. Tap again to clear."><Sure value={d.confidence} onChange={(confidence) => up({ confidence: confidence || undefined })} /></Field>
      <div className="row">
        <Field label="Pros"><textarea rows={2} value={d.pros || ""} onChange={(e) => up({ pros: e.target.value })} /></Field>
        <Field label="Cons / red flags"><textarea rows={2} value={d.cons || ""} onChange={(e) => up({ cons: e.target.value })} /></Field>
      </div>
      <Field label="Notes"><textarea rows={2} value={d.notes || ""} onChange={(e) => up({ notes: e.target.value })} /></Field>

      <h3>ID requirements</h3>
      <p className="muted small">What we need from whoever we pick. Tick each one they meet.</p>
      <RequirementTicks value={d.requirements} onChange={(requirements) => up({ requirements })} />

      <h3>Scorecard</h3>
      <Scorecard scores={d.scores} onChange={(scores) => up({ scores })} />
      <Field label="Scorecard notes"><textarea rows={2} value={d.scoreNotes || ""} onChange={(e) => up({ scoreNotes: e.target.value })} placeholder="What stood out in the meeting" /></Field>

      <h3>Next</h3>
      <div className="row">
        <Field label="Next appointment" hint="Date, and the time if you know it"><ApptInput value={d.nextAppt} onChange={(nextAppt) => up({ nextAppt })} /></Field>
        <Field label="What for"><input value={d.nextApptWhat || ""} onChange={(e) => up({ nextApptWhat: e.target.value })} placeholder="e.g. Showroom visit, layout review" /></Field>
      </div>
      <div className="row">
        <Field label="Next step"><input value={d.nextStep || ""} onChange={(e) => up({ nextStep: e.target.value })} placeholder="e.g. Send floor plan, chase revised quote" /></Field>
        <Field label="Follow up by"><input type="date" value={d.followUp || ""} onChange={(e) => up({ followUp: e.target.value })} /></Field>
      </div>

      <h3>Checklist</h3>
      <Checklist d={d} />
      <Field label="Layout" hint="Their proposed layout, or the floor plan we went through with them. Pictures or PDFs; the first one shows beside their name"><Images ids={d.floorPlan || []} onChange={(floorPlan) => up({ floorPlan })} /></Field>
      <Field label="Meeting photos & sketches" hint="e.g. photos of samples, sketches"><Images ids={d.photos || []} onChange={(photos) => up({ photos })} /></Field>

      <h3>Wispr notes</h3>
      <p className="muted small">Meetings and calls recorded with Wispr Flow: the link, summary and transcript, pasted in or as PDFs.</p>
      <WisprPdfs docs={d.wisprPdfs} onChange={(wisprPdfs) => up({ wisprPdfs })} firm={d.firm} />
      <WisprEditor notes={d.wisprNotes || []} onChange={(wisprNotes) => up({ wisprNotes })} by={user.name} />

      <h3>Contact log</h3>
      <LogEditor log={d.log} onChange={(log) => up({ log })} by={user.name} />
    </Modal>
  );
}

const dash = <span className="muted">—</span>;

/** What we want on file for every ID we've met, worked out from what's saved. */
const checklist = (d: Designer) => {
  const notes = d.wisprNotes || [];
  const pdfs = d.wisprPdfs || [];
  return [
    { key: "summary", label: "Wispr summary", done: notes.some((n) => n.summary?.trim()) || pdfs.some((p) => wisprPdfHas("summary", p.title)) },
    { key: "transcript", label: "Wispr transcript", done: notes.some((n) => n.transcript?.trim()) || pdfs.some((p) => wisprPdfHas("transcript", p.title)) },
    { key: "plan", label: "Layout", done: !!d.floorPlan?.length },
  ];
};

function Checklist({ d, compact }: { d: Designer; compact?: boolean }) {
  const items = checklist(d);
  const n = items.filter((i) => i.done).length;
  return (
    <span className={`id-check${compact ? " compact" : ""}`} title={`${n} of ${items.length} on file`}>
      {items.map((i) => <span key={i.key} className={i.done ? "done" : ""}>{i.done ? "✓" : "○"} {i.label}</span>)}
    </span>
  );
}

function RequirementTicks({ value, onChange }: { value?: Requirements; onChange: (r: Requirements) => void }) {
  return (
    <div className="id-reqs">
      {ID_REQUIREMENTS.map((r) => <label key={r.key} className="check"><input type="checkbox" checked={!!value?.[r.key]} onChange={(e) => onChange({ ...value, [r.key]: e.target.checked })} />{r.label}</label>)}
    </div>
  );
}

/** How many of our requirements they meet; hover for the list. */
function RequirementCount({ d }: { d: Designer }) {
  const n = ID_REQUIREMENTS.filter((r) => d.requirements?.[r.key]).length;
  return <span className={n ? "" : "muted"} title={ID_REQUIREMENTS.map((r) => `${d.requirements?.[r.key] ? "✓" : "○"} ${r.label}`).join("\n")}>{n} of {ID_REQUIREMENTS.length} met</span>;
}

/** "Sat 19 Dec, 2:30pm" from a date or date-time. */
const apptText = (v?: string) => {
  if (!v) return "";
  const [dt, tm] = v.split("T");
  const date = new Date(dt + "T00:00:00").toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" });
  if (!tm) return date;
  const [h, m] = tm.split(":").map(Number);
  return `${date}, ${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
};
function NextAppt({ d }: { d: Designer }) {
  if (!d.nextAppt) return dash;
  const past = d.nextAppt.slice(0, 10) < today();
  return <span title={d.nextApptWhat}><span className={past ? "muted" : ""}>{apptText(d.nextAppt)}{past ? " (past)" : ""}</span>{d.nextApptWhat && <><br /><small className="muted clamp">{d.nextApptWhat}</small></>}</span>;
}

/** How many Wispr notes, with a link to the latest one. */
function WisprBadge({ d, onOpen }: { d: Designer; onOpen: () => void }) {
  const notes = d.wisprNotes || [];
  if (!notes.length) return dash;
  const last = [...notes].sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
  return (
    <span>
      <button className="link" onClick={(e) => { e.stopPropagation(); onOpen(); }}>{notes.length} note{notes.length > 1 ? "s" : ""}</button>
      {last.link && <> · <a href={httpLink(last.link)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>latest ↗</a></>}
    </span>
  );
}

function Credentials({ d }: { d: Designer }) {
  if (!d.caseTrust && !d.hdbLicensed && !d.rating) return dash;
  return (
    <span className="id-badges">
      {d.caseTrust && <span className="pill decided">CaseTrust</span>}
      {d.hdbLicensed && <span className="pill decided">HDB licensed</span>}
      {!!d.rating && <Stars value={d.rating} />}
    </span>
  );
}

const isDue = (d: Designer, t: string) => !!d.followUp && !["engaged", "dropped"].includes(d.status) && d.followUp <= t;
const lastLog = (d: Designer) => [...(d.log || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];

/** Their layout, beside their name: tap to see it full-size, or attach or paste pictures (or PDFs) here. ✕ removes the one shown. */
function Layout({ d, small }: { d: Designer; small?: boolean }) {
  const ids = d.floorPlan || [];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(ids);
  latest.current = ids;
  const add = async (files: File[]) => {
    if (!files.length || busy) return;
    setBusy(true);
    try {
      const added = await uploadPictures(files);
      // Only the layout is sent, so an edit made elsewhere during the upload isn't undone.
      save("designers", { id: d.id, floorPlan: [...latest.current, ...added] } as Designer);
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };
  const removeShown = () => {
    if (confirmDelete(ids.length > 1 ? `the layout shown (1 of ${ids.length}) for ${d.firm}` : `${d.firm}'s layout`)) save("designers", { id: d.id, floorPlan: ids.slice(1) } as Designer);
  };
  const { box, touch, pasteButton, canPasteButton } = usePastePictures(add);
  return (
    <div ref={box} onPointerEnter={touch} onPointerDown={touch} className={`id-layout${small ? " small" : ""}${over ? " drop" : ""}`} onClick={(e) => e.stopPropagation()}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); add(imageFiles(e.dataTransfer.files)); }}>
      {ids.length > 0 && (
        <button type="button" className="id-layout-pic" onClick={() => setOpen(true)} aria-label={`Open ${d.firm}'s layout`}>
          <img src={imgUrl(ids[0])} alt="" loading="lazy" />
          {ids.length > 1 && <span>1 / {ids.length}</span>}
        </button>
      )}
      {ids.length > 0 && <button type="button" className="thumb-x" disabled={busy} onClick={removeShown} title="Remove this layout" aria-label={`Remove ${d.firm}'s layout`}>✕</button>}
      <div className={ids.length ? "id-layout-more" : "id-layout-add"}>
        <button type="button" disabled={busy} onClick={() => input.current?.click()} aria-label={`Attach a layout for ${d.firm}`}>
          {busy ? "Uploading…" : ids.length ? "+ Add" : small ? "+ Layout" : "+ Attach layout"}
        </button>
        {canPasteButton && !busy && <button type="button" onClick={pasteButton} title="Paste a copied picture or screenshot (or press Ctrl+V / ⌘V)" aria-label={`Paste a layout for ${d.firm}`}>📋 Paste</button>}
      </div>
      <input ref={input} type="file" accept={PHOTO_ACCEPT} multiple hidden onChange={(e) => { add(imageFiles(e.target.files || [])); e.target.value = ""; }} />
      {open && <Lightbox ids={ids} start={0} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** PDFs of their Wispr summary and transcript: tap one to open it, or attach or drop more here. */
function WisprPdfs({ docs, onChange, firm }: { docs?: Doc[]; onChange: (d: Doc[]) => void; firm: string }) {
  const list = docs || [];
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Always the latest list and onChange, so an edit made during the upload isn't undone.
  const latest = useRef({ list, onChange });
  latest.current = { list, onChange };
  const add = async (files: File[]) => {
    if (!files.length || busy) return;
    const pdfs = files.filter(isPdf);
    if (pdfs.length < files.length) reportError("Only PDFs can go here");
    if (!pdfs.length) return;
    setBusy(true);
    const added: Doc[] = [];
    try {
      for (const f of pdfs) added.push(await uploadPdf(f));
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      // If one fails, the ones before it are still kept.
      if (added.length) latest.current.onChange([...added, ...latest.current.list]);
      setBusy(false);
    }
  };
  return (
    <div className={`wispr-pdfs${over ? " drop" : ""}`} onClick={(e) => e.stopPropagation()}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); add(Array.from(e.dataTransfer.files)); }}>
      {list.map((p) => (
        <div key={p.imageId} className="wispr-pdf">
          <a href={imgUrl(p.imageId)} target="_blank" rel="noreferrer" title={`Open ${p.title}`}>
            {p.previewId ? <img src={imgUrl(p.previewId)} alt="" loading="lazy" /> : <span className="wispr-pdf-blank">PDF</span>}
            <small>{p.title}</small>
          </a>
          <button type="button" className="thumb-x" title="Remove this PDF" aria-label={`Remove ${p.title}`} onClick={() => { if (confirmDelete(`"${p.title}" for ${firm || "this ID"}`)) onChange(list.filter((x) => x.imageId !== p.imageId)); }}>✕</button>
        </div>
      ))}
      <button type="button" className="wispr-pdf-add" disabled={busy} onClick={() => input.current?.click()} aria-label={`Attach a Wispr PDF for ${firm || "this ID"}`}>{busy ? "Uploading…" : list.length ? "+ Add" : "+ PDF"}</button>
      <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { add(Array.from(e.target.files || [])); e.target.value = ""; }} />
    </div>
  );
}
/** Saves straight away; only the PDFs are sent. */
const saveWisprPdfs = (d: Designer) => (wisprPdfs: Doc[]) => { save("designers", { id: d.id, wisprPdfs } as Designer); };

/** Every card shows the same rows in the same order (subgrid), so fields line up across cards. */
function DesignerCard({ d, onEdit, onPlan }: { d: Designer; onEdit: () => void; onPlan: () => void }) {
  const last = lastLog(d);
  const due = isDue(d, today());
  return (
    <article className={`card id-card ${d.status}`}>
      <header className="id-head" onClick={onEdit}>
        <h3 title={d.firm}>{d.firm}</h3>
        <span className={`pill id-${d.status}`}>{ID_STATUS[d.status]}</span>
      </header>
      <Layout d={d} />
      <dl className="id-rows" onClick={onEdit}>
        <dt>Ask for</dt><dd title={d.designer}>{d.designer ? <span className="clamp">{d.designer}</span> : dash}</dd>
        <dt>Contacted</dt><dd>{d.contactedOn ? day(d.contactedOn) : "—"}{d.channel ? ` · ${d.channel}` : ""}</dd>
        <dt>Found via</dt><dd>{d.source || dash}</dd>
        <dt>Quote</dt><dd>{d.quote ? <b>{money(d.quote)}</b> : <span className="muted">Not yet</span>}{d.quoteOn ? ` · ${day(d.quoteOn)}` : ""}</dd>
        <dt>Timeline</dt><dd title={d.timeline}>{d.timeline ? <span className="clamp">{d.timeline}</span> : dash}</dd>
        <dt>Warranty</dt><dd title={d.warranty}>{d.warranty ? <span className="clamp">{d.warranty}</span> : dash}</dd>
        <dt>Credentials</dt><dd><Credentials d={d} /></dd>
        <dt>Requirements</dt><dd><RequirementCount d={d} /></dd>
        <dt>Our score</dt><dd><ScoreBadge scores={d.scores} /></dd>
        <dt>How sure</dt><dd><Sure value={d.confidence} /></dd>
        <dt>Next appt</dt><dd><NextAppt d={d} /></dd>
        <dt>Checklist</dt><dd><Checklist d={d} compact /></dd>
        <dt>Their plan</dt><dd><button className="link" onClick={(e) => { e.stopPropagation(); onPlan(); }}>{d.plan?.length ? `${planSpan(d.plan)} · ${d.plan.length} steps` : "Add their timeline"}</button></dd>
        <dt>Wispr</dt><dd>{!!d.wisprNotes?.length && <WisprBadge d={d} onOpen={onEdit} />}<WisprPdfs docs={d.wisprPdfs} onChange={saveWisprPdfs(d)} firm={d.firm} /></dd>
        <dt>Photos</dt><dd>{d.photos?.length ? <span onClick={(e) => e.stopPropagation()}><Images ids={d.photos} size={40} /></span> : dash}</dd>
      </dl>
      {d.offer ? <div onClick={onEdit}><Offer d={d} /></div> : <div />}
      <div className={`note ${due ? "worry" : d.nextStep || d.followUp ? "pending" : "empty"}`} onClick={onEdit}>
        <b>{due ? "Follow-up due" : "Next"}{d.followUp ? ` · ${day(d.followUp)}` : ""}</b>
        <p className="clamp" title={d.nextStep}>{d.nextStep || "Nothing planned"}</p>
      </div>
      <p className="id-last" onClick={onEdit}>
        {last ? <><b>Last · {day(last.date)} · {last.kind}</b><span className="clamp">{last.note.replace(/^#+\s+/gm, "").replace(/^[-•*]\s+/gm, "· ")}</span></> : <span className="muted">No contact logged</span>}
      </p>
      <div className="id-actions">
        {d.phone && <a href={waLink(d.phone)} target="_blank" rel="noreferrer">WhatsApp</a>}
        {d.phone && <a href={`tel:${d.phone.replace(/\s/g, "")}`}>Call</a>}
        {d.link && <a href={/^https?:/.test(d.link) ? d.link : `https://${d.link}`} target="_blank" rel="noreferrer">Link ↗</a>}
        <span className="grow" />
        <button className="link nowrap" onClick={onPlan}>Timeline</button>
        <button className="link nowrap" onClick={onEdit}>Open{d.log?.length ? ` · ${d.log.length} log` : ""}</button>
      </div>
    </article>
  );
}

/** A date box that ignores a half-typed date instead of clearing what was there. */
function DateInput({ value, onChange, label }: { value?: string; onChange: (v: string) => void; label: string }) {
  return <input type="date" value={value || ""} onChange={(e) => { if (!e.target.validity.badInput) onChange(e.target.value); }} aria-label={label} />;
}
/** Date and optional time: midnight means no time was given. */
function ApptInput({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  return <input type="datetime-local" value={value?.includes("T") ? value : value ? `${value}T00:00` : ""} onChange={(e) => { if (!e.target.validity.badInput) onChange(e.target.value.replace(/T00:00$/, "") || undefined); }} aria-label="Next appointment" />;
}
function Pick({ value, options, onChange, label }: { value?: string; options: string[]; onChange: (v: string) => void; label: string }) {
  // A saved value that isn't one of the choices (e.g. set by the connector) stays selectable.
  const all = value && !options.includes(value) ? [value, ...options] : options;
  return <select value={value || ""} onChange={(e) => onChange(e.target.value)} aria-label={label}><option value="">—</option>{all.map((o) => <option key={o}>{o}</option>)}</select>;
}
/** Text in a cell. Enter saves; in `multi` boxes Enter adds a line, and Ctrl/⌘+Enter or tapping away saves. */
function CellText({ value, onChange, label, multi }: { value?: string; onChange: (v: string) => void; label: string; multi?: boolean }) {
  const rows = Math.min(10, Math.max(multi ? 4 : 2, Math.ceil((value || "").length / 26), (value || "").split("\n").length));
  return <textarea rows={rows} data-multi={multi || undefined} value={value || ""} onChange={(e) => onChange(e.target.value)} aria-label={label} />;
}

type CellCtx = { v: Designer; up: (p: Partial<Designer>, done?: boolean) => void; quote: string; setQuote: (q: string) => void };
type CellEditor = (c: CellCtx) => JSX.Element;
const text = (k: "firm" | "designer" | "timeline" | "paymentTerms" | "warranty" | "pros" | "cons" | "nextStep", multi?: boolean): CellEditor =>
  function TextCell({ v, up }) { return <CellText value={v[k]} onChange={(t) => up({ [k]: t })} label={k} multi={multi} />; };

/** A cell being edited. Enter or tapping away saves, Esc cancels; only the fields that changed are sent. */
function EditCell({ d, edit, onDone }: { d: Designer; edit: CellEditor; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [patch, setPatch] = useState<Partial<Designer>>({});
  const quoteWas = d.quote ? String(d.quote) : "";
  const [quote, setQuote] = useState(quoteWas);
  const commit = (p = patch) => {
    const out = { ...p };
    if ("firm" in out) {
      out.firm = out.firm?.trim();
      if (!out.firm) { reportError("The firm needs a name"); return onDone(); }
    }
    if (quote !== quoteWas) {
      const q = quote.trim() ? Number(quote.replace(/[,$\s]/g, "")) : undefined;
      if (q !== undefined && (!Number.isFinite(q) || q < 0)) return reportError("The quote should be a number");
      out.quote = q;
    }
    const changed = (Object.keys(out) as (keyof Designer)[]).some((k) => (out[k] || "") !== (d[k] || ""));
    if (changed) save("designers", { id: d.id, ...out } as Designer);
    onDone();
  };
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("input, select, textarea, button");
    el?.focus();
    if (el instanceof HTMLTextAreaElement) el.setSelectionRange(el.value.length, el.value.length);
    // Not blur: Safari doesn't focus buttons, so a tap on a star would look like leaving the cell.
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) latest.current(); };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("focusin", away);
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("focusin", away); };
  }, []);
  const up = (p: Partial<Designer>, done?: boolean) => { const next = { ...patch, ...p }; setPatch(next); if (done) commit(next); };
  return (
    <div ref={box} className="cell-edit" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => {
      e.stopPropagation();
      if (e.nativeEvent.isComposing) return;
      if (e.key === "Escape") onDone();
      const el = e.target as HTMLElement;
      if (e.key === "Enter" && el.tagName !== "BUTTON" && el.tagName !== "SELECT" && !e.shiftKey && (!el.dataset.multi || e.ctrlKey || e.metaKey)) { e.preventDefault(); commit(); }
    }}>
      {edit({ v: { ...d, ...patch }, up, quote, setQuote })}
    </div>
  );
}

/** Columns the table can show; the firm, its layout and Wispr PDFs always come first. Ones without `edit` are worked out from the form, so they open it. */
const COLUMNS: { key: string; label: string; edit?: CellEditor; cell: (d: Designer, ctx: { t: string; onPlan: (id: string) => void; onEdit: (d: Designer) => void }) => JSX.Element | string; cls?: (d: Designer, t: string) => string }[] = [
  { key: "status", edit: ({ v, up }) => <select value={v.status} onChange={(e) => up({ status: e.target.value as DesignerStatus }, true)} aria-label="Status">{Object.entries(ID_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>, label: "Status", cell: (d) => <span className={`pill id-${d.status}`}>{ID_STATUS[d.status]}</span> },
  { key: "designer", edit: text("designer"), label: "Ask for", cell: (d) => <span className="clamp">{d.designer || "—"}</span> },
  { key: "contacted", edit: ({ v, up }) => <><DateInput value={v.contactedOn} onChange={(contactedOn) => up({ contactedOn })} label="Date contacted" /><Pick value={v.channel} options={CHANNELS} onChange={(channel) => up({ channel })} label="How" /></>, label: "Contacted", cls: () => "nowrap", cell: (d) => <>{d.contactedOn ? day(d.contactedOn) : "—"}{d.channel ? <><br /><small className="muted">{d.channel}</small></> : null}</> },
  { key: "source", edit: ({ v, up }) => <Pick value={v.source} options={SOURCES} onChange={(source) => up({ source }, true)} label="Found via" />, label: "Found via", cell: (d) => d.source || "—" },
  { key: "phone", edit: ({ v, up }) => <input type="tel" value={v.phone || ""} onChange={(e) => up({ phone: e.target.value })} aria-label="Phone" />, label: "Phone", cls: () => "nowrap", cell: (d) => d.phone ? <>{d.phone}<br /><a href={waLink(d.phone)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>WhatsApp ↗</a></> : "—" },
  { key: "meeting", edit: ({ v, up }) => <DateInput value={v.meetingOn} onChange={(meetingOn) => up({ meetingOn })} label="Met on" />, label: "Met on", cls: () => "nowrap", cell: (d) => d.meetingOn ? day(d.meetingOn) : "—" },
  { key: "nextAppt", edit: ({ v, up }) => <><ApptInput value={v.nextAppt} onChange={(nextAppt) => up({ nextAppt })} /><input value={v.nextApptWhat || ""} onChange={(e) => up({ nextApptWhat: e.target.value })} placeholder="What for" aria-label="What for" /></>, label: "Next appt", cell: (d) => <NextAppt d={d} /> },
  { key: "quote", edit: ({ quote, setQuote }) => <input inputMode="decimal" value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="e.g. 48000" aria-label="Quote (S$)" />, label: "Quote", cls: () => "num", cell: (d) => d.quote ? money(d.quote) : <span className="muted">Not yet</span> },
  { key: "timeline", edit: text("timeline"), label: "Timeline", cell: (d, { onPlan }) => <><span className="clamp">{d.timeline || "—"}</span><button className="link nowrap" onClick={(e) => { e.stopPropagation(); onPlan(d.id); }}>{d.plan?.length ? planSpan(d.plan) : "+ Their plan"}</button></> },
  { key: "payment", edit: text("paymentTerms"), label: "Payment", cell: (d) => <span className="clamp">{d.paymentTerms || "—"}</span> },
  { key: "warranty", edit: text("warranty"), label: "Warranty", cell: (d) => <span className="clamp">{d.warranty || "—"}</span> },
  { key: "credentials", edit: ({ v, up }) => <><label className="check"><input type="checkbox" checked={!!v.caseTrust} onChange={(e) => up({ caseTrust: e.target.checked })} />CaseTrust</label><label className="check"><input type="checkbox" checked={!!v.hdbLicensed} onChange={(e) => up({ hdbLicensed: e.target.checked })} />HDB licensed</label><Stars value={v.rating} onChange={(rating) => up({ rating })} /></>, label: "Credentials", cell: (d) => <Credentials d={d} /> },
  { key: "requirements", edit: ({ v, up }) => <RequirementTicks value={v.requirements} onChange={(requirements) => up({ requirements })} />, label: "Requirements", cls: () => "nowrap", cell: (d) => <RequirementCount d={d} /> },
  { key: "rating", edit: ({ v, up }) => <Stars value={v.rating} onChange={(rating) => up({ rating }, true)} />, label: "Rating", cls: () => "nowrap", cell: (d) => d.rating ? <Stars value={d.rating} /> : "—" },
  { key: "score", label: "Score", cls: () => "nowrap", cell: (d) => <ScoreBadge scores={d.scores} /> },
  { key: "sure", edit: ({ v, up }) => <select value={v.confidence || ""} onChange={(e) => up({ confidence: Number(e.target.value) || undefined }, true)} aria-label="How sure, out of 10"><option value="">—</option>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}/10</option>)}</select>, label: "How sure", cls: () => "nowrap", cell: (d) => <Sure value={d.confidence} /> },
  { key: "offer", edit: ({ v, up }) => <><CellText value={v.offer} onChange={(offer) => up({ offer })} label="Offer" multi /><small className="muted">Commit by</small><DateInput value={v.offerBy} onChange={(offerBy) => up({ offerBy })} label="Commit by" /></>, label: "Offer", cell: (d) => <Offer d={d} compact /> },
  { key: "pros", edit: text("pros", true), label: "Pros", cell: (d) => <span className="clamp">{d.pros || "—"}</span> },
  { key: "cons", edit: text("cons", true), label: "Cons", cell: (d) => <span className="clamp">{d.cons || "—"}</span> },
  { key: "checklist", label: "Checklist", cell: (d) => <Checklist d={d} compact /> },
  { key: "wispr", label: "Wispr", cls: () => "nowrap", cell: (d, { onEdit }) => <WisprBadge d={d} onOpen={() => onEdit(d)} /> },
  { key: "last", label: "Last contact", cell: (d) => { const l = lastLog(d); return l ? <><small className="muted">{day(l.date)} · {l.kind}</small><br /><span className="clamp">{l.note.replace(/^#+\s+/gm, "").replace(/^[-•*]\s+/gm, "· ")}</span></> : "—"; } },
  { key: "nextStep", edit: text("nextStep"), label: "Next step", cell: (d) => <span className="clamp">{d.nextStep || "—"}</span> },
  { key: "followUp", edit: ({ v, up }) => <DateInput value={v.followUp} onChange={(followUp) => up({ followUp })} label="Follow up" />, label: "Follow up", cls: (d, t) => `nowrap${isDue(d, t) ? " due" : ""}`, cell: (d) => d.followUp ? day(d.followUp) : "—" },
];
const DEFAULT_COLUMNS = ["status", "designer", "contacted", "nextAppt", "quote", "timeline", "warranty", "credentials", "requirements", "score", "sure", "offer", "checklist", "nextStep", "followUp"];
const savedColumns = () => {
  try { const v = JSON.parse(localStorage.getItem("idColumns") || ""); if (Array.isArray(v)) return v.filter((k) => COLUMNS.some((c) => c.key === k)); } catch { /* not saved yet */ }
  return DEFAULT_COLUMNS;
};

/** Pick which columns the table shows; remembered on this device. */
function ColumnPicker({ cols, onChange }: { cols: string[]; onChange: (c: string[]) => void }) {
  const toggle = (k: string) => onChange(cols.includes(k) ? cols.filter((c) => c !== k) : COLUMNS.map((c) => c.key).filter((c) => c === k || cols.includes(c)));
  return (
    <details className="col-pick">
      <summary>Columns · {cols.length}</summary>
      <div className="col-menu">
        {COLUMNS.map((c) => <label key={c.key} className="check"><input type="checkbox" checked={cols.includes(c.key)} onChange={() => toggle(c.key)} />{c.label}</label>)}
        <button type="button" className="link" onClick={() => onChange(DEFAULT_COLUMNS)}>Reset</button>
      </div>
    </details>
  );
}

/** One row per ID, one column per chosen field. Tap a cell to edit it in place. */
function DesignerTable({ list, cols, onEdit, onPlan }: { list: Designer[]; cols: string[]; onEdit: (d: Designer) => void; onPlan: (id: string) => void }) {
  const t = today();
  const shown = COLUMNS.filter((c) => cols.includes(c.key));
  const [cell, setCell] = useState<string | null>(null);
  const editable = (d: Designer, key: string, label: string, edit: CellEditor, cls: string, view: JSX.Element | string) => {
    const id = `${d.id}:${key}`;
    if (cell === id) return <td key={key} className={`${cls} editing`}><EditCell d={d} edit={edit} onDone={() => setCell((c) => (c === id ? null : c))} /></td>;
    return (
      <td key={key} className={`${cls} can-edit`} tabIndex={0} title={`Edit ${label.toLowerCase()}`} onClick={() => setCell(id)}
        onKeyDown={(e) => { if (e.target === e.currentTarget && e.key === "Enter") { e.preventDefault(); setCell(id); } }}>{view}</td>
    );
  };
  return (
    <div className="card compare id-table">
      <table style={{ minWidth: Math.max(600, 410 + shown.length * 110) }}>
        <thead><tr><th>Firm</th><th>Layout</th><th>Wispr PDF</th>{shown.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
        <tbody>
          {list.map((d) => (
            <tr key={d.id}>
              {editable(d, "firm", "Firm", text("firm"), "firm", <><b>{d.firm}</b><button className="link" onClick={(e) => { e.stopPropagation(); onEdit(d); }}>Open ›</button></>)}
              <td><Layout d={d} small /></td>
              <td><WisprPdfs docs={d.wisprPdfs} onChange={saveWisprPdfs(d)} firm={d.firm} /></td>
              {shown.map((c) => {
                const view = c.cell(d, { t, onPlan, onEdit });
                return c.edit ? editable(d, c.key, c.label, c.edit, c.cls?.(d, t) || "", view)
                  : <td key={c.key} className={`${c.cls?.(d, t) || ""} opens`} title={`Open ${d.firm}`} onClick={() => onEdit(d)}>{view}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Designers() {
  const { designers } = useApp();
  const [editing, setEditing] = useState<Designer | null>(null);
  const [planFor, setPlanFor] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [filter, setFilter] = useState<"active" | "all" | DesignerStatus>("active");
  const [view, setView] = useState<"cards" | "table">(() => (localStorage.getItem("idView") === "table" ? "table" : "cards"));
  const pickView = (v: "cards" | "table") => { setView(v); localStorage.setItem("idView", v); };
  const [cols, setCols] = useState(savedColumns);
  const pickCols = (c: string[]) => { setCols(c); localStorage.setItem("idColumns", JSON.stringify(c)); };
  const t = today();

  const list = useMemo(() => designers
    .filter((d) => filter === "all" || (filter === "active" ? d.status !== "dropped" : d.status === filter))
    .sort((a, b) => (b.contactedOn || "").localeCompare(a.contactedOn || "") || b.createdAt - a.createdAt), [designers, filter]);
  const quoted = designers.filter((d) => d.quote && d.status !== "dropped").sort((a, b) => a.quote! - b.quote!);
  const due = designers.filter((d) => d.followUp && d.followUp <= t && !["engaged", "dropped"].includes(d.status));
  const front = designers.filter((d) => d.confidence && d.status !== "dropped").sort((a, b) => b.confidence! - a.confidence!)[0];
  const offers = designers.filter((d) => d.offer && d.status !== "dropped" && (!d.offerBy || d.offerBy >= t));

  return (
    <section>
      <h1>Interior designers</h1>
      <p className="lede">Every ID you've reached out to: when and how, quotes, impressions and a log of each conversation.</p>

      <div className="tiles">
        <div className="tile"><span>Contacted</span><b>{designers.length}</b><small>{designers.filter((d) => d.status === "dropped").length} dropped</small></div>
        <div className="tile"><span>Quotes in</span><b>{quoted.length}</b><small>{quoted.length ? `${money(quoted[0].quote!)} – ${money(quoted[quoted.length - 1].quote!)}` : "None yet"}</small></div>
        {front && <div className="tile"><span>Front-runner</span><b>{front.confidence}/10</b><small>{front.firm}{offers.length ? ` · ${offers.length} offer${offers.length > 1 ? "s" : ""} to decide on` : ""}</small></div>}
        <div className={`tile${due.length ? " bad" : ""}`}><span>Follow-ups due</span><b>{due.length}</b><small>{due.length ? due.map((d) => d.firm).join(", ") : "All caught up"}</small></div>
      </div>

      <div className="bar">
        <select className="compact" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter">
          <option value="active">Still in the running</option><option value="all">All</option>
          {Object.entries(ID_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="seg" role="group" aria-label="View">
          <button className={view === "cards" ? "on" : ""} aria-pressed={view === "cards"} onClick={() => pickView("cards")}>Cards</button>
          <button className={view === "table" ? "on" : ""} aria-pressed={view === "table"} onClick={() => pickView("table")}>Table</button>
        </div>
        {view === "table" && <ColumnPicker cols={cols} onChange={pickCols} />}
        <span className="grow" />
        <button onClick={() => setAsking(true)}>❓ Questions to ask</button>
        <button className="primary" onClick={() => setEditing(blankDesigner())}>+ Log an ID</button>
      </div>

      {list.length === 0 ? (
        <Empty>{designers.length ? "No IDs match this filter." : "No IDs logged yet."}<br />{!designers.length && <button className="primary" onClick={() => setEditing(blankDesigner())}>Log the first one</button>}</Empty>
      ) : (
        view === "table"
          ? <><p className="muted small">Tap a cell to edit it. Tap away or press Enter to save, Esc to cancel.</p><DesignerTable list={list} cols={cols} onEdit={setEditing} onPlan={setPlanFor} /></>
          : <div className="id-grid">{list.map((d) => <DesignerCard key={d.id} d={d} onEdit={() => setEditing(d)} onPlan={() => setPlanFor(d.id)} />)}</div>
      )}

      {quoted.length > 1 && <>
        <h2 className="section">Compare quotes</h2>
        <div className="card compare">
          <table>
            <thead><tr><th>ID</th><th>Layout</th><th>Quote</th><th>Timeline</th><th>Payment</th><th>Warranty</th><th>Offer</th><th>How sure</th><th>Rating</th></tr></thead>
            <tbody>
              {quoted.map((d) => (
                <tr key={d.id} onClick={() => setEditing(d)}>
                  <td><b>{d.firm}</b><br /><small className="muted">{ID_STATUS[d.status]}</small></td>
                  <td><Layout d={d} small /></td>
                  <td className="num">{money(d.quote!)}</td><td>{d.timeline || "—"}</td><td>{d.paymentTerms || "—"}</td><td>{d.warranty || "—"}</td><td><Offer d={d} compact /></td><td><Sure value={d.confidence} /></td>
                  <td>{d.rating ? <Stars value={d.rating} /> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}

      {editing && <DesignerForm designer={editing} onClose={() => setEditing(null)} />}
      {asking && <IdQuestions onClose={() => setAsking(false)} />}
      {planFor && <IdTimeline id={planFor} onClose={() => setPlanFor(null)} />}
    </section>
  );
}
