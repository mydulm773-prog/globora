"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { exportDocx, exportPdf, importDocx, importPdf } from "@/lib/document-formats";

const starter = "<h1 style='text-align:center'>নতুন ডকুমেন্ট</h1><p>এখানে আপনার লেখা শুরু করুন। বাংলা ও English—দুই ভাষাতেই লিখতে পারবেন।</p><p><br></p>";
const templates: Record<string, string> = {
  letter: "<h2 style='text-align:center'>অফিসিয়াল চিঠি</h2><p>তারিখ: [তারিখ]</p><p>বরাবর<br>[প্রাপকের নাম ও পদবি]<br>[প্রতিষ্ঠান]</p><p><b>বিষয়: [বিষয় লিখুন]</b></p><p>জনাব/জনাবা,</p><p>[চিঠির মূল বক্তব্য লিখুন।]</p><p>ধন্যবাদান্তে,</p><p>[আপনার নাম]<br>[পদবি/যোগাযোগ]</p>",
  cv: "<h1 style='text-align:center'>আপনার নাম</h1><p style='text-align:center'>ফোন | ইমেইল | ঠিকানা</p><hr><h2>Career Objective</h2><p>[আপনার পেশাগত লক্ষ্য লিখুন]</p><h2>Education</h2><table><tr><th>Qualification</th><th>Institution</th><th>Year</th></tr><tr><td>[ডিগ্রি]</td><td>[প্রতিষ্ঠান]</td><td>[সাল]</td></tr></table><h2>Skills</h2><ul><li>[দক্ষতা ১]</li><li>[দক্ষতা ২]</li></ul><h2>Experience</h2><p>[অভিজ্ঞতার বিবরণ]</p><h2>References</h2><p>Available upon request.</p>",
  report: "<h1 style='text-align:center'>প্রতিবেদন / Project Report</h1><p style='text-align:center'>[প্রকল্পের নাম]</p><p><b>প্রস্তুতকারক:</b> [নাম]　<b>তারিখ:</b> [তারিখ]</p><h2>১. সারসংক্ষেপ</h2><p>[সারসংক্ষেপ লিখুন]</p><h2>২. উদ্দেশ্য</h2><p>[উদ্দেশ্য লিখুন]</p><h2>৩. পদ্ধতি</h2><p>[পদ্ধতি লিখুন]</p><h2>৪. ফলাফল ও আলোচনা</h2><p>[ফলাফল লিখুন]</p><h2>৫. উপসংহার</h2><p>[উপসংহার লিখুন]</p>",
};

