"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function OfficeLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive && data.session) router.replace("/office");
    });
    return () => { alive = false; };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      router.replace("/office");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "লগইন করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="office-login-page">
      <section className="office-login-card">
        <div className="office-login-mark">G</div>
        <p className="office-login-kicker">GLOBORA WORKSPACE</p>
        <h1>GLOBORA Office-এ লগইন</h1>
        <p className="office-login-subtitle">আপনার ইমেইল ও পাসওয়ার্ড দিয়ে নিরাপদে প্রবেশ করুন।</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="office-email">ইমেইল</label>
          <div className="office-login-input"><Mail size={18}/><input id="office-email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com"/></div>
          <label htmlFor="office-password">পাসওয়ার্ড</label>
          <div className="office-login-input"><LockKeyhole size={18}/><input id="office-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="আপনার পাসওয়ার্ড"/></div>
          {message && <p className="office-login-error" role="alert">{message}</p>}
          <button className="office-login-submit" type="submit" disabled={busy}>{busy ? "লগইন হচ্ছে…" : "লগইন করুন"}</button>
        </form>
        <p className="office-login-security"><ShieldCheck size={15}/> Supabase Authentication দ্বারা সুরক্ষিত</p>
        <p className="office-login-note">আপনার পাসওয়ার্ড শুধু Supabase-এ যাচাই হয়; GLOBORA এটি সংরক্ষণ করে না।</p>
      </section>
      <style jsx>{`
        .office-login-page{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at top left,#e9edff,transparent 42%),#f5f7fc;font-family:Arial,sans-serif;color:#1b2a4a}
        .office-login-card{width:100%;max-width:420px;background:#fff;border:1px solid #e8edf6;border-radius:22px;padding:34px;box-shadow:0 20px 65px #293e6812}
        .office-login-mark{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(140deg,#6886ff,#3e4dce);color:#fff;font-size:30px;font-weight:900}
        .office-login-kicker{margin:20px 0 8px;color:#6679dc;font-size:10px;font-weight:800;letter-spacing:2px}
        h1{font-size:25px;margin:0 0 9px}.office-login-subtitle{font-size:13px;line-height:1.6;color:#7f8ba2;margin:0 0 25px}
        label{display:block;font-size:12px;font-weight:700;margin:16px 0 8px}
        .office-login-input{height:47px;border:1px solid #e2e8f2;border-radius:10px;display:flex;align-items:center;gap:10px;padding:0 13px;color:#8995aa}
        .office-login-input:focus-within{border-color:#687be7;box-shadow:0 0 0 3px #687be71a}
        .office-login-input input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#243352;font-size:13px}
        .office-login-submit{width:100%;height:47px;margin-top:23px;border-radius:10px;background:linear-gradient(135deg,#637af2,#4652d2);color:#fff;font-size:13px;font-weight:800}
        .office-login-submit:disabled{opacity:.65;cursor:wait}
        .office-login-error{padding:10px 12px;background:#fff0f1;color:#b42335;border-radius:8px;font-size:12px;line-height:1.5}
        .office-login-security{display:flex;justify-content:center;align-items:center;gap:6px;margin:22px 0 7px;color:#438a70;font-size:11px}
        .office-login-note{text-align:center;color:#9aa4b5;font-size:10px;line-height:1.5;margin:0}
        @media(max-width:480px){.office-login-card{padding:27px 22px}}
      `}</style>
    </main>
  );
}
