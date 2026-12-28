"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/office-supabase";
import OfficeDrive from "./OfficeDrive";
import OfficeFormatExports from "./OfficeFormatExports";
import OfficeFormResponses from "./OfficeFormResponses";
import OfficePdfEditor from "./OfficePdfEditor";
import OfficeMail from "./OfficeMail";
import OfficeDatabase from "./OfficeDatabase";
import OfficeAccounting from "./OfficeAccounting";
import OfficeJournal from "./OfficeJournal";
import OfficeCalendar from "./OfficeCalendar";

type Grid = Record<string, string>;
type Slide = { id: number; title: string; body: string };
type RecordRow = { id: number; name: string; value: string; notes: string };
type AccountRow = { id: number; date: string; description: string; kind: "Income" | "Expense"; amount: string };
type FormQuestion = { id: number; label: string; type: "text" | "number" | "date" | "choice"; required: boolean; options: string };
type CalendarEvent = { id: number; date: string; time: string; title: string; notes: string };
type FileRecord = { id: number; name: string; size: number; type: string; addedAt: string };
type XlsxApi = {
  read: (data: ArrayBuffer, options: { type: string }) => { SheetNames: string[]; Sheets: Record<string, unknown> };
  utils: {
    sheet_to_json: (sheet: unknown, options: Record<string, unknown>) => unknown[][];
    aoa_to_sheet: (data: unknown[][]) => Record<string, { v?: unknown; f?: string; t?: string }>;
    book_new: () => unknown;
    book_append_sheet: (book: unknown, sheet: unknown, name: string) => void;
    encode_cell: (address: { r: number; c: number }) => string;
  };
  writeFile: (book: unknown, filename: string) => void;
};
declare global { interface Window { XLSX?: XlsxApi } }

let xlsxPromise: Promise<XlsxApi> | null = null;
function loadXlsx(): Promise<XlsxApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("Excel support is available in the browser."));
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxPromise) {
    xlsxPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
      script.async = true;
      script.onload = () => window.XLSX ? resolve(window.XLSX) : reject(new Error("Excel engine failed to initialize."));
      script.onerror = () => reject(new Error("Could not load the Excel engine. Check your internet connection."));
      document.head.appendChild(script);
    });
  }
  return xlsxPromise;
}

type WorkbookSheet = { name: string; grid: Grid };
type SheetSyncProps = { name: string; grid: Grid; sheets: WorkbookSheet[]; onLoad: (grid: Grid, name: string, sheets: WorkbookSheet[]) => void };
export function OfficeSheetCloudSync({ name, grid, sheets, onLoad }: SheetSyncProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("Checking account…");
  const writerFileRef = useRef<HTMLInputElement>(null);
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => { if (alive) setUserId(data.user?.id ?? null); }).catch(() => { if (alive) setUserId(null); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user?.id ?? null));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    const key = "globora-office:Sheets";
    const load = async () => {
      if (userId) {
        const { data, error } = await supabase.from("globora_office_files").select("name,content").eq("user_id", userId).eq("module", "Sheets").maybeSingle();
        if (cancelled) return;
        if (error) setStatus("Cloud load failed: " + error.message);
        else if (data?.content && typeof data.content === "object" && "grid" in data.content) {
          onLoadRef.current((data.content as { grid: Grid }).grid, data.name || "My first workbook", Array.isArray((data.content as { sheets?: WorkbookSheet[] }).sheets) ? (data.content as { sheets: WorkbookSheet[] }).sheets : [{ name: "Sheet1", grid: (data.content as { grid: Grid }).grid }]);
        } else {
          try {
            const local = localStorage.getItem(key);
            if (local) { const parsed = JSON.parse(local) as { name?: string; grid?: Grid; sheets?: WorkbookSheet[] }; onLoadRef.current(parsed.grid ?? {}, parsed.name ?? "My first workbook", parsed.sheets ?? [{ name: "Sheet1", grid: parsed.grid ?? {} }]); }
          } catch { /* ignore malformed local draft */ }
        }
      } else {
        try {
          const local = localStorage.getItem(key);
          if (local) { const parsed = JSON.parse(local) as { name?: string; grid?: Grid; sheets?: WorkbookSheet[] }; onLoadRef.current(parsed.grid ?? {}, parsed.name ?? "My first workbook", parsed.sheets ?? [{ name: "Sheet1", grid: parsed.grid ?? {} }]); }
        } catch { /* ignore malformed local draft */ }
      }
      if (!cancelled) { setLoaded(true); setStatus(userId ? "Cloud ready" : "Device draft"); }
    };
    void load();
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem("globora-office:Sheets", JSON.stringify({ name, grid, sheets })); } catch { /* storage can be disabled */ }
    const timer = window.setTimeout(async () => {
      if (!userId) { setStatus("Saved on this device · Sign in for cloud sync"); return; }
      setStatus("Saving to cloud…");
      const { error } = await supabase.from("globora_office_files").upsert(
        { user_id: userId, module: "Sheets", name, content: { grid, sheets }, updated_at: new Date().toISOString() },
        { onConflict: "user_id,module" }
      );
      setStatus(error ? "Cloud save failed: " + error.message : "Saved to GLOBORA Cloud");
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [grid, sheets, name, userId, loaded]);

  return <span className="office-cloud-state" title={status}>● {status}</span>;
}

