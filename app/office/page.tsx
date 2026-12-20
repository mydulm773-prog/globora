"use client";

import { useMemo, useRef, useState } from "react";
import {
  Activity, ArrowDownToLine, Bell, BookOpen, BriefcaseBusiness, Calculator,
  CalendarDays, ChevronDown, Cloud, FilePlus2, FileSpreadsheet, FileText,
  FolderOpen, Grid2X2, HelpCircle, LayoutDashboard, Menu, MoreHorizontal,
  Presentation, Search, Settings2, ShieldCheck, Sparkles, Table2, Upload,
  Users, X, Mail,
} from "lucide-react";
import { OfficeModules, OfficeSheetCloudSync, OfficeXlsxControls } from "./OfficeModules";

type Grid = Record<string, string>;
const columns = "ABCDEFGH".split("");
const rows = Array.from({ length: 20 }, (_, i) => i + 1);
const keyOf = (r: number, c: string) => `${c}${r}`;
const modules = [
  { id: "Sheets", desc: "Spreadsheets & data", icon: FileSpreadsheet, tone: "blue", tag: "Popular" },
  { id: "Writer", desc: "Documents & notes", icon: FileText, tone: "violet" },
  { id: "Slides", desc: "Presentations", icon: Presentation, tone: "orange" },
  { id: "Database", desc: "Organize your records", icon: Table2, tone: "green" },
  { id: "Accounting", desc: "Budgets & accounts", icon: Calculator, tone: "cyan" },
  { id: "Forms", desc: "Forms & responses", icon: BookOpen, tone: "pink" },
  { id: "Calendar", desc: "Events & schedules", icon: CalendarDays, tone: "blue" },
  { id: "PDF Studio", desc: "Open, view & print PDF", icon: FileText, tone: "orange" },
  { id: "File Manager", desc: "Organize your files", icon: FolderOpen, tone: "green" },
  { id: "Mail", desc: "Compose email", icon: Mail, tone: "violet" },
];

function BrandMark({ size = 40 }: { size?: number }) {
  return <div className="go-mark" style={{ width: size, height: size, borderRadius: size * .29 }}>
    <svg viewBox="0 0 40 40" width={size * .72} height={size * .72} fill="none" aria-label="GLOBORA mark">
      <path d="M31.2 12.5A14 14 0 1 0 33.5 22H20.8v-5.2h18v3.4c0 10.1-8.1 18.3-18.2 18.3A18.3 18.3 0 1 1 35.8 9.2l-4.6 3.3Z" fill="currentColor"/>
      <path d="M22 22h11.5" stroke="#fff" strokeWidth="3.2" strokeLinecap="round"/>
    </svg>
  </div>;
}

function csvCell(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
function parseCsv(text: string): string[][] {
  const result: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted && ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); result.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); result.push(row); }
  return result;
}

