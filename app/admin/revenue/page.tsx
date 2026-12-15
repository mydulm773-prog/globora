"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type Campaign = { id: string; title: string; advertiser: string | null; placement: string; status: string; is_approved: boolean; budget: number; impressions: number; clicks: number; destination_url: string | null };
type BusinessRequest = { id: string; business_name: string; contact_email: string; website_url: string | null; promotion_details: string; status: string; created_at: string };
type AffiliateLink = { id: string; title: string; partner_name: string; destination_url: string; is_active: boolean };
type PremiumOrder = { id: string; plan_code: string; amount: number; currency: string; status: string; created_at: string };

export default function RevenueAdminPage() {
  const [access, setAccess] = useState<"checking" | "denied" | "allowed">("checking");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [requests, setRequests] = useState<BusinessRequest[]>([]);
  const [affiliates, setAffiliates] = useState<AffiliateLink[]>([]);
  const [orders, setOrders] = useState<PremiumOrder[]>([]);
  const [title, setTitle] = useState("");
  const [advertiser, setAdvertiser] = useState("");
  const [destination, setDestination] = useState("");
  const [placement, setPlacement] = useState<"search" | "homepage" | "both">("search");
  const [budget, setBudget] = useState("0");
  const [partnerName, setPartnerName] = useState("");
  const [affiliateTitle, setAffiliateTitle] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [commissionNote, setCommissionNote] = useState("");

  const load = useCallback(async () => {
    const [{ data: a }, { data: b }, { data: c }, { data: d }] = await Promise.all([
      supabase.from("ad_campaigns").select("id,title,advertiser,placement,status,is_approved,budget,impressions,clicks,destination_url").order("created_at", { ascending: false }).limit(50),
      supabase.from("globora_business_promotion_requests").select("id,business_name,contact_email,website_url,promotion_details,status,created_at").order("created_at", { ascending: false }).limit(50),
      supabase.from("globora_affiliate_links").select("id,title,partner_name,destination_url,is_active").order("created_at", { ascending: false }).limit(50),
      supabase.from("globora_premium_orders").select("id,plan_code,amount,currency,status,created_at").order("created_at", { ascending: false }).limit(50),
    ]);
    setCampaigns((a || []) as Campaign[]);
    setRequests((b || []) as BusinessRequest[]);
    setAffiliates((c || []) as AffiliateLink[]);
    setOrders((d || []) as PremiumOrder[]);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!active) return;
      if (user?.app_metadata?.role !== "admin") {
        setAccess("denied");
        return;
      }
      setAccess("allowed");
      await load();
    });
    return () => { active = false; };
  }, [load]);

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    const parsedBudget = Number(budget);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 0 || !/^https?:\/\//i.test(destination.trim())) {
      setMessage("সঠিক বিজ্ঞাপন লিংক এবং শূন্য বা তার বেশি বাজেট দিন।"); setBusy(false); return;
    }
    const { error } = await supabase.from("ad_campaigns").insert({
      title: title.trim(), advertiser: advertiser.trim(), destination_url: destination.trim(),
      placement, budget: parsedBudget, status: "draft", is_approved: false,
      description: "", keywords: [], country_codes: ["BD"]
    });
    setBusy(false);
    setMessage(error ? "বিজ্ঞাপন সংরক্ষণ হয়নি। Admin অনুমতি ও তথ্য যাচাই করুন।" : "বিজ্ঞাপন Draft হিসেবে সংরক্ষিত হয়েছে। পেমেন্ট ও বিজ্ঞাপনদাতার অনুমোদন যাচাই না করে এটি প্রকাশ করবেন না।");
    if (!error) { setTitle(""); setAdvertiser(""); setDestination(""); setBudget("0"); await load(); }
  }

  async function createAffiliate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    if (!/^https?:\/\//i.test(affiliateUrl.trim())) {
      setMessage("Partner-এর বৈধ https:// বা http:// লিংক দিন।"); setBusy(false); return;
    }
    const { error } = await supabase.from("globora_affiliate_links").insert({
      title: affiliateTitle.trim(), partner_name: partnerName.trim(),
      destination_url: affiliateUrl.trim(), commission_note: commissionNote.trim() || null,
      is_active: false
    });
    setBusy(false);
    setMessage(error ? "Affiliate লিংক সংরক্ষণ হয়নি।" : "Affiliate লিংক নিষ্ক্রিয় Draft হিসেবে সংরক্ষিত হয়েছে। Partner agreement নিশ্চিত হলে সক্রিয় করুন।");
    if (!error) { setAffiliateTitle(""); setPartnerName(""); setAffiliateUrl(""); setCommissionNote(""); await load(); }
  }

  async function updateRequest(id: string, status: string) {
    setMessage("");
    const { error } = await supabase.from("globora_business_promotion_requests").update({ status }).eq("id", id);
    setMessage(error ? "আবেদনের অবস্থা পরিবর্তন হয়নি।" : "আবেদনের অবস্থা আপডেট হয়েছে।");
    if (!error) await load();
  }

  async function updateCampaign(id: string, patch: Partial<Campaign>) {
    setMessage("");
    const { error } = await supabase.from("ad_campaigns").update(patch).eq("id", id);
    setMessage(error ? "বিজ্ঞাপন আপডেট হয়নি।" : "বিজ্ঞাপন আপডেট হয়েছে।");
    if (!error) await load();
  }

  async function updateAffiliate(id: string, is_active: boolean) {
    setMessage("");
    const { error } = await supabase.from("globora_affiliate_links").update({ is_active }).eq("id", id);
    setMessage(error ? "Affiliate লিংক আপডেট হয়নি।" : "Affiliate লিংক আপডেট হয়েছে।");
    if (!error) await load();
  }

  if (access === "checking") return <main className="min-h-screen p-8 text-slate-700">Admin access যাচাই হচ্ছে…</main>;
  if (access === "denied") return <main className="min-h-screen bg-slate-50 p-6"><section className="mx-auto mt-16 max-w-xl rounded-2xl border bg-white p-7"><h1 className="text-2xl font-bold">Revenue Admin</h1><p className="mt-3 text-slate-600">এই পেজ শুধু অনুমোদিত GLOBORA admin-এর জন্য। আপনার লগইন করা অ্যাকাউন্টের secure app_metadata.role = admin না থাকলে প্রবেশ করা যাবে না। profiles টেবিলের role পরিবর্তন করে এই অনুমতি পাওয়া যায় না।</p><Link className="mt-5 inline-block text-blue-700 underline" href="/">Home</Link></section></main>;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-7">
        <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">GLOBORA</p><h1 className="mt-1 text-3xl font-bold">Revenue Admin</h1><p className="mt-1 text-sm text-slate-600">বিজ্ঞাপন, ব্যবসার আবেদন, Affiliate এবং Premium অর্ডার পরিচালনা</p></div><div className="flex gap-3"><button onClick={() => void load()} className="rounded-lg border bg-white px-4 py-2 text-sm">Refresh</button><Link href="/monetize" className="rounded-lg border bg-white px-4 py-2 text-sm">Monetize page</Link></div></header>
        {message && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">{message}</p>}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">নতুন বিজ্ঞাপন Draft</h2><p className="mt-1 text-sm text-slate-600">প্রকৃত বিজ্ঞাপনদাতার সম্মতি ও পেমেন্ট যাচাইয়ের আগে বিজ্ঞাপন প্রকাশ নয়।</p><form onSubmit={createCampaign} className="mt-4 space-y-3">
            <input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="বিজ্ঞাপনের শিরোনাম" className="w-full rounded-lg border p-3"/>
            <input required value={advertiser} onChange={e=>setAdvertiser(e.target.value)} placeholder="বিজ্ঞাপনদাতার নাম" className="w-full rounded-lg border p-3"/>
            <input required type="url" value={destination} onChange={e=>setDestination(e.target.value)} placeholder="https://advertiser.example" className="w-full rounded-lg border p-3"/>
            <div className="grid grid-cols-2 gap-3"><select value={placement} onChange={e=>setPlacement(e.target.value as typeof placement)} className="rounded-lg border p-3"><option value="search">Search</option><option value="homepage">Homepage</option><option value="both">Both</option></select><input type="number" min="0" step="0.01" value={budget} onChange={e=>setBudget(e.target.value)} placeholder="Budget (BDT)" className="min-w-0 rounded-lg border p-3"/></div>
            <button disabled={busy} className="w-full rounded-lg bg-blue-700 p-3 font-semibold text-white disabled:opacity-50">Save as Draft</button>
          </form></section>
          <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">Affiliate Partner লিংক</h2><p className="mt-1 text-sm text-slate-600">শুধু অনুমোদিত affiliate program ও লিখিত কমিশন শর্ত থাকা লিংক যোগ করুন।</p><form onSubmit={createAffiliate} className="mt-4 space-y-3">
            <input required value={affiliateTitle} onChange={e=>setAffiliateTitle(e.target.value)} placeholder="Product / service title" className="w-full rounded-lg border p-3"/>
            <input required value={partnerName} onChange={e=>setPartnerName(e.target.value)} placeholder="Partner name" className="w-full rounded-lg border p-3"/>
            <input required type="url" value={affiliateUrl} onChange={e=>setAffiliateUrl(e.target.value)} placeholder="https://partner.example/tracking-link" className="w-full rounded-lg border p-3"/>
            <input value={commissionNote} onChange={e=>setCommissionNote(e.target.value)} placeholder="Commission disclosure / terms" className="w-full rounded-lg border p-3"/>
            <button disabled={busy} className="w-full rounded-lg bg-blue-700 p-3 font-semibold text-white disabled:opacity-50">Save inactive link</button>
          </form></section>
        </div>
        <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">Business Promotion আবেদন ({requests.length})</h2><div className="mt-4 space-y-3">{requests.length ? requests.map(r=><article key={r.id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{r.business_name}</strong><span className="text-xs text-slate-500">{r.status} · {new Date(r.created_at).toLocaleString()}</span></div><p className="mt-1 text-sm">{r.contact_email} {r.website_url ? "· "+r.website_url : ""}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{r.promotion_details}</p><div className="mt-3 flex flex-wrap gap-2">{["reviewing","approved","rejected"].map(s=><button key={s} onClick={()=>void updateRequest(r.id,s)} className="rounded-lg border px-3 py-1.5 text-xs">{s}</button>)}</div></article>) : <p className="text-sm text-slate-500">এখনো কোনো আবেদন নেই।</p>}</div></section>
        <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">বিজ্ঞাপন ক্যাম্পেইন ({campaigns.length})</h2><div className="mt-4 space-y-3">{campaigns.length ? campaigns.map(c=><article key={c.id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{c.title}</strong><span className="text-xs text-slate-500">{c.placement} · {c.status} · {c.is_approved ? "approved" : "not approved"}</span></div><p className="mt-1 text-xs text-slate-500">{c.advertiser || "Advertiser"} · Budget ৳{Number(c.budget).toLocaleString()} · {c.impressions} views · {c.clicks} clicks</p><div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>void updateCampaign(c.id,{status:"paused"})} className="rounded-lg border px-3 py-1.5 text-xs">Pause</button><button onClick={()=>void updateCampaign(c.id,{is_approved:true})} className="rounded-lg border px-3 py-1.5 text-xs">Approve (after payment check)</button><button onClick={()=>void updateCampaign(c.id,{status:"active",is_approved:true})} className="rounded-lg border px-3 py-1.5 text-xs">Publish (after payment check)</button></div></article>) : <p className="text-sm text-slate-500">এখনো কোনো campaign নেই।</p>}</div></section>
        <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">Affiliate লিংক ({affiliates.length})</h2><div className="mt-4 space-y-3">{affiliates.length ? affiliates.map(a=><article key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div><strong>{a.title}</strong><p className="text-sm text-slate-500">{a.partner_name} · {a.is_active ? "Active" : "Inactive"}</p></div><button onClick={()=>void updateAffiliate(a.id,!a.is_active)} className="rounded-lg border px-3 py-2 text-xs">{a.is_active ? "Deactivate" : "Activate (agreement verified)"}</button></article>) : <p className="text-sm text-slate-500">এখনো কোনো partner link নেই।</p>}</div></section>
        <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">Premium অর্ডার ({orders.length})</h2><p className="mt-1 text-sm text-slate-600">এই তালিকা শুধু পর্যালোচনার জন্য। Verified payment webhook ছাড়া এখানে কোনো অর্ডারকে Paid করা যাবে না।</p><div className="mt-4 space-y-2">{orders.length ? orders.map(o=><div key={o.id} className="flex flex-wrap justify-between gap-2 rounded-lg border p-3 text-sm"><span>{o.plan_code} · ৳{Number(o.amount).toLocaleString()} {o.currency}</span><span className="text-slate-500">{o.status} · {new Date(o.created_at).toLocaleString()}</span></div>) : <p className="text-sm text-slate-500">এখনো কোনো Premium order নেই।</p>}</div></section>
        <p className="text-xs leading-5 text-slate-500">নিরাপত্তা: এই পেজের সব write operation Supabase Row Level Security দ্বারা admin role দিয়ে নিয়ন্ত্রিত। Admin role কেবল trusted server-side account metadata থেকে দিতে হবে; client-side profile field দিয়ে নয়।</p>
      </div>
    </main>
  );
}
