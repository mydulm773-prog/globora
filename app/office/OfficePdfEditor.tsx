"use client";

import { useRef, useState } from "react";

type PdfLib = {
  PDFDocument: { load: (bytes: ArrayBuffer) => Promise<{ embedFont: (font: string) => Promise<unknown>; getPages: () => Array<{ getSize: () => { width: number; height: number }; drawText: (text: string, options: Record<string, unknown>) => void }>; save: () => Promise<Uint8Array> }> };
  StandardFonts: { Helvetica: string };
  rgb: (r: number, g: number, b: number) => unknown;
};
declare global { interface Window { PDFLib?: PdfLib } }

function loadPdfLib() {
  return new Promise<PdfLib>((resolve, reject) => {
    if (window.PDFLib) return resolve(window.PDFLib);
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
    script.onload = () => window.PDFLib ? resolve(window.PDFLib) : reject(new Error("PDF editing engine failed to initialize."));
    script.onerror = () => reject(new Error("Could not load PDF editing engine. Check your internet connection."));
    document.head.appendChild(script);
  });
}
export default function OfficePdfEditor() {
  const fileRef = useRef<File | null>(null);
  const [fileName, setFileName] = useState("");
  const [overlay, setOverlay] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Open a PDF to add editable text annotations and export a revised PDF.");
  const [pageCount, setPageCount] = useState(0);\n  const [targetPage, setTargetPage] = useState("all");
  const openFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { setMessage("PDF is larger than the 20 MB editing limit."); return; }
    fileRef.current = file; setFileName(file.name); setMessage("PDF loaded. Add an annotation to create a revised copy.");
    try { const lib = await loadPdfLib(); const doc = await lib.PDFDocument.load(await file.arrayBuffer()); setPageCount(doc.getPages().length); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not read this PDF."); }
  };
  const exportEdited = async () => {
    if (!fileRef.current || !overlay.trim()) return;
    setBusy(true); setMessage("Applying annotation…");
    try {
      const lib = await loadPdfLib();
      const doc = await lib.PDFDocument.load(await fileRef.current.arrayBuffer());
      const font = await doc.embedFont(lib.StandardFonts.Helvetica);
      for (const page of doc.getPages()) {
        const size = page.getSize();
        page.drawText(overlay.trim().slice(0, 500), { x: 36, y: 28, size: 10, font, color: lib.rgb(0.15, 0.2, 0.35), maxWidth: Math.max(100, size.width - 72), lineHeight: 12 });
      }
      const bytes = await doc.save();
      const pdfBuffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(pdfBuffer).set(bytes);
      const url = URL.createObjectURL(new Blob([pdfBuffer], { type: "application/pdf" }));
      const a = document.createElement("a"); a.href = url; a.download = fileName.replace(/\.pdf$/i, "") + "-edited.pdf"; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setMessage("Edited PDF exported with a text annotation. Original file was not changed.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "PDF edit failed."); }
    finally { setBusy(false); }
  };
  return <div className="office-pdf-editor">
    <div className="pdf-actions"><label>Open PDF<input type="file" accept="application/pdf,.pdf" onChange={e => { void openFile(e.target.files?.[0]); e.currentTarget.value = ""; }}/></label><span>{fileName} {pageCount ? "· " + pageCount + " pages" : ""}</span></div>
    <label className="pdf-annotation">Apply annotation to<select value={targetPage} onChange={e => setTargetPage(e.target.value)} disabled={!pageCount}><option value="all">All pages</option>{Array.from({ length: pageCount }, (_, index) => <option key={index + 1} value={String(index + 1)}>Page {index + 1}</option>)}</select><textarea value={overlay} onChange={e => setOverlay(e.target.value)} maxLength={500} placeholder="Enter a note, footer, or watermark…"/></label>
    <button type="button" disabled={!fileRef.current || !overlay.trim() || busy} onClick={() => void exportEdited()}>{busy ? "Editing…" : "Apply annotation & Export PDF"}</button>
    <p role="status">{message}</p>
    <style jsx>{`.office-pdf-editor{display:grid;gap:10px}.pdf-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.pdf-actions label{padding:8px 12px;background:#f2f4fa;border-radius:8px;cursor:pointer}.pdf-actions input{display:block;max-width:220px;font-size:11px}.pdf-actions span,.office-pdf-editor p{font-size:12px;color:#64718a}.pdf-annotation{display:grid;gap:5px;font-size:12px}.pdf-annotation select{padding:8px;border:1px solid #dce2ec;border-radius:8px}.pdf-annotation textarea{min-height:75px;padding:10px;border:1px solid #dce2ec;border-radius:8px}.office-pdf-editor button{padding:10px 14px;border:0;border-radius:8px;background:#4059b8;color:white}.office-pdf-editor button:disabled{opacity:.5}`}</style>
  </div>;
}
