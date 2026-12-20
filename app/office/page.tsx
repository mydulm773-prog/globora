"use client";

import { useMemo, useRef, useState } from "react";

type Grid = Record<string, string>;
const columns = "ABCDEFGH".split("");
const rows = Array.from({ length: 20 }, (_, i) => i + 1);
const keyOf = (r: number, c: string) => `${c}${r}`;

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
  const [grid, setGrid] = useState<Grid>({ A1: "Item", B1: "Quantity", C1: "Unit price", D1: "Total", A2: "Example", B2: "2", C2: "150", D2: "=B2*C2" });
  const [selected, setSelected] = useState("A1");
  const [formula, setFormula] = useState("Item");
  const [name, setName] = useState("Untitled workbook");
  const inputRef = useRef<HTMLInputElement>(null);

  const valueAt = (address: string, depth = 0): string => {
    const raw = grid[address] ?? "";
    if (!raw.startsWith("=") || depth > 5) return raw;
    const expression = raw.slice(1).trim().toUpperCase();
    const range = expression.match(/^(SUM|AVERAGE|COUNT)\(([A-H]\d+):([A-H]\d+)\)$/);
    if (range) {
      const [, fn, start, end] = range;
      const startCol = start[0].charCodeAt(0), endCol = end[0].charCodeAt(0);
      const startRow = Number(start.slice(1)), endRow = Number(end.slice(1));
      const nums: number[] = [];
      for (let r = Math.min(startRow, endRow); r <= Math.max(startRow, endRow); r++)
        for (let c = Math.min(startCol, endCol); c <= Math.max(startCol, endCol); c++) {
          const n = Number(valueAt(String.fromCharCode(c) + r, depth + 1));
          if (Number.isFinite(n) && (grid[String.fromCharCode(c) + r] ?? "").trim() !== "") nums.push(n);
        }
      if (fn === "COUNT") return String(nums.length);
      if (!nums.length) return "0";
      return String(fn === "SUM" ? nums.reduce((a, b) => a + b, 0) : nums.reduce((a, b) => a + b, 0) / nums.length);
    }
    const arithmetic = expression.match(/^([A-H]\d+)\s*([+*\-/])\s*([A-H]\d+)$/);
    if (arithmetic) {
      const a = Number(valueAt(arithmetic[1], depth + 1)), b = Number(valueAt(arithmetic[3], depth + 1));
      if (!Number.isFinite(a) || !Number.isFinite(b)) return "#VALUE!";
      if (arithmetic[2] === "+") return String(a + b);
      if (arithmetic[2] === "-") return String(a - b);
      if (arithmetic[2] === "*") return String(a * b);
      return b === 0 ? "#DIV/0!" : String(a / b);
    }
    return "#FORMULA!";
  };

  const displayed = useMemo(() => valueAt(selected), [grid, selected]);
  const updateCell = (address: string, value: string) => setGrid(old => ({ ...old, [address]: value }));
  const saveCsv = () => {
    const data = rows.map(r => columns.map(c => csvCell(grid[keyOf(r, c)] ?? "")).join(",")).join("\r\n");
    const blob = new Blob([data], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${name.replace(/[^\w-]+/g, "-") || "workbook"}.csv`; a.click();
    URL.revokeObjectURL(url);
  };
  const importCsv = async (file?: File) => {
    if (!file) return;
    const parsed = parseCsv(await file.text());
    const next: Grid = {};
    parsed.forEach((line, r) => line.forEach((value, c) => { if (r < 200 && c < 26) next[`${String.fromCharCode(65 + c)}${r + 1}`] = value; }));
    setGrid(next); setName(file.name.replace(/\.csv$/i, "")); setSelected("A1"); setFormula(next.A1 ?? "");
  };

  return <main style={{ minHeight: "100vh", background: "#f5f7fb", color: "#172033", padding: 18, fontFamily: "Arial,sans-serif" }}>
    <header style={{ maxWidth: 1200, margin: "0 auto 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
      <div><div style={{ color: "#3157c8", fontWeight: 800, letterSpacing: 1 }}>GLOBORA OFFICE</div><h1 style={{ fontSize: 25, margin: "5px 0" }}>Sheets</h1><p style={{ color: "#64748b", margin: 0, fontSize: 13 }}>Spreadsheet & data entry workspace</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => { setGrid({}); setName("Untitled workbook"); setSelected("A1"); setFormula(""); }} style={button}>New sheet</button>
        <button onClick={() => inputRef.current?.click()} style={button}>Import CSV</button>
        <button onClick={saveCsv} style={{ ...button, background: "#3157c8", color: "white" }}>Export CSV</button>
        <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={e => importCsv(e.target.files?.[0])}/>
      </div>
    </header>
    <section style={{ maxWidth: 1200, margin: "auto", background: "white", border: "1px solid #dce2ec", borderRadius: 14, overflow: "hidden", boxShadow: "0 8px 30px #1e293b0b" }}>
      <div style={{ padding: "14px 16px", borderBottom: "1px solid #e7ebf2" }}><input aria-label="Workbook name" value={name} onChange={e => setName(e.target.value)} style={{ border: 0, outline: 0, fontSize: 17, fontWeight: 700, width: "min(100%,360px)" }}/></div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 10, background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
        <strong style={{ minWidth: 42, textAlign: "center" }}>{selected}</strong><span style={{ color: "#94a3b8" }}>fx</span>
        <input aria-label="Cell value or formula" value={formula} onChange={e => { setFormula(e.target.value); updateCell(selected, e.target.value); }} style={{ flex: 1, minWidth: 0, padding: "9px 11px", border: "1px solid #d8deea", borderRadius: 7 }}/>
      </div>
      <div style={{ overflow: "auto", maxHeight: "65vh" }}>
        <table style={{ borderCollapse: "collapse", minWidth: 760, width: "100%", tableLayout: "fixed" }}>
          <thead><tr><th style={{ ...cellStyle, width: 48, background: "#eef2f8" }}></th>{columns.map(c => <th key={c} style={{ ...cellStyle, background: "#eef2f8", fontWeight: 700 }}>{c}</th>)}</tr></thead>
          <tbody>{rows.map(r => <tr key={r}><th style={{ ...cellStyle, background: "#f8fafc", width: 48 }}>{r}</th>{columns.map(c => { const address = keyOf(r,c); return <td key={address} style={{ ...cellStyle, padding: 0, background: selected === address ? "#eff6ff" : "white", outline: selected === address ? "2px solid #3157c8" : "none", outlineOffset: -2 }}><button onClick={() => { setSelected(address); setFormula(grid[address] ?? ""); }} title={grid[address] ?? ""} style={{ border: 0, background: "transparent", textAlign: "left", width: "100%", height: 34, padding: "0 7px", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", color: "#263247" }}>{valueAt(address)}</button></td>; })}</tr>)}</tbody>
        </table>
      </div>
      <footer style={{ padding: "10px 14px", color: "#64748b", fontSize: 12, borderTop: "1px solid #e7ebf2" }}>Sheet 1 · {Object.values(grid).filter(Boolean).length} filled cells · CSV import/export · Basic formulas: =A1+B1, =A1*B1, =SUM(A1:A5), =AVERAGE(A1:A5), =COUNT(A1:A5)</footer>
    </section>
    <p style={{ maxWidth: 1200, margin: "12px auto", color: "#64748b", fontSize: 12 }}>Foundation preview: XLSX compatibility, multi-user collaboration, cloud sync, and advanced spreadsheet functions are planned for later milestones.</p>
  </main>;
}

const button: React.CSSProperties = { padding: "9px 13px", border: "1px solid #d5dce8", borderRadius: 8, background: "white", color: "#263247", fontWeight: 600, cursor: "pointer" };
const cellStyle: React.CSSProperties = { border: "1px solid #e1e6ef", height: 34, textAlign: "left", padding: "0 7px", fontSize: 13, color: "#475569" };
