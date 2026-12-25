"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Notification = {
  id: string;
  actor_id: string | null;
  notification_type: string;
  entity_type: string | null;
  entity_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  read_at: string | null;
};

const labels: Record<string, string> = {
  follow_request: "sent you a follow request",
  follow_accepted: "accepted your follow request",
  post_like: "liked your post",
  post_comment: "commented on your post",
  message: "sent you a message",
};

export default function NotificationsPage() {
  const [userId, setUserId] = useState("");
  const [items, setItems] = useState<Notification[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("Loading notifications…");

  const load = useCallback(async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      setUserId("");
      setItems([]);
      setNotice("Sign in to view your GLOBORA Book notifications.");
      return;
    }
    setUserId(auth.user.id);
    const { data, error } = await supabase.schema("globorabook")
      .from("notifications")
      .select("id,actor_id,notification_type,entity_type,entity_id,payload,created_at,read_at")
      .eq("recipient_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      setNotice(error.message);
      return;
    }
    setItems((data || []) as Notification[]);
    setNotice(data?.length ? "" : "You’re all caught up. New activity will appear here.");
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel("book-notifications-" + userId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "globorabook",
        table: "notifications",
        filter: "recipient_id=eq." + userId,
      }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, load]);

  async function markRead(id: string) {
    setBusy(true);
    const { error } = await supabase.schema("globorabook")
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("recipient_id", userId);
    if (error) setNotice(error.message);
    else {
      setItems(old => old.map(item => item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
    }
    setBusy(false);
  }

  async function markAllRead() {
    if (!userId) return;
    setBusy(true);
    const now = new Date().toISOString();
    const { error } = await supabase.schema("globorabook")
      .from("notifications")
      .update({ read_at: now })
      .eq("recipient_id", userId)
      .is("read_at", null);
    if (error) setNotice(error.message);
    else setItems(old => old.map(item => item.read_at ? item : { ...item, read_at: now }));
    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/book" className="text-xl font-bold">GLOBORA <span className="text-blue-600">Book</span></Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/messages" className="text-blue-700">Messages</Link>
            <Link href="/auth">Account</Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <div className="flex items-center justify-between gap-3">
          <div><h1 className="text-2xl font-bold">Notifications</h1><p className="text-sm text-slate-500">Your latest GLOBORA Book activity.</p></div>
          {userId && items.some(item => !item.read_at) && <button disabled={busy} onClick={() => void markAllRead()} className="rounded-xl border bg-white px-3 py-2 text-sm font-semibold disabled:opacity-50">Mark all read</button>}
        </div>
        {!userId && <Link href="/auth" className="inline-block rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Sign in</Link>}
        {notice && <p role="status" className="rounded-xl border bg-white p-4 text-sm text-slate-600">{notice}</p>}
        <section className="divide-y rounded-2xl border bg-white shadow-sm">
          {items.map(item => (
            <article key={item.id} className={"flex items-start justify-between gap-3 p-4 " + (!item.read_at ? "bg-blue-50/60" : "")}>
              <div className="min-w-0">
                <p className="text-sm font-medium">{labels[item.notification_type] || "sent you an update"}</p>
                <time className="mt-1 block text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</time>
              </div>
              {!item.read_at && <button disabled={busy} onClick={() => void markRead(item.id)} className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50">Mark read</button>}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