export default function GLOBORAOfficePage() {
  const [grid, setGrid] = useState<Grid>({ A1: "Item", B1: "Quantity", C1: "Unit price", D1: "Total", A2: "Notebook", B2: "2", C2: "150", D2: "=B2*C2", A3: "Pen", B3: "5", C3: "20", D3: "=B3*C3", A4: "Folder", B4: "3", C4: "45", D4: "=B4*C4" });
  const [selected, setSelected] = useState("A1");
  const [formula, setFormula] = useState("Item");
  const [name, setName] = useState("My first workbook");
  const [activeModule, setActiveModule] = useState("Sheets");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const valueAt = (address: string, depth = 0): string => {
    const raw = grid[address] ?? "";
    if (!raw.startsWith("=")) return raw;
    if (depth > 12) return "#CIRCULAR!";

    const expression = raw.slice(1).trim().toUpperCase();
    const cellValue = (token: string): number => {
      const value = /^[A-H]\\d+$/.test(token) ? valueAt(token, depth + 1) : token;
      if (value === "") return 0;
      const number = Number(value);
      return Number.isFinite(number) ? number : Number.NaN;
    };
    const range = expression.match(/^(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|PRODUCT)\\(([A-H]\\d+):([A-H]\\d+)\\)$/);
    if (range) {
      const [, fn, first, last] = range;
      const startRow = Math.min(Number(first.slice(1)), Number(last.slice(1)));
      const endRow = Math.max(Number(first.slice(1)), Number(last.slice(1)));
      const startColumn = Math.min(first.charCodeAt(0), last.charCodeAt(0));
      const endColumn = Math.max(first.charCodeAt(0), last.charCodeAt(0));
      const cells: string[] = [];
      for (let row = startRow; row <= endRow; row++) {
        for (let column = startColumn; column <= endColumn; column++) {
          const key = String.fromCharCode(column) + row;
          cells.push(grid[key] ?? "");
        }
      }
      if (fn === "COUNTA") return String(cells.filter(value => value.trim() !== "").length);
      const numbers = cells.flatMap((value, index) => {
        if (value.trim() === "") return [];
        const row = startRow + Math.floor(index / (endColumn - startColumn + 1));
        const column = startColumn + index % (endColumn - startColumn + 1);
        return [cellValue(String.fromCharCode(column) + row)];
      });
      if (numbers.some(number => !Number.isFinite(number))) return "#VALUE!";
      if (fn === "COUNT") return String(numbers.length);
      if (!numbers.length) return "0";
      if (fn === "SUM") return String(numbers.reduce((a, b) => a + b, 0));
      if (fn === "AVERAGE") return String(numbers.reduce((a, b) => a + b, 0) / numbers.length);
      if (fn === "MIN") return String(Math.min(...numbers));
      if (fn === "MAX") return String(Math.max(...numbers));
      return String(numbers.reduce((a, b) => a * b, 1));
    }

    const round = expression.match(/^ROUND\\(([^,]+),\\s*(-?\\d+)\\)$/);
    if (round) {
      const number = cellValue(round[1].trim());
      const digits = Math.max(-10, Math.min(10, Number(round[2])));
      if (!Number.isFinite(number)) return "#VALUE!";
      const factor = 10 ** digits;
      return String(Math.round((number + Number.EPSILON) * factor) / factor);
    }
    const unary = expression.match(/^(ABS|SQRT)\\(([^)]+)\\)$/);
    if (unary) {
      const number = cellValue(unary[2].trim());
      if (!Number.isFinite(number)) return "#VALUE!";
      if (unary[1] === "SQRT" && number < 0) return "#NUM!";
      return String(unary[1] === "ABS" ? Math.abs(number) : Math.sqrt(number));
    }

    const arithmetic = expression.match(/^([A-H]\\d+|-?\\d+(?:\\.\\d+)?|\\.[0-9]+)\\s*([+*\\-/^])\\s*([A-H]\\d+|-?\\d+(?:\\.\\d+)?|\\.[0-9]+)$/);
    if (arithmetic) {
      const a = cellValue(arithmetic[1]), b = cellValue(arithmetic[3]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return "#VALUE!";
      if (arithmetic[2] === "+") return String(a + b);
      if (arithmetic[2] === "-") return String(a - b);
      if (arithmetic[2] === "*") return String(a * b);
      if (arithmetic[2] === "^") return String(a ** b);
      return b === 0 ? "#DIV/0!" : String(a / b);
    }
    return "#FORMULA!";
  };
  const displayed = useMemo(() => valueAt(selected), [grid, selected]);
  const updateCell = (address: string, value: string) => setGrid(old => ({ ...old, [address]: value }));
  const saveCsv = () => {
    const data = rows.map(r => columns.map(c => csvCell(grid[keyOf(r, c)] ?? "")).join(",")).join("\r\n");
    const blob = new Blob([data], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `${name.replace(/[^\w-]+/g, "-") || "workbook"}.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const importCsv = async (file?: File) => {
    if (!file) return;
    const parsed = parseCsv(await file.text()), next: Grid = {};
    parsed.forEach((line, r) => line.forEach((value, c) => { if (r < 20 && c < 8) next[`${String.fromCharCode(65 + c)}${r + 1}`] = value; }));
    setGrid(next); setName(file.name.replace(/\.csv$/i, "")); setSelected("A1"); setFormula(next.A1 ?? "");
  };

  return <main className="office-app">
    <aside className={`office-sidebar ${sidebarOpen ? "open" : ""}`}>
      <div className="office-brand"><BrandMark/><span>GLOBORA<small>OFFICE</small></span><button className="close-side" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="side-link active"><LayoutDashboard size={18}/> Overview</button>
      <button className="side-link" onClick={() => setActiveModule("Sheets")}><Grid2X2 size={18}/> My apps</button>
      <button className="side-link"><FolderOpen size={18}/> My files</button>
      <button className="side-link"><Users size={18}/> Shared with me</button>
      <div className="workspace-label tools-label">YOUR WORKSPACE</div>
      {modules.map(m => <button key={m.id} className={`side-link ${activeModule === m.id ? "chosen" : ""}`} onClick={() => { setActiveModule(m.id); setSidebarOpen(false); }}><m.icon size={18}/>{m.id}</button>)}
      <div className="side-bottom"><div className="cloud-card"><div className="cloud-icon"><Cloud size={18}/></div><b>Your work, in one place</b><p>Keep your files organized across devices.</p><span><ShieldCheck size={13}/> GLOBORA workspace</span></div><button className="side-link"><Settings2 size={18}/> Settings</button><div className="side-version">GLOBORA OFFICE · PREVIEW</div></div>
    </aside>
    {sidebarOpen && <button className="side-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"/>}
    <section className="office-main">
      <header className="office-topbar">
        <button className="mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu/></button>
        <div className="crumb">Workspace <span>/</span> <b>Overview</b></div>
        <label className="office-search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search your files and apps"/><kbd>⌘ K</kbd></label>
        <button className="top-icon" aria-label="Help"><HelpCircle size={19}/></button><button className="top-icon notification" aria-label="Notifications"><Bell size={19}/><i/></button>
        <button className="user-chip"><span>G</span><b>My workspace</b><ChevronDown size={14}/></button>
      </header>
      <div className="office-content">
        <div className="welcome-row"><div><div className="eyebrow"><span/> YOUR PRODUCTIVITY SPACE</div><h1>Make room for great work.</h1><p>Everything you need to create, organize and get things done.</p></div><button className="new-file" onClick={() => { setActiveModule("Sheets"); setGrid({}); setName("Untitled workbook"); }}><FilePlus2 size={17}/> New file</button></div>
        <section className="apps-section"><div className="section-heading"><div><h2>Your workspace apps</h2><p>Choose a tool and start creating.</p></div><button className="view-all">View all apps <span>→</span></button></div>
          <div className="apps-grid">{modules.filter(m => m.id.toLowerCase().includes(search.toLowerCase()) || m.desc.toLowerCase().includes(search.toLowerCase())).map(m => <button key={m.id} className={`app-tile ${activeModule === m.id ? "app-active" : ""}`} onClick={() => setActiveModule(m.id)}><span className={`app-icon ${m.tone}`}><m.icon size={23}/></span><span className="app-copy"><b>{m.id}</b><small>{m.desc}</small></span>{m.tag && <em>{m.tag}</em>}<MoreHorizontal className="app-more" size={17}/></button>)}</div>
        </section>
        <section className="recent-section"><div className="section-heading"><div><h2>Continue where you left off</h2><p>Your recent work is easy to find.</p></div><button className="view-all">Open files <span>→</span></button></div>
          <div className="recent-card"><div className="recent-file-icon"><FileSpreadsheet size={21}/></div><div className="recent-info"><b>{name}</b><small>Spreadsheet · Edited just now</small></div><span className="recent-status"><span/> On this device</span><button className="open-recent" onClick={() => setActiveModule("Sheets")}>Open <span>↗</span></button></div>
          <div className="recent-card muted-card"><div className="recent-file-icon writer"><FileText size={21}/></div><div className="recent-info"><b>Project notes</b><small>Document · Sample workspace</small></div><span className="recent-status">Preview</span><button className="open-recent" onClick={() => setActiveModule("Writer")}>Explore <span>↗</span></button></div>
        </section>
        <section className="editor-section"><div className="editor-heading"><div className="editor-title"><span className="app-icon blue"><FileSpreadsheet size={20}/></span><div><h2>{activeModule === "Sheets" ? name : activeModule}</h2><p>{activeModule === "Sheets" ? "Spreadsheet workspace" : `${activeModule} workspace`}</p></div></div><div className="editor-actions"><button onClick={() => inputRef.current?.click()}><Upload size={15}/> Import CSV</button><button className="export-btn" onClick={saveCsv}><ArrowDownToLine size={15}/> Export CSV</button>{activeModule === "Sheets" && <OfficeXlsxControls grid={grid} name={name} onImport={(next, importedName) => { setGrid(next); setName(importedName); setSelected("A1"); setFormula(next.A1 ?? ""); }}/>}<input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={e => importCsv(e.target.files?.[0])}/></div></div>
          {activeModule === "Sheets" ? <><OfficeSheetCloudSync name={name} grid={grid} onLoad={(next, savedName) => { setGrid(next); setName(savedName); setSelected("A1"); setFormula(next.A1 ?? ""); }}/><div className="sheet-toolbar"><input aria-label="Workbook name" value={name} onChange={e => setName(e.target.value)}/><span className="autosave"><span/> Local + cloud sync</span><button onClick={() => { setGrid({}); setSelected("A1"); setFormula(""); }}>Clear sheet</button></div><div className="formula-row"><b>{selected}</b><span>fx</span><input aria-label="Cell value or formula" value={formula} onChange={e => { setFormula(e.target.value); updateCell(selected, e.target.value); }}/><span className="formula-result">{displayed}</span></div><div className="sheet-scroll"><table className="sheet-table"><thead><tr><th className="row-head"></th>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r}><th className="row-head">{r}</th>{columns.map(c => { const address = keyOf(r,c); return <td key={address} className={selected === address ? "selected-cell" : ""}><button onClick={() => { setSelected(address); setFormula(grid[address] ?? ""); }} title={grid[address] ?? ""}>{valueAt(address)}</button></td>; })}</tr>)}</tbody></table></div><div className="sheet-footer"><span>Sheet 1</span><span>{Object.values(grid).filter(Boolean).length} filled cells</span><span>Basic formulas enabled</span></div></> : ["Writer", "Slides", "Database", "Accounting", "Forms", "Calendar", "PDF Studio", "File Manager", "Mail"].includes(activeModule) ? <OfficeModules module={activeModule} initialName={name}/> : <div className="module-placeholder"><span className="app-icon violet"><Sparkles size={24}/></span><h3>{activeModule} workspace</h3><p>This tool is planned for a later development phase.</p><button onClick={() => setActiveModule("Sheets")}>Back to Sheets</button></div>}
        </section>
        <footer className="office-footer"><span>© 2026 GLOBORA Office</span><span><ShieldCheck size={13}/> Your workspace, your control</span><span>Help · Privacy</span></footer>
      </div>
    </section>
    <style jsx>{`
      .office-app{min-height:100vh;background:#f5f7fc;color:#182443;display:flex;font-family:Arial, sans-serif}
      .office-sidebar{width:252px;flex:0 0 252px;background:#fff;border-right:1px solid #e9edf5;padding:25px 16px 17px;display:flex;flex-direction:column;min-height:100vh;z-index:30}
      .office-brand{display:flex;align-items:center;gap:11px;padding:0 9px 35px;color:#1d315e;font-size:17px;font-weight:900;letter-spacing:1.2px}.office-brand span{display:flex;flex-direction:column;gap:3px}.office-brand small{font-size:9px;letter-spacing:3px;color:#8794ae}.go-mark{background:linear-gradient(145deg,#6886ff,#3e4dce);color:#fff;display:grid;place-items:center;box-shadow:0 8px 18px #5267e93b;flex:none}
      .workspace-label{font-size:9px;font-weight:800;letter-spacing:1.5px;color:#a0aabd;padding:0 12px 12px}.side-link{height:43px;width:100%;display:flex;align-items:center;gap:12px;padding:0 12px;border-radius:10px;color:#75819a;font-size:12px;font-weight:600;text-align:left;margin:2px 0}.side-link:hover,.side-link.chosen{background:#f3f5ff;color:#4c61d9}.side-link.active{background:#edf1ff;color:#4b5fd1;font-weight:800}.tools-label{margin-top:26px}.side-bottom{margin-top:auto}.cloud-card{background:linear-gradient(145deg,#172c5b,#4057bd);border-radius:14px;padding:15px;color:white;margin:0 2px 16px}.cloud-icon{width:32px;height:32px;display:grid;place-items:center;border-radius:10px;background:#ffffff20;margin-bottom:11px}.cloud-card b{font-size:11px}.cloud-card p{font-size:10px;line-height:1.5;color:#d5defa;margin:7px 0 12px}.cloud-card span{display:flex;align-items:center;gap:5px;color:#c5d3ff;font-size:9px}.side-version{font-size:8px;color:#a5afc0;letter-spacing:1px;padding:15px 10px 0}.close-side{display:none}
      .office-main{min-width:0;flex:1}.office-topbar{height:72px;background:#ffffffeb;border-bottom:1px solid #e9edf5;display:flex;align-items:center;gap:17px;padding:0 35px;position:sticky;top:0;z-index:20;backdrop-filter:blur(14px)}.crumb{font-size:11px;color:#96a0b2;white-space:nowrap}.crumb span{padding:0 8px;color:#c4cbd6}.crumb b{color:#42506c}.office-search{height:39px;width:min(390px,38vw);margin-left:auto;background:#f6f7fb;border:1px solid #eef0f5;border-radius:10px;display:flex;align-items:center;gap:9px;padding:0 11px;color:#9aa5b8}.office-search input{min-width:0;flex:1;border:0;outline:0;background:transparent;font-size:11px;color:#243250}.office-search kbd{font-size:9px;padding:4px 6px;background:white;border:1px solid #e7eaf1;border-radius:5px}.top-icon{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;color:#77839a;position:relative}.top-icon:hover{background:#f1f3fa}.notification i{position:absolute;width:7px;height:7px;background:#ee7187;border:1px solid white;border-radius:50%;right:6px;top:5px}.user-chip{height:38px;display:flex;align-items:center;gap:8px;padding:0 10px;border:1px solid #e9edf5;border-radius:9px;background:white;font-size:10px;color:#46536d}.user-chip>span{width:23px;height:23px;border-radius:7px;background:#e9edff;color:#4d60d4;display:grid;place-items:center;font-weight:900}.mobile-menu{display:none}
      .office-content{max-width:1280px;margin:auto;padding:34px 38px 24px}.welcome-row{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:32px}.eyebrow{display:flex;align-items:center;gap:8px;color:#8390a8;font-size:9px;letter-spacing:1.6px;font-weight:800}.eyebrow span{width:7px;height:7px;border-radius:50%;background:#54c6a0;box-shadow:0 0 0 4px #54c6a01c}.welcome-row h1{font-size:clamp(25px,3vw,34px);letter-spacing:-1.3px;margin:12px 0 7px;color:#1b2a4a}.welcome-row p{font-size:12px;color:#8490a5;margin:0}.new-file{height:41px;display:flex;align-items:center;gap:8px;padding:0 15px;border-radius:10px;background:linear-gradient(135deg,#637af2,#4652d2);color:white;font-size:11px;font-weight:800;box-shadow:0 6px 16px #5267e92d;white-space:nowrap}.apps-section,.recent-section{margin-bottom:30px}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.section-heading h2{font-size:15px;margin:0 0 5px;color:#243352}.section-heading p{font-size:10px;color:#95a0b2;margin:0}.view-all{font-size:10px;color:#5065d6;font-weight:800}.view-all span{font-size:15px;margin-left:5px}.apps-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.app-tile{min-width:0;min-height:88px;background:#fff;border:1px solid #e9edf5;border-radius:13px;display:flex;align-items:center;gap:12px;padding:14px;text-align:left;position:relative;box-shadow:0 3px 12px #24345b05;transition:.18s}.app-tile:hover,.app-tile.app-active{border-color:#cbd3ff;box-shadow:0 7px 20px #344db10e;transform:translateY(-1px)}.app-icon{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;flex:none}.app-icon.blue{background:#edf1ff;color:#5269e0}.app-icon.violet{background:#f1edff;color:#8764db}.app-icon.orange{background:#fff2e7;color:#e8954b}.app-icon.green{background:#e9f8f1;color:#3db58a}.app-icon.cyan{background:#e8f7fb;color:#3aa7c2}.app-icon.pink{background:#fff0f5;color:#d96d9b}.app-copy{display:flex;flex-direction:column;gap:5px;min-width:0}.app-copy b{font-size:12px;color:#263653}.app-copy small{font-size:9px;color:#97a1b2;white-space:nowrap}.app-tile em{position:absolute;right:12px;top:10px;font-size:8px;font-style:normal;color:#6376d9;background:#f0f2ff;padding:4px 6px;border-radius:5px}.app-more{margin-left:auto;color:#aab3c2;opacity:0}
      .recent-card{min-height:66px;background:white;border:1px solid #e9edf5;border-radius:11px;margin-bottom:9px;display:flex;align-items:center;gap:12px;padding:10px 13px}.recent-file-icon{width:38px;height:38px;border-radius:10px;background:#edf1ff;color:#5269e0;display:grid;place-items:center;flex:none}.recent-file-icon.writer{background:#f1edff;color:#8764db}.recent-info{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1}.recent-info b{font-size:11px;color:#2a3854;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.recent-info small{font-size:9px;color:#9aa4b5}.recent-status{display:flex;align-items:center;gap:6px;font-size:9px;color:#8b97aa;white-space:nowrap}.recent-status span{width:6px;height:6px;border-radius:50%;background:#4fc49a}.open-recent{font-size:9px;font-weight:800;color:#5368d9;padding:8px 10px;border-radius:7px;background:#f3f5ff}.open-recent span{font-size:13px;margin-left:4px}.muted-card{opacity:.78}
      .editor-section{background:white;border:1px solid #e7ebf3;border-radius:15px;overflow:hidden;box-shadow:0 5px 22px #263a6508}.editor-heading{padding:15px 17px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid #edf0f5}.editor-title{display:flex;align-items:center;gap:10px;min-width:0}.editor-title .app-icon{width:37px;height:37px}.editor-title h2{font-size:12px;margin:0 0 4px;color:#283753}.editor-title p{font-size:9px;color:#9aa4b5;margin:0}.editor-actions{display:flex;gap:7px}.editor-actions button{height:33px;display:flex;align-items:center;gap:6px;padding:0 10px;border:1px solid #e5e9f1;border-radius:8px;background:white;color:#66738b;font-size:9px;font-weight:700;white-space:nowrap}.editor-actions .export-btn{background:#5065d7;border-color:#5065d7;color:white}.sheet-toolbar{height:42px;display:flex;align-items:center;gap:12px;padding:0 13px;background:#fbfcfe;border-bottom:1px solid #edf0f5}.sheet-toolbar input{min-width:0;width:200px;border:0;outline:0;background:transparent;font-size:10px;font-weight:800;color:#33415d}.autosave{display:flex;align-items:center;gap:5px;color:#96a1b2;font-size:8px}.autosave span{width:6px;height:6px;border-radius:50%;background:#52c39b}.sheet-toolbar button{margin-left:auto;color:#77839a;font-size:9px}.formula-row{height:41px;display:flex;align-items:center;gap:10px;padding:0 12px;border-bottom:1px solid #e9edf5;color:#929db0}.formula-row b{width:39px;padding:6px 4px;border:1px solid #e5e9f1;border-radius:5px;text-align:center;color:#5263ce;font-size:9px}.formula-row>span:nth-child(2){font-size:11px;font-style:italic;font-weight:700}.formula-row input{height:28px;flex:1;min-width:0;border:0;outline:0;font-size:10px;color:#33415d}.formula-result{font-size:9px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sheet-scroll{overflow:auto;max-height:380px}.sheet-table{width:100%;min-width:700px;border-collapse:collapse;table-layout:fixed}.sheet-table th{height:29px;background:#f6f8fc;color:#8995aa;font-size:9px;font-weight:800;border:1px solid #e9edf5;text-align:center}.sheet-table th.row-head{width:42px;background:#f7f8fb}.sheet-table td{height:30px;border:1px solid #edf0f5;padding:0;background:white}.sheet-table td button{width:100%;height:29px;padding:0 7px;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px;color:#4a5872}.sheet-table td.selected-cell{background:#f0f3ff;outline:2px solid #6477e8;outline-offset:-2px}.sheet-footer{height:35px;display:flex;align-items:center;gap:18px;padding:0 13px;color:#98a2b3;font-size:8px;border-top:1px solid #edf0f5}.office-cloud-state{display:block;padding:7px 13px;background:#f6f8fd;color:#71809a;font-size:9px}.office-xlsx-controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.office-xlsx-button{display:inline-flex;align-items:center;gap:5px;padding:7px 9px;border:1px solid #e5e9f1;border-radius:8px;background:#fff;color:#53658a;font-size:9px;font-weight:700;cursor:pointer}.office-xlsx-button input{width:1px;height:1px;opacity:0;position:absolute}.office-xlsx-controls>span{font-size:9px;color:#74819a}.office-modules{background:#fff;border:1px solid #e7ebf3;border-radius:12px;overflow:hidden}.office-module-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;background:#fbfcfe;border-bottom:1px solid #edf0f5}.office-module-toolbar input{width:min(250px,55%);padding:7px;border:1px solid #e6eaf2;border-radius:7px;color:#33415d;font-size:11px}.office-module-toolbar span{font-size:9px;color:#7e8ca3}.writer-workspace{padding:12px}.writer-tools{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px}.writer-tools button,.slides-workspace button,.database-workspace button{padding:8px 10px;border:1px solid #e5e9f1;border-radius:7px;background:#fff;color:#5365b8;font-size:10px}.writer-workspace textarea{display:block;width:min(100%,850px);min-height:520px;margin:10px auto;padding:30px;border:1px solid #e8ebf1;border-radius:5px;resize:vertical;outline-color:#aab6ff;font:15px/1.8 Georgia,serif;color:#27344e}.writer-workspace small{display:block;text-align:right;color:#929db0;font-size:9px}.slides-workspace{display:grid;grid-template-columns:170px 1fr;gap:14px;padding:14px}.slides-workspace aside{display:flex;flex-direction:column;gap:7px}.slides-workspace aside button{text-align:left}.slides-workspace aside button.active{background:#f0f3ff;border-color:#aebaff}.slides-workspace aside small{display:block;margin-top:4px;color:#929db0}.slides-workspace section{min-height:330px;padding:24px;display:flex;flex-direction:column;gap:13px;border:1px solid #e7ebf3;border-radius:10px;background:linear-gradient(135deg,#fff,#f7f8ff)}.slides-workspace section input{padding:10px;border:0;border-bottom:1px solid #e6eaf2;background:transparent;font-size:23px;font-weight:800;color:#293958}.slides-workspace section textarea{flex:1;min-height:180px;padding:10px;border:0;resize:vertical;background:transparent;font-size:15px;line-height:1.7;color:#46536d}.slides-workspace section button{align-self:flex-end}.database-workspace{padding:13px}.database-actions{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;color:#8290a6;font-size:10px}.database-table-wrap{overflow:auto}.database-workspace table{width:100%;min-width:530px;border-collapse:collapse}.database-workspace th,.database-workspace td{padding:8px;border:1px solid #edf0f5;text-align:left;font-size:10px}.database-workspace th{background:#f7f8fc;color:#77849a}.database-workspace td input{width:100%;min-width:70px;padding:7px;border:1px solid #e7ebf2;border-radius:6px;color:#33415d;font-size:10px}@media(max-width:700px){.writer-workspace textarea{min-height:400px;padding:17px;font-size:13px}.slides-workspace{grid-template-columns:1fr;padding:9px}.slides-workspace aside{flex-direction:row;overflow:auto}.slides-workspace aside button{min-width:95px}.slides-workspace section{min-height:270px;padding:13px}.editor-actions{flex-wrap:wrap;justify-content:flex-end}}.module-placeholder{min-height:260px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;padding:30px}.module-placeholder h3{font-size:15px;margin:15px 0 6px;color:#283753}.module-placeholder p{max-width:390px;font-size:10px;line-height:1.7;color:#8b97aa}.module-placeholder button{margin-top:8px;padding:9px 13px;border-radius:8px;background:#eef1ff;color:#5065d7;font-size:10px;font-weight:800}.office-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:21px 2px;color:#a0aabc;font-size:8px}.office-footer span{display:flex;align-items:center;gap:5px}.office-footer span:nth-child(2){color:#7f91a9}.side-scrim{display:none}
      @media(max-width:1050px){.office-content{padding:29px 24px}.office-topbar{padding:0 23px}.apps-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.app-more{opacity:1}}
      @media(max-width:700px){.office-sidebar{position:fixed;left:-270px;top:0;bottom:0;min-height:100dvh;transition:left .22s;box-shadow:12px 0 35px #17244318}.office-sidebar.open{left:0}.side-scrim{display:block;position:fixed;inset:0;background:#14213b66;z-index:25}.close-side{display:grid;margin-left:auto;color:#8490a5}.office-topbar{height:60px;padding:0 12px;gap:9px}.mobile-menu{display:grid;place-items:center;width:32px;height:32px;color:#65728a}.crumb{display:none}.office-search{width:auto;flex:1;margin-left:0;height:36px}.office-search kbd{display:none}.top-icon{display:none}.user-chip{padding:0 6px}.user-chip b,.user-chip>svg{display:none}.office-content{padding:24px 13px 18px}.welcome-row{align-items:flex-start;margin-bottom:26px}.welcome-row h1{font-size:25px;line-height:1.18;max-width:300px}.welcome-row p{font-size:10px;line-height:1.6;max-width:280px}.new-file{height:36px;padding:0 10px;font-size:9px}.section-heading h2{font-size:13px}.section-heading p{font-size:9px}.apps-grid{gap:8px}.app-tile{min-height:76px;padding:10px;gap:8px;border-radius:11px}.app-icon{width:35px;height:35px;border-radius:10px}.app-icon svg{width:19px;height:19px}.app-copy b{font-size:10px}.app-copy small{font-size:8px;white-space:normal}.app-tile em{display:none}.app-more{display:none}.recent-status{display:none}.recent-card{gap:9px;padding:9px}.recent-info b{font-size:10px}.recent-info small{font-size:8px}.open-recent{padding:7px}.editor-heading{align-items:flex-start;padding:12px}.editor-actions{gap:5px}.editor-actions button{padding:0 7px;font-size:8px}.editor-actions button svg{width:13px}.editor-title h2{max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sheet-table{min-width:620px}.sheet-footer{gap:10px;font-size:7px}.office-footer{flex-wrap:wrap;justify-content:center;gap:9px;padding-bottom:10px}.office-footer span:first-child{width:100%;justify-content:center}}
    `}</style>
  </main>;
}
