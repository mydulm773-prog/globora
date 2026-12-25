"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type Settings = {
  email_notifications: boolean; follow_notifications: boolean; message_notifications: boolean;
  activity_notifications: boolean; theme: "light"|"dark"|"system"; language: "en"|"bn";
};
type Blocked = { blocked_id: string; created_at: string; username: string|null; display_name: string|null };
type MfaFactorView = { id: string; friendly_name?: string|null; factor_type: string; status: string };
const defaults: Settings = { email_notifications:true, follow_notifications:true, message_notifications:true, activity_notifications:true, theme:"system", language:"en" };

export default function BookSettingsPage() {
  const [userId,setUserId]=useState("");
  const [email,setEmail]=useState("");
  const [phone,setPhone]=useState("");
  const [settings,setSettings]=useState<Settings>(defaults);
  const [blocks,setBlocks]=useState<Blocked[]>([]);
  const [newEmail,setNewEmail]=useState("");
  
  const [mfaFactors,setMfaFactors]=useState<MfaFactorView[]>([]);
  const [mfaFactorId,setMfaFactorId]=useState("");
  const [mfaQr,setMfaQr]=useState("");
  const [mfaSecret,setMfaSecret]=useState("");
  const [mfaCode,setMfaCode]=useState("");
  const [deletePhrase,setDeletePhrase]=useState("");
  const [deleteConfirm,setDeleteConfirm]=useState(false);
  const [newPassword,setNewPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("Loading settings…");

  const load=useCallback(async()=>{
    const {data,error}=await supabase.auth.getUser();
    if(error||!data.user){setNotice("Sign in to manage your GLOBORA Book settings.");return;}
    const user=data.user; setUserId(user.id); setEmail(user.email||""); setPhone(user.phone||"");
    const factors=await supabase.auth.mfa.listFactors();
    if(!factors.error) setMfaFactors([...(factors.data.totp||[]),...(factors.data.phone||[])]);
    const [prefs,blocked]=await Promise.all([
      supabase.schema("globorabook").from("user_settings").select("email_notifications,follow_notifications,message_notifications,activity_notifications,theme,language").eq("user_id",user.id).maybeSingle(),
      supabase.schema("globorabook").from("blocks").select("blocked_id,created_at").eq("blocker_id",user.id).order("created_at",{ascending:false})
    ]);
    if(prefs.error) setNotice(prefs.error.message);
    else setSettings({...defaults,...(prefs.data||{})});
    if(blocked.error) setNotice(blocked.error.message);
    const ids=(blocked.data||[]).map(x=>x.blocked_id);
    if(ids.length){
      const {data:people,error:peopleError}=await supabase.schema("globorabook").from("profiles").select("user_id,username,display_name").in("user_id",ids);
      if(peopleError) setNotice(peopleError.message);
      const map=new Map((people||[]).map(p=>[p.user_id,p]));
      setBlocks((blocked.data||[]).map(x=>({blocked_id:x.blocked_id,created_at:x.created_at,username:map.get(x.blocked_id)?.username||null,display_name:map.get(x.blocked_id)?.display_name||null})));
    } else setBlocks([]);
    setNotice("");
  },[]);
  useEffect(()=>{void load()},[load]);

  async function savePrefs(){
    if(!userId)return; setBusy(true);
    const {error}=await supabase.schema("globorabook").from("user_settings").upsert({user_id:userId,...settings,updated_at:new Date().toISOString()},{onConflict:"user_id"});
    setNotice(error?error.message:"Settings saved to your GLOBORA account.");
    if(!error){
      document.documentElement.dataset.theme=settings.theme;
      document.documentElement.lang=settings.language;
      localStorage.setItem("globorabook-theme",settings.theme);
      localStorage.setItem("globorabook-language",settings.language);
    }
    setBusy(false);
  }
  async function updateEmail(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);
    const {error}=await supabase.auth.updateUser({email:newEmail.trim().toLowerCase()});
    setNotice(error?error.message:"Email change requested. Check the confirmation message(s) sent by Supabase before the new address takes effect.");
    setBusy(false);
  }
  async function updatePassword(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);
    const {error}=await supabase.auth.updateUser({password:newPassword});
    setNotice(error?error.message:"Password updated successfully. Use the new password next time you sign in.");
    if(!error){setNewPassword("")}
    setBusy(false);
  }
  async function unblock(id:string){
    setBusy(true);
    const {error}=await supabase.schema("globorabook").from("blocks").delete().eq("blocker_id",userId).eq("blocked_id",id);
    setNotice(error?error.message:"Account unblocked.");
    if(!error) await load();
    setBusy(false);
  }
  async function signOut(){
    setBusy(true);const {error}=await supabase.auth.signOut();
    setNotice(error?error.message:"Signed out.");
    if(!error) window.location.href="/auth";
    setBusy(false);
  }
  const toggle=(key:keyof Settings,value:boolean|string)=>setSettings(old=>({...old,[key]:value}));

  async function enrollMfa(){
    setBusy(true); const {data,error}=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"GLOBORA Book authenticator"});
    if(error) setNotice(error.message);
    else {setMfaFactorId(data.id);setMfaQr(data.totp.qr_code);setMfaSecret(data.totp.secret);setNotice("Scan QR with an authenticator app, then verify its current code.");}
    setBusy(false);
  }
  async function verifyMfa(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);
    const {data:challenge,error:ce}=await supabase.auth.mfa.challenge({factorId:mfaFactorId});
    if(ce){setNotice(ce.message);setBusy(false);return;}
    const {error}=await supabase.auth.mfa.verify({factorId:mfaFactorId,challengeId:challenge.id,code:mfaCode});
    setNotice(error?error.message:"Two-factor authentication enabled.");
    if(!error){setMfaQr("");setMfaSecret("");setMfaCode("");const f=await supabase.auth.mfa.listFactors();if(!f.error)setMfaFactors([...(f.data.totp||[]),...(f.data.phone||[])]);}
    setBusy(false);
  }
  async function removeMfa(id:string){
    setBusy(true);const {error}=await supabase.auth.mfa.unenroll({factorId:id});
    setNotice(error?error.message:"Authenticator factor removed.");
    if(!error){const f=await supabase.auth.mfa.listFactors();if(!f.error)setMfaFactors([...(f.data.totp||[]),...(f.data.phone||[])]);}
    setBusy(false);
  }
  async function exportData(){
    setBusy(true);const {data,error}=await supabase.functions.invoke("book-data-export",{body:{}});
    if(error)setNotice(error.message);
    else {const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="globora-complete-account-export.json";a.click();URL.revokeObjectURL(url);setNotice("Complete Book and Din account export prepared.");}
    setBusy(false);
  }
  async function deleteAccount(){
    if(deletePhrase!=="DELETE MY GLOBORA BOOK ACCOUNT"){setNotice("Confirmation phrase does not match.");return;}
    setBusy(true);const {error}=await supabase.functions.invoke("book-account-delete",{body:{confirmation:deletePhrase}});
    if(error){setNotice(error.message);setBusy(false);return;}
    await supabase.auth.signOut({scope:"local"});window.location.href="/";
  }
  async function signOutEverywhere(){
    setBusy(true);const {error}=await supabase.auth.signOut({scope:"global"});
    setNotice(error?error.message:"Signed out from all sessions.");
    if(!error)window.location.href="/auth";
    setBusy(false);
  }


  if(!userId) return <main className="min-h-screen bg-slate-50 p-6 text-slate-900"><section className="mx-auto max-w-xl rounded-2xl border bg-white p-6"><h1 className="text-2xl font-bold">GLOBORA Book Settings</h1><p className="my-4 text-sm">{notice}</p><Link className="text-blue-700 underline" href="/auth">Sign in</Link></section></main>;
  return <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900">
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex items-center justify-between rounded-2xl border bg-white p-4"><div><Link href="/book" className="text-sm font-semibold text-blue-700">← GLOBORA Book</Link><h1 className="mt-1 text-2xl font-bold">Settings</h1></div><Link href="/notifications" className="text-sm text-blue-700">Notifications</Link></header>
      {notice&&<p role="status" className="rounded-xl border bg-white p-3 text-sm">{notice}</p>}
      <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Account</h2><p className="text-sm">Signed in as <b>{email}</b></p><p className="text-sm">Phone: {phone||"Not added"} · Verification status is managed by Supabase Auth.</p>
        <form onSubmit={updateEmail} className="grid gap-2 border-t pt-3"><label className="text-sm font-medium">Change email address<input type="email" required value={newEmail} onChange={e=>setNewEmail(e.target.value)} placeholder={email} className="mt-1 w-full rounded-lg border p-3"/></label><button disabled={busy||!newEmail.trim()} className="w-fit rounded-lg bg-blue-700 px-4 py-2 text-sm text-white">Request email change</button><p className="text-xs text-slate-500">The new address is not active until Supabase email confirmation is completed.</p></form>
      </section>
      <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Security</h2><form onSubmit={updatePassword} className="grid gap-2"><label className="text-sm">New password<input type="password" minLength={8} required autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label><button disabled={busy||newPassword.length<8} className="w-fit rounded-lg bg-slate-900 px-4 py-2 text-sm text-white">Update password</button></form><p className="text-xs text-slate-500">Use a unique password. Multi-factor authentication is not enabled here until an authenticator factor is configured and verified.</p><button disabled={busy} onClick={()=>void signOut()} className="rounded-lg border px-4 py-2 text-sm">Sign out of this device</button>
        <button disabled={busy} onClick={()=>void signOutEverywhere()} className="rounded-lg border border-amber-300 px-4 py-2 text-sm text-amber-800">Sign out from all devices</button>
        <div className="border-t pt-3"><h3 className="font-semibold">Two-Factor Authentication</h3>{mfaFactors.map(f=><div key={f.id} className="flex items-center justify-between py-2 text-sm"><span>{f.friendly_name||f.factor_type} · {f.status}</span><button disabled={busy} onClick={()=>void removeMfa(f.id)} className="text-rose-700 underline">Remove</button></div>)}{!mfaFactors.some(f=>f.status==="verified")&&!mfaQr&&<button disabled={busy} onClick={()=>void enrollMfa()} className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white">Set up authenticator app</button>}{mfaQr&&<form onSubmit={verifyMfa} className="grid gap-2"><img src={mfaQr} alt="Authenticator QR code" className="h-44 w-44"/><p className="break-all text-xs">Manual setup key: {mfaSecret}</p><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={e=>setMfaCode(e.target.value)} placeholder="6-digit authenticator code" className="rounded-lg border p-3"/><button disabled={busy||mfaCode.length!==6} className="w-fit rounded-lg bg-blue-700 px-4 py-2 text-sm text-white">Verify and enable 2FA</button></form>}</div>
</section>
      <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Privacy & blocked accounts</h2><p className="text-sm text-slate-600">Your profile visibility can also be changed from the profile section on the Book page.</p>{blocks.length?blocks.map(b=><div key={b.blocked_id} className="flex items-center justify-between gap-3 border-t pt-3"><span className="text-sm">{b.display_name||"GLOBORA member"} {b.username?"@"+b.username:""}</span><button disabled={busy} onClick={()=>void unblock(b.blocked_id)} className="rounded-lg border px-3 py-2 text-xs">Unblock</button></div>):<p className="text-sm text-slate-500">No blocked accounts.</p>}</section>
      <section className="space-y-4 rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Notifications</h2>{([["email_notifications","Email notifications"],["follow_notifications","Follow activity"],["message_notifications","Message notifications"],["activity_notifications","Likes, comments and other activity"]] as const).map(([key,label])=><label key={key} className="flex items-center justify-between gap-3 text-sm"><span>{label}</span><input type="checkbox" checked={settings[key]} onChange={e=>toggle(key,e.target.checked)}/></label>)}</section>
      <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Appearance & language</h2><label className="grid gap-1 text-sm">Theme<select value={settings.theme} onChange={e=>toggle("theme",e.target.value)} className="rounded-lg border p-3"><option value="system">System default</option><option value="light">Light</option><option value="dark">Dark</option></select></label><label className="grid gap-1 text-sm">Language<select value={settings.language} onChange={e=>toggle("language",e.target.value)} className="rounded-lg border p-3"><option value="en">English</option><option value="bn">বাংলা</option></select></label><button disabled={busy} onClick={()=>void savePrefs()} className="w-fit rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white">Save preferences</button></section>
      <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="text-lg font-bold">Help & account controls</h2><Link href="/messages" className="block text-sm text-blue-700 underline">Messages and support contact</Link><Link href="/book" className="block text-sm text-blue-700 underline">Report content from the Book feed</Link>
        <button disabled={busy} onClick={()=>void exportData()} className="rounded-lg border px-4 py-2 text-sm">Download all my GLOBORA data (Book + Din, JSON)</button>
        <div className="border-t border-rose-200 pt-3"><h3 className="font-semibold text-rose-700">Delete GLOBORA Book account</h3><p className="text-xs text-slate-600">This permanently deletes your Supabase account and linked account data. This cannot be undone.</p><button type="button" onClick={()=>setDeleteConfirm(v=>!v)} className="mt-2 rounded-lg border border-rose-300 px-4 py-2 text-sm text-rose-700">{deleteConfirm?"Cancel deletion":"Request permanent deletion"}</button>{deleteConfirm&&<div className="mt-3 grid gap-2"><label className="text-sm">Type exactly: DELETE MY GLOBORA BOOK ACCOUNT<input value={deletePhrase} onChange={e=>setDeletePhrase(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label><button disabled={busy||deletePhrase!=="DELETE MY GLOBORA BOOK ACCOUNT"} onClick={()=>void deleteAccount()} className="w-fit rounded-lg bg-rose-700 px-4 py-2 text-sm text-white">Permanently delete account</button></div>}</div>
</section>
    </div>
  </main>;
}
