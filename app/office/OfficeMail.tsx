"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/office-supabase";

type MailRow = { id: string; folder: string; from_address: string | null; to_addresses: string[]; subject: string; body_text: string; delivery_status: string; created_at: string };
export default function OfficeMail() {
  const [folder, setFolder] = useState<"inbox" | "sent" | "drafts">("inbox");
  const [rows, setRows] = useState<MailRow[]>([]);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [showCompose, setShowCompose] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Checking GLOBORA Mail…");
  const refresh = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setRows([]); setMessage("Sign in to access your mailbox."); return; }
    const { data, error } = await supabase.from("globora_office_mail_messages").select("id,folder,from_address,to_addresses,subject,body_text,delivery_status,created_at").eq("user_id", user.id).eq("folder", folder).order("created_at", { ascending: false }).limit(100);
    if (error) setMessage("Mailbox unavailable: " + error.message);
    else { setRows((data ?? []) as MailRow[]); setMessage((data ?? []).length + " messages · " + folder); }
  }, [folder]);
  useEffect(() => {
    void refresh();
    const { data } = supabase.auth.onAuthStateChange(() => { void refresh(); });
    return () => data.subscription.unsubscribe();
  }, [refresh]);
  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage("Sending through configured mail provider…");
    try {
      const response = await fetch("/api/office/mail/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, subject, text: body }) });
      const result = await response.json();
      if (!response.ok || !result.sent) throw new Error(result.error || "Mail sending failed.");
      setTo(""); setSubject(""); setBody(""); setShowCompose(false); setFolder("sent");
      setMessage(result.saved ? "Message sent and saved to Sent." : result.warning || "Message sent.");
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Mail sending failed."); }
    finally { setBusy(false); }
  };
  return <section className="office-mail">
    <div className="mail-toolbar">{(["inbox","sent","drafts"] as const).map(value => <button key={value} className={folder===value?"active":""} onClick={()=>setFolder(value)}>{value[0].toUpperCase()+value.slice(1)}</button>)}<button className="compose" onClick={()=>setShowCompose(v=>!v)}>Compose</button></div>
    {showCompose && <form className="mail-compose" onSubmit={send}><input type="email" required placeholder="To" value={to} onChange={e=>setTo(e.target.value)}/><input required maxLength={240} placeholder="Subject" value={subject} onChange={e=>setSubject(e.target.value)}/><textarea required maxLength={100000} placeholder="Write your email…" value={body} onChange={e=>setBody(e.target.value)}/><button disabled={busy}>{busy?"Sending…":"Send email"}</button></form>}
    <p role="status">{message}</p>
    {folder==="inbox" && rows.length===0 && <p>No incoming messages have synced yet. Connect an inbound mail provider/webhook to receive messages in this Inbox.</p>}
    {rows.map(row=><article key={row.id}><b>{row.subject || "(No subject)"}</b><small>{row.from_address || row.to_addresses.join(", ")} · {new Date(row.created_at).toLocaleString()} · {row.delivery_status}</small><p>{row.body_text}</p></article>)}
    <style jsx>{`.office-mail{padding:14px}.mail-toolbar{display:flex;gap:7px;flex-wrap:wrap}.mail-toolbar button,.mail-compose button{padding:8px 12px;border:1px solid #e5e9f1;border-radius:8px;background:white;color:#596782;font-size:11px}.mail-toolbar button.active{background:#eef1ff;color:#4c60d3}.mail-toolbar .compose,.mail-compose button{margin-left:auto;background:#4b60d2;color:white;border-color:#4b60d2}.mail-compose{display:grid;gap:8px;padding:12px 0}.mail-compose input,.mail-compose textarea{padding:10px;border:1px solid #dfe4ed;border-radius:7px;min-width:0}.mail-compose textarea{min-height:130px}.office-mail>p{font-size:12px;color:#77849a}.office-mail article{padding:12px 0;border-top:1px solid #edf0f5}.office-mail article b,.office-mail article small{display:block}.office-mail article b{font-size:13px}.office-mail article small{font-size:10px;color:#8b97aa;margin-top:5px}.office-mail article p{font-size:12px;white-space:pre-wrap}`}</style>
  </section>;
}
