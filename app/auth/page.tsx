"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function AuthPage() {
  const [mode,setMode]=useState<"signup"|"login">("signup");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [phone,setPhone]=useState("");
  const [otp,setOtp]=useState("");
  const [step,setStep]=useState<"account"|"email"|"phone"|"done">("account");
  const [busy,setBusy]=useState(false);
  const [resendBusy,setResendBusy]=useState(false);
  const [notice,setNotice]=useState("");

  async function submitAccount(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice("");
    try {
      if(mode==="signup") {
        const {data,error}=await supabase.auth.signUp({
          email:email.trim().toLowerCase(),
          password,
          options:{emailRedirectTo:window.location.origin+"/auth/confirm"}
        });
        if(error) throw error;
        if(data.session) { setStep("phone"); setNotice("Email account created. Verify your mobile number to finish setup."); }
        else { setStep("email"); setNotice("Confirmation email requested. Open the link sent to your inbox, then return here to verify your mobile number."); }
      } else {
        const {data,error}=await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
        if(error) throw error;
        if(data.user.phone_confirmed_at) {
          setStep("done");
          setNotice("You are signed in. Your mobile number is already verified.");
        } else {
          setStep("phone");
          setNotice("Signed in with email and password. Complete mobile verification to finish setup.");
        }
      }
    } catch(err) {setNotice(err instanceof Error?err.message:"Authentication failed.");}
    finally {setBusy(false);}
  }

  async function resendConfirmation() {
    const normalized=email.trim().toLowerCase();
    if(!normalized) { setNotice("Enter your email address first."); return; }
    setResendBusy(true); setNotice("");
    try {
      const {error}=await supabase.auth.resend({
        type:"signup",
        email:normalized,
        options:{emailRedirectTo:window.location.origin+"/auth/confirm"}
      });
      if(error) throw error;
      setStep("email");
      setNotice("If this address has an unconfirmed account, a new confirmation email has been requested. Check Inbox and Spam.");
    } catch(err) {
      setNotice(err instanceof Error?err.message:"Could not resend confirmation email.");
    } finally { setResendBusy(false); }
  }

  async function sendPhoneOtp(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice("");
    try {
      const normalized=phone.replace(/[\s()-]/g,"");
      if(!/^\+[1-9]\d{7,14}$/.test(normalized)) throw new Error("Use international format, e.g. +8801XXXXXXXXX.");
      const {error}=await supabase.auth.updateUser({phone:normalized});
      if(error) throw error;
      setPhone(normalized); setStep("phone"); setNotice("SMS verification code requested. Enter the code sent to your phone.");
    } catch(err) {setNotice(err instanceof Error?err.message:"Could not request SMS code.");}
    finally {setBusy(false);}
  }

  async function verifyPhone(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice("");
    try {
      const {error}=await supabase.auth.verifyOtp({phone:phone.replace(/[\s()-]/g,""),token:otp.trim(),type:"phone_change"});
      if(error) throw error;
      setStep("done");
      setNotice("Phone number verified successfully. Email/password remains your sign-in method.");
    } catch(err) {setNotice(err instanceof Error?err.message:"Phone verification failed.");}
    finally {setBusy(false);}
  }

  return <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-900"><section className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-xl sm:p-8">
    <Link href="/" className="text-sm font-semibold text-indigo-700">← GLOBORA</Link>
    <h1 className="mt-5 text-2xl font-bold">GLOBORA Account</h1>
    <p className="mt-1 text-sm text-slate-500">Email and password sign-in, email confirmation, and separate phone verification.</p>
    {step==="account"&&<><div className="mt-6 flex rounded-xl bg-slate-100 p-1"><button type="button" onClick={()=>setMode("signup")} className={"flex-1 rounded-lg p-2 text-sm "+(mode==="signup"?"bg-white shadow":"")}>Create account</button><button type="button" onClick={()=>setMode("login")} className={"flex-1 rounded-lg p-2 text-sm "+(mode==="login"?"bg-white shadow":"")}>Sign in</button></div><form onSubmit={submitAccount} className="mt-5 space-y-3"><label className="block text-sm font-medium">Email<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label><label className="block text-sm font-medium">Password<input type="password" required minLength={8} autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label><button disabled={busy} className="w-full rounded-xl bg-indigo-700 p-3 font-semibold text-white disabled:opacity-50">{busy?"Please wait…":mode==="signup"?"Create account":"Sign in"}</button></form></>}
    {step==="email"&&<div className="mt-6 space-y-3"><p className="rounded-xl bg-indigo-50 p-4 text-sm">Check your email and open the confirmation link. The link must point back to this GLOBORA site.</p><button onClick={()=>{setStep("account");setMode("login");}} className="w-full rounded-xl border p-3">Back to sign in</button></div>}
    {step==="phone"&&<><div className="mt-6 space-y-3 rounded-xl bg-indigo-50 p-4"><p className="text-sm font-semibold">Email confirmation</p><p className="text-sm text-slate-600">Account email: {email || "Enter your email on the account form"}.</p><button type="button" disabled={resendBusy||busy||!email.trim()} onClick={()=>void resendConfirmation()} className="w-full rounded-xl border border-indigo-200 bg-white p-3 text-sm font-semibold text-indigo-700 disabled:opacity-50">{resendBusy?"Sending…":"Resend confirmation email"}</button><button type="button" onClick={()=>setStep("account")} className="w-full rounded-xl border p-3 text-sm">Back to email and password</button></div><form onSubmit={sendPhoneOtp} className="mt-6 space-y-3"><label className="block text-sm font-medium">Mobile number (international format)<input type="tel" required placeholder="+8801XXXXXXXXX" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label><button disabled={busy} className="w-full rounded-xl bg-indigo-700 p-3 font-semibold text-white">Send SMS code</button></form><form onSubmit={verifyPhone} className="mt-4 space-y-3"><label className="block text-sm font-medium">SMS verification code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,""))} className="mt-1 w-full rounded-xl border p-3"/></label><button disabled={busy||otp.length<6} className="w-full rounded-xl border p-3 font-semibold">Verify phone</button></form></>}
    {step==="done"&&<div className="mt-6 space-y-3"><p className="rounded-xl bg-emerald-50 p-4 text-sm">Your GLOBORA Account is ready. Email/password is your login method; phone is used only for verification.</p><Link href="/book" className="block w-full rounded-xl bg-indigo-700 p-3 text-center font-semibold text-white">Continue to GLOBORA Book</Link></div>}
    {mode==="signup"&&<button type="button" disabled={resendBusy||busy||!email.trim()} onClick={()=>void resendConfirmation()} className="mt-3 w-full rounded-xl border border-indigo-200 p-3 text-sm font-semibold text-indigo-700 disabled:opacity-50">{resendBusy?"Sending…":"Resend confirmation email"}</button>}{notice&&<p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm">{notice}</p>}
  </section></main>;
}
