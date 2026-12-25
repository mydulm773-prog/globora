"use client";

import { useEffect, useState, type FormEvent } from "react";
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
  const [phoneStep,setPhoneStep]=useState(false);
  const [phone,setPhone]=useState("");
  const [otp,setOtp]=useState("");
  const [phoneVerified,setPhoneVerified]=useState(false);

  useEffect(() => {
    let active = true;
    async function loadPhoneStatus() {
      const { data, error } = await supabase.auth.getUser();
      if (!active || error || !data.user) return;
      const verified = Boolean(data.user.phone_confirmed_at);
      setPhoneVerified(verified);
      setPhone(data.user.phone || "");
      setPhoneStep(!verified);
    }
    void loadPhoneStatus();
    return () => { active = false; };
  }, []);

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
        if (data.session) {
          setPhoneStep(true);
          setNotice("Account created. Now verify your mobile number. Email/password remains your sign-in method.");
        } else {
          setNotice("Account request received. Confirm your email first. Then sign in here to complete phone verification. Check Inbox and Spam; use Resend confirmation email if needed.");
        }
      } else {
        const {data,error}=await supabase.auth.signInWithPassword({email:normalized,password});
        if(error) throw error;
        const verified = Boolean(data.user.phone_confirmed_at);
        setPhoneVerified(verified);
        setPhone(data.user.phone || "");
        setPhoneStep(!verified);
        setNoticeKind("success");
        setNotice(verified
          ? "Signed in successfully. Phone Verified. Continue to your GLOBORABook feed."
          : "Signed in successfully. Verify your mobile number to complete account setup.");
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

  async function sendPhoneOtp(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const normalized = phone.replace(/[\\s()-]/g, "");
      if (!/^\\+[1-9]\\d{7,14}$/.test(normalized)) {
        throw new Error("Enter a valid international number with country code, e.g. +8801XXXXXXXXX. Include + and digits only; maximum 15 digits after +.");
      }
      const { error } = await supabase.auth.updateUser({ phone: normalized });
      if (error) throw error;
      setPhone(normalized);
      setOtp("");
      setNoticeKind("success");
      setNotice("OTP request submitted. If the SMS provider is configured for this destination, enter the 6-digit code sent to your phone. You may need to wait before requesting another code.");
    } catch (err) {
      setNoticeKind("error");
      setNotice(err instanceof Error ? err.message : "Could not request SMS code. Check that Supabase Phone Auth and an SMS provider are configured.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyPhoneOtp(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const normalized = phone.replace(/[\\s()-]/g, "");
      if (!/^\\+[1-9]\\d{7,14}$/.test(normalized)) {
        throw new Error("Enter the phone number in international format first.");
      }
      if (!/^\\d{6}$/.test(otp.trim())) {
        throw new Error("Enter the 6-digit verification code.");
      }
      const { error } = await supabase.auth.verifyOtp({
        phone: normalized,
        token: otp.trim(),
        type: "phone_change"
      });
      if (error) {
        throw new Error("Wrong or expired OTP. Check the code and try again.");
      }
      const { data } = await supabase.auth.getUser();
      const verified = Boolean(data.user?.phone_confirmed_at);
      setPhoneVerified(verified);
      setPhoneStep(!verified);
      setOtp("");
      setNoticeKind(verified ? "success" : "error");
      setNotice(verified
        ? "Phone Verified. Your email/password sign-in remains unchanged."
        : "The code was accepted, but phone verification is not yet reflected on the account. Refresh and check again.");
    } catch (err) {
      setNoticeKind("error");
      setNotice(err instanceof Error ? err.message : "Phone verification failed.");
    } finally {
      setBusy(false);
    }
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
        {!phoneStep && <form onSubmit={submit} className="mt-7 space-y-5">
          {mode==="signup"&&<label className="block text-base text-slate-500">Display name<input required maxLength={80} autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} className="mt-3 w-full rounded-2xl border border-slate-300 px-5 py-4 text-lg text-slate-900 outline-none focus:border-blue-500"/></label>}
          <label className="block text-base text-slate-500">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-3 w-full rounded-2xl border border-slate-300 px-5 py-4 text-lg text-slate-900 outline-none focus:border-blue-500"/></label>
          <label className="block text-base text-slate-500">Password<input required minLength={8} type="password" autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} className="mt-3 w-full rounded-2xl border border-slate-300 px-5 py-4 text-lg text-slate-900 outline-none focus:border-blue-500"/></label>
          <button disabled={busy} className="rounded-xl bg-blue-600 px-7 py-4 text-lg font-semibold text-white disabled:opacity-50">{busy?"Please wait…":mode==="signup"?"Create account":"Sign in"}</button>
        </form>}
        {phoneStep && !phoneVerified && <section className="mt-7 space-y-5 rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <div><h3 className="text-xl font-semibold text-slate-900">Phone verification</h3><p className="mt-1 text-sm text-slate-600">Enter a mobile number in international format. Country calling codes are supported in E.164 format (for example, +880 for Bangladesh, +1 for the US/Canada, +44 for the UK). Phone is used only for verification, not as your login method.</p></div>
          <form onSubmit={sendPhoneOtp} className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">Mobile number with country code<input type="tel" required autoComplete="tel" placeholder="+8801XXXXXXXXX" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900"/></label>
            <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy?"Please wait…":"Send SMS OTP"}</button>
          </form>
          <form onSubmit={verifyPhoneOtp} className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">6-digit OTP<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={e=>setOtp(e.target.value.replace(/\\D/g,""))} placeholder="Enter verification code" className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900"/></label>
            <button disabled={busy || otp.length!==6} className="w-full rounded-xl border border-blue-300 bg-white px-5 py-3 font-semibold text-blue-700 disabled:opacity-50">{busy?"Please wait…":"Verify OTP"}</button>
          </form>
          <button type="button" onClick={()=>{setPhoneStep(false);setNotice("");}} className="text-sm font-medium text-blue-700 underline">Back to account</button>
        </section>}
        {phoneVerified && <div className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><p className="font-semibold text-emerald-800">Phone Verified</p><p className="mt-1 text-sm text-emerald-700">Your phone number is verified. Email and password remain your sign-in method.</p><Link href="/book" className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white">Continue to GLOBORABook</Link></div>}
        {!phoneStep && <button type="button" disabled={resending||busy||!email.trim()} onClick={()=>void resend()} className="mt-4 block rounded-xl border border-blue-200 px-5 py-3 font-semibold text-blue-700 disabled:opacity-40">{resending?"Sending…":"Resend confirmation email"}</button>}
        {notice&&<p role="status" className={"mt-5 rounded-xl p-4 text-sm "+(noticeKind==="success"?"bg-emerald-50 text-emerald-800":noticeKind==="error"?"bg-rose-50 text-rose-800":"bg-blue-50 text-blue-800")}>{notice}</p>}
        <p className="mt-5 text-sm text-slate-500">Use your own email. Email confirmation may be required. SMS delivery requires a configured provider and may incur provider charges.</p>
        <Link href="/book" className="mt-6 inline-block text-sm font-semibold text-blue-700">Continue to GLOBORABook</Link>
      </div>
    </section>
  </main>;
}
