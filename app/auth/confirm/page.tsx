"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";

export default function ConfirmPage() {
 const params=useSearchParams();
 const [message,setMessage]=useState("Verifying your email confirmation…");
 useEffect(()=>{
  let active=true;
  async function confirm(){
   const code=params.get("code");
   if(code){
    const {error}=await supabase.auth.exchangeCodeForSession(code);
    if(active)setMessage(error?"This confirmation link is invalid or expired. Request a new confirmation email.":"Email confirmed. Your GLOBORA account is ready; sign in and complete phone verification.");
    return;
   }
   const {data,error}=await supabase.auth.getSession();
   if(active)setMessage(error?"Could not verify this confirmation link.":data.session?"Email confirmed. Your GLOBORA account is ready.":"Confirmation link is missing or expired.");
  }
  void confirm(); return ()=>{active=false;};
 },[params]);
 return <main className="min-h-screen bg-slate-950 px-4 py-16"><section className="mx-auto max-w-lg rounded-2xl bg-white p-7"><h1 className="text-2xl font-bold">GLOBORA Email Confirmation</h1><p role="status" className="mt-4 text-slate-700">{message}</p><Link href="/auth" className="mt-6 inline-block rounded-xl bg-indigo-700 px-5 py-3 text-white">Continue to account</Link></section></main>;
}
