"use client";

import { FormEvent, useEffect, useState } from "react";
import { officeSupabaseConfigured, supabase } from "@/lib/office-supabase";

export default function OfficeAuthGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!officeSupabaseConfigured) { setReady(true); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSignedIn(!!data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) setSignedIn(!!session);
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setMessage("Signed in to your private GLOBORA Office workspace.");
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (data.session) setMessage("Your GLOBORA Office account is ready.");
        else setMessage("Account created. Check your email to confirm your GLOBORA Office account, then sign in.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed.");
    } finally { setBusy(false); }
  };

  if (!ready) return <main style={shell}><p>Loading secure GLOBORA Office sign-in…</p></main>;
  if (!officeSupabaseConfigured) return <main style={shell}><section style={panel}><h1 style={heading}>GLOBORA Office setup required</h1><p style={subheading}>The separate Office Supabase project credentials are not available in this deployment. Sign-in is disabled until configuration is added.</p></section></main>;
  if (signedIn) return <>{children}<button onClick={async () => { await supabase.auth.signOut(); }} style={signOut}>Sign out of Office</button></>;

  return <main style={shell}>
    <section style={panel}>
      <div style={mark}>G</div>
      <p style={eyebrow}>GLOBORA · PRODUCTIVITY</p>
      <h1 style={heading}>GLOBORA Office</h1>
      <p style={subheading}>Sign in to your separate, private Office account.</p>
      <div style={tabs}>
        <button type="button" onClick={() => { setMode("signin"); setMessage(""); }} style={mode === "signin" ? activeTab : tab}>Sign in</button>
        <button type="button" onClick={() => { setMode("signup"); setMessage(""); }} style={mode === "signup" ? activeTab : tab}>Create account</button>
      </div>
      <form onSubmit={submit} style={form}>
        <label style={label}>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} style={field} placeholder="you@example.com"/></label>
        <label style={label}>Password<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={e => setPassword(e.target.value)} style={field} placeholder="At least 8 characters"/></label>
        <button disabled={busy} type="submit" style={submitButton}>{busy ? "Please wait…" : mode === "signin" ? "Sign in to Office" : "Create Office account"}</button>
      </form>
      {message && <p role="status" style={notice}>{message}</p>}
      <p style={footnote}>This account uses GLOBORA Office’s own authentication and database, separate from other GLOBORA products.</p>
    </section>
  </main>;
}

const shell: React.CSSProperties = { minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "linear-gradient(135deg,#071a36,#0b3d68)", fontFamily: "Arial,sans-serif" };
const panel: React.CSSProperties = { width: "min(100%,440px)", padding: 32, borderRadius: 22, background: "#fff", boxShadow: "0 24px 70px #0005" };
const mark: React.CSSProperties = { width: 48, height: 48, borderRadius: 15, display: "grid", placeItems: "center", background: "#0879c9", color: "white", fontSize: 26, fontWeight: 800 };
const eyebrow: React.CSSProperties = { color: "#0879c9", fontSize: 11, fontWeight: 800, letterSpacing: 2, marginTop: 24 };
const heading: React.CSSProperties = { color: "#10233d", fontSize: 30, margin: "8px 0" };
const subheading: React.CSSProperties = { color: "#63738a", lineHeight: 1.5 };
const tabs: React.CSSProperties = { display: "flex", gap: 8, margin: "24px 0 18px", background: "#f0f4f8", padding: 5, borderRadius: 12 };
const tab: React.CSSProperties = { flex: 1, border: 0, padding: 11, borderRadius: 9, background: "transparent", color: "#52657b", fontWeight: 700 };
const activeTab: React.CSSProperties = { ...tab, background: "#fff", color: "#0879c9", boxShadow: "0 1px 5px #10233d18" };
const form: React.CSSProperties = { display: "grid", gap: 16 };
const label: React.CSSProperties = { display: "grid", gap: 7, color: "#31445b", fontSize: 13, fontWeight: 700 };
const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "13px 14px", border: "1px solid #d8e1eb", borderRadius: 10, fontSize: 15, color: "#10233d" };
const submitButton: React.CSSProperties = { border: 0, borderRadius: 10, padding: 14, background: "#0879c9", color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer" };
const notice: React.CSSProperties = { padding: 12, background: "#edf7ff", color: "#14517d", borderRadius: 9, fontSize: 13, lineHeight: 1.5 };
const footnote: React.CSSProperties = { color: "#7b899a", fontSize: 11, lineHeight: 1.6, marginTop: 22 };
const signOut: React.CSSProperties = { position: "fixed", top: 12, right: 12, zIndex: 1000, padding: "8px 12px", borderRadius: 9, border: "1px solid #d6e1ec", background: "#fff", color: "#24415d", cursor: "pointer" };
