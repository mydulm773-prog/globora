"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../../../lib/supabase";

type PayRequest = {id:string;payee_id:string;amount_minor:number;currency:string;purpose:string;status:string;created_at:string};
type PayRecord = {id:string;payee_id:string;amount_minor:number;currency:string;purpose:string;status:string;external_reference:string|null;created_at:string};
type Allocation = {id:string;creator_id:string;amount_minor:number;currency:string;status:string;ledger_entry_id:string|null;created_at:string};
const money=(n:number,c:string)=>new Intl.NumberFormat("en-BD",{style:"currency",currency:c||"BDT"}).format((n||0)/100);
export default function IndividualPaymentsAdmin(){
 const [uid,setUid]=useState(""); const [isAdmin,setIsAdmin]=useState(false); const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [notice,setNotice]=useState("");
 const [payee,setPayee]=useState(""); const [amount,setAmount]=useState(""); const [purpose,setPurpose]=useState(""); const [bulk,setBulk]=useState("");
 const [requests,setRequests]=useState<PayRequest[]>([]); const [records,setRecords]=useState<PayRecord[]>([]); const [allocations,setAllocations]=useState<Allocation[]>([]);
 const [creatorId,setCreatorId]=useState(""); const [ledgerId,setLedgerId]=useState(""); const [allocAmount,setAllocAmount]=useState("");
 const load=useCallback(async()=>{
  const {data,error}=await supabase.auth.getUser(); const user=data.user; setUid(user?.id||"");
  const admin=user?.app_metadata?.role==="admin"; setIsAdmin(Boolean(admin));
  if(!user||!admin){setLoading(false);return;}
  const [a,b,c]=await Promise.all([
   supabase.schema("globorabook").from("individual_payment_requests").select("*").order("created_at",{ascending:false}).limit(200),
   supabase.schema("globorabook").from("individual_payment_records").select("*").order("created_at",{ascending:false}).limit(200),
   supabase.schema("globorabook").from("creator_payout_allocations").select("*").order("created_at",{ascending:false}).limit(200)
  ]);
  const err=[a.error,b.error,c.error].find(Boolean); if(err)setNotice(err.message);
  setRequests(a.data||[]);setRecords(b.data||[]);setAllocations(c.data||[]);setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 async function addPayment(e:FormEvent){e.preventDefault();if(!uid)return;setBusy(true);
  const cents=Math.round(Number(amount)*100);
  const {error}=await supabase.schema("globorabook").from("individual_payment_records").insert({payee_id:payee.trim(),recorded_by:uid,amount_minor:cents,currency:"BDT",purpose:purpose.trim(),status:"approved_not_paid",evidence_note:"Admin payment register entry; no transfer initiated."});
  setNotice(error?error.message:"Payment added to register as Approved — Not Paid. No money was sent.");if(!error){setPayee("");setAmount("");setPurpose("");await load()}setBusy(false);
 }
 async function importBulk(e:FormEvent){e.preventDefault();if(!uid)return;const rows=bulk.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>line.split(",").map(v=>v.trim()));
  if(!rows.length){setNotice("Paste rows as User ID, amount in BDT, purpose.");return;}
  const parsed=rows.map(r=>({payee_id:r[0],amount_minor:Math.round(Number(r[1])*100),purpose:r.slice(2).join(",")}));
  if(parsed.some(r=>!r.payee_id||!Number.isFinite(r.amount_minor)||r.amount_minor<=0||!r.purpose)){setNotice("Some rows are invalid. Each row needs User ID, positive amount, purpose.");return;}
  setBusy(true);const {error}=await supabase.schema("globorabook").from("individual_payment_records").insert(parsed.map(r=>({...r,recorded_by:uid,currency:"BDT",status:"approved_not_paid",evidence_note:"Bulk admin register entry; no transfer initiated."})));
  setNotice(error?error.message:`${parsed.length} payment rows added as Approved — Not Paid. No transfers were initiated.`);if(!error){setBulk("");await load()}setBusy(false);
 }
 async function addAllocation(e:FormEvent){e.preventDefault();if(!uid)return;setBusy(true);
  const {data:ledger,error:ledgerError}=await supabase.schema("globorabook").from("revenue_ledger").select("id,creator_id,net_minor,currency,status").eq("id",ledgerId.trim()).eq("status","verified").maybeSingle();
  if(ledgerError||!ledger){setNotice(ledgerError?.message||"No verified revenue entry found for that ledger ID.");setBusy(false);return;}
  const cents=Math.round(Number(allocAmount)*100);
  if(!Number.isFinite(cents)||cents<=0||cents>ledger.net_minor){setNotice("Allocation must be positive and cannot exceed that verified ledger entry.");setBusy(false);return;}
  const {error}=await supabase.schema("globorabook").from("creator_payout_allocations").insert({creator_id:creatorId.trim()||ledger.creator_id,ledger_entry_id:ledger.id,amount_minor:cents,currency:ledger.currency,status:"queued",created_by:uid,admin_note:"Queued allocation only; no payout initiated."});
  setNotice(error?error.message:"Creator amount queued for review. No payout initiated.");if(!error){setLedgerId("");setAllocAmount("");setCreatorId("");await load()}setBusy(false);
 }
 async function setRecordStatus(row:PayRecord,status:"recorded_paid"|"failed"){
  if(status==="recorded_paid"&&!window.confirm("Confirm that an authorized adult/business operator has independently verified this transfer is already complete? This only records evidence; it does not send money."))return;
  const reference=status==="recorded_paid"?window.prompt("Enter transfer reference / receipt ID (required):"):null;
  if(status==="recorded_paid"&&!reference?.trim()){setNotice("A verified transfer reference is required.");return;}
  setBusy(true);const {error}=await supabase.schema("globorabook").from("individual_payment_records").update({status,external_reference:reference?.trim()||null,recorded_at:status==="recorded_paid"?new Date().toISOString():null,evidence_note:status==="recorded_paid"?"Manually recorded after external evidence verification.":"Marked failed during administrative review."}).eq("id",row.id);
  setNotice(error?error.message:"Payment record updated.");if(!error)await load();setBusy(false);
 }
 if(loading)return <main className="p-6">Loading payment register…</main>;
 if(!isAdmin)return <main className="min-h-screen bg-slate-50 p-6"><section className="mx-auto max-w-xl rounded-2xl bg-white p-6"><h1 className="text-xl font-bold">GLOBORA Payments Admin</h1><p className="my-3">Admin access required. This area is restricted by Supabase app_metadata role and database RLS.</p><Link href="/book" className="text-blue-700 underline">Back to Book</Link></section></main>;
 return <main className="min-h-screen bg-slate-50 p-4 text-slate-900"><div className="mx-auto max-w-5xl space-y-5">
 <header className="rounded-2xl border bg-white p-5"><Link href="/book" className="text-sm text-blue-700">← GLOBORA Book</Link><h1 className="mt-2 text-2xl font-bold">Individual Payments & Creator Payouts</h1><p className="mt-1 text-sm text-slate-600">Administrative register, approval queue, bulk records, verified earnings allocations and audit-ready references.</p><p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Register only: this interface never sends money. Real transfers require a legally authorized adult/business operator and an approved provider. “Recorded Paid” is available only after independent verification of an already completed transfer.</p></header>
 {notice&&<p role="status" className="rounded-xl border bg-white p-3 text-sm">{notice}</p>}
 <section className="grid gap-3 md:grid-cols-2">
 <form onSubmit={addPayment} className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="font-bold">Single person payment entry</h2><input required value={payee} onChange={e=>setPayee(e.target.value)} placeholder="Recipient User ID (UUID)" className="w-full rounded-lg border p-3"/><input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Amount (BDT)" className="w-full rounded-lg border p-3"/><input required maxLength={500} value={purpose} onChange={e=>setPurpose(e.target.value)} placeholder="Purpose / reason" className="w-full rounded-lg border p-3"/><button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Add as not paid</button></form>
 <form onSubmit={importBulk} className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="font-bold">Bulk payment register</h2><p className="text-xs text-slate-500">One row per person: User ID, amount in BDT, purpose. CSV-style text only; no transfers.</p><textarea required rows={6} value={bulk} onChange={e=>setBulk(e.target.value)} placeholder={"uuid-1,250,Creator reward\nuuid-2,500,Approved work"} className="w-full rounded-lg border p-3 text-sm"/><button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Import register rows</button></form>
 </section>
 <form onSubmit={addAllocation} className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="font-bold">Creator revenue allocation queue</h2><p className="text-xs text-slate-500">Requires a verified revenue ledger entry ID. Allocation cannot exceed that entry’s net amount.</p><input required value={ledgerId} onChange={e=>setLedgerId(e.target.value)} placeholder="Verified revenue ledger entry UUID" className="w-full rounded-lg border p-3"/><input value={creatorId} onChange={e=>setCreatorId(e.target.value)} placeholder="Creator User ID (optional; defaults to ledger owner)" className="w-full rounded-lg border p-3"/><input required type="number" min="0.01" step="0.01" value={allocAmount} onChange={e=>setAllocAmount(e.target.value)} placeholder="Allocation amount (BDT)" className="w-full rounded-lg border p-3"/><button disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-white">Queue creator allocation</button></form>
 <section className="rounded-2xl border bg-white p-5"><h2 className="font-bold">Individual payment records</h2>{records.length?records.map(r=><article key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3 text-sm"><div><b>{money(r.amount_minor,r.currency)}</b><p className="text-xs text-slate-500">Payee {r.payee_id} · {r.purpose} · {r.status}</p>{r.external_reference&&<p className="text-xs">Ref: {r.external_reference}</p>}</div>{r.status==="approved_not_paid"&&<div className="flex gap-2"><button disabled={busy} onClick={()=>void setRecordStatus(r,"recorded_paid")} className="rounded-lg border px-3 py-2 text-xs">Record verified paid</button><button disabled={busy} onClick={()=>void setRecordStatus(r,"failed")} className="rounded-lg border px-3 py-2 text-xs">Mark failed</button></div>}</article>):<p className="py-3 text-sm text-slate-500">No individual records yet.</p>}</section>
 <section className="rounded-2xl border bg-white p-5"><h2 className="font-bold">Creator payout allocations</h2>{allocations.length?allocations.map(a=><p key={a.id} className="border-t py-3 text-sm">{money(a.amount_minor,a.currency)} · Creator {a.creator_id} · {a.status} · Ledger {a.ledger_entry_id||"—"}</p>):<p className="py-3 text-sm text-slate-500">No creator allocations queued.</p>}</section>
 <section className="rounded-2xl border bg-white p-5"><h2 className="font-bold">Incoming payment requests</h2>{requests.length?requests.map(r=><p key={r.id} className="border-t py-3 text-sm">{money(r.amount_minor,r.currency)} · Payee {r.payee_id} · {r.purpose} · {r.status}</p>):<p className="py-3 text-sm text-slate-500">No payment requests.</p>}</section>
 </div></main>;
}
