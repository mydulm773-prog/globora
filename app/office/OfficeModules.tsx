"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import OfficeDrive from "./OfficeDrive";
import OfficeFormatExports from "./OfficeFormatExports";
import OfficeFormResponses from "./OfficeFormResponses";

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
    aoa_to_sheet: (data: unknown[][]) => unknown;
    book_new: () => unknown;
    book_append_sheet: (book: unknown, sheet: unknown, name: string) => void;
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

type SheetSyncProps = { name: string; grid: Grid; onLoad: (grid: Grid, name: string) => void };
export function OfficeSheetCloudSync({ name, grid, onLoad }: SheetSyncProps) {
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
          onLoadRef.current((data.content as { grid: Grid }).grid, data.name || "My first workbook");
        } else {
          try {
            const local = localStorage.getItem(key);
            if (local) { const parsed = JSON.parse(local) as { name?: string; grid?: Grid }; onLoadRef.current(parsed.grid ?? {}, parsed.name ?? "My first workbook"); }
          } catch { /* ignore malformed local draft */ }
        }
      } else {
        try {
          const local = localStorage.getItem(key);
          if (local) { const parsed = JSON.parse(local) as { name?: string; grid?: Grid }; onLoadRef.current(parsed.grid ?? {}, parsed.name ?? "My first workbook"); }
        } catch { /* ignore malformed local draft */ }
      }
      if (!cancelled) { setLoaded(true); setStatus(userId ? "Cloud ready" : "Device draft"); }
    };
    void load();
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem("globora-office:Sheets", JSON.stringify({ name, grid })); } catch { /* storage can be disabled */ }
    const timer = window.setTimeout(async () => {
      if (!userId) { setStatus("Saved on this device · Sign in for cloud sync"); return; }
      setStatus("Saving to cloud…");
      const { error } = await supabase.from("globora_office_files").upsert(
        { user_id: userId, module: "Sheets", name, content: { grid }, updated_at: new Date().toISOString() },
        { onConflict: "user_id,module" }
      );
      setStatus(error ? "Cloud save failed: " + error.message : "Saved to GLOBORA Cloud");
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [grid, name, userId, loaded]);

  return <span className="office-cloud-state" title={status}>● {status}</span>;
}

