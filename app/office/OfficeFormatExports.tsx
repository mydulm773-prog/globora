"use client";

import { useRef, useState } from "react";

type SlideData = { id: number; title: string; body: string };
type ImportSlide = { title: string; body: string };
declare global {
  interface Window {
    docx?: { Document: new (args: Record<string, unknown>) => unknown; Packer: { toBlob: (doc: unknown) => Promise<Blob> }; Paragraph: new (args: Record<string, unknown>) => unknown; TextRun: new (args: Record<string, unknown>) => unknown };
    pptxgen?: new () => { layout: string; author: string; subject: string; title: string; addSlide: () => { background: { color: string }; addText: (text: string, opts: Record<string, unknown>) => void }; writeFile: (args: { fileName: string }) => Promise<void> };
    mammoth?: { extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> };
    JSZip?: { loadAsync: (input: ArrayBuffer) => Promise<{ files: Record<string, { async: (type: "string") => Promise<string>; dir: boolean }> }> };
  }
}
const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
  const existing = document.querySelector('script[data-office-engine="' + src + '"]');
  if (existing) { if (existing.getAttribute("data-loaded") === "true") resolve(); else { existing.addEventListener("load", () => resolve(), { once: true }); existing.addEventListener("error", () => reject(new Error("Could not load document engine.")), { once: true }); } return; }
  const script = document.createElement("script"); script.src = src; script.async = true; script.dataset.officeEngine = src;
  script.onload = () => { script.dataset.loaded = "true"; resolve(); }; script.onerror = () => reject(new Error("Could not load document engine. Check your internet connection."));
  document.head.appendChild(script);
});
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function OfficeFormatExports({ name, writer, slides, onImportWriter, onImportSlides }: {
  name: string; writer: string; slides: SlideData[];
  onImportWriter?: (text: string, filename: string) => void;
  onImportSlides?: (slides: ImportSlide[], filename: string) => void;
}) {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const docxInput = useRef<HTMLInputElement>(null); const pptxInput = useRef<HTMLInputElement>(null);
  const base = (name.trim().replace(/[^\p{L}\p{N}_-]+/gu, "-") || "GLOBORA-document");
  const importDocx = async (file?: File) => {
    if (!file || busy) return;
    setBusy(true); setMessage("Reading DOCX text…");
    try {
      await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js");
      if (!window.mammoth) throw new Error("DOCX import engine did not initialize.");
      const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      if (!result.value.trim()) throw new Error("No readable text was found in this DOCX file.");
      onImportWriter?.(result.value, file.name.replace(/\.docx$/i, ""));
      setMessage("DOCX text imported. This editor currently imports text only; complex formatting, tables, images and layout are not preserved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "DOCX import failed."); }
    finally { setBusy(false); }
  };
  const importPptx = async (file?: File) => {
    if (!file || busy) return;
    setBusy(true); setMessage("Reading PPTX slide text…");
    try {
      await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");
      if (!window.JSZip) throw new Error("PPTX import engine did not initialize.");
      const archive = await window.JSZip.loadAsync(await file.arrayBuffer());
      const slidePaths = Object.keys(archive.files).filter(path => /^ppt\/slides\/slide\d+\.xml$/.test(path))
        .sort((a, b) => Number(a.match(/slide(\d+)/)?.[1]) - Number(b.match(/slide(\d+)/)?.[1]));
      if (!slidePaths.length) throw new Error("No presentation slides were found.");
      const imported: ImportSlide[] = [];
      for (const path of slidePaths) {
        const xml = await archive.files[path].async("string");
        const documentXml = new DOMParser().parseFromString(xml, "application/xml");
        if (documentXml.querySelector("parsererror")) throw new Error("A slide contains invalid XML.");
        const paragraphs = Array.from(documentXml.getElementsByTagName("a:p")).map(paragraph =>
          Array.from(paragraph.getElementsByTagName("a:t")).map(node => node.textContent ?? "").join("")
        ).filter(Boolean);
        const title = paragraphs.shift() ?? "Slide " + (imported.length + 1);
        imported.push({ title, body: paragraphs.join("\n") });
      }
      onImportSlides?.(imported, file.name.replace(/\.pptx$/i, ""));
      setMessage("Imported text from " + imported.length + " slides. This editor rebuilds a simple layout; original themes, charts, images, transitions and positioning are not preserved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "PPTX import failed."); }
    finally { setBusy(false); }
  };
  const exportDocx = async () => {
    setBusy(true); setMessage("");
    try {
      await loadScript("https://unpkg.com/docx@8.5.0/build/index.umd.js");
      const api = window.docx; if (!api) throw new Error("DOCX engine did not initialize.");
      const paragraphs = writer.split(/\r?\n/).map(line => new api.Paragraph({ children: [new api.TextRun({ text: line || " " })], spacing: { after: 120 } }));
      const doc = new api.Document({ sections: [{ properties: {}, children: paragraphs }] });
      downloadBlob(await api.Packer.toBlob(doc), base + ".docx");
      setMessage("DOCX exported. Export uses GLOBORA's simple document layout.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "DOCX export failed."); } finally { setBusy(false); }
  };
  const exportPptx = async () => {
    setBusy(true); setMessage("");
    try {
      await loadScript("https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js");
      const Pptx = window.pptxgen; if (!Pptx) throw new Error("PPTX engine did not initialize.");
      const pptx = new Pptx(); pptx.layout = "LAYOUT_WIDE"; pptx.author = "GLOBORA"; pptx.subject = "GLOBORA Slides presentation"; pptx.title = name;
      for (const item of slides) {
        const slide = pptx.addSlide(); slide.background = { color: "FFFFFF" };
        slide.addText(item.title || "Untitled slide", { x: 0.65, y: 0.55, w: 12, h: 0.8, fontFace: "Aptos Display", fontSize: 28, bold: true, color: "20345B" });
        slide.addText(item.body || "", { x: 0.75, y: 1.65, w: 11.7, h: 5.1, fontFace: "Aptos", fontSize: 18, color: "34415B", valign: "top", fit: "shrink" });
      }
      await pptx.writeFile({ fileName: base + ".pptx" }); setMessage("PPTX exported with GLOBORA's simple slide layout.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "PPTX export failed."); } finally { setBusy(false); }
  };
  return <div className="office-format-exports">
    <input ref={docxInput} hidden type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy} onChange={e => { void importDocx(e.target.files?.[0]); e.currentTarget.value = ""; }}/>
    <input ref={pptxInput} hidden type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" disabled={busy} onChange={e => { void importPptx(e.target.files?.[0]); e.currentTarget.value = ""; }}/>
    <button type="button" disabled={busy || !onImportWriter} onClick={() => docxInput.current?.click()}>Import DOCX text</button>
    <button type="button" disabled={busy || !onImportSlides} onClick={() => pptxInput.current?.click()}>Import PPTX text</button>
    <button type="button" disabled={busy} onClick={() => void exportDocx()}>{busy ? "Preparing…" : "Export DOCX"}</button>
    <button type="button" disabled={busy || slides.length === 0} onClick={() => void exportPptx()}>{busy ? "Preparing…" : "Export PPTX"}</button>
    {message && <span role="status">{message}</span>}
    <style jsx>{`.office-format-exports{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.office-format-exports button{padding:8px 10px;border:1px solid #e5e9f1;border-radius:7px;background:#fff;color:#5365b8;font-size:10px}.office-format-exports button:disabled{opacity:.55}.office-format-exports span{font-size:10px;color:#66738b;max-width:100%}`}</style>
  </div>;
}
