"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/office-supabase";

type Account = { id: string; account_code: string; account_name: string; account_type: string; currency: string; is_active: boolean };
type Entry = { id: string; entry_date: string; description: string; reference: string | null; status: string };
type Line = { id: string; entry_id: string; account_id: string; currency: string; debit: number; credit: number };
const money = (n: number, currency: string) => new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:2}).format(n);

export default function OfficeJournal() {
  const [accounts,setAccounts] = useState<Account[]>([]);
  const [entries,setEntries] = useState<Entry[]>([]);
  const [lines,setLines] = useState<Line[]>([]);
  const [code,setCode] = useState("");
  const [accountName,setAccountName] = useState("");
  const [accountType,setAccountType] = useState("asset");
  const [currency,setCurrency] = useState("BDT");
  const [date,setDate] = useState(new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10));
  const [description,setDescription] = useState("");
  const [reference,setReference] = useState("");
  const [debitAccount,setDebitAccount] = useState("");
  const [creditAccount,setCreditAccount] = useState("");
  const [amount,setAmount] = useState("0.00");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("Loading double-entry ledger…");

  const refresh = useCallback(async () => {
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError||!user){setAccounts([]);setEntries([]);setLines([]);setMessage("Sign in to use the journal.");return;}
    const [a,e]=await Promise.all([
      supabase.from("globora_office_accounts").select("id,account_code,account_name,account_type,currency,is_active").eq("user_id",user.id).order("account_code"),
      supabase.from("globora_office_journal_entries").select("id,entry_date,description,reference,status").eq("user_id",user.id).order("entry_date",{ascending:false}).limit(100)
    ]);
    if(a.error){setMessage("Account list unavailable: "+a.error.message);return;}
    if(e.error){setMessage("Journal unavailable: "+e.error.message);return;}
    const aa=(a.data??[]) as Account[]; const ee=(e.data??[]) as Entry[];
    setAccounts(aa);setEntries(ee);
    if(ee.length){
      const {data:l,error}=await supabase.from("globora_office_journal_lines").select("id,entry_id,account_id,currency,debit,credit").eq("user_id",user.id).in("entry_id",ee.map(x=>x.id));
      if(error){setMessage("Journal lines unavailable: "+error.message);return;}
      setLines((l??[]) as Line[]);
    } else setLines([]);
    setMessage(aa.length+" accounts · "+ee.length+" journal entries loaded.");
  },[]);
  useEffect(()=>{void refresh();},[refresh]);

  const activeAccounts=useMemo(()=>accounts.filter(a=>a.is_active),[accounts]);
  const addAccount=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(busy)return;
    if(!code.trim()||!accountName.trim()){setMessage("Enter account code and name.");return;}
    setBusy(true);
    try{
      const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Sign in first.");
      const {error}=await supabase.from("globora_office_accounts").insert({user_id:user.id,account_code:code.trim(),account_name:accountName.trim(),account_type:accountType,currency});
      if(error)throw error;
      setCode("");setAccountName("");await refresh();setMessage("Chart of accounts updated.");
    }catch(err){setMessage(err instanceof Error?err.message:"Could not add account.");}
    finally{setBusy(false);}
  };
  const postEntry=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(busy)return;
    const debit=activeAccounts.find(a=>a.id===debitAccount),credit=activeAccounts.find(a=>a.id===creditAccount),value=Number(amount);
    if(!description.trim()||!debit||!credit||debit.id===credit.id||debit.currency!==credit.currency||!Number.isFinite(value)||value<=0||Math.round(value*100)!==value*100){
      setMessage("Choose two different accounts in the same currency and enter a valid amount.");return;
    }
    setBusy(true);
    try{
      const {data,error}=await supabase.rpc("globora_office_post_journal_entry",{
        p_entry_date:date,p_description:description.trim(),p_reference:reference.trim()||null,
        p_lines:[
          {account_id:debit.id,currency:debit.currency,debit:value,credit:0},
          {account_id:credit.id,currency:credit.currency,debit:0,credit:value}
        ]
      });
      if(error)throw error;
      setDescription("");setReference("");setAmount("0.00");await refresh();setMessage("Balanced journal entry posted: "+String(data));
    }catch(err){setMessage(err instanceof Error?err.message:"Journal posting failed.");}
    finally{setBusy(false);}
  };
  const accountLabel=(id:string)=>{const a=accounts.find(x=>x.id===id);return a?a.account_code+" · "+a.account_name:"Unknown account";};
  return <section className="office-journal">
    <h3>Double-entry Journal</h3>
    <p>Every posted entry records equal debits and credits in the same currency. Posted entries are immutable in this interface.</p>
    <h4>Chart of Accounts</h4>
    <form onSubmit={addAccount} className="journal-form">
      <input required maxLength={24} value={code} onChange={e=>setCode(e.target.value)} placeholder="Account code"/>
      <input required maxLength={100} value={accountName} onChange={e=>setAccountName(e.target.value)} placeholder="Account name"/>
      <select value={accountType} onChange={e=>setAccountType(e.target.value)}><option value="asset">Asset</option><option value="liability">Liability</option><option value="equity">Equity</option><option value="revenue">Revenue</option><option value="expense">Expense</option></select>
      <select value={currency} onChange={e=>setCurrency(e.target.value)}><option>BDT</option><option>USD</option><option>EUR</option><option>GBP</option></select>
      <button disabled={busy}>Add account</button>
    </form>
    <div className="account-list">{accounts.map(a=><span key={a.id}>{a.account_code} · {a.account_name} · {a.account_type} · {a.currency}{!a.is_active?" · Inactive":""}</span>)}</div>
    <h4>Post a journal entry</h4>
    <form onSubmit={postEntry} className="journal-form">
      <input type="date" required value={date} onChange={e=>setDate(e.target.value)}/>
      <input required maxLength={240} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Description"/>
      <input maxLength={100} value={reference} onChange={e=>setReference(e.target.value)} placeholder="Reference (optional)"/>
      <select required value={debitAccount} onChange={e=>setDebitAccount(e.target.value)}><option value="">Debit account</option>{activeAccounts.map(a=><option key={a.id} value={a.id}>{a.account_code} · {a.account_name} ({a.currency})</option>)}</select>
      <select required value={creditAccount} onChange={e=>setCreditAccount(e.target.value)}><option value="">Credit account</option>{activeAccounts.map(a=><option key={a.id} value={a.id}>{a.account_code} · {a.account_name} ({a.currency})</option>)}</select>
      <input type="number" min="0.01" step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)} aria-label="Amount"/>
      <button disabled={busy||activeAccounts.length<2}>{busy?"Saving…":"Post balanced entry"}</button>
    </form>
    <h4>Posted Journal</h4>
    <div className="journal-table"><table><thead><tr><th>Date / Description</th><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>
      {entries.map(entry=>{const entryLines=lines.filter(l=>l.entry_id===entry.id);return entryLines.map((line,i)=><tr key={line.id}><td>{i===0?<>{entry.entry_date}<br/>{entry.description}</>:null}</td><td>{accountLabel(line.account_id)}</td><td>{Number(line.debit)>0?money(Number(line.debit),line.currency):"—"}</td><td>{Number(line.credit)>0?money(Number(line.credit),line.currency):"—"}</td></tr>);})}
      {!lines.length&&<tr><td colSpan={4}>No posted journal entries yet.</td></tr>}
    </tbody></table></div>
    <p role="status" aria-live="polite">{message}</p>
  </section>;
}
