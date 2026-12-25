"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

export default function BookAccountPage() {
  const [mode,setMode]=useState<"signup"|"login">("signup");
  const [displayName,setDisplayName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [resending,setResending]=useState(false);
  const [notice,setNotice]=useState("");
  const [noticeKind,setNoticeKind]=useState<"info"|"success"|"error">("info");

  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice("");
    try {
      const normalized=email.trim().toLowerCase();
      if(mode==="signup") {
        const {data,error}=await supabase.auth.signUp({
          email:normalized,password,
          options:{
            data:{display_name:displayName.trim()},
            emailRedirectTo:window.location.origin+"/auth/confirm"
          }
        });
        if(error) throw error;
        setNoticeKind("success");
        setNotice(data.session
          ? "Account created. You can now sign in."
          : "Account request received. Check your email Inbox and Spam for the confirmation link. If it does not arrive, use Resend confirmation email.");
      } else {
        const {error}=await supabase.auth.signInWithPassword({email:normalized,password});
        if(error) throw error;
        setNoticeKind("success");
        setNotice("Signed in successfully. Continue to your GLOBORABook feed.");
      }
    } catch(err) {
      setNoticeKind("error");
      setNotice(err instanceof Error?err.message:"Could not complete account request.");
    } finally { setBusy(false); }
  }

  async function resend() {
    const normalized=email.trim().toLowerCase();
    if(!normalized) { setNoticeKind("error"); setNotice("Enter your email address first."); return; }
    setResending(true); setNotice("");
    try {
      const {error}=await supabase.auth.resend({
        type:"signup",email:normalized,
        options:{emailRedirectTo:window.location.origin+"/auth/confirm"}
      });
      if(error) throw error;
      setNoticeKind("success");
      setNotice("Confirmation email resend requested. Check Inbox and Spam. If no email arrives, the Supabase email/SMTP configuration must be checked.");
    } catch(err) {
      setNoticeKind("error");
      setNotice(err instanceof Error?err.message:"Could not request another confirmation email.");
    } finally { setResending(false); }
  }

  return <main className="min-h-screen bg-slate-100 text-slate-900">
    <header className="bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-6 text-white">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-wide">GLOBORABOOK</h1><p className="text-sm opacity-90">A community built around you</p></div>
        <span className="text-sm">Independent account</span>
      </div>
    </header>
    <section className="mx-auto max-w-2xl px-4 py-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <h2 className="text-3xl font-semibold">Welcome to GLOBORABOOK</h2>
        <p className="mt-4 text-lg text-slate-500">This is an independent social network account.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" onClick={()=>{setMode("login");setNotice("");}} className={"rounded-xl px-6 py-3 font-medium "+(mode==="login"?"bg-blue-600 text-white":"bg-slate-100")}>Sign in</button>
          <button type="button" onClick={()=>{setMode("signup");setNotice("");}} className={"rounded-xl px-6 py-3 font-medium "+(mode==="signup"?"bg-blue-600 text-white":"bg-slate-100")}>Create account</button>
        </div>
        <form onSubmit={submit} className="mt-7 space-y-5">
          {mode==="signup"&&<label className="block text-base text-slate-500">Display name<input required maxLength={80} autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} className="mt-3 w-full rounded-2xl border border-slate-300 px-5 py-4 text-lg text-slate-900 outline-none focus:border-blue-500"/></label>}
          <label className="block text-base text-slate-500">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-3 w-full rounded-2xl border border-slate-300 px-5 py-4 text-lg text-slate-900 outline-none focus:border-blue-500"/></label>
          <label className="block text-base text-slate-500">Password<input required minLength={8} type="password" autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} className="mt-3 w-full rounded-2xl border border-slate-300 px-5 py-4 text-lg text-slate-900 outline-none focus:border-blue-500"/></label>
          <button disabled={busy} className="rounded-xl bg-blue-600 px-7 py-4 text-lg font-semibold text-white disabled:opacity-50">{busy?"Please wait…":mode==="signup"?"Create account":"Sign in"}</button>
        </form>
        <button type="button" disabled={resending||busy||!email.trim()} onClick={()=>void resend()} className="mt-4 block rounded-xl border border-blue-200 px-5 py-3 font-semibold text-blue-700 disabled:opacity-40">{resending?"Sending…":"Resend confirmation email"}</button>
        {notice&&<p role="status" className={"mt-5 rounded-xl p-4 text-sm "+(noticeKind==="success"?"bg-emerald-50 text-emerald-800":noticeKind==="error"?"bg-rose-50 text-rose-800":"bg-blue-50 text-blue-800")}>{notice}</p>}
        <p className="mt-5 text-sm text-slate-500">Use your own email. Email confirmation may be required.</p>
        <Link href="/book" className="mt-6 inline-block text-sm font-semibold text-blue-700">Continue to GLOBORABook</Link>
      </div>
    </section>
  </main>;
}
