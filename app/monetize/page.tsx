"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { ArrowUpRight, BadgeCheck, Building2, Crown, ExternalLink, Gift, Loader2, ShieldCheck } from "lucide-react";

type AffiliateLink = {
  id: string;
  title: string;
  description: string | null;
  destination_url: string;
  partner_name: string;
  commission_note: string | null;
};

export default function MonetizePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [links, setLinks] = useState<AffiliateLink[]>([]);
  const [businessName, setBusinessName] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [details, setDetails] = useState("");
  const [plan, setPlan] = useState<"monthly" | "yearly">("monthly");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!alive) return;
      setUserId(user?.id ?? null);
      setEmail(user?.email ?? "");
      const { data } = await supabase
        .from("globora_affiliate_links")
        .select("id,title,description,destination_url,partner_name,commission_note")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (alive && data) setLinks(data as AffiliateLink[]);
    }
    load();
    return () => { alive = false; };
  }, []);

  async function submitBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) { setNotice("Business promotion request পাঠাতে আগে GLOBORA-তে লগইন করুন।"); return; }
    setBusy("business"); setNotice("");
    const { error } = await supabase.from("globora_business_promotion_requests").insert({
      user_id: userId,
      business_name: businessName.trim(),
      contact_email: businessEmail.trim(),
      website_url: website.trim() || null,
      promotion_details: details.trim()
    });
    setBusy("");
    setNotice(error ? "অনুরোধ পাঠানো যায়নি। আবার চেষ্টা করুন।" : "আপনার Business Promotion অনুরোধ জমা হয়েছে। GLOBORA টিম পর্যালোচনা করবে।");
    if (!error) { setBusinessName(""); setBusinessEmail(""); setWebsite(""); setDetails(""); }
  }

  async function requestPremium() {
    if (!userId) { setNotice("Premium অনুরোধের আগে GLOBORA-তে লগইন করুন।"); return; }
    setBusy("premium"); setNotice("");
    const { error } = await supabase.rpc("create_globora_premium_order", {
      p_plan_code: plan
    });
    setBusy("");
    setNotice(error ? "Premium অনুরোধ জমা হয়নি। আবার চেষ্টা করুন।" : "Premium অনুরোধ জমা হয়েছে। পেমেন্ট চালু হওয়ার আগে কোনো টাকা কাটা হবে না।");
  }

  async function openAffiliate(link: AffiliateLink) {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      await supabase.from("globora_affiliate_clicks").insert({ affiliate_link_id: link.id, user_id: userId });
    } finally {
      if (tab) tab.location.href = link.destination_url;
      else window.location.href = link.destination_url;
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight"><span className="text-blue-600">G</span>LOBORA</Link>
          <div className="flex items-center gap-3 text-sm">
            {email ? <span className="hidden text-slate-500 sm:inline">{email}</span> : <Link href="/feed" className="text-blue-700 hover:underline">Log in</Link>}
            <Link href="/" className="rounded-full border border-slate-200 px-4 py-2 hover:bg-slate-50">Home</Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-[.2em] text-blue-700">GLOBORA REVENUE</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Grow with GLOBORA</h1>
          <p className="mt-4 text-lg text-slate-600">Affiliate recommendations, business promotion and optional Premium membership — in one place.</p>
        </div>

        {notice && <div role="status" className="mt-7 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">{notice}</div>}

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Gift size={24}/></div>
            <h2 className="mt-5 text-xl font-bold">Affiliate recommendations</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Browse clearly disclosed partner links. GLOBORA may earn a commission from qualifying purchases, at no extra cost to you.</p>
            <div className="mt-5 space-y-3">
              {links.length ? links.map(link => <div key={link.id} className="rounded-xl border border-slate-200 p-3">
                <div className="text-sm font-semibold">{link.title}</div>
                <div className="mt-1 text-xs text-slate-500">{link.partner_name}</div>
                {link.description && <p className="mt-2 text-sm text-slate-600">{link.description}</p>}
                {link.commission_note && <p className="mt-2 text-xs text-emerald-700">{link.commission_note}</p>}
                <button onClick={() => openAffiliate(link)} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline">Visit partner <ExternalLink size={14}/></button>
              </div>) : <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">Partner links will appear here after GLOBORA admin approval.</p>}
            </div>
            <p className="mt-4 text-xs text-slate-400">Affiliate links are labelled. No purchase is required.</p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Building2 size={24}/></div>
            <h2 className="mt-5 text-xl font-bold">Business Promotion</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Businesses can request a reviewed promotional placement on GLOBORA.</p>
            <form onSubmit={submitBusiness} className="mt-5 space-y-3">
              <label className="block text-sm font-medium">Business name<input required value={businessName} onChange={e=>setBusinessName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500" /></label>
              <label className="block text-sm font-medium">Contact email<input required type="email" value={businessEmail} onChange={e=>setBusinessEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500" /></label>
              <label className="block text-sm font-medium">Website (optional)<input type="url" value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500" /></label>
              <label className="block text-sm font-medium">What would you like to promote?<textarea required minLength={10} value={details} onChange={e=>setDetails(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500" /></label>
              <button disabled={busy==="business"} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{busy==="business" ? <Loader2 className="animate-spin" size={17}/> : null}Submit for review</button>
            </form>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Crown size={24}/></div>
            <h2 className="mt-5 text-xl font-bold">GLOBORA Premium</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">An optional membership planned to provide an ad-free experience and additional features. Payment will only activate after a verified payment provider confirms the transaction.</p>
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <div className="flex items-baseline justify-between"><span className="font-semibold">Monthly</span><strong className="text-xl">৳199</strong></div>
              <div className="mt-1 flex items-baseline justify-between"><span className="font-semibold">Yearly</span><strong className="text-xl">৳1,990</strong></div>
              <p className="mt-2 text-xs text-slate-500">Displayed plan prices. Secure payment is not enabled yet; requests remain pending and do not activate Premium.</p>
            </div>
            <div className="mt-5">
              <label className="block text-sm font-medium">Choose a plan<select value={plan} onChange={e=>setPlan(e.target.value as "monthly"|"yearly")} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="monthly">Monthly — ৳199</option><option value="yearly">Yearly — ৳1,990</option></select></label>
              <button onClick={requestPremium} disabled={busy==="premium"} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{busy==="premium" ? <Loader2 className="animate-spin" size={17}/> : null}Request Premium</button>
            </div>
            <div className="mt-4 flex gap-2 text-xs leading-5 text-slate-500"><ShieldCheck size={16} className="shrink-0"/> No payment is collected until a secure payment provider is configured.</div>
          </section>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <BadgeCheck size={18} className="text-emerald-600"/>
          All promotions are reviewed and must be clearly labelled. User information is not used for sensitive or behavioural ad targeting.
          <span className="ml-auto"><ArrowUpRight size={16}/></span>
        </div>
      </section>
    </main>
  );
}
