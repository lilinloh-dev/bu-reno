import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { pdfPages, pdfPreview } from "./pdf";
import type { Doc } from "./types";
import { imgUrl, reportError, uploadImage } from "./store";

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="modal-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

/** Full-screen photo viewer. `ids` are uploaded image ids, unless `toUrl` turns them into addresses another way. */
export function Lightbox({ ids, start, onClose, toUrl = imgUrl }: { ids: string[]; start: number; onClose: () => void; toUrl?: (id: string) => string }) {
  const [i, setI] = useState(start);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => (x + 1) % ids.length);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + ids.length) % ids.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ids.length, onClose]);
  // In <body>, so a click on it never reaches a <label> the photos sit in.
  return createPortal(
    <div className="lightbox" onClick={onClose}>
      <img src={toUrl(ids[i])} alt="" onClick={(e) => { e.stopPropagation(); setI((x) => (x + 1) % ids.length); }} />
      {ids.length > 1 && <div className="lightbox-count">{i + 1} / {ids.length}</div>}
      <button className="icon lightbox-close" aria-label="Close">✕</button>
    </div>,
    document.body,
  );
}

/** Thumbnails that open full-size; optionally editable (add / remove). */
/** Photo pickers on screen that can take a pasted picture. The one last clicked or hovered gets it, else the first. */
const pasteTargets: { add: (files: File[]) => void; touched: number; inForm: () => boolean }[] = [];
let pasteListening = false;
function onPaste(e: ClipboardEvent) {
  const files = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith("image/"));
  if (!files.length || !pasteTargets.length) return;
  // Text pasted into a text box stays text; a picture alone is taken even there.
  const el = e.target as HTMLElement | null;
  if (el?.matches?.("input, textarea, [contenteditable]") && e.clipboardData?.getData("text/plain")) return;
  // Only pickers in an open form, or ones just pointed at (e.g. an Inbox post), so a stray paste lands nowhere unexpected.
  // With a form open, nothing behind it gets the picture.
  const formOpen = !!document.querySelector(".modal");
  const ok = pasteTargets.filter((t) => t.inForm() || (!formOpen && Date.now() - t.touched < 20000));
  if (!ok.length) return;
  e.preventDefault();
  ok.sort((a, b) => b.touched - a.touched)[0].add(files);
}

/** Lets a picker take pasted pictures: Ctrl+V / ⌘V while it's the one in use, or its own Paste button. */
export function usePastePictures(add: (files: File[]) => void, enabled = true) {
  const box = useRef<HTMLDivElement>(null);
  const target = useRef({ add, touched: 0, inForm: () => !!box.current?.closest(".modal") });
  target.current.add = add;
  const touch = () => { target.current.touched = Date.now(); };
  useEffect(() => {
    if (!enabled) return;
    const t = target.current;
    pasteTargets.push(t);
    if (!pasteListening) { document.addEventListener("paste", onPaste); pasteListening = true; }
    return () => {
      pasteTargets.splice(pasteTargets.indexOf(t), 1);
      if (!pasteTargets.length) { document.removeEventListener("paste", onPaste); pasteListening = false; }
    };
  }, [enabled]);
  /** The Paste button: reads a picture from the clipboard (asks permission the first time). */
  const pasteButton = async () => {
    touch();
    try {
      const items = await navigator.clipboard.read();
      const files: File[] = [];
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith("image/"));
        if (type) files.push(new File([await it.getType(type)], "pasted", { type }));
      }
      if (files.length) target.current.add(files);
      else reportError("No picture on the clipboard. Copy an image or take a screenshot first.");
    } catch {
      reportError("Couldn't read the clipboard here. Press Ctrl+V (⌘V on Mac) instead.");
    }
  };
  return { box, touch, pasteButton, canPasteButton: typeof navigator !== "undefined" && !!navigator.clipboard?.read };
}

export const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
export const PHOTO_ACCEPT = "image/*,application/pdf,.pdf";
export const imageFiles = (list: Iterable<File> | ArrayLike<File>) => Array.from(list).filter((f) => f.type.startsWith("image/") || isPdf(f));

