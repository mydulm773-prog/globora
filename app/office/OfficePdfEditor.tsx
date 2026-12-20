"use client";

import { useRef, useState } from "react";

type PdfPage = {
  getSize: () => { width: number; height: number };
  drawText: (text: string, options: Record<string, unknown>) => void;
  setRotation: (angle: unknown) => void;
  getRotation: () => { angle: number };
};
type PdfDoc = {
  embedFont: (font: string) => Promise<unknown>;
  getPages: () => PdfPage[];
  getPage: (index: number) => PdfPage;
  removePage: (index: number) => void;
  save: () => Promise<Uint8Array>;
  copyPages: (source: PdfDoc, indices: number[]) => Promise<PdfPage[]>;
  addPage: (page: PdfPage) => PdfPage;
};
type PdfLib = {
  PDFDocument: { load: (bytes: ArrayBuffer) => Promise<PdfDoc>; create: () => Promise<PdfDoc> };
  StandardFonts: { Helvetica: string };
  rgb: (r: number, g: number, b: number) => unknown;
  degrees: (angle: number) => unknown;
};
declare global { interface Window { PDFLib?: PdfLib } }
function loadPdfLib() {
  return new Promise<PdfLib>((resolve, reject) => {
    if (window.PDFLib) return resolve(window.PDFLib);
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
    script.onload = () => window.PDFLib ? resolve(window.PDFLib) : reject(new Error("PDF engine did not initialize."));
    script.onerror = () => reject(new Error("Could not load PDF engine. Check your internet connection."));
    document.head.appendChild(script);
  });
}
function downloadPdf(bytes: Uint8Array, name: string) {
  const copy = new Uint8Array(bytes.byteLength); copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy], { type: "application/pdf" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export default function OfficePdfEditor() {
  const bytesRef = useRef<ArrayBuffer | null>(null);
  const [fileName,setFileName]=useState("");
  const [overlay,setOverlay]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("Open a PDF to annotate, rotate, remove or combine pages.");
  const [pageCount,setPageCount]=useState(0);
  const [targetPage,setTargetPage]=useState("1");
  const [mergeFiles,setMergeFiles]=useState<File[]>([]);
  const openFile=async(file?:File)=>{
    if(!file)return;
    if(file.size>20*1024*1024){setMessage("PDF is larger than the 20 MB editing limit.");return;}
    setBusy(true);
    try{
      const bytes=await file.arrayBuffer();const lib=await loadPdfLib();const doc=await lib.PDFDocument.load(bytes);
      bytesRef.current=bytes;setFileName(file.name);setPageCount(doc.getPages().length);setTargetPage("1");
      setMessage("PDF loaded. Page operations are available; original file remains unchanged until export.");
    }catch(error){setMessage(error instanceof Error?error.message:"Could not read this PDF.");}
    finally{setBusy(false);}
  };
  const mutate=async(action:(doc:PdfDoc,lib:PdfLib)=>void|Promise<void>,success:string)=>{
    if(!bytesRef.current||busy)return;
    setBusy(true);
    try{
      const lib=await loadPdfLib();const doc=await lib.PDFDocument.load(bytesRef.current);
      await action(doc,lib);
      const saved=await doc.save();const buffer=new ArrayBuffer(saved.byteLength);new Uint8Array(buffer).set(saved);bytesRef.current=buffer;
      setPageCount(doc.getPages().length);setTargetPage(value=>String(Math.min(Math.max(1,Number(value)||1),doc.getPages().length||1)));
      setMessage(success+" Export the revised PDF when ready.");
    }catch(error){setMessage(error instanceof Error?error.message:"PDF operation failed.");}
    finally{setBusy(false);}
  };
  const annotate=()=>mutate(async(doc,lib)=>{
    if(!overlay.trim())throw new Error("Enter annotation text first.");
    const font=await doc.embedFont(lib.StandardFonts.Helvetica);
    const pages=doc.getPages();
    const selected=targetPage==="all"?pages:pages[Number(targetPage)-1]?[pages[Number(targetPage)-1]]:[];
    if(!selected.length)throw new Error("Selected page does not exist.");
    for(const page of selected){const size=page.getSize();page.drawText(overlay.trim().slice(0,500),{x:36,y:28,size:10,font,color:lib.rgb(.15,.2,.35),maxWidth:Math.max(100,size.width-72),lineHeight:12});}
  },"Text annotation added.");
  const rotate=()=>mutate((doc,lib)=>{
    const index=Number(targetPage)-1;if(!doc.getPages()[index])throw new Error("Selected page does not exist.");
    const page=doc.getPage(index);page.setRotation(lib.degrees((page.getRotation().angle+90)%360));
  },"Page rotated.");
  const removePage=()=>mutate((doc)=>{
    const index=Number(targetPage)-1;if(doc.getPages().length<=1)throw new Error("A PDF must retain at least one page.");
    if(!doc.getPages()[index])throw new Error("Selected page does not exist.");doc.removePage(index);
  },"Page removed.");
  const merge=async()=>{
    if(!mergeFiles.length||busy)return;
    setBusy(true);
    try{
      const lib=await loadPdfLib();const output=await lib.PDFDocument.create();
      const files:Blob[]=(bytesRef.current?[new Blob([bytesRef.current],{type:"application/pdf"}),...mergeFiles]:mergeFiles);
      for(const file of files){if(file.size>20*1024*1024)throw new Error("A PDF exceeds 20 MB.");const source=await lib.PDFDocument.load(await file.arrayBuffer());const pages=await output.copyPages(source,source.getPages().map((_,i)=>i));pages.forEach(page=>output.addPage(page));}
      const saved=await output.save();const buffer=new ArrayBuffer(saved.byteLength);new Uint8Array(buffer).set(saved);bytesRef.current=buffer;
      setPageCount(output.getPages().length);setFileName("GLOBORA-merged.pdf");setTargetPage("1");setMessage("PDFs combined into one document. Export to save the merged copy.");
    }catch(error){setMessage(error instanceof Error?error.message:"Could not combine PDFs.");}
    finally{setBusy(false);}
  };
  const exportEdited=async()=>{
    if(!bytesRef.current||busy)return;
    setBusy(true);
    try{const lib=await loadPdfLib();const doc=await lib.PDFDocument.load(bytesRef.current);downloadPdf(await doc.save(),(fileName.replace(/\.pdf$/i,"")||"GLOBORA-document")+"-edited.pdf");setMessage("Revised PDF exported. Original file was not changed.");}
    catch(error){setMessage(error instanceof Error?error.message:"PDF export failed.");}
    finally{setBusy(false);}
  };
  return <div className="office-pdf-editor">
    <div className="pdf-actions"><label>Open PDF<input type="file" accept="application/pdf,.pdf" onChange={e=>{void openFile(e.target.files?.[0]);e.currentTarget.value="";}}/></label><span>{fileName} {pageCount?"· "+pageCount+" pages":""}</span></div>
    <label className="pdf-annotation">Selected page<select value={targetPage} onChange={e=>setTargetPage(e.target.value)} disabled={!pageCount}>{Array.from({length:pageCount},(_,i)=><option key={i+1} value={String(i+1)}>Page {i+1}</option>)}</select></label>
    <label className="pdf-annotation">Text annotation<textarea value={overlay} onChange={e=>setOverlay(e.target.value)} maxLength={500} placeholder="Enter a note, footer, or watermark…"/></label>
    <div className="pdf-buttons"><button disabled={!bytesRef.current||!overlay.trim()||busy} onClick={annotate}>Add annotation</button><button disabled={!bytesRef.current||busy} onClick={rotate}>Rotate selected page 90°</button><button disabled={!bytesRef.current||pageCount<=1||busy} onClick={removePage}>Remove selected page</button><button disabled={!bytesRef.current||busy} onClick={exportEdited}>Export PDF</button></div>
    <div className="pdf-merge"><label>Combine additional PDFs<input type="file" accept="application/pdf,.pdf" multiple onChange={e=>setMergeFiles(Array.from(e.target.files??[]))}/></label><button disabled={!mergeFiles.length||busy} onClick={()=>void merge()}>Merge PDFs</button></div>
    <p role="status">{busy?"Working…":message}</p>
    <small>Supported here: text annotations, page rotation/removal, merging and export. Existing PDF text replacement, OCR, complex form editing, redaction and digital signatures are not yet implemented.</small>
    <style jsx>{" .office-pdf-editor{display:grid;gap:10px}.pdf-actions,.pdf-merge,.pdf-buttons{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.pdf-actions label,.pdf-merge label{padding:8px 12px;background:#f2f4fa;border-radius:8px}.pdf-actions input,.pdf-merge input{display:block;max-width:230px;font-size:11px}.pdf-actions span,.office-pdf-editor p,.office-pdf-editor small{font-size:11px;color:#64718a}.pdf-annotation{display:grid;gap:5px;font-size:12px}.pdf-annotation select,.pdf-annotation textarea{padding:8px;border:1px solid #dce2ec;border-radius:8px}.pdf-annotation textarea{min-height:70px}.office-pdf-editor button{padding:9px 12px;border:0;border-radius:8px;background:#4059b8;color:white;font-size:11px}.office-pdf-editor button:disabled{opacity:.5}"}</style>
  </div>;
}
