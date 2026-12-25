"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type Creator = { user_id:string; status:string; payout_locked:boolean; enabled_features:string[] };
type Campaign = { id:string; name:string; placement:string; status:string; budget_minor:number; currency:string };
type Ledger = { id:string; source_type:string; gross_minor:number; platform_fee_minor:number; net_minor:number; currency:string; status:string; created_at:string };
type Withdrawal = { id:string; amount_minor:number; currency:string; status:string; lock_reason:string; created_at:string };
type Allocation = { id:string; amount_minor:number; currency:string; status:string; created_at:string; admin_note:string|null };
type Review = { id:string; feature:string; status:string };
type AffiliateLink = { id:string; label:string; destination_url:string; tracking_code:string; status:string };
const features = [
  ["creator_ads","Feed ও Post Ads"],["video_ads","Video Ads ও Reels Monetization"],["gifts","Stars ও Gifts"],
  ["subscriptions","Monthly Creator Subscriptions"],["sponsored_posts","Sponsored Posts"],["business_page","Business Promotion ও Page Monetization"],
  ["affiliate","Affiliate Links ও Commission"]
] as const;
const money=(minor:number,currency:string)=>new Intl.NumberFormat("en-BD",{style:"currency",currency:currency||"BDT",maximumFractionDigits:2}).format((minor||0)/100);