export default function DocumentsPage() {
  const editor = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("Untitled document");
  const [status, setStatus] = useState("আপনার ডকুমেন্ট প্রস্তুত");
  const [size, setSize] = useState("12pt");
  const [font, setFont] = useState("Arial");
  const [paper, setPaper] = useState("A4");
  const [orientation, setOrientation] = useState("portrait");
  const [restored, setRestored] = useState(false);
  const [content, setContent] = useState(starter);
  const autosaveKey = "globora:documents:autosave:v1";

  useEffect(() => {
    try {
      const saved = localStorage.getItem(autosaveKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { name?: string; html?: string; savedAt?: number };
        if (typeof parsed.html === "string" && editor.current) {
          setContent(parsed.html);
          if (typeof parsed.name === "string") setName(parsed.name);
          setStatus("আগের local autosave পুনরুদ্ধার হয়েছে");
        }
      }
    } catch { setStatus("Autosave data পড়া যায়নি; নতুন করে লেখা শুরু করুন"); }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(autosaveKey, JSON.stringify({ name, html: content, savedAt: Date.now() }));
        setStatus("এই ডিভাইসে স্বয়ংক্রিয়ভাবে সংরক্ষিত");
      } catch { setStatus("Local autosave storage পূর্ণ বা অনুপলব্ধ"); }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [name, content, restored]);

  function scheduleAutosave() {
    if (!restored) return;
    try {
      localStorage.setItem(autosaveKey, JSON.stringify({ name, html: editor.current?.innerHTML ?? "", savedAt: Date.now() }));
      setStatus("এই ডিভাইসে স্বয়ংক্রিয়ভাবে সংরক্ষিত");
    } catch { setStatus("Local autosave storage পূর্ণ বা অনুপলব্ধ"); }
  }

  function command(cmd: string, value?: string) {
    editor.current?.focus();
    document.execCommand(cmd, false, value);
  }
  function insert(html: string) {
    editor.current?.focus();
    document.execCommand("insertHTML", false, html);
  }
  function saveText() {
    const blob = new Blob([editor.current?.innerText ?? ""], { type: "text/plain;charset=utf-8" });
    download(blob, safeName(name) + ".txt");
    setStatus("TXT ফাইল তৈরি হয়েছে");
  }
  async function saveWord() {
    try {
      await exportDocx(editor.current?.innerHTML ?? "", safeName(name) + ".docx");
      setStatus("প্রকৃত OOXML DOCX ফাইল তৈরি হয়েছে");
    } catch (error) {
      setStatus("DOCX তৈরি ব্যর্থ: " + (error instanceof Error ? error.message : "অজানা সমস্যা"));
    }
  }
  async function printPdf() {
    if (!editor.current) return;
    try {
      await exportPdf(editor.current, safeName(name) + ".pdf", paper, orientation as "portrait" | "landscape");
      setStatus("PDF সরাসরি তৈরি ও ডাউনলোড হয়েছে");
    } catch (error) {
      setStatus("PDF তৈরি ব্যর্থ: " + (error instanceof Error ? error.message : "অজানা সমস্যা"));
    }
  }
  async function openFile(file?: File) {
    if (!file) return;
    setName(file.name.replace(/\.[^.]+$/, ""));
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "txt" || ext === "md") {
      setContent(escapeHtml(await file.text()).replace(/\\r?\\n/g, "<br>"));
      setStatus("লেখার ফাইল খোলা হয়েছে");
    } else if (ext === "html" || ext === "htm" || ext === "doc") {
      const raw = await file.text();
      const parsed = new DOMParser().parseFromString(raw, "text/html");
      setContent(parsed.body.innerHTML || escapeHtml(raw));
      setStatus("HTML/Word-compatible DOC ফাইল খোলা হয়েছে");
    } else if (ext === "docx") {
      try {
        setContent(await importDocx(file));
        setStatus("DOCX import হয়েছে; কিছু advanced layout/formatting পরিবর্তিত হতে পারে");
      } catch (error) {
        setStatus("DOCX import ব্যর্থ: " + (error instanceof Error ? error.message : "অজানা সমস্যা"));
      }
    } else if (ext === "pdf") {
      try {
        setContent(await importPdf(file));
        setStatus("PDF text import হয়েছে; scanned PDF-এর OCR সমর্থিত নয়");
      } catch (error) {
        setStatus("PDF import ব্যর্থ: " + (error instanceof Error ? error.message : "অজানা সমস্যা"));
      }
    } else {
      setStatus("এই ফাইল ফরম্যাট সমর্থিত নয়।");
    }
  }
  function download(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }
  function safeName(value: string) { return value.trim().replace(/[\\/:*?"<>|]+/g, "-") || "document"; }
  function escapeHtml(value: string) { return value.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!)); }

  return <main className="min-h-screen bg-[#f4f6fb] text-slate-800">
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3"><Link href="/" className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-xl font-black text-white">G</Link><div><b className="block text-sm tracking-wide">GLOBORA DOCUMENTS</b><span className="text-xs text-slate-500">বাংলা ও English document workspace</span></div></div>
        <div className="flex flex-wrap gap-2"><button onClick={() => picker.current?.click()} className="rounded-lg border px-3 py-2 text-xs font-semibold">Open file</button><button onClick={saveText} className="rounded-lg border px-3 py-2 text-xs font-semibold">TXT</button><button onClick={saveWord} className="rounded-lg border px-3 py-2 text-xs font-semibold">Word DOCX</button><button onClick={printPdf} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white">Export PDF</button><input ref={picker} hidden type="file" accept=".txt,.md,.html,.htm,.doc,.docx,.pdf" onChange={e => openFile(e.target.files?.[0])}/></div>
      </div>
    </header>
    <div className="mx-auto grid max-w-[1440px] gap-4 px-3 py-5 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="mb-3 text-sm font-bold">Document templates</h2><div className="grid gap-2">{[["letter","বাংলা অফিসিয়াল চিঠি"],["cv","CV / Resume"],["report","Report / Project"]].map(([key,label])=><button key={key} onClick={()=>{setContent(templates[key]);setName(label);setStatus("Template লোড হয়েছে");}} className="rounded-lg border border-slate-200 px-3 py-3 text-left text-xs font-semibold hover:border-blue-400 hover:bg-blue-50">{label}</button>)}</div></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="mb-3 text-sm font-bold">Page setup</h2><label className="mb-1 block text-xs text-slate-500">Paper size</label><select value={paper} onChange={e=>setPaper(e.target.value)} className="mb-3 w-full rounded-lg border p-2 text-sm"><option>A4</option><option>Letter</option><option>Legal</option></select><label className="mb-1 block text-xs text-slate-500">Orientation</label><select value={orientation} onChange={e=>setOrientation(e.target.value)} className="w-full rounded-lg border p-2 text-sm"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></section>
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"><b>ফাইল সমর্থন</b><p className="mt-1">TXT, Markdown, HTML ও Word-compatible DOC import/export আছে। DOCX ফাইল OOXML হিসেবে তৈরি হয়। PDF সরাসরি export হয়। DOCX/PDF text import আছে; scanned PDF OCR এবং কিছু জটিল Word layout এখনো সীমিত। Autosave এই ডিভাইসের browser storage-এ থাকে; cloud sync নয়।</p></section>
      </aside>
      <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3"><input value={name} onChange={e=>setName(e.target.value)} aria-label="Document name" className="mr-auto min-w-[160px] rounded-md border px-3 py-2 text-sm font-semibold"/><select value={font} onChange={e=>{setFont(e.target.value);command("fontName",e.target.value)}} className="rounded-md border px-2 py-2 text-xs"><option>Arial</option><option>Times New Roman</option><option>Georgia</option><option>Tahoma</option></select><select value={size} onChange={e=>{setSize(e.target.value);command("fontSize",e.target.value==="10pt"?"2":e.target.value==="12pt"?"3":e.target.value==="14pt"?"4":e.target.value==="18pt"?"5":"6")}} className="rounded-md border px-2 py-2 text-xs"><option>10pt</option><option>12pt</option><option>14pt</option><option>18pt</option><option>24pt</option></select><button onClick={()=>command("bold")} className="rounded-md border px-3 py-2 text-xs font-black">B</button><button onClick={()=>command("italic")} className="rounded-md border px-3 py-2 text-xs italic">I</button><button onClick={()=>command("underline")} className="rounded-md border px-3 py-2 text-xs underline">U</button><button onClick={()=>command("justifyLeft")} className="rounded-md border px-3 py-2 text-xs">Left</button><button onClick={()=>command("justifyCenter")} className="rounded-md border px-3 py-2 text-xs">Center</button><button onClick={()=>command("justifyRight")} className="rounded-md border px-3 py-2 text-xs">Right</button><button onClick={()=>command("insertUnorderedList")} className="rounded-md border px-3 py-2 text-xs">• List</button><button onClick={()=>command("insertOrderedList")} className="rounded-md border px-3 py-2 text-xs">1. List</button><button onClick={()=>insert("<h2>নতুন শিরোনাম</h2>")} className="rounded-md border px-3 py-2 text-xs">Heading</button><button onClick={()=>insert("<table><tr><th>শিরোনাম ১</th><th>শিরোনাম ২</th></tr><tr><td>তথ্য</td><td>তথ্য</td></tr></table><p></p>")} className="rounded-md border px-3 py-2 text-xs">Insert table</button></div>
        <div className="overflow-auto bg-slate-100 p-3 sm:p-7"><div ref={editor} contentEditable suppressContentEditableWarning spellCheck onInput={() => { setContent(editor.current?.innerHTML ?? ""); setStatus("সংরক্ষণ হচ্ছে…"); scheduleAutosave(); }} className="document-paper mx-auto min-h-[900px] w-full max-w-[794px] bg-white p-8 text-[15px] leading-7 text-slate-800 shadow-md outline-none sm:p-14" dangerouslySetInnerHTML={{__html:content}} /></div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-500"><span>{status}</span><span>Editable workspace · Local device autosave</span></div>
      </section>
    </div>
    <style jsx global>{`.document-paper{font-family:Arial,Tahoma,sans-serif}.document-paper h1{font-size:2em;font-weight:700;line-height:1.25;margin:0 0 16px}.document-paper h2{font-size:1.35em;font-weight:700;margin:20px 0 9px}.document-paper p{margin:0 0 12px}.document-paper table{width:100%;border-collapse:collapse;margin:12px 0}.document-paper td,.document-paper th{border:1px solid #9ca3af;padding:8px;text-align:left}.document-paper th{background:#eef2ff}.document-paper ul,.document-paper ol{padding-left:28px;list-style:revert}.document-paper li{margin:3px 0}@media print{.document-paper{box-shadow:none}}`}</style>
  </main>;
}
