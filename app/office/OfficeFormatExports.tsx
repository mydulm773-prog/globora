"use client";

import { useState } from "react";

type SlideData = { id: number; title: string; body: string };
declare global {
  interface Window {
    docx?: { Document: new (args: Record<string, unknown>) => unknown; Packer: { toBlob: (doc: unknown) => Promise<Blob> }; Paragraph: new (args: Record<string, unknown>) => unknown; TextRun: new (args: Record<string, unknown>) => unknown };
    PptxGenJS?: new () => { layout: string; author: string; subject: string; title: string; addSlide: () => { background: { color: string }; addText: (text: string, opts: Record<string, unknown>) => void }; writeFile: (args: { fileName: string }) => Promise<void> };
  }
}
const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
  const existing = document.querySelector('script[data-office-engine="' + src + '"]');
  if (existing) { if (existing.getAttribute("data-loaded") === "true") resolve(); else { existing.addEventListener("load", () => resolve(), { once: true }); existing.addEventListener("error", () => reject(new Error("Could not load document engine.")), { once: true }); } return; }
  const script = document.createElement("script"); script.src = src; script.async = true; script.dataset.officeEngine = src;
  script.onload = () => { script.dataset.loaded = "true"; resolve(); }; script.onerror = () => reject(new Error("Could not load document engine. Check your internet connection."));
  document.head.appendChild(script);
});
function downloadText(text: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function OfficeFormatExports({ name, writer, slides }: { name: string; writer: string; slides: SlideData[] }) {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const base = (name.trim().replace(/[^\p{L}\p{N}_-]+/gu, "-") || "GLOBORA-document");
  const exportDocx = async () => {
    setBusy(true); setMessage("");
    try {
      await loadScript("https://unpkg.com/docx@8.5.0/build/index.umd.js");
      const api = window.docx; if (!api) throw new Error("DOCX engine did not initialize.");
      const paragraphs = writer.split(/\r?\n/).map(line => new api.Paragraph({ children: [new api.TextRun({ text: line || " " })], spacing: { after: 120 } }));
      const doc = new api.Document({ sections: [{ properties: {}, children: paragraphs }] });
      const blob = await api.Packer.toBlob(doc); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = base + ".docx"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("DOCX exported successfully.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "DOCX export failed."); } finally { setBusy(false); }
  };
  const exportPptx = async () => {
    setBusy(true); setMessage("");
    try {
      await loadScript("https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js");
      const Pptx = window.PptxGenJS; if (!Pptx) throw new Error("PPTX engine did not initialize.");
      const pptx = new Pptx(); pptx.layout = "LAYOUT_WIDE"; pptx.author = "GLOBORA"; pptx.subject = "GLOBORA Slides presentation"; pptx.title = name;
      for (const item of slides) {
        const slide = pptx.addSlide(); slide.background = { color: "FFFFFF" };
        slide.addText(item.title || "Untitled slide", { x: 0.65, y: 0.55, w: 12, h: 0.8, fontFace: "Aptos Display", fontSize: 28, bold: true, color: "20345B", breakLine: false });
        slide.addText(item.body || "", { x: 0.75, y: 1.65, w: 11.7, h: 5.1, fontFace: "Aptos", fontSize: 18, color: "34415B", valign: "top", breakLine: false, paraSpaceAfterPt: 12, fit: "shrink" });
      }
      await pptx.writeFile({ fileName: base + ".pptx" }); setMessage("PPTX exported successfully.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "PPTX export failed."); } finally { setBusy(false); }
  };
  return <div className="office-format-exports">
    <button type="button" disabled={busy} onClick={() => void exportDocx()}>{busy ? "Preparing…" : "Export DOCX"}</button>
    <button type="button" disabled={busy || slides.length === 0} onClick={() => void exportPptx()}>{busy ? "Preparing…" : "Export PPTX"}</button>
    {message && <span role="status">{message}</span>}
    <style jsx>{`.office-format-exports{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.office-format-exports button{padding:8px 10px;border:1px solid #e5e9f1;border-radius:7px;background:#fff;color:#5365b8;font-size:10px}.office-format-exports button:disabled{opacity:.55}.office-format-exports span{font-size:10px;color:#66738b}`}</style>
  </div>;
}
