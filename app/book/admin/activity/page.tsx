"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../../lib/supabase";

type Activity = {
  id: string;
  actor_id: string | null;
  event_type: string;
  target_user_id: string | null;
  entity_id: string | null;
  created_at: string;
};

const labels: Record<string, string> = {
  account_created: "Account created",
  post_created: "Published a post",
  post_liked: "Liked a post",
  comment_created: "Commented on a post",
  follow_requested: "Sent a follow request",
  follow_accepted: "Accepted a follow request",
};

export default function AdminActivityPage() {
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [rows, setRows] = useState<Activity[]>([]);
  const [filter, setFilter] = useState("all");
  const [isAdmin, setIsAdmin] = useState(false);

  const load = useCallback(async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      setNotice("Sign in with an administrator account to view activity.");
      setLoading(false);
      return;
    }
    if (auth.user.app_metadata?.role !== "admin") {
      setNotice("Administrator access is required.");
      setLoading(false);
      return;
    }
    setIsAdmin(true);
    let query = supabase.schema("globorabook")
      .from("admin_activity_events")
      .select("id,actor_id,event_type,target_user_id,entity_id,created_at")
      .order("created_at", { ascending: false })
      .limit(250);
    if (filter !== "all") query = query.eq("event_type", filter);
    const { data, error } = await query;
    if (error) setNotice(error.message);
    else { setRows(data || []); setNotice(""); }
    setLoading(false);
  }, [filter]);

  useEffect(() => { void load(); }, [load]);

  const counts = rows.reduce<Record<string, number>>((acc, row) => {
    acc[row.event_type] = (acc[row.event_type] || 0) + 1;
    return acc;
  }, {});

  if (loading) return <main className="p-6">Loading activity…</main>;
  if (!isAdmin) return <main className="min-h-screen bg-slate-50 p-6"><section className="mx-auto max-w-xl rounded-2xl bg-white p-6"><h1 className="text-xl font-bold">GLOBORA Activity</h1><p className="my-3 text-sm">{notice}</p><Link href="/book" className="text-blue-700 underline">Back to Book</Link></section></main>;

  return <main className="min-h-screen bg-slate-50 p-4 text-slate-900">
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="rounded-2xl border bg-white p-5">
        <Link href="/book" className="text-sm text-blue-700">← GLOBORA Book</Link>
        <h1 className="mt-2 text-2xl font-bold">User Activity & Audit</h1>
        <p className="mt-1 text-sm text-slate-600">Recent account and public social actions. This is an audit feed, not live screen or private-message monitoring.</p>
        <p className="mt-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-900">Privacy: this page never displays passwords, private messages, message contents, private media, search contents, IP addresses, or device fingerprints.</p>
      </header>
      {notice && <p role="status" className="rounded-xl border bg-white p-3 text-sm">{notice}</p>}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <article className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Events shown</p><p className="text-2xl font-bold">{rows.length}</p></article>
        <article className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Accounts created</p><p className="text-2xl font-bold">{counts.account_created || 0}</p></article>
        <article className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Posts published</p><p className="text-2xl font-bold">{counts.post_created || 0}</p></article>
        <article className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Likes</p><p className="text-2xl font-bold">{counts.post_liked || 0}</p></article>
        <article className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Comments</p><p className="text-2xl font-bold">{counts.comment_created || 0}</p></article>
        <article className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Follow actions</p><p className="text-2xl font-bold">{(counts.follow_requested || 0) + (counts.follow_accepted || 0)}</p></article>
      </section>
      <section className="rounded-2xl border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">Recent activity</h2>
          <div className="flex gap-2">
            <select aria-label="Filter activity" value={filter} onChange={e => { setLoading(true); setFilter(e.target.value); }} className="rounded-lg border p-2 text-sm">
              <option value="all">All activity</option>
              {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <button onClick={() => { setLoading(true); void load(); }} className="rounded-lg border px-3 py-2 text-sm">Refresh</button>
          </div>
        </div>
        <div className="mt-3 divide-y">
          {rows.length ? rows.map(row => <article key={row.id} className="py-3 text-sm">
            <p className="font-medium">{labels[row.event_type] || row.event_type}</p>
            <p className="mt-1 break-all text-xs text-slate-500">User ID: {row.actor_id || "Account unavailable"}{row.target_user_id ? " · Related user: " + row.target_user_id : ""}</p>
            <p className="mt-1 text-xs text-slate-500">{new Date(row.created_at).toLocaleString()}</p>
          </article>) : <p className="py-6 text-sm text-slate-500">No matching activity events found.</p>}
        </div>
      </section>
      <footer className="text-xs text-slate-500">Only events recorded after this migration is installed will appear. Older activity is not reconstructed.</footer>
    </div>
  </main>;
}
