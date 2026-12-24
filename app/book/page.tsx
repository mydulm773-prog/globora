"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Post = { id: string; author_id: string; body: string; created_at: string; display_name: string; likes: number; liked: boolean; comments: { id: string; body: string; author_id: string }[] };

export default function GloboraBookPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [draft, setDraft] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const loadFeed = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id ?? null;
    setUserId(uid);
    const { data: rows, error } = await supabase.schema("globorabook").from("posts")
      .select("id,author_id,body,created_at")
      .eq("visibility", "public").eq("moderation_status", "approved")
      .order("created_at", { ascending: false }).limit(50);
    if (error) { setNotice(error.message); setPosts([]); setLoading(false); return; }
    const postRows = rows || [];
    const authorIds = [...new Set(postRows.map(row => row.author_id))];
    const postIds = postRows.map(row => row.id);
    const [profileResult, likeResult, myLikeResult, commentResult] = await Promise.all([
      authorIds.length ? supabase.schema("globorabook").from("profiles").select("user_id,display_name").in("user_id", authorIds) : Promise.resolve({ data: [], error: null }),
      postIds.length ? supabase.schema("globorabook").from("post_likes").select("post_id").in("post_id", postIds) : Promise.resolve({ data: [], error: null }),
      uid && postIds.length ? supabase.schema("globorabook").from("post_likes").select("post_id").eq("user_id", uid).in("post_id", postIds) : Promise.resolve({ data: [], error: null }),
      postIds.length ? supabase.schema("globorabook").from("post_comments").select("id,post_id,author_id,body").in("post_id", postIds).order("created_at", { ascending: true }) : Promise.resolve({ data: [], error: null })
    ]);
    const names = new Map((profileResult.data || []).map((p: {user_id:string;display_name:string}) => [p.user_id, p.display_name]));
    const counts = new Map<string, number>();
    for (const like of likeResult.data || []) counts.set(like.post_id, (counts.get(like.post_id) || 0) + 1);
    const mine = new Set((myLikeResult.data || []).map((like: {post_id:string}) => like.post_id));
    const comments = new Map<string, {id:string;body:string;author_id:string}[]>();
    for (const comment of commentResult.data || []) {
      const list = comments.get(comment.post_id) || [];
      list.push({ id: comment.id, body: comment.body, author_id: comment.author_id });
      comments.set(comment.post_id, list);
    }
    setPosts(postRows.map(row => ({
      ...row, display_name: names.get(row.author_id) || "GLOBORA member",
      likes: counts.get(row.id) || 0, liked: mine.has(row.id), comments: comments.get(row.id) || []
    })));
    setNotice([profileResult, likeResult, myLikeResult, commentResult].find(result => result.error)?.error?.message || "");
    setLoading(false);
  }, []);

  useEffect(() => { void loadFeed(); }, [loadFeed]);

  async function publishPost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || !draft.trim()) { setNotice("Sign in and write a post first."); return; }
    setBusy(true);
    const { error } = await supabase.schema("globorabook").from("posts").insert({
      author_id: userId, body: draft.trim(), visibility: "public", moderation_status: "pending"
    });
    setNotice(error ? error.message : "Post submitted for moderation. It will appear publicly after approval.");
    if (!error) { setDraft(""); await loadFeed(); }
    setBusy(false);
  }

  async function toggleLike(post: Post) {
    if (!userId) { setNotice("Please sign in to like posts."); return; }
    setBusy(true);
    const result = post.liked
      ? await supabase.schema("globorabook").from("post_likes").delete().eq("post_id", post.id).eq("user_id", userId)
      : await supabase.schema("globorabook").from("post_likes").insert({ post_id: post.id, user_id: userId });
    setNotice(result.error?.message || "");
    if (!result.error) await loadFeed();
    setBusy(false);
  }

  async function addComment(post: Post) {
    if (!userId) { setNotice("Please sign in to comment."); return; }
    const body = commentDrafts[post.id]?.trim() || "";
    if (!body) return;
    setBusy(true);
    const { error } = await supabase.schema("globorabook").from("post_comments").insert({
      post_id: post.id, author_id: userId, body, moderation_status: "pending"
    });
    setNotice(error ? error.message : "Comment submitted for moderation.");
    if (!error) { setCommentDrafts(old => ({ ...old, [post.id]: "" })); await loadFeed(); }
    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white"><div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4"><Link href="/" className="text-xl font-bold">GLOBORA <span className="text-blue-600">Book</span></Link><Link href="/din" className="text-sm text-indigo-600">GLOBORADin</Link></div></header>
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <section className="rounded-3xl bg-gradient-to-r from-blue-950 to-indigo-800 p-7 text-white"><p className="text-xs font-semibold uppercase tracking-widest text-blue-200">GLOBORA social</p><h1 className="mt-2 text-3xl font-bold">Share what matters.</h1><p className="mt-2 text-blue-100">Posts, conversations, and community—stored securely in your GLOBORA account.</p></section>
        {notice && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm">{notice}</p>}
        <form onSubmit={publishPost} className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="font-semibold">Create a post</h2><textarea value={draft} onChange={e => setDraft(e.target.value)} maxLength={10000} rows={4} placeholder="What would you like to share?" className="w-full rounded-xl border p-3"/><div className="flex items-center justify-between"><span className="text-xs text-slate-500">New posts are reviewed before public display.</span><button disabled={busy || !userId || !draft.trim()} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Please wait…" : "Publish post"}</button></div></form>
        <section className="space-y-4"><div><h2 className="text-2xl font-bold">Community feed</h2><p className="text-sm text-slate-500">Approved public posts from GLOBORA members.</p></div>
          {loading ? <p>Loading feed…</p> : posts.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-slate-500">No approved posts yet. Be the first to share something.</p> : posts.map(post => <article key={post.id} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h3 className="font-semibold">{post.display_name}</h3><time className="text-xs text-slate-500">{new Date(post.created_at).toLocaleString()}</time></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">Public</span></div><p className="whitespace-pre-wrap break-words">{post.body}</p><div className="flex items-center gap-4 border-y py-2 text-sm"><button disabled={busy || !userId} onClick={() => void toggleLike(post)} className={post.liked ? "font-semibold text-blue-700" : "text-slate-600"}>{post.liked ? "Liked" : "Like"} · {post.likes}</button><span className="text-slate-500">{post.comments.length} comments</span></div><div className="space-y-2">{post.comments.map(comment => <p key={comment.id} className="rounded-xl bg-slate-50 p-3 text-sm">{comment.body}</p>)}</div>{userId && <div className="flex gap-2"><input value={commentDrafts[post.id] || ""} onChange={e => setCommentDrafts(old => ({...old,[post.id]:e.target.value}))} maxLength={5000} placeholder="Write a comment…" className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm"/><button disabled={busy || !(commentDrafts[post.id] || "").trim()} onClick={() => void addComment(post)} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Send</button></div>}</article>)}
        </section>
      </div>
    </main>
  );
}
