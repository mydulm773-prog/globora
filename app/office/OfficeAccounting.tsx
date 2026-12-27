"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/office-supabase";

type Entry = {
  id: string; transaction_date: string; description: string; account_name: string;
  transaction_type: "income" | "expense" | "transfer"; amount: number; currency: string;
  reference: string | null;
};
type Draft = Omit<Entry, "id" | "reference">;
const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const money = (value: number, currency: string) => new Intl.NumberFormat(undefined, {
  style: "currency", currency, maximumFractionDigits: 2
}).format(value);

export default function OfficeAccounting() {
  const [items, setItems] = useState<Entry[]>([]);
  const [draft, setDraft] = useState<Draft>({
    transaction_date: today(), description: "", account_name: "General",
    transaction_type: "expense", amount: 0, currency: "BDT"
  });
  const [amountText, setAmountText] = useState("0.00");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | Draft["transaction_type"]>("all");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("Loading ledger…");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setItems([]); setMessage("Sign in to use cloud accounting."); return; }
    const { data, error } = await supabase.from("globora_office_accounting_transactions")
      .select("id,transaction_date,description,account_name,transaction_type,amount,currency,reference")
      .eq("user_id", user.id).order("transaction_date", { ascending: false }).order("created_at", { ascending: false }).limit(5000);
    if (error) { setMessage("Accounting database unavailable. Apply the Office structured-data migration: " + error.message); return; }
    setItems((data ?? []) as Entry[]);
    setMessage((data ?? []).length + " ledger entries loaded.");
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const totals = useMemo(() => {
    const currencies = [...new Set(items.map(item => item.currency.trim()))];
    return currencies.map(currency => {
      const rows = items.filter(item => item.currency.trim() === currency);
      const income = rows.filter(item => item.transaction_type === "income").reduce((sum, item) => sum + Number(item.amount), 0);
      const expense = rows.filter(item => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount), 0);
      const transfer = rows.filter(item => item.transaction_type === "transfer").reduce((sum, item) => sum + Number(item.amount), 0);
      return { currency, income, expense, transfer, balance: income - expense };
    });
  }, [items]);

  const visible = useMemo(() => items.filter(item =>
    (filter === "all" || item.transaction_type === filter) &&
    (item.description + " " + item.account_name + " " + (item.reference ?? "")).toLowerCase().includes(search.toLowerCase())
  ), [items, filter, search]);

  const reset = () => {
    setDraft({ transaction_date: today(), description: "", account_name: "General", transaction_type: "expense", amount: 0, currency: "BDT" });
    setAmountText("0.00");
    setEditingId(null);
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const amount = Number(amountText);
    if (!draft.description.trim() || !draft.account_name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(draft.transaction_date) ||
        !Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
      setMessage("Enter a description, account, valid date and positive amount (up to 2 decimal places).");
      return;
    }
    setBusy(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Sign in first.");
      const payload = { ...draft, description: draft.description.trim(), account_name: draft.account_name.trim(), amount };
      if (editingId) {
        const { error } = await supabase.from("globora_office_accounting_transactions")
          .update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editingId).eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("globora_office_accounting_transactions").insert({ ...payload, user_id: user.id });
        if (error) throw error;
      }
      reset();
      await refresh();
      setMessage(editingId ? "Transaction updated." : "Transaction saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save transaction.");
    } finally { setBusy(false); }
  };

  const edit = (entry: Entry) => {
    setEditingId(entry.id);
    setDraft({
      transaction_date: entry.transaction_date, description: entry.description, account_name: entry.account_name,
      transaction_type: entry.transaction_type, amount: Number(entry.amount), currency: entry.currency.trim()
    });
    setAmountText(String(entry.amount));
    setMessage("Editing transaction. Save changes or cancel.");
  };

  const remove = async (id: string) => {
    if (busy || !window.confirm("Delete this ledger transaction?")) return;
    setBusy(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Sign in first.");
      const { error } = await supabase.from("globora_office_accounting_transactions").delete().eq("id", id).eq("user_id", user.id);
      if (error) throw error;
      if (editingId === id) reset();
      await refresh();
      setMessage("Transaction deleted.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Delete failed."); }
    finally { setBusy(false); }
  };

  const exportCsv = () => {
    const quote = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    const rows = [["Date", "Description", "Account", "Type", "Amount", "Currency", "Reference"],
      ...visible.map(item => [item.transaction_date, item.description, item.account_name, item.transaction_type, item.amount, item.currency, item.reference])];
    const csv = "\uFEFF" + rows.map(row => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "GLOBORA-ledger.csv"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="office-accounting">
    <div className="ledger-summary">{totals.length ? totals.map(total => <section key={total.currency}>
      <b>{total.currency}</b><small>Income</small><strong>{money(total.income, total.currency)}</strong>
      <small>Expenses</small><strong>{money(total.expense, total.currency)}</strong>
      <small>Net balance</small><strong>{money(total.balance, total.currency)}</strong>
      <small>Transfers (excluded from net)</small><strong>{money(total.transfer, total.currency)}</strong>
    </section>) : <p>No transactions yet.</p>}</div>
    <form onSubmit={save}>
      <input aria-label="Transaction date" type="date" required value={draft.transaction_date} onChange={e => setDraft(v => ({ ...v, transaction_date: e.target.value }))}/>
      <input aria-label="Description" required maxLength={240} value={draft.description} onChange={e => setDraft(v => ({ ...v, description: e.target.value }))} placeholder="Description"/>
      <input aria-label="Account" required maxLength={100} value={draft.account_name} onChange={e => setDraft(v => ({ ...v, account_name: e.target.value }))} placeholder="Account"/>
      <select aria-label="Transaction type" value={draft.transaction_type} onChange={e => setDraft(v => ({ ...v, transaction_type: e.target.value as Draft["transaction_type"] }))}><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></select>
      <input aria-label="Amount" type="number" min="0.01" step="0.01" required value={amountText} onChange={e => setAmountText(e.target.value)}/>
      <select aria-label="Currency" value={draft.currency} onChange={e => setDraft(v => ({ ...v, currency: e.target.value }))}><option>BDT</option><option>USD</option><option>EUR</option><option>GBP</option></select>
      <button disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Add transaction"}</button>
      {editingId && <button type="button" disabled={busy} onClick={reset}>Cancel edit</button>}
    </form>
    <div className="ledger-head"><b>Transaction ledger</b><button type="button" onClick={exportCsv}>Export filtered CSV</button></div>
    <div className="ledger-filters"><input aria-label="Search transactions" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search description, account or reference"/><select aria-label="Filter transaction type" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></select></div>
    <div className="ledger-table"><table><thead><tr><th>Date</th><th>Description</th><th>Account</th><th>Type</th><th>Amount</th><th>Actions</th></tr></thead><tbody>
      {visible.map(item => <tr key={item.id}><td>{item.transaction_date}</td><td>{item.description}</td><td>{item.account_name}</td><td>{item.transaction_type}</td><td>{money(Number(item.amount), item.currency.trim())}</td><td><button type="button" disabled={busy} onClick={() => edit(item)}>Edit</button> <button type="button" disabled={busy} onClick={() => void remove(item.id)}>Delete</button></td></tr>)}
      {!visible.length && <tr><td colSpan={6}>No matching transactions.</td></tr>}
    </tbody></table></div>
    <p role="status" aria-live="polite">{message}</p>
    <style jsx>{`.office-accounting{padding:14px}.ledger-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}.ledger-summary section{padding:11px;background:#f5f7fc;border-radius:9px;display:grid;gap:5px}.ledger-summary small{font-size:10px;color:#8190a7}.ledger-summary strong{font-size:13px;color:#293958}.office-accounting form,.ledger-filters{display:flex;flex-wrap:wrap;gap:7px;margin:13px 0}.office-accounting input,.office-accounting select{min-width:90px;flex:1;padding:8px;border:1px solid #e1e6ef;border-radius:7px;font-size:11px}.office-accounting button{padding:8px 11px;border:1px solid #e1e6ef;border-radius:7px;background:#fff;color:#4f62b6;font-size:10px}.office-accounting form button:first-of-type{background:#4e62d2;color:white}.ledger-head{display:flex;justify-content:space-between;align-items:center;margin:12px 0;font-size:11px}.ledger-table{overflow:auto}.ledger-table table{border-collapse:collapse;width:100%;min-width:760px}.ledger-table th,.ledger-table td{padding:8px;border:1px solid #edf0f5;text-align:left;font-size:10px}.ledger-table th{background:#f7f8fc}.office-accounting>p{font-size:11px;color:#77849a}`}</style>
  </div>;
}