type XlsxProps = { grid: Grid; name: string; sheets: WorkbookSheet[]; activeSheet: number; onImport: (grid: Grid, name: string, sheets: WorkbookSheet[]) => void };
export function OfficeXlsxControls({ grid, name, sheets, activeSheet, onImport }: XlsxProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const columnLabel = (index: number) => { let value = index + 1, label = ""; while (value) { const remainder = (value - 1) % 26; label = String.fromCharCode(65 + remainder) + label; value = Math.floor((value - 1) / 26); } return label; };
  const columns = Array.from({ length: 26 }, (_, index) => columnLabel(index));
  const rows = Array.from({ length: 200 }, (_, index) => index + 1);
  const importFile = async (file?: File) => {
    if (!file) return;
    setBusy(true); setMessage("");
    try {
      const XLSX = await loadXlsx();
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      if (!workbook.SheetNames.length) throw new Error("This workbook has no worksheets.");
      const importedSheets = workbook.SheetNames.map(sheetName => {
        const worksheet = workbook.Sheets[sheetName] as Record<string, { v?: unknown; w?: string; f?: string }>;
        const values = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: true, defval: "" });
        const next: Grid = {};
        values.forEach((line, row) => line.forEach((value, column) => {
          const address = columnLabel(column) + String(row + 1);
          const cell = worksheet[address];
          // Keep formulas as formulas rather than flattening them to cached display values.
          // For non-formula cells retain the source value's textual representation.
          next[address] = cell?.f ? "=" + cell.f : String(cell?.v ?? value ?? "");
        }));
        return { name: sheetName, grid: next };
      });
      onImport(importedSheets[0].grid, file.name.replace(/\.xlsx?$/i, ""), importedSheets);
      setMessage(`Imported ${importedSheets.length} worksheets. Switch tabs to edit each sheet; all sheets are retained on export.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Excel import failed."); }
    finally { setBusy(false); }
  };
  const exportFile = async () => {
    setBusy(true); setMessage("");
    try {
      const XLSX = await loadXlsx();
      const workbook = XLSX.utils.book_new();
      const exportSheets = sheets.length ? sheets : [{ name: "Sheet1", grid }];
      const columnNumber = (letters: string) => [...letters].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0);
      exportSheets.forEach((sheet, index) => {
        const source = index === activeSheet ? grid : sheet.grid;
        const cells = Object.keys(source).map(address => ({ address, match: /^([A-Z]+)(\d+)$/.exec(address) })).filter(item => item.match);
        const rowCount = Math.max(1, ...cells.map(item => Number(item.match![2])));
        const colCount = Math.max(1, ...cells.map(item => columnNumber(item.match![1])));
        const data = Array.from({ length: rowCount }, (_, row) => Array.from({ length: colCount }, (_, col) => source[`${columnLabel(col)}${row + 1}`] ?? ""));
        const worksheet = XLSX.utils.aoa_to_sheet(data);
        // aoa_to_sheet treats formula-looking strings as plain text. Restore formula
        // cell metadata explicitly so Excel recalculates formulas when the file opens.
        cells.forEach(({ address }) => {
          const value = source[address];
          if (typeof value === "string" && value.startsWith("=") && value.length > 1) {
            const cell = worksheet[address] ?? (worksheet[address] = {});
            cell.f = value.slice(1);
            delete cell.v;
            delete cell.t;
          }
        });
        XLSX.utils.book_append_sheet(workbook, worksheet, (sheet.name || `Sheet${index + 1}`).slice(0, 31));
      });
      XLSX.writeFile(workbook, (name.replace(/[^\w-]+/g, "-") || "workbook") + ".xlsx");
      setMessage(`Excel file exported with ${exportSheets.length} editable worksheet(s).`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Excel export failed."); }
    finally { setBusy(false); }
  };
  return <div className="office-xlsx-controls">
    <label className="office-xlsx-button"><input type="file" accept=".xlsx,.xls" disabled={busy} onChange={event => { void importFile(event.target.files?.[0]); event.currentTarget.value = ""; }}/> {busy ? "Working…" : "Import XLSX"}</label>
    <button type="button" className="office-xlsx-button" disabled={busy} onClick={() => void exportFile()}>Export XLSX</button>
    {message && <span role="status">{message}</span>}
  </div>;
}

type ModulesProps = { module: string; initialName: string };
export function OfficeModules({ module, initialName }: ModulesProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const writerFileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [writer, setWriter] = useState("Welcome to GLOBORA Writer\n\nStart writing your document here.");
  const [writerDocxTemplate, setWriterDocxTemplate] = useState<string | null>(null);
  const [slides, setSlides] = useState<Slide[]>([{ id: 1, title: "Welcome", body: "Create a presentation with GLOBORA Slides." }]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [records, setRecords] = useState<RecordRow[]>([{ id: 1, name: "Example record", value: "100", notes: "Edit this record" }]);
  const [accounts, setAccounts] = useState<AccountRow[]>([{ id: 1, date: new Date().toISOString().slice(0,10), description: "Opening balance", kind: "Income", amount: "0" }]);
  const [questions, setQuestions] = useState<FormQuestion[]>([{ id: 1, label: "Full name", type: "text", required: true, options: "" }]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfName, setPdfName] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("Checking account…");

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => { if (alive) setUserId(data.user?.id ?? null); }).catch(() => { if (alive) setUserId(null); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user?.id ?? null));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    const key = "globora-office:" + module;
    const apply = (content: Record<string, unknown> | null, savedName?: string) => {
      if (!content) return;
      if (savedName) setName(savedName);
      if (module === "Writer" && typeof content.text === "string") setWriter(content.text);
      if (module === "Writer") setWriterDocxTemplate(typeof content.docxTemplateBase64 === "string" ? content.docxTemplateBase64 : null);
      if (module === "Slides" && Array.isArray(content.slides)) setSlides(content.slides as Slide[]);
      if (module === "Database" && Array.isArray(content.rows)) setRecords(content.rows as RecordRow[]);
      if (module === "Accounting" && Array.isArray(content.entries)) setAccounts(content.entries as AccountRow[]);
      if (module === "Forms" && Array.isArray(content.questions)) setQuestions(content.questions as FormQuestion[]);
      if (module === "Calendar" && Array.isArray(content.events)) setEvents(content.events as CalendarEvent[]);
      if (module === "File Manager" && Array.isArray(content.files)) setFiles(content.files as FileRecord[]);
    };
    const load = async () => {
      if (userId) {
        const { data, error } = await supabase.from("globora_office_files").select("name,content").eq("user_id", userId).eq("module", module).maybeSingle();
        if (cancelled) return;
        if (error) setStatus("Cloud load failed: " + error.message);
        else if (data) apply(data.content as Record<string, unknown>, data.name);
        else {
          try { const cached = localStorage.getItem(key); if (cached) { const value = JSON.parse(cached) as { name?: string; content?: Record<string, unknown> }; apply(value.content ?? null, value.name); } } catch { /* ignore local draft errors */ }
        }
      } else {
        try { const cached = localStorage.getItem(key); if (cached) { const value = JSON.parse(cached) as { name?: string; content?: Record<string, unknown> }; apply(value.content ?? null, value.name); } } catch { /* ignore local draft errors */ }
      }
      if (!cancelled) { setLoaded(true); setStatus(userId ? "Cloud ready" : "Device draft"); }
    };
    void load();
    return () => { cancelled = true; };
  }, [module, userId]);

  const content = module === "Writer" ? { text: writer, docxTemplateBase64: writerDocxTemplate } : module === "Slides" ? { slides } : module === "Database" ? { rows: records } : module === "Accounting" ? { entries: accounts } : module === "Forms" ? { questions } : module === "Calendar" ? { events } : module === "File Manager" ? { files } : {};
  useEffect(() => {
    if (!loaded) return;
    const key = "globora-office:" + module;
    try { localStorage.setItem(key, JSON.stringify({ name, content })); } catch { /* storage may be disabled */ }
    const timer = window.setTimeout(async () => {
      if (!userId) { setStatus("Saved on this device · Sign in for cloud sync"); return; }
      setStatus("Saving to cloud…");
      const { error } = await supabase.from("globora_office_files").upsert(
        { user_id: userId, module, name, content, updated_at: new Date().toISOString() },
        { onConflict: "user_id,module" }
      );
      setStatus(error ? "Cloud save failed: " + error.message : "Saved to GLOBORA Cloud");
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [writer, writerDocxTemplate, slides, records, accounts, questions, events, files, name, module, userId, loaded]);

  return <div className="office-modules">
    <div className="office-module-toolbar">
      <input aria-label="File name" value={name} onChange={event => setName(event.target.value)}/>
      <span title={status}>● {status}</span>
    </div>
    {module === "Writer" && <div className="writer-workspace">
      <div className="writer-tools">
        <button onClick={() => setWriter(value => value + "\n\n# Heading\n")}>Add heading</button>
        <button onClick={() => setWriter(value => value + "\n• ")}>Bullet point</button>
        <button onClick={() => setWriter(value => value + "\n\n")}>New paragraph</button>
        <button onClick={() => writerFileRef.current?.click()}>Import text</button>
        <button onClick={() => { const blob = new Blob([writer], { type: "text/plain;charset=utf-8" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = (name.trim() || "GLOBORA-document") + ".txt"; a.click(); URL.revokeObjectURL(url); }}>Export TXT</button>
        <button onClick={() => window.print()}>Print</button>
        <input ref={writerFileRef} type="file" accept=".txt,text/plain,.md,text/markdown" hidden onChange={async event => { const file = event.target.files?.[0]; if (file) { setWriter(await file.text()); setName(file.name.replace(/\.(txt|md)$/i, "")); } event.currentTarget.value = ""; }}/>
      </div>
      <OfficeFormatExports name={name} writer={writer} slides={slides} originalDocxBase64={writerDocxTemplate} onImportWriter={(text, filename, originalDocxBase64) => { setWriter(text); setWriterDocxTemplate(originalDocxBase64 ?? null); setName(filename); }} onImportSlides={(items, filename) => { setSlides(items.map((item, index) => ({ id: Date.now() + index, title: item.title, body: item.body }))); setActiveSlide(0); setName(filename); }} />
      <textarea aria-label="Writer document" value={writer} onChange={event => setWriter(event.target.value)} placeholder="Start writing…"/>
      <small>{writer.length} characters · Autosaved locally and to cloud when signed in. TXT import/export available.</small>
    </div>}
    {module === "Slides" && <div className="slides-workspace">
      <OfficeFormatExports name={name} writer={writer} slides={slides} onImportWriter={(text, filename) => { setWriter(text); setName(filename); }} onImportSlides={(items, filename) => { setSlides(items.map((item, index) => ({ id: Date.now() + index, title: item.title, body: item.body }))); setActiveSlide(0); setName(filename); }} />
      <aside>{slides.map((slide, index) => <button key={slide.id} className={activeSlide === index ? "active" : ""} onClick={() => setActiveSlide(index)}>Slide {index + 1}<small>{slide.title || "Untitled"}</small></button>)}<button onClick={() => { setSlides(value => [...value, { id: Date.now(), title: "New slide", body: "Add your content" }]); setActiveSlide(slides.length); }}>+ Add slide</button></aside>
      <section>{slides[activeSlide] && <><input aria-label="Slide title" value={slides[activeSlide].title} onChange={event => setSlides(value => value.map((slide, index) => index === activeSlide ? { ...slide, title: event.target.value } : slide))}/><textarea aria-label="Slide content" value={slides[activeSlide].body} onChange={event => setSlides(value => value.map((slide, index) => index === activeSlide ? { ...slide, body: event.target.value } : slide))}/><button disabled={slides.length <= 1} onClick={() => { setSlides(value => value.filter((_, index) => index !== activeSlide)); setActiveSlide(Math.max(0, activeSlide - 1)); }}>Delete slide</button></>}</section>
    </div>}
    {module === "Database" && <OfficeDatabase />}
    {module === "Accounting" && <><OfficeAccounting /><OfficeJournal /></>}
    {module === "Forms" && <div className="database-workspace">
      <div className="database-actions"><span>{questions.length} form fields · Form structure editor</span><button onClick={() => setQuestions(value => [...value, { id: Date.now(), label: "New question", type: "text", required: false, options: "" }])}>+ Add question</button></div>
      <div className="database-table-wrap"><table><thead><tr><th>Question / Field label</th><th>Answer type</th><th>Required</th><th>Choices</th><th>Action</th></tr></thead><tbody>{questions.map(row => <tr key={row.id}><td><input aria-label="Question label" value={row.label} onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,label:event.target.value} : item))}/></td><td><select aria-label="Answer type" value={row.type} onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,type:event.target.value as FormQuestion["type"]} : item))}><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="choice">Multiple choice</option></select></td><td><input aria-label="Required field" type="checkbox" checked={row.required} onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,required:event.target.checked} : item))}/></td><td><input aria-label="Choices" value={row.options} placeholder="Option A, Option B" onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,options:event.target.value} : item))}/></td><td><button onClick={() => setQuestions(value => value.filter(item => item.id !== row.id))}>Delete</button></td></tr>)}</tbody></table></div>
      <OfficeFormResponses questions={questions} formName={name} />
    </div>}


    {module === "Calendar" && <OfficeCalendar />}
    {module === "File Manager" && <OfficeDrive/>}
    {module === "PDF Studio" && <div className="writer-workspace"><OfficePdfEditor /></div>}
    {module === "Mail" && <OfficeMail />}

  </div>;
}
