"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Conversation = { id: string; user_a: string; user_b: string; created_at: string };
type Message = { id: string; conversation_id: string; sender_id: string; body: string; media_path: string | null; created_at: string; read_at: string | null };
type Profile = { user_id: string; username: string; display_name: string };

export default function MessagesPage() {
  const [userId, setUserId] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const loadConversations = useCallback(async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { setNotice("Sign in to use GLOBORA Messages."); return; }
    setUserId(auth.user.id);
    const { data, error } = await supabase.schema("globorabook").from("conversations")
      .select("id,user_a,user_b,created_at").order("created_at", { ascending: false });
    if (error) { setNotice(error.message); return; }
    const rows = (data || []) as Conversation[];
    setConversations(rows);
    if (!selected && rows[0]) setSelected(rows[0].id);
  }, [selected]);

  const loadMessages = useCallback(async () => {
    if (!selected) { setMessages([]); return; }
    const { data, error } = await supabase.schema("globorabook").from("messages")
      .select("id,conversation_id,sender_id,body,media_path,created_at,read_at")
      .eq("conversation_id", selected).order("created_at", { ascending: true }).limit(200);
    if (error) { setNotice(error.message); return; }
    setMessages((data || []) as Message[]);
    const unread = (data || []).filter(m => m.sender_id !== userId && !m.read_at).map(m => m.id);
    if (unread.length) {
      const { error: readError } = await supabase.schema("globorabook").from("messages")
        .update({ read_at: new Date().toISOString() }).in("id", unread);
      if (readError) setNotice(readError.message);
    }
  }, [selected, userId]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);
  useEffect(() => { void loadMessages(); }, [loadMessages]);
  useEffect(() => {
    if (!selected) return;
    const channel = supabase.channel("book-messages-" + selected)
      .on("postgres_changes", { event: "*", schema: "globorabook", table: "messages", filter: "conversation_id=eq." + selected }, () => { void loadMessages(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [selected, loadMessages]);

  async function findPeople(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = search.trim();
    if (term.length < 2) { setNotice("Enter at least two characters."); return; }
    const { data, error } = await supabase.schema("globorabook").from("profiles")
      .select("user_id,username,display_name").eq("profile_visibility", "public")
      .or("username.ilike.%"+term+"%,display_name.ilike.%"+term+"%")
      .neq("user_id", userId).limit(15);
    setProfiles((data || []) as Profile[]);
    setNotice(error?.message || "");
  }

  async function openConversation(otherUserId: string) {
    setBusy(true);
    const { data, error } = await supabase.schema("globorabook").rpc("start_conversation", { p_other_user_id: otherUserId });
    if (error) setNotice(error.message);
    else { setSelected(String(data)); setNotice(""); await loadConversations(); }
    setBusy(false);
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || (!draft.trim() && !file)) return;
    setBusy(true);
    let mediaPath: string | null = null;
    if (file) {
      const allowed = ["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime"];
      if (!allowed.includes(file.type) || file.size > 100 * 1024 * 1024) {
        setNotice("Choose a supported image/video file up to 100 MB."); setBusy(false); return;
      }
      const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
      mediaPath = userId + "/" + selected + "/" + crypto.randomUUID() + "." + ext;
      const { error: uploadError } = await supabase.storage.from("globora-media").upload(mediaPath, file, { contentType: file.type, upsert: false });
      if (uploadError) { setNotice(uploadError.message); setBusy(false); return; }
    }
    const { error } = await supabase.schema("globorabook").from("messages").insert({
      conversation_id: selected, sender_id: userId, body: draft.trim(), media_path: mediaPath
    });
    if (error) {
      if (mediaPath) await supabase.storage.from("globora-media").remove([mediaPath]);
      setNotice(error.message);
    } else {
      setDraft(""); setFile(null); setNotice(""); await loadMessages();
    }
    setBusy(false);
  }

  async function mediaUrl(path: string) {
    const { data, error } = await supabase.storage.from("globora-media").createSignedUrl(path, 300);
    if (error) setNotice(error.message);
    else if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b bg-white px-4 py-4"><div className="mx-auto flex max-w-5xl justify-between"><Link href="/book" className="font-bold">GLOBORA Book</Link><Link href="/din">GLOBORADin</Link></div></header>
    <div className="mx-auto grid max-w-5xl gap-5 px-4 py-6 md:grid-cols-[280px_1fr]">
      <aside className="space-y-4 rounded-2xl border bg-white p-4">
        <h1 className="text-xl font-bold">Messages</h1>
        <form onSubmit={findPeople} className="space-y-2"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a public member" className="w-full rounded-lg border p-2"/><button disabled={busy} className="w-full rounded-lg bg-indigo-600 p-2 text-white">Search people</button></form>
        {profiles.map(p=><button key={p.user_id} disabled={busy} onClick={()=>void openConversation(p.user_id)} className="block w-full rounded-lg border p-2 text-left"><b>{p.display_name}</b><small className="block text-slate-500">@{p.username}</small></button>)}
        <div className="border-t pt-3"><h2 className="mb-2 font-semibold">Your conversations</h2>{conversations.map(c=><button key={c.id} onClick={()=>setSelected(c.id)} className={"mb-2 block w-full rounded-lg p-2 text-left text-sm "+(selected===c.id?"bg-indigo-100":"bg-slate-50")}>{c.user_a===userId?c.user_b:c.user_a}</button>)}{!conversations.length&&<p className="text-sm text-slate-500">No conversations yet.</p>}</div>
      </aside>
      <section className="flex min-h-[65vh] flex-col rounded-2xl border bg-white p-4">
        <h2 className="border-b pb-3 font-semibold">Conversation</h2>
        {notice&&<p role="status" className="my-2 rounded-lg bg-amber-50 p-2 text-sm">{notice}</p>}
        <div className="flex-1 space-y-3 overflow-y-auto py-4">{messages.map(m=><div key={m.id} className={"max-w-[85%] rounded-xl p-3 "+(m.sender_id===userId?"ml-auto bg-indigo-100":"bg-slate-100")}><p className="whitespace-pre-wrap break-words">{m.body}</p>{m.media_path&&<button onClick={()=>void mediaUrl(m.media_path!)} className="mt-2 text-sm underline">Open attached media</button>}<time className="mt-1 block text-xs text-slate-500">{new Date(m.created_at).toLocaleString()}</time></div>)}</div>
        <form onSubmit={sendMessage} className="space-y-2 border-t pt-3"><textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={10000} rows={2} placeholder="Write a message…" className="w-full rounded-lg border p-3"/><div className="flex flex-wrap items-center justify-between gap-2"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={e=>setFile(e.target.files?.[0]||null)} className="max-w-full text-sm"/><button disabled={busy||!selected||(!draft.trim()&&!file)} className="rounded-lg bg-indigo-600 px-5 py-2 text-white disabled:opacity-50">{busy?"Sending…":"Send"}</button></div>{file&&<p className="text-xs text-slate-500">Attached: {file.name}</p>}</form>
      </section>
    </div>
  </main>;
}
