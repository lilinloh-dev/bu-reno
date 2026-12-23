import type { PDFPageProxy } from "pdfjs-dist";

/** Every page of a PDF (up to `limit`) as JPEGs, so a layout or quotation PDF can sit among photos. */
export async function pdfPages(file: Blob, limit = 12): Promise<Blob[]> {
  const doc = await openPdf(file);
  try {
    const pages: Blob[] = [];
    for (let n = 1; n <= Math.min(limit, doc.numPages); n++) pages.push(await pageImage(await doc.getPage(n), 1800));
    return pages;
  } finally {
    doc.destroy();
  }
}

/**
 * First page of a PDF as a JPEG, for the document's card and so a PDF floor plan can feed renders.
 * pdf.js is only loaded when a PDF is added.
 */
export async function pdfPreview(file: Blob, max = 1800): Promise<Blob> {
  const doc = await openPdf(file);
  try {
    return await pageImage(await doc.getPage(1), max);
  } finally {
    doc.destroy();
  }
}

async function openPdf(file: Blob) {
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
}

async function pageImage(page: PDFPageProxy, max: number): Promise<Blob> {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(4, max / Math.max(base.width, base.height)) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't read that PDF"))), "image/jpeg", 0.88));
}
