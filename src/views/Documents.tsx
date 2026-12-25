import { useRef, useState, type DragEvent } from "react";
import { imgUrl, reportError, saveHome, uid, uploadImage, useApp } from "../store";
import type { Doc, DocFolder } from "../types";
import { confirmDelete, EditableText, isPdf, Lightbox, PHOTO_ACCEPT, uploadPdf } from "../ui";

/** Drag type for a document dragged onto a folder. */
const DOC_DRAG = "application/x-reno-doc";

/** Plans & documents on the Home tab: folders first, then the documents that aren't in one. */
export default function Documents() {
  const { home } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null); // the document being dragged
  const [over, setOver] = useState<string | null>(null); // the folder it is over ("" = All documents)
  const file = useRef<HTMLInputElement>(null);
  // Uploads take a while; they add to the documents as they are by then, not as they were at the start.
  const latest = useRef(home);
  latest.current = home;

  const docs = home.docs || [];
  const folders = [...(home.docFolders || [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const folder = folders.find((f) => f.id === openId);
  // A document whose folder is gone counts as not being in one.
  const folderOf = (d: Doc) => folders.find((f) => f.id === d.folderId)?.id;
  const shown = docs.filter((d) => folderOf(d) === folder?.id);
  const pictures = shown.filter((d) => !d.pdf);

  const patchDoc = (id: string, p: Partial<Doc>) => saveHome({ docs: docs.map((d) => (d.imageId === id ? { ...d, ...p } : d)) });

  /** Asks for a name. A name that's already there gives that folder back. */
  const askFolder = (): { folder: DocFolder; isNew: boolean } | null => {
    const name = window.prompt("Folder name, e.g. Quotations")?.trim();
    if (!name) return null;
    const same = folders.find((f) => f.name.toLowerCase() === name.toLowerCase());
    return same ? { folder: same, isNew: false } : { folder: { id: uid(), name }, isNew: true };
  };
  const addFolder = () => {
    const r = askFolder();
    if (r?.isNew) saveHome({ docFolders: [...folders, r.folder] });
    else if (r) setOpenId(r.folder.id);
  };
  const move = (d: Doc, to: string) => {
    if (to !== "new") return patchDoc(d.imageId, { folderId: to || undefined });
    const r = askFolder();
    if (!r) return;
    saveHome({
      ...(r.isNew ? { docFolders: [...folders, r.folder] } : {}),
      docs: docs.map((x) => (x.imageId === d.imageId ? { ...x, folderId: r.folder.id } : x)),
    });
  };
  const renameFolder = (f: DocFolder, name: string) => {
    if (folders.some((x) => x.id !== f.id && x.name.toLowerCase() === name.toLowerCase())) return reportError(`There's already a folder called "${name}"`);
    saveHome({ docFolders: folders.map((x) => (x.id === f.id ? { ...x, name } : x)) });
  };
  const deleteFolder = (f: DocFolder) => {
    if (shown.length && !window.confirm(`Delete the folder "${f.name}"? Its documents are kept, outside any folder.`)) return;
    saveHome({
      docFolders: folders.filter((x) => x.id !== f.id),
      docs: docs.map((d) => (d.folderId === f.id ? { ...d, folderId: undefined } : d)),
    });
    setOpenId(null);
  };

  /** Lets a document be dropped here to move it to a folder ("" = outside any folder). */
  const drop = (to: string) => ({
    onDragOver: (e: DragEvent) => { if (!e.dataTransfer.types.includes(DOC_DRAG)) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (over !== to) setOver(to); },
    onDragLeave: (e: DragEvent) => { if (!(e.currentTarget as Node).contains(e.relatedTarget as Node)) setOver((x) => (x === to ? null : x)); },
    onDrop: (e: DragEvent) => {
      const id = e.dataTransfer.getData(DOC_DRAG);
      if (!id) return;
      e.preventDefault();
      // The card leaves the page with the move, so its own dragend may never arrive.
      setOver(null); setDragging(null);
      patchDoc(id, { folderId: to || undefined });
    },
  });

  const addDocs = async (files: File[]) => {
    if (!files.length) return;
    const folderId = folder?.id;
    setBusy(true);
    try {
      const added: Doc[] = [];
      for (const f of files) {
        added.push({ ...(isPdf(f) ? await uploadPdf(f) : { imageId: await uploadImage(f), title: f.name.replace(/\.[^.]+$/, "") }), folderId });
      }
      saveHome({ docs: [...(latest.current.docs || []), ...added] });
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="bar" data-tour="docs">
        <h2>Plans & documents</h2><span className="grow" />
        {!folder && <button onClick={addFolder}>+ New folder</button>}
        <button disabled={busy} onClick={() => file.current?.click()}>{busy ? "Uploading…" : "+ Add image or PDF"}</button>
        <input ref={file} type="file" accept={PHOTO_ACCEPT} multiple hidden onChange={(e) => { addDocs(Array.from(e.target.files || [])); e.target.value = ""; }} />
      </div>

      {folder ? (
        <div className={`doc-path${dragging ? " dragging" : ""}`}>
          <button className={`link doc-up${over === "" ? " drop" : ""}`} onClick={() => setOpenId(null)} {...drop("")}>← All documents</button>
          <span aria-hidden="true">📂</span>
          <EditableText key={folder.id} className="doc-path-name" label="Folder name" value={folder.name} onSave={(name) => renameFolder(folder, name)} />
          <span className="grow" />
          <button className="link danger" onClick={() => deleteFolder(folder)}>Delete folder</button>
        </div>
      ) : folders.length > 0 && (
        <div className={`doc-folders${dragging ? " dragging" : ""}`}>
          {folders.map((f) => {
            const n = docs.filter((d) => d.folderId === f.id).length;
            return (
              // Tapping the name renames it; anywhere else on the tile opens it.
              <div key={f.id} className={`doc-folder${over === f.id ? " drop" : ""}`} onClick={() => setOpenId(f.id)} {...drop(f.id)}>
                <button className="doc-folder-open" title="Open folder" aria-label={`Open ${f.name}, ${n} document${n === 1 ? "" : "s"}`}>📁</button>
                <EditableText className="doc-folder-name" label="Folder name" value={f.name} onSave={(name) => renameFolder(f, name)} />
                <span className="grow" /><small>{n} ›</small>
              </div>
            );
          })}
        </div>
      )}

      {shown.length === 0 ? (
        folder ? <p className="muted">Nothing in this folder yet. Add files here, or drag documents onto the folder from All documents.</p>
          : docs.length === 0 && <p className="muted">Upload your floor plan, site plan and spec sheets, as images or PDFs.</p>
      ) : (
        <div className="docs">
          {shown.map((d) => {
            // A PDF feeds renders through the image of its first page.
            const planId = d.pdf ? d.previewId : d.imageId;
            const isPlan = !!planId && home.floorPlanImageId === planId;
            return (
              <figure key={d.imageId} className={`${isPlan ? "plan" : ""}${dragging === d.imageId ? " dragging" : ""}`} draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(DOC_DRAG, d.imageId);
                  e.dataTransfer.setData("text/plain", d.title);
                  e.dataTransfer.effectAllowed = "move";
                  // A tick later: changing the page inside dragstart can cancel the drag in some browsers.
                  setTimeout(() => setDragging(d.imageId));
                }}
                onDragEnd={() => setTimeout(() => { setDragging(null); setOver(null); })}>
                {d.pdf ? (
                  <a className="doc-pdf" draggable={false} href={imgUrl(d.imageId)} target="_blank" rel="noreferrer" title="Open PDF">
                    {d.previewId ? <img draggable={false} src={imgUrl(d.previewId)} alt={d.title} loading="lazy" /> : <span className="doc-pdf-blank">PDF</span>}
                    <span className="doc-pdf-badge">PDF ↗</span>
                  </a>
                ) : <img draggable={false} src={imgUrl(d.imageId)} alt={d.title} loading="lazy" onClick={() => setZoom(pictures.indexOf(d))} />}
                <figcaption>
                  <input defaultValue={d.title} aria-label="Title" onBlur={(e) => e.target.value !== d.title && patchDoc(d.imageId, { title: e.target.value })} />
                  <label className="doc-move">
                    <span aria-hidden="true">📁</span>
                    <select aria-label={`Folder for ${d.title}`} value={folderOf(d) || ""} onChange={(e) => move(d, e.target.value)}>
                      <option value="">No folder</option>
                      {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      <option value="new">+ New folder…</option>
                    </select>
                  </label>
                  <div>
                    {planId ? <button className="link" onClick={() => saveHome({ floorPlanImageId: isPlan ? "" : planId })}>{isPlan ? "★ Floor plan for renders" : "☆ Use as floor plan"}</button> : <span />}
                    <button className="link danger" onClick={() => confirmDelete(`"${d.title}"`) && saveHome({ docs: docs.filter((x) => x.imageId !== d.imageId) })}>Remove</button>
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}

      {zoom !== null && <Lightbox ids={pictures.map((d) => d.imageId)} start={zoom} onClose={() => setZoom(null)} />}
    </>
  );
}
