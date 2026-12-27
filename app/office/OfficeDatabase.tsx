"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/office-supabase";
import { parseCsv, stringifyCsv } from "./csv-utils.mjs";

type Column = { name: string; type: "text" | "number" | "date" | "boolean" };
type DbTable = { id: string; table_name: string; schema_json: { columns: Column[] } };
type DbRow = { id: string; row_data: Record<string, unknown> };
const safeColumns = (value: unknown): Column[] => {
  if (!value || typeof value !== "object" || !Array.isArray((value as { columns?: unknown }).columns)) return [];
  return ((value as { columns: unknown[] }).columns).filter((c): c is Column => !!c && typeof c === "object" && typeof (c as Column).name === "string" && ["text", "number", "date", "boolean"].includes((c as Column).type));
};

export default function OfficeDatabase() {
  const [tables, setTables] = useState<DbTable[]>([]);
  const [active, setActive] = useState<DbTable | null>(null);
  const [rows, setRows] = useState<DbRow[]>([]);
  const [newName, setNewName] = useState("");
  const [columnName, setColumnName] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Loading database…");

  const refreshTables = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setTables([]); setActive(null); setMessage("Sign in to use your private database."); return; }
    const { data, error } = await supabase.from("globora_office_database_tables").select("id,table_name,schema_json").eq("user_id", user.id).order("created_at");
    if (error) { setMessage("Database tables unavailable: " + error.message); return; }
    const items = (data ?? []) as DbTable[];
    setTables(items);
    setActive(current => items.find(item => item.id === current?.id) ?? items[0] ?? null);
    setMessage(items.length + " database tables");
  }, []);

  const refreshRows = useCallback(async (table: DbTable) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setRows([]); return; }
    const { data, error } = await supabase.from("globora_office_database_rows").select("id,row_data").eq("user_id", user.id).eq("table_id", table.id).order("created_at", { ascending: false }).limit(1000);
    if (error) { setMessage("Rows could not load: " + error.message); return; }
    setRows((data ?? []) as DbRow[]);
  }, []);

  useEffect(() => { void refreshTables(); }, [refreshTables]);
  useEffect(() => { if (active) void refreshRows(active); else setRows([]); }, [active, refreshRows]);

  const createTable = async () => {
    const tableName = newName.trim();
    if (!tableName || busy) return;
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in first.");
      const { error } = await supabase.from("globora_office_database_tables").insert({
        user_id: user.id, table_name: tableName,
        schema_json: { columns: [{ name: "Name", type: "text" }, { name: "Value", type: "text" }] }
      });
      if (error) throw error;
      setNewName("");
      await refreshTables();
      setMessage("Table created.");
    } catch (error) { setMessage("Create failed: " + (error instanceof Error ? error.message : "Unknown error.")); }
    finally { setBusy(false); }
  };

  const addColumn = async () => {
    if (!active || !columnName.trim() || busy) return;
    const columns = safeColumns(active.schema_json);
    const label = columnName.trim();
    if (columns.some(column => column.name.toLowerCase() === label.toLowerCase())) { setMessage("Column already exists."); return; }
    setBusy(true);
    try {
      const next = [...columns, { name: label, type: "text" as const }];
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in first.");
      const { error } = await supabase.from("globora_office_database_tables").update({ schema_json: { columns: next }, updated_at: new Date().toISOString() }).eq("id", active.id).eq("user_id", user.id);
      if (error) throw error;
      setColumnName("");
      setActive({ ...active, schema_json: { columns: next } });
      await refreshTables();
      setMessage("Column added.");
    } catch (error) { setMessage("Column could not be added: " + (error instanceof Error ? error.message : "Unknown error.")); }
    finally { setBusy(false); }
  };

  const addRow = async () => {
    if (!active || busy) return;
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in first.");
      const row_data = Object.fromEntries(safeColumns(active.schema_json).map(column => [column.name, column.type === "boolean" ? false : ""]));
      const { error } = await supabase.from("globora_office_database_rows").insert({ user_id: user.id, table_id: active.id, row_data });
      if (error) throw error;
      await refreshRows(active);
      setMessage("Row added.");
    } catch (error) { setMessage("Row could not be added: " + (error instanceof Error ? error.message : "Unknown error.")); }
    finally { setBusy(false); }
  };

  const editRow = (id: string, column: string, value: unknown) => {
    setRows(items => items.map(row => row.id === id ? { ...row, row_data: { ...row.row_data, [column]: value } } : row));
  };
  const saveRow = async (id: string) => {
    const current = rows.find(row => row.id === id);
    if (!current) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setMessage("Sign in first."); return; }
    const { error } = await supabase.from("globora_office_database_rows").update({ row_data: current.row_data, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
    if (error) setMessage("Save failed: " + error.message);
    else setMessage("Changes saved.");
  };
  const updateBoolean = async (id: string, column: string, value: boolean) => {
    const current = rows.find(row => row.id === id);
    if (!current) return;
    const next = { ...current.row_data, [column]: value };
    setRows(items => items.map(row => row.id === id ? { ...row, row_data: next } : row));
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setMessage("Sign in first."); return; }
    const { error } = await supabase.from("globora_office_database_rows").update({ row_data: next, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
    if (error) setMessage("Save failed: " + error.message);
  };

  const deleteRow = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in first.");
      const { error } = await supabase.from("globora_office_database_rows").delete().eq("id", id).eq("user_id", user.id);
      if (error) throw error;
      setRows(items => items.filter(row => row.id !== id));
      setMessage("Row deleted.");
    } catch (error) { setMessage("Delete failed: " + (error instanceof Error ? error.message : "Unknown error.")); }
    finally { setBusy(false); }
  };

  const shown = rows.filter(row => JSON.stringify(row.row_data).toLowerCase().includes(filter.toLowerCase()));
  const exportCsv = () => {
    if (!active) return;
    const columns = safeColumns(active.schema_json);
    const csv = stringifyCsv([columns.map(column => column.name), ...shown.map(row => columns.map(column => row.row_data[column.name]))]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = active.table_name + ".csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importCsv = async (file?: File) => {
    if (!file || !active || busy) return;
    const target = active;
    setBusy(true);
    try {
      const parsed = parseCsv(await file.text());
      if (parsed.length < 2) throw new Error("CSV must contain a header and at least one data row.");
      const headers = parsed[0].map(header => header.trim());
      if (headers.some(header => !header)) throw new Error("CSV contains an empty column name.");
      if (new Set(headers.map(header => header.toLowerCase())).size !== headers.length) throw new Error("CSV contains duplicate column names.");
      const columns = safeColumns(target.schema_json);
      const allowed = new Set(columns.map(column => column.name.toLowerCase()));
      const unknown = headers.filter(header => !allowed.has(header.toLowerCase()));
      if (unknown.length) throw new Error("Add these columns to the table first: " + unknown.join(", "));
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in first.");
      const records = parsed.slice(1).filter(values => values.some(value => value !== "")).map(values => ({
        user_id: user.id,
        table_id: target.id,
        row_data: Object.fromEntries(headers.map((header, index) => [columns.find(column => column.name.toLowerCase() === header.toLowerCase())!.name, values[index] ?? ""]))
      }));
      for (let offset = 0; offset < records.length; offset += 100) {
        const { error } = await supabase.from("globora_office_database_rows").insert(records.slice(offset, offset + 100));
        if (error) throw error;
      }
      await refreshRows(target);
      setMessage(records.length + " CSV rows imported.");
    } catch (error) { setMessage("CSV import failed: " + (error instanceof Error ? error.message : "Unknown error.")); }
    finally { setBusy(false); }
  };

  return <div className="office-db">
    <div className="db-create"><input value={newName} onChange={event => setNewName(event.target.value)} placeholder="New table name"/><button disabled={busy || !newName.trim()} onClick={() => void createTable()}>Create table</button></div>
    <div className="db-tabs">{tables.map(table => <button key={table.id} className={active?.id === table.id ? "active" : ""} onClick={() => setActive(table)}>{table.table_name}</button>)}</div>
    {active ? <>
      <div className="db-toolbar"><b>{active.table_name} · {rows.length} rows</b><input value={filter} onChange={event => setFilter(event.target.value)} placeholder="Filter records"/><button disabled={busy} onClick={() => void addRow()}>+ Add row</button><label>Import CSV<input type="file" accept=".csv,text/csv" disabled={busy} onChange={event => { void importCsv(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label><button disabled={busy} onClick={exportCsv}>Export CSV</button></div>
      <div className="db-columns"><input value={columnName} onChange={event => setColumnName(event.target.value)} placeholder="New column name"/><button disabled={busy || !columnName.trim()} onClick={() => void addColumn()}>Add column</button></div>
      <div className="db-table-scroll"><table><thead><tr>{safeColumns(active.schema_json).map(column => <th key={column.name}>{column.name}</th>)}<th>Action</th></tr></thead><tbody>
        {shown.map(row => <tr key={row.id}>{safeColumns(active.schema_json).map(column => <td key={column.name}>{column.type === "boolean"
          ? <input type="checkbox" checked={Boolean(row.row_data[column.name])} onChange={event => void updateBoolean(row.id, column.name, event.target.checked)}/>
          : <input type={column.type === "number" ? "number" : column.type === "date" ? "date" : "text"} value={String(row.row_data[column.name] ?? "")} onChange={event => editRow(row.id, column.name, event.target.value)} onBlur={() => void saveRow(row.id)}/>}</td>)}<td><button disabled={busy} onClick={() => void deleteRow(row.id)}>Delete</button></td></tr>)}
      </tbody></table></div>
    </> : <p>Create your first table to get started.</p>}
    <p role="status" aria-live="polite">{message}</p>
    <style jsx>{`.office-db{padding:13px}.office-db button,.office-db label{padding:8px 10px;border:1px solid #e3e8f1;border-radius:7px;background:white;color:#5064b8;font-size:10px;cursor:pointer}.office-db button:disabled{opacity:.55;cursor:not-allowed}.office-db input:not([type=checkbox]){padding:8px;border:1px solid #e3e8f1;border-radius:7px;min-width:0;font-size:11px}.db-create,.db-toolbar,.db-columns,.db-tabs{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.db-tabs button.active{background:#eef1ff}.db-toolbar b{font-size:11px;margin-right:auto}.db-toolbar input{max-width:160px}.db-toolbar label input{display:none}.db-table-scroll{overflow:auto}.office-db table{border-collapse:collapse;width:100%;min-width:500px}.office-db th,.office-db td{padding:7px;border:1px solid #e9edf4;text-align:left;font-size:10px}.office-db th{background:#f7f8fc}.office-db td input:not([type=checkbox]){width:100%}.office-db>p{font-size:11px;color:#74819a}`}</style>
  </div>;
}