/** Uploads pictures and returns their ids; each page of a PDF becomes a picture. */
export async function uploadPictures(files: File[]): Promise<string[]> {
  const ids: string[] = [];
  for (const f of files) for (const pic of isPdf(f) ? await pdfPages(f) : [f]) ids.push(await uploadImage(pic));
  return ids;
}

/** Uploads a PDF as it is, with a picture of its first page. */
export async function uploadPdf(f: File): Promise<Doc> {
  const pdf = new Blob([f], { type: "application/pdf" });
  const preview = await pdfPreview(pdf).catch(() => null);
  return { imageId: await uploadImage(pdf), title: f.name.replace(/\.[^.]+$/, ""), pdf: true, previewId: preview ? await uploadImage(preview) : undefined };
}

export function Images({ ids, onChange, size = 72 }: { ids: string[]; onChange?: (ids: string[]) => void; size?: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Always the latest ids and onChange, for the paste listener.
  const latest = useRef({ ids, onChange });
  latest.current = { ids, onChange };
  const add = async (files: File[]) => {
    const { onChange: change } = latest.current;
    if (!files.length || !change) return;
    setBusy(true);
    try {
      const added = await uploadPictures(files);
      latest.current.onChange?.([...latest.current.ids, ...added]);
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  const { box, touch, pasteButton, canPasteButton } = usePastePictures(add, !!onChange);
  if (!ids.length && !onChange) return null;
  return (
    <div ref={box} className={`thumbs${over ? " drop" : ""}`} onPointerEnter={touch} onPointerDown={touch}
      // Inside a <label> (a Field), a click on a photo or the hint would otherwise press the first button: a photo's ✕.
      onClick={(e) => { if (!(e.target as Element).closest("button, input, a")) e.preventDefault(); }}
      onDragOver={onChange ? (e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } } : undefined}
      onDragLeave={() => setOver(false)}
      onDrop={onChange ? (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setOver(false); touch(); add(imageFiles(e.dataTransfer.files)); } : undefined}>
      {ids.map((id, i) => (
        <div className="thumb" key={id} style={{ width: size, height: size }}>
          <img src={imgUrl(id)} alt="" loading="lazy" onClick={() => setOpen(i)} />
          {onChange && <button type="button" className="thumb-x" aria-label="Remove photo" onClick={() => onChange(ids.filter((x) => x !== id))}>✕</button>}
        </div>
      ))}
      {onChange && (
        <button type="button" className="thumb add" style={{ width: size, height: size }} onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "…" : "+ Photo"}
        </button>
      )}
      {onChange && canPasteButton && !busy && (
        <button type="button" className="thumb add" style={{ width: size, height: size }} onClick={pasteButton} title="Paste a copied picture or screenshot (or press Ctrl+V / ⌘V)">
          📋 Paste
        </button>
      )}
      {onChange && <small className="muted thumbs-hint">or Ctrl+V / ⌘V, or drop pictures here</small>}
      <input ref={input} type="file" accept={PHOTO_ACCEPT} multiple hidden onChange={(e) => add(imageFiles(e.target.files || []))} />
      {open !== null && <Lightbox ids={ids} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function confirmDelete(what: string) {
  return window.confirm(`Delete ${what}? This can't be undone.`);
}

export const when = (t: number) => new Date(t).toLocaleDateString("en-SG", { day: "numeric", month: "short" });

/** Text you tap to edit in place: Enter or tapping away saves, Esc cancels. An empty name isn't saved. */
export function EditableText({ value, onSave, className = "", label, as: Tag = "span" }: { value: string; onSave: (v: string) => void; className?: string; label: string; as?: "span" | "h2" }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) return (
    <Tag className={`editable ${className}`} role="button" tabIndex={0} title="Tap to edit" aria-label={`${label}: ${value}. Tap to edit`}
      onClick={(e) => { e.stopPropagation(); setDraft(value); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDraft(value); } }}>{value}</Tag>
  );
  const done = (save: boolean) => { const v = draft.trim(); if (save && v && v !== value) onSave(v); setDraft(null); };
  return (
    <input className={`editable-input ${className}`} autoFocus value={draft} aria-label={label} size={Math.max(8, draft.length + 1)}
      onFocus={(e) => e.currentTarget.select()} onClick={(e) => e.stopPropagation()}
      onChange={(e) => setDraft(e.target.value)} onBlur={() => done(true)}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); done(true); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); } }} />
  );
}