type XlsxProps = { grid: Grid; name: string; onImport: (grid: Grid, name: string) => void };
export function OfficeXlsxControls({ grid, name, onImport }: XlsxProps) {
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
      const first = workbook.SheetNames[0];
      if (!first) throw new Error("This workbook has no worksheets.");
      const values = XLSX.utils.sheet_to_json(workbook.Sheets[first], { header: 1, raw: false, defval: "" });
      const next: Grid = {};
      values.forEach((line, row) => line.forEach((value, column) => {
        next[columnLabel(column) + String(row + 1)] = String(value ?? "");
      }));
      onImport(next, file.name.replace(/\.xlsx?$/i, ""));
      setMessage(`Imported worksheet: ${values.length} rows. The current editor displays the first 200 rows and 26 columns.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Excel import failed."); }
    finally { setBusy(false); }
  };
  const exportFile = async () => {
    setBusy(true); setMessage("");
    try {
      const XLSX = await loadXlsx();
      const addresses = Object.keys(grid).map(address => ({ address, match: /^([A-Z]+)(\d+)$/.exec(address) })).filter(item => item.match);
      const maxRow = Math.max(1, ...addresses.map(item => Number(item.match![2])));
      const columnNumber = (letters: string) => [...letters].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0);
      const maxColumn = Math.max(1, ...addresses.map(item => columnNumber(item.match![1])));
      const values = Array.from({ length: maxRow }, (_, row) => Array.from({ length: maxColumn }, (_, column) => grid[`${columnLabel(column)}${row + 1}`] ?? ""));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(values), "Sheet1");
      XLSX.writeFile(workbook, (name.replace(/[^\w-]+/g, "-") || "workbook") + ".xlsx");
      setMessage(`Excel file exported (${maxRow} rows × ${maxColumn} columns).`);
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

  const content = module === "Writer" ? { text: writer } : module === "Slides" ? { slides } : module === "Database" ? { rows: records } : module === "Accounting" ? { entries: accounts } : module === "Forms" ? { questions } : module === "Calendar" ? { events } : module === "File Manager" ? { files } : {};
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
  }, [writer, slides, records, accounts, questions, events, files, name, module, userId, loaded]);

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
      <OfficeFormatExports name={name} writer={writer} slides={slides} />
      <textarea aria-label="Writer document" value={writer} onChange={event => setWriter(event.target.value)} placeholder="Start writing…"/>
      <small>{writer.length} characters · Autosaved locally and to cloud when signed in. TXT import/export available.</small>
    </div>}
    {module === "Slides" && <div className="slides-workspace">
      <OfficeFormatExports name={name} writer={writer} slides={slides} />
      <aside>{slides.map((slide, index) => <button key={slide.id} className={activeSlide === index ? "active" : ""} onClick={() => setActiveSlide(index)}>Slide {index + 1}<small>{slide.title || "Untitled"}</small></button>)}<button onClick={() => { setSlides(value => [...value, { id: Date.now(), title: "New slide", body: "Add your content" }]); setActiveSlide(slides.length); }}>+ Add slide</button></aside>
      <section>{slides[activeSlide] && <><input aria-label="Slide title" value={slides[activeSlide].title} onChange={event => setSlides(value => value.map((slide, index) => index === activeSlide ? { ...slide, title: event.target.value } : slide))}/><textarea aria-label="Slide content" value={slides[activeSlide].body} onChange={event => setSlides(value => value.map((slide, index) => index === activeSlide ? { ...slide, body: event.target.value } : slide))}/><button disabled={slides.length <= 1} onClick={() => { setSlides(value => value.filter((_, index) => index !== activeSlide)); setActiveSlide(Math.max(0, activeSlide - 1)); }}>Delete slide</button></>}</section>
    </div>}
    {module === "Database" && <div className="database-workspace"><div className="database-actions"><span>{records.length} records</span><button onClick={() => setRecords(value => [...value, { id: Date.now(), name: "", value: "", notes: "" }])}>+ Add record</button></div><div className="database-table-wrap"><table><thead><tr><th>Name</th><th>Value</th><th>Notes</th><th>Action</th></tr></thead><tbody>{records.map(row => <tr key={row.id}><td><input aria-label="Record name" value={row.name} onChange={event => setRecords(value => value.map(item => item.id === row.id ? { ...item, name: event.target.value } : item))}/></td><td><input aria-label="Record value" value={row.value} onChange={event => setRecords(value => value.map(item => item.id === row.id ? { ...item, value: event.target.value } : item))}/></td><td><input aria-label="Record notes" value={row.notes} onChange={event => setRecords(value => value.map(item => item.id === row.id ? { ...item, notes: event.target.value } : item))}/></td><td><button onClick={() => setRecords(value => value.filter(item => item.id !== row.id))}>Delete</button></td></tr>)}</tbody></table></div></div>}
    {module === "Accounting" && <div className="database-workspace">
      <div className="database-actions"><span>{accounts.length} transactions · Net balance: {accounts.reduce((sum, item) => sum + (item.kind === "Income" ? 1 : -1) * (Number(item.amount) || 0), 0).toLocaleString()}</span><button onClick={() => setAccounts(value => [...value, { id: Date.now(), date: new Date().toISOString().slice(0,10), description: "", kind: "Expense", amount: "0" }])}>+ Add transaction</button></div>
      <div className="database-table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Amount</th><th>Action</th></tr></thead><tbody>{accounts.map(row => <tr key={row.id}><td><input aria-label="Transaction date" type="date" value={row.date} onChange={event => setAccounts(value => value.map(item => item.id === row.id ? {...item,date:event.target.value} : item))}/></td><td><input aria-label="Description" value={row.description} onChange={event => setAccounts(value => value.map(item => item.id === row.id ? {...item,description:event.target.value} : item))}/></td><td><select aria-label="Transaction type" value={row.kind} onChange={event => setAccounts(value => value.map(item => item.id === row.id ? {...item,kind:event.target.value as AccountRow["kind"]} : item))}><option>Income</option><option>Expense</option></select></td><td><input aria-label="Amount" type="number" min="0" value={row.amount} onChange={event => setAccounts(value => value.map(item => item.id === row.id ? {...item,amount:event.target.value} : item))}/></td><td><button onClick={() => setAccounts(value => value.filter(item => item.id !== row.id))}>Delete</button></td></tr>)}</tbody></table></div>
    </div>}
    {module === "Forms" && <div className="database-workspace">
      <div className="database-actions"><span>{questions.length} form fields · Form structure editor</span><button onClick={() => setQuestions(value => [...value, { id: Date.now(), label: "New question", type: "text", required: false, options: "" }])}>+ Add question</button></div>
      <div className="database-table-wrap"><table><thead><tr><th>Question / Field label</th><th>Answer type</th><th>Required</th><th>Choices</th><th>Action</th></tr></thead><tbody>{questions.map(row => <tr key={row.id}><td><input aria-label="Question label" value={row.label} onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,label:event.target.value} : item))}/></td><td><select aria-label="Answer type" value={row.type} onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,type:event.target.value as FormQuestion["type"]} : item))}><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="choice">Multiple choice</option></select></td><td><input aria-label="Required field" type="checkbox" checked={row.required} onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,required:event.target.checked} : item))}/></td><td><input aria-label="Choices" value={row.options} placeholder="Option A, Option B" onChange={event => setQuestions(value => value.map(item => item.id === row.id ? {...item,options:event.target.value} : item))}/></td><td><button onClick={() => setQuestions(value => value.filter(item => item.id !== row.id))}>Delete</button></td></tr>)}</tbody></table></div>
      <OfficeFormResponses questions={questions} formName={name} />
    </div>}


    {module === "Calendar" && <div className="database-workspace"><div className="database-actions"><span>{events.length} saved events</span><button onClick={() => setEvents(value => [...value, { id: Date.now(), date: new Date().toISOString().slice(0,10), time: "09:00", title: "New event", notes: "" }])}>+ Add event</button></div><div className="database-table-wrap"><table><thead><tr><th>Date</th><th>Time</th><th>Event</th><th>Notes</th><th>Action</th></tr></thead><tbody>{events.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)).map(row=><tr key={row.id}><td><input type="date" value={row.date} onChange={e=>setEvents(v=>v.map(x=>x.id===row.id?{...x,date:e.target.value}:x))}/></td><td><input type="time" value={row.time} onChange={e=>setEvents(v=>v.map(x=>x.id===row.id?{...x,time:e.target.value}:x))}/></td><td><input value={row.title} onChange={e=>setEvents(v=>v.map(x=>x.id===row.id?{...x,title:e.target.value}:x))}/></td><td><input value={row.notes} onChange={e=>setEvents(v=>v.map(x=>x.id===row.id?{...x,notes:e.target.value}:x))}/></td><td><button onClick={()=>setEvents(v=>v.filter(x=>x.id!==row.id))}>Delete</button></td></tr>)}</tbody></table></div><button onClick={()=>{const lines=["Date,Time,Event,Notes",...events.map(e=>[e.date,e.time,e.title,e.notes].map(v=>'"'+v.replace(/"/g,'""')+'"').join(","))].join("\r\n");const url=URL.createObjectURL(new Blob([lines],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="globora-calendar.csv";a.click();URL.revokeObjectURL(url);}}>Export calendar CSV</button></div>}
    {module === "File Manager" && <OfficeDrive/>}
    {module === "PDF Studio" && <div className="writer-workspace"><div className="writer-tools"><label className="office-xlsx-button">Open PDF<input type="file" accept="application/pdf,.pdf" hidden onChange={e=>{const file=e.target.files?.[0];if(file){if(pdfUrl)URL.revokeObjectURL(pdfUrl);setPdfUrl(URL.createObjectURL(file));setPdfName(file.name);}e.currentTarget.value="";}}/></label><button disabled={!pdfUrl} onClick={()=>{const frame=document.getElementById("globora-pdf-frame") as HTMLIFrameElement|null;frame?.contentWindow?.print();}}>Print PDF</button><button disabled={!pdfUrl} onClick={()=>{if(pdfUrl)window.open(pdfUrl,"_blank","noopener,noreferrer");}}>Open separately</button></div>{pdfUrl?<><p>{pdfName}</p><iframe id="globora-pdf-frame" title="PDF preview" src={pdfUrl} style={{width:"100%",height:"70vh",border:"1px solid #dce2ee",borderRadius:12}}/></>:<p>Select a PDF file to preview and print it. The selected PDF is not uploaded automatically.</p>}</div>}
    {module === "Mail" && <div className="writer-workspace"><p>Compose an email using the email app configured on this device.</p><form onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);const to=String(data.get("to")||"");const subject=String(data.get("subject")||"");const body=String(data.get("body")||"");window.location.href="mailto:"+encodeURIComponent(to)+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);}}><input name="to" type="email" required placeholder="Recipient email" aria-label="Recipient email"/><input name="subject" placeholder="Subject" aria-label="Email subject"/><textarea name="body" placeholder="Write your message…" aria-label="Email message"/><button type="submit">Open email app</button></form><p>Inbox and server-side sending need a connected mail service.</p></div>}
  </div>;
}
