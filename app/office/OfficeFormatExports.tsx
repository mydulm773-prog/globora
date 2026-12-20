"use client";

import { useRef, useState } from "react";

type SlideData = { id: number; title: string; body: string };
type ImportSlide = { title: string; body: string };
declare global {
  interface Window {
    docx?: { Document: new (args: Record<string, unknown>) => unknown; Packer: { toBlob: (doc: unknown) => Promise<Blob> }; Paragraph: new (args: Record<string, unknown>) => unknown; TextRun: new (args: Record<string, unknown>) => unknown };
    pptxgen?: new () => { layout: string; author: string; subject: string; title: string; addSlide: () => { background: { color: string }; addText: (text: string, opts: Record<string, unknown>) => void }; writeFile: (args: { fileName: string }) => Promise<void> };
    mammoth?: { extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> };
    JSZip?: { loadAsync: (input: ArrayBuffer) => Promise<{ files: Record<string, { async: (type: "string") => Promise<string>; dir: boolean }>; file: (path: string, data?: string) => unknown; generateAsync: (options: { type: "blob"; compression?: "DEFLATE" }) => Promise<Blob> }> };
  }
}
const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
  const existing = document.querySelector('script[data-office-engine="' + src + '"]');
  if (existing) { if (existing.getAttribute("data-loaded") === "true") resolve(); else { existing.addEventListener("load", () => resolve(), { once: true }); existing.addEventListener("error", () => reject(new Error("Could not load document engine.")), { once: true }); } return; }
  const script = document.createElement("script"); script.src = src; script.async = true; script.dataset.officeEngine = src;
  script.onload = () => { script.dataset.loaded = "true"; resolve(); }; script.onerror = () => reject(new Error("Could not load document engine. Check your internet connection."));
  document.head.appendChild(script);
});
function toBase64(buffer: ArrayBuffer) { const bytes = new Uint8Array(buffer); let binary = ""; for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(binary); }
function fromBase64(value: string) { const binary = atob(value); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); return bytes.buffer; }
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function OfficeFormatExports({ name, writer, slides, onImportWriter, onImportSlides, originalDocxBase64 }: {
  name: string; writer: string; slides: SlideData[];
  onImportWriter?: (text: string, filename: string, originalDocxBase64?: string) => void;
  originalDocxBase64?: string | null;
  onImportSlides?: (slides: ImportSlide[], filename: string) => void;
}) {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const docxInput = useRef<HTMLInputElement>(null); const pptxInput = useRef<HTMLInputElement>(null);
  const base = (name.trim().replace(/[^\p{L}\p{N}_-]+/gu, "-") || "GLOBORA-document");
  const importDocx = async (file?: File) => {
    if (!file || busy) return;
    setBusy(true); setMessage("Reading DOCX text and preserving original package…");
    try {
      const sourceBuffer = await file.arrayBuffer();
      await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");
      if (!window.JSZip) throw new Error("DOCX package engine did not initialize.");
      const packageZip = await window.JSZip.loadAsync(sourceBuffer);
      if (!packageZip.files["word/document.xml"]) throw new Error("This file is not a valid Word DOCX document.");
      const mainXml = await packageZip.files["word/document.xml"].async("string");
      const parsed = new DOMParser().parseFromString(mainXml, "application/xml");
      if (parsed.querySelector("parsererror")) throw new Error("The Word document XML is invalid.");
      const paragraphText = (paragraph: Element) => {
        const collect = (node: Node): string => {
          if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
          if (node.nodeType !== Node.ELEMENT_NODE) return "";
          const element = node as Element;
          if (element.tagName === "w:t") return element.textContent ?? "";
          if (element.tagName === "w:tab") return "\t";
          if (element.tagName === "w:br" || element.tagName === "w:cr") return "\n";
          return Array.from(node.childNodes).map(collect).join("");
        };
        return Array.from(paragraph.childNodes).map(collect).join("");
      };
      const importedText = Array.from(parsed.getElementsByTagName("w:p")).map(paragraphText).join("\n");
      if (!importedText.trim()) throw new Error("No readable text was found in this DOCX file.");
      onImportWriter?.(importedText, file.name.replace(/\.docx$/i, ""), toBase64(sourceBuffer));
      setMessage("DOCX imported. Original DOCX package retained; supported paragraph edits will keep embedded media, tables, styles, headers, footers and layout parts.");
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
      if (originalDocxBase64) {
        await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");
        if (!window.JSZip) throw new Error("DOCX package engine did not initialize.");
        const archive = await window.JSZip.loadAsync(fromBase64(originalDocxBase64));
        const entry = archive.files["word/document.xml"];
        if (!entry) throw new Error("The retained DOCX package has no main document part.");
        const xmlDocument = new DOMParser().parseFromString(await entry.async("string"), "application/xml");
        if (xmlDocument.querySelector("parsererror")) throw new Error("The DOCX document XML is invalid; original file was not changed.");
        const paragraphs = Array.from(xmlDocument.getElementsByTagName("w:p"));
        const lines = writer.replace(/\r/g, "").split("\n");
        const getTextNodes = (paragraph: Element) => Array.from(paragraph.getElementsByTagName("w:t"));
        const setParagraphText = (paragraph: Element, value: string) => {
          let nodes = getTextNodes(paragraph);
          if (!nodes.length) {
            const run = xmlDocument.createElementNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "w:r");
            const text = xmlDocument.createElementNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "w:t");
            run.appendChild(text); paragraph.appendChild(run); nodes = [text];
          }
          const originalLengths = nodes.map(node => (node.textContent ?? "").length);
          let offset = 0;
          nodes.forEach((node, index) => {
            const length = index === nodes.length - 1 ? value.length - offset : Math.min(originalLengths[index], Math.max(0, value.length - offset));
            const part = value.slice(offset, offset + length);
            node.textContent = part;
            if (part.startsWith(" ") || part.endsWith(" ")) node.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
            else node.removeAttributeNS("http://www.w3.org/XML/1998/namespace", "space");
            offset += length;
          });
        };
        paragraphs.forEach((paragraph, index) => setParagraphText(paragraph, lines[index] ?? ""));
        if (lines.length > paragraphs.length) {
          const body = xmlDocument.getElementsByTagName("w:body")[0];
          const template = paragraphs[paragraphs.length - 1];
          if (!body || !template) throw new Error("The DOCX contains no editable body paragraphs.");
          for (let index = paragraphs.length; index < lines.length; index++) {
            const added = template.cloneNode(true) as Element;
            setParagraphText(added, lines[index]);
            const sectionProperties = Array.from(body.children).find(child => child.tagName === "w:sectPr");
            body.insertBefore(added, sectionProperties ?? null);
          }
        }
        archive.file("word/document.xml", new XMLSerializer().serializeToString(xmlDocument));
        downloadBlob(await archive.generateAsync({ type: "blob", compression: "DEFLATE" }), base + ".docx");
        setMessage("Exported from the retained DOCX package. Images, tables, styles, headers, footers and other package parts are retained; paragraph text is updated.");
      } else {
        await loadScript("https://unpkg.com/docx@8.5.0/build/index.umd.js");
        const api = window.docx; if (!api) throw new Error("DOCX engine did not initialize.");
        const paragraphs = writer.split(/\r?\n/).map(line => new api.Paragraph({ children: [new api.TextRun({ text: line || " " })], spacing: { after: 120 } }));
        const doc = new api.Document({ sections: [{ properties: {}, children: paragraphs }] });
        downloadBlob(await api.Packer.toBlob(doc), base + ".docx");
        setMessage("New DOCX exported with GLOBORA's standard layout. Import an existing DOCX first to retain its original package.");
      }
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
