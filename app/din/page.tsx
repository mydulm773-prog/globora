"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Job = { id: string; title: string; description: string; location_label: string; work_type: string; status: string; created_by: string; created_at: string };
type Service = { id: string; title: string; description: string; category: string; price_type: string; price_amount: number | null; currency: string; created_by: string; created_at: string };

export default function GloboraDinPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [applicationText, setApplicationText] = useState<Record<string, string>>({});
  const [inquiryText, setInquiryText] = useState<Record<string, string>>({});
  const [serviceTitle, setServiceTitle] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [serviceCategory, setServiceCategory] = useState("general");
  const [servicePriceType, setServicePriceType] = useState<"fixed" | "hourly" | "quote">("quote");
  const [servicePrice, setServicePrice] = useState("");
  const [availableBalance, setAvailableBalance] = useState(0);
  const [pendingPayouts, setPendingPayouts] = useState<{id:string;amount:number;currency:string;status:string;created_at:string}[]>([]);
  const [payoutEligibility, setPayoutEligibility] = useState("pending");
  const [payoutAmount, setPayoutAmount] = useState("");

  const loadMarketplace = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    setUserId(auth.user?.id ?? null);
    const [jobResult, serviceResult] = await Promise.all([
      supabase.schema("globoradin").from("jobs").select("id,title,description,location_label,work_type,status,created_by,created_at").eq("status", "open").order("created_at", { ascending: false }).limit(50),
      supabase.schema("globoradin").from("services").select("id,title,description,category,price_type,price_amount,currency,created_by,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(50)
    ]);
    if (auth.user) {
      const [ledger, payouts, eligibility] = await Promise.all([
        supabase.schema("globoradin").from("earnings_ledger").select("amount").eq("entry_status","available").eq("currency","BDT"),
        supabase.schema("globoradin").from("payout_requests").select("id,amount,currency,status,created_at").order("created_at",{ascending:false}).limit(20),
        supabase.schema("globoradin").from("payout_eligibility").select("eligibility_status").eq("user_id",auth.user.id).maybeSingle()
      ]);
      setAvailableBalance((ledger.data || []).reduce((sum,row)=>sum+Number(row.amount),0));
      setPendingPayouts((payouts.data || []) as {id:string;amount:number;currency:string;status:string;created_at:string}[]);
      setPayoutEligibility(eligibility.data?.eligibility_status || "pending");
      if (ledger.error || payouts.error || eligibility.error) setMessage(ledger.error?.message || payouts.error?.message || eligibility.error?.message || "");
    } else {
      setAvailableBalance(0); setPendingPayouts([]); setPayoutEligibility("pending");
    }
    if (jobResult.error || serviceResult.error) {
      setMessage(jobResult.error?.message || serviceResult.error?.message || "Could not load the marketplace.");
    } else {
      setJobs((jobResult.data || []) as Job[]);
      setServices((serviceResult.data || []) as Service[]);
      setMessage("");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadMarketplace(); }, [loadMarketplace]);

  async function apply(job: Job) {
    if (!userId) { setMessage("Please sign in before applying."); return; }
    setBusy(true);
    const { error } = await supabase.schema("globoradin").from("job_applications").insert({
      job_id: job.id, applicant_id: userId, cover_letter: applicationText[job.id]?.trim() || "", status: "pending"
    });
    setMessage(error ? (error.code === "23505" ? "You have already applied for this job." : error.message) : "Application submitted successfully.");
    setBusy(false);
  }

  async function createService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) { setMessage("Please sign in before publishing a service."); return; }
    setBusy(true);
    const { error } = await supabase.schema("globoradin").from("services").insert({
      created_by: userId, title: serviceTitle.trim(), description: serviceDescription.trim(),
      category: serviceCategory.trim() || "general", price_type: servicePriceType,
      price_amount: servicePrice.trim() ? Number(servicePrice) : null,
      currency: "BDT", status: "published"
    });
    setMessage(error ? error.message : "Your service is now published.");
    if (!error) { setServiceTitle(""); setServiceDescription(""); setServicePrice(""); await loadMarketplace(); }
    setBusy(false);
  }

  async function inquire(service: Service) {
    if (!userId) { setMessage("Please sign in before contacting a service provider."); return; }
    const messageText = inquiryText[service.id]?.trim() || "";
    if (messageText.length < 10) { setMessage("Please write at least 10 characters."); return; }
    setBusy(true);
    const { error } = await supabase.schema("globoradin").from("service_inquiries").insert({
      service_id: service.id, requester_id: userId, message: messageText, status: "new"
    });
    setMessage(error ? error.message : "Your inquiry has been sent.");
    if (!error) setInquiryText(old => ({ ...old, [service.id]: "" }));
    setBusy(false);
  }

  async function requestPayout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount=Number(payoutAmount);
    if (!userId || !Number.isFinite(amount) || amount<=0) { setMessage("Enter a valid payout amount."); return; }
    setBusy(true);
    const { data, error } = await supabase.schema("globoradin").rpc("request_payout",{p_amount:amount,p_currency:"BDT"});
    setMessage(error?.message || "Payout request submitted for review. This is not an instant transfer.");
    if (!error) { setPayoutAmount(""); await loadMarketplace(); }
    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-xl font-bold tracking-tight">GLOBORA <span className="text-indigo-600">Din</span></Link>
          <nav className="flex gap-4 text-sm"><a href="#jobs">Jobs</a><a href="#services">Services</a><a href="#publish">Publish a service</a></nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        <section className="rounded-3xl bg-gradient-to-r from-indigo-950 to-slate-800 p-8 text-white">
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-200">Professional network & marketplace</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Build your professional world.</h1>
          <p className="mt-3 max-w-2xl text-indigo-100">Discover opportunities, apply for open roles, and connect with people offering professional services.</p>
        </section>
        {message && <div role="status" className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm">{message}</div>}
        {!userId && !loading && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">You are browsing as a guest. Sign in to apply, contact providers, or publish a service.</p>}
        {userId && <section className="space-y-4 rounded-2xl border bg-white p-6 shadow-sm">
          <div><h2 className="text-2xl font-bold">Earnings & payouts</h2><p className="text-sm text-slate-500">Only verified, approved ledger entries count toward your available balance.</p></div>
          <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-emerald-50 p-4"><p className="text-sm text-emerald-800">Available balance</p><p className="mt-1 text-2xl font-bold text-emerald-950">৳{availableBalance.toLocaleString("en-BD",{minimumFractionDigits:2,maximumFractionDigits:2})}</p></div><div className="rounded-xl bg-slate-100 p-4"><p className="text-sm text-slate-600">Payout eligibility</p><p className="mt-1 text-lg font-semibold capitalize">{payoutEligibility.replace("_"," ")}</p></div></div>
          {payoutEligibility==="eligible" ? <form onSubmit={requestPayout} className="flex flex-col gap-2 sm:flex-row"><input type="number" min="1" max={availableBalance} step="0.01" required value={payoutAmount} onChange={e=>setPayoutAmount(e.target.value)} placeholder="Payout amount in BDT" className="min-w-0 flex-1 rounded-xl border p-3"/><button disabled={busy || availableBalance<=0} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50">Request payout</button></form> : <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Payout requests remain locked until the GLOBORA team verifies eligibility and an approved payout method. No payment transfer is active yet.</p>}
          <div><h3 className="font-semibold">Payout history</h3>{pendingPayouts.length===0 ? <p className="mt-2 text-sm text-slate-500">No payout requests yet.</p> : <ul className="mt-2 space-y-2">{pendingPayouts.map(p=><li key={p.id} className="flex justify-between gap-3 border-t pt-2 text-sm"><span>৳{Number(p.amount).toLocaleString("en-BD")} · {new Date(p.created_at).toLocaleDateString()}</span><span className="capitalize text-slate-600">{p.status.replaceAll("_"," ")}</span></li>)}</ul>}</div>
        </section>}
        <section id="jobs" className="space-y-4">
          <div><h2 className="text-2xl font-bold">Open opportunities</h2><p className="text-sm text-slate-500">Applications are private to the applicant and the job owner.</p></div>
          {loading ? <p>Loading jobs…</p> : jobs.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-slate-500">No open jobs are published yet.</p> : <div className="grid gap-4 md:grid-cols-2">{jobs.map(job => <article key={job.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex justify-between gap-3"><h3 className="text-lg font-semibold">{job.title}</h3><span className="h-fit rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">{job.work_type}</span></div><p className="mt-1 text-sm text-slate-500">{job.location_label}</p><p className="mt-4 whitespace-pre-wrap text-sm">{job.description}</p>{userId && userId !== job.created_by && <div className="mt-4 space-y-2"><textarea value={applicationText[job.id] || ""} onChange={e => setApplicationText(old => ({...old,[job.id]:e.target.value}))} maxLength={10000} rows={3} placeholder="Cover letter (optional)" className="w-full rounded-xl border p-3 text-sm"/><button disabled={busy} onClick={() => void apply(job)} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Apply for this job</button></div>}</article>)}</div>}
        </section>
        <section id="services" className="space-y-4">
          <div><h2 className="text-2xl font-bold">Professional services</h2><p className="text-sm text-slate-500">Contact providers directly through an in-platform inquiry.</p></div>
          {loading ? <p>Loading services…</p> : services.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-slate-500">No services are published yet.</p> : <div className="grid gap-4 md:grid-cols-2">{services.map(service => <article key={service.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><h3 className="text-lg font-semibold">{service.title}</h3><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{service.category}</span></div><p className="mt-3 whitespace-pre-wrap text-sm">{service.description}</p><p className="mt-4 font-semibold">{service.price_type === "quote" ? "Request a quote" : service.price_amount == null ? "Price on request" : `৳${service.price_amount.toLocaleString("en-BD")} / ${service.price_type === "hourly" ? "hour" : "fixed"}`}</p>{userId && userId !== service.created_by && <div className="mt-4 space-y-2"><textarea value={inquiryText[service.id] || ""} onChange={e => setInquiryText(old => ({...old,[service.id]:e.target.value}))} rows={2} maxLength={5000} placeholder="Describe what you need (at least 10 characters)" className="w-full rounded-xl border p-3 text-sm"/><button disabled={busy} onClick={() => void inquire(service)} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Contact provider</button></div>}</article>)}</div>}
        </section>
        <section id="publish" className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold">Publish your service</h2><p className="mt-1 text-sm text-slate-500">Your listing is linked to your signed-in account. You can manage it from your account later.</p>
          <form onSubmit={createService} className="mt-5 grid gap-3 md:grid-cols-2">
            <input required minLength={3} maxLength={160} value={serviceTitle} onChange={e => setServiceTitle(e.target.value)} placeholder="Service title" className="rounded-xl border p-3"/>
            <input value={serviceCategory} onChange={e => setServiceCategory(e.target.value)} placeholder="Category" className="rounded-xl border p-3"/>
            <textarea required minLength={10} maxLength={10000} rows={4} value={serviceDescription} onChange={e => setServiceDescription(e.target.value)} placeholder="Describe your service" className="rounded-xl border p-3 md:col-span-2"/>
            <select value={servicePriceType} onChange={e => setServicePriceType(e.target.value as "fixed" | "hourly" | "quote")} className="rounded-xl border p-3"><option value="quote">Quote required</option><option value="fixed">Fixed price</option><option value="hourly">Hourly rate</option></select>
            <input type="number" min="0" step="0.01" value={servicePrice} onChange={e => setServicePrice(e.target.value)} placeholder="Price in BDT (optional)" className="rounded-xl border p-3"/>
            <button disabled={busy || !userId} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50 md:col-span-2">{busy ? "Please wait…" : "Publish service"}</button>
          </form>
        </section>
      </div>
    </main>
  );
}