export default function BookMonetizationPage(){
 const [userId,setUserId]=useState("");
 const [creator,setCreator]=useState<Creator|null>(null);
 const [campaigns,setCampaigns]=useState<Campaign[]>([]);
 const [ledger,setLedger]=useState<Ledger[]>([]);
 const [withdrawals,setWithdrawals]=useState<Withdrawal[]>([]);
 const [allocations,setAllocations]=useState<Allocation[]>([]);
 const [reviews,setReviews]=useState<Review[]>([]);
 const [links,setLinks]=useState<AffiliateLink[]>([]);
 const [campaignName,setCampaignName]=useState("");
 const [placement,setPlacement]=useState("feed");
 const [affiliateLabel,setAffiliateLabel]=useState("");
 const [affiliateUrl,setAffiliateUrl]=useState("");
 const [notice,setNotice]=useState("Loading monetization…");
 const [busy,setBusy]=useState(false);
 const [tab,setTab]=useState("creator");
 const load=useCallback(async()=>{
  const {data:userData,error:userError}=await supabase.auth.getUser();
  if(userError||!userData.user){setNotice("Sign in to access Creator Studio.");return;}
  const id=userData.user.id;setUserId(id);
  const [c,a,l,w,r,f,p]=await Promise.all([
   supabase.schema("globorabook").from("creator_monetization_profiles").select("*").eq("user_id",id).maybeSingle(),
   supabase.schema("globorabook").from("ad_campaigns").select("id,name,placement,status,budget_minor,currency").eq("advertiser_id",id).order("created_at",{ascending:false}),
   supabase.schema("globorabook").from("revenue_ledger").select("id,source_type,gross_minor,platform_fee_minor,net_minor,currency,status,created_at").eq("creator_id",id).order("created_at",{ascending:false}).limit(100),
   supabase.schema("globorabook").from("withdrawal_requests").select("id,amount_minor,currency,status,lock_reason,created_at").eq("user_id",id).order("created_at",{ascending:false}),
   supabase.schema("globorabook").from("monetization_reviews").select("*").eq("user_id",id).order("created_at",{ascending:false}),
   supabase.schema("globorabook").from("affiliate_links").select("*").eq("owner_id",id).order("created_at",{ascending:false}),
   supabase.schema("globorabook").from("creator_payout_allocations").select("id,amount_minor,currency,status,created_at,admin_note").eq("creator_id",id).order("created_at",{ascending:false})
  ]);
  const errors=[c.error,a.error,l.error,w.error,r.error,f.error,p.error].filter(Boolean);
  if(errors.length){setNotice(errors.map(x=>x!.message).join(" · "));return;}
  setCreator(c.data);setCampaigns(a.data||[]);setLedger(l.data||[]);setWithdrawals(w.data||[]);setReviews(r.data||[]);setLinks(f.data||[]);setAllocations(p.data||[]);
  setNotice("");
 },[]);
 useEffect(()=>{void load()},[load]);
 async function applyCreator(){
  if(!userId)return;setBusy(true);
  const {error}=await supabase.schema("globorabook").from("creator_monetization_profiles").insert({user_id:userId,status:"not_applied",payout_locked:true});
  setNotice(error?(error.code==="23505"?"Creator application already exists.":error.message):"Creator profile created. Submit a feature review request below.");
  await load();setBusy(false);
 }
 async function requestFeature(feature:string){
  if(!userId)return;setBusy(true);
  const {error}=await supabase.schema("globorabook").from("monetization_reviews").insert({user_id:userId,feature,status:"pending",applicant_note:"Creator requested eligibility review."});
  setNotice(error?error.message:"Eligibility request submitted for review.");await load();setBusy(false);
 }
 async function createCampaign(e:React.FormEvent){
  e.preventDefault();if(!userId)return;setBusy(true);
  const {error}=await supabase.schema("globorabook").from("ad_campaigns").insert({advertiser_id:userId,name:campaignName.trim(),placement,status:"draft",budget_minor:0,billing_enabled:false});
  setNotice(error?error.message:"Draft campaign saved. No payment or ad delivery is enabled; submit for review after advertiser setup.");
  if(!error)setCampaignName("");await load();setBusy(false);
 }
 async function submitCampaign(id:string){
  setBusy(true);
  const {error}=await supabase.schema("globorabook").from("ad_campaigns").update({status:"pending_review"}).eq("id",id).eq("status","draft");
  setNotice(error?error.message:"Campaign submitted for review.");await load();setBusy(false);
 }
 async function createAffiliate(e:React.FormEvent){
  e.preventDefault();if(!userId)return;setBusy(true);
  const trackingCode="GB"+crypto.randomUUID().replaceAll("-","").slice(0,16).toUpperCase();
  const {error}=await supabase.schema("globorabook").from("affiliate_links").insert({owner_id:userId,label:affiliateLabel.trim(),destination_url:affiliateUrl.trim(),tracking_code:trackingCode,status:"pending_review"});
  setNotice(error?error.message:"Affiliate link submitted for approval. Commissions remain unverified until a partner confirms a sale.");
  if(!error){setAffiliateLabel("");setAffiliateUrl("");}await load();setBusy(false);
 }
 async function requestWithdrawal(){
  setNotice("Withdrawals are locked until creator eligibility, legal/guardian requirements and an approved payment provider are verified. No payout has been requested.");
 }
 const verified=ledger.filter(x=>x.status==="verified");
 const totalNet=verified.reduce((sum,x)=>sum+x.net_minor,0);
 const totalGross=verified.reduce((sum,x)=>sum+x.gross_minor,0);
 if(!userId)return <main className="min-h-screen bg-slate-50 p-6"><section className="mx-auto max-w-3xl rounded-2xl bg-white p-6"><h1 className="text-2xl font-bold">GLOBORA Creator Studio</h1><p className="my-4">{notice}</p><Link href="/auth" className="text-blue-700 underline">Sign in</Link></section></main>;
 return <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900"><div className="mx-auto max-w-5xl space-y-5">
  <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5"><div><Link href="/book" className="text-sm text-blue-700">← GLOBORA Book</Link><h1 className="mt-1 text-2xl font-bold">Creator Studio & Monetization</h1><p className="text-sm text-slate-500">Earnings, eligibility, ads, subscriptions and business tools.</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Payouts locked</span></header>
  {notice&&<p role="status" className="rounded-xl border bg-white p-3 text-sm">{notice}</p>}
  <nav className="flex flex-wrap gap-2">{[["creator","Creator"],["ads","Advertiser"],["affiliate","Affiliate"],["finance","Earnings & Payouts"]].map(([id,label])=><button key={id} onClick={()=>setTab(id)} className={"rounded-xl px-4 py-2 text-sm "+(tab===id?"bg-slate-900 text-white":"border bg-white")}>{label}</button>)}</nav>
  {tab==="creator"&&<><section className="grid gap-3 sm:grid-cols-3"><div className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Verified gross revenue</p><p className="mt-2 text-xl font-bold">{money(totalGross,"BDT")}</p></div><div className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Verified creator net</p><p className="mt-2 text-xl font-bold">{money(totalNet,"BDT")}</p></div><div className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Creator status</p><p className="mt-2 text-xl font-bold">{creator?.status||"Not applied"}</p></div></section>
  <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Monetization eligibility & approval</h2><p className="text-sm text-slate-600">Each feature requires review. Availability depends on policy, age and applicable legal requirements.</p>{!creator?<button disabled={busy} onClick={()=>void applyCreator()} className="rounded-xl bg-blue-700 px-4 py-2 text-sm text-white">Create creator profile</button>:<p className="text-sm">Status: <b>{creator.status}</b> · Payout lock: <b>{creator.payout_locked?"On":"Off"}</b></p>}
  <div className="grid gap-3 sm:grid-cols-2">{features.map(([id,label])=><div key={id} className="flex items-center justify-between gap-3 rounded-xl border p-3"><span className="text-sm font-medium">{label}</span><button disabled={busy||!creator} onClick={()=>void requestFeature(id)} className="rounded-lg border px-3 py-2 text-xs">Request review</button></div>)}</div>{reviews.map(r=><p key={r.id} className="border-t pt-2 text-xs text-slate-500">{r.feature}: {r.status}</p>)}</section></>}
  {tab==="ads"&&<><section className="rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Advertiser dashboard & campaign management</h2><p className="my-2 text-sm text-slate-600">Create and submit campaigns for review. Billing and ad delivery remain disabled until a compliant billing partner and approval are configured.</p><form onSubmit={createCampaign} className="grid gap-3 sm:grid-cols-[1fr_180px_auto]"><input required minLength={3} maxLength={100} value={campaignName} onChange={e=>setCampaignName(e.target.value)} placeholder="Campaign name" className="rounded-xl border p-3"/><select value={placement} onChange={e=>setPlacement(e.target.value)} className="rounded-xl border p-3"><option value="feed">Feed / Post</option><option value="video">Video</option><option value="reels">Reels</option></select><button disabled={busy||campaignName.trim().length<3} className="rounded-xl bg-blue-700 px-4 py-2 text-sm text-white">Save draft</button></form></section><section className="rounded-2xl border bg-white p-5"><h3 className="font-semibold">Campaigns</h3>{campaigns.length?campaigns.map(c=><div key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3"><div><p className="font-medium">{c.name}</p><p className="text-xs text-slate-500">{c.placement} · {c.status} · Budget {money(c.budget_minor,c.currency)}</p></div>{c.status==="draft"&&<button disabled={busy} onClick={()=>void submitCampaign(c.id)} className="rounded-lg border px-3 py-2 text-xs">Submit for review</button>}</div>):<p className="py-3 text-sm text-slate-500">No campaigns yet.</p>}</section></>}
  {tab==="affiliate"&&<><section className="rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Affiliate links & commission</h2><form onSubmit={createAffiliate} className="mt-3 grid gap-3"><input required value={affiliateLabel} onChange={e=>setAffiliateLabel(e.target.value)} placeholder="Link label" className="rounded-xl border p-3"/><input required type="url" value={affiliateUrl} onChange={e=>setAffiliateUrl(e.target.value)} placeholder="https://partner.example/product" className="rounded-xl border p-3"/><button disabled={busy||!affiliateLabel.trim()||!affiliateUrl.trim()} className="w-fit rounded-xl bg-blue-700 px-4 py-2 text-sm text-white">Submit affiliate link</button></form></section>{links.map(l=><div key={l.id} className="rounded-xl border bg-white p-4 text-sm"><b>{l.label}</b><p className="break-all text-slate-500">{l.destination_url}</p><p className="mt-1 text-xs">Code: {l.tracking_code} · {l.status}</p></div>)}</>}
  {tab==="finance"&&<><section className="rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Earnings dashboard & revenue ledger</h2><p className="my-2 text-sm text-slate-500">Only verified ledger entries are included in totals. Pending or estimated values are not represented as payable earnings.</p>{ledger.length?ledger.map(x=><div key={x.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-3 text-sm"><div><b>{x.source_type}</b><p className="text-xs text-slate-500">{new Date(x.created_at).toLocaleString()} · {x.status}</p></div><div className="text-right"><b>{money(x.net_minor,x.currency)}</b><p className="text-xs text-slate-500">Gross {money(x.gross_minor,x.currency)} · Fee {money(x.platform_fee_minor,x.currency)}</p></div></div>):<p className="py-3 text-sm text-slate-500">No revenue records. No estimated earnings are shown.</p>}</section><section className="rounded-2xl border bg-white p-5"><h3 className="font-semibold">Withdrawal requests & payment history</h3><p className="my-2 text-sm text-amber-800">Withdrawals disabled pending eligibility and supported payout-provider verification.</p><button disabled onClick={()=>void requestWithdrawal()} className="rounded-lg border px-4 py-2 text-sm opacity-50">Request withdrawal (locked)</button>{withdrawals.map(w=><p key={w.id} className="border-t py-2 text-xs">{money(w.amount_minor,w.currency)} · {w.status} · {w.lock_reason}</p>)}<h4 className="mt-4 font-semibold">Creator payout allocation history</h4>{allocations.length?allocations.map(a=><p key={a.id} className="border-t py-2 text-xs">{money(a.amount_minor,a.currency)} · {a.status} · {a.admin_note||"Under review"}</p>):<p className="py-2 text-xs text-slate-500">No payout allocations have been queued.</p>}</section></>}
  <section className="rounded-2xl border bg-white p-5"><h2 className="font-bold">Additional controls</h2><p className="mt-2 text-sm text-slate-600">Stars/Gifts, subscriptions, sponsored posts, page monetization, refunds, admin revenue, fraud detection and audit logs are recorded in the protected backend foundation. Actual payment capture, delivery and administrative review need verified server-side providers and role setup before activation.</p><div className="mt-3 flex flex-wrap gap-4"><Link href="/book/admin/payments" className="text-sm text-blue-700 underline">Individual Payments & Creator Payout Register</Link><Link href="/book" className="text-sm text-blue-700 underline">Back to Book</Link></div></section>
 </div></main>;
}
