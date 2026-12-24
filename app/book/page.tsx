"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Profile = { user_id: string; username: string; display_name: string; bio: string; profile_visibility: "private" | "public" };
type Post = { id: string; author_id: string; body: string; media_path: string | null; created_at: string; display_name: string; likes: number; liked: boolean; comments: { id: string; body: string; author_id: string }[] };
type FollowRequest = { id: string; requester_id: string; target_id: string; status: string; created_at: string };

export default function GloboraBookPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [verifiedPhone, setVerifiedPhone] = useState("");
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profileSearch, setProfileSearch] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [requests, setRequests] = useState<FollowRequest[]>([]);
  const [draft, setDraft] = useState("");
  const [postMedia, setPostMedia] = useState<File | null>(null);
  const [bioDraft, setBioDraft] = useState("");
  const [displayDraft, setDisplayDraft] = useState("");
  const [visibilityDraft, setVisibilityDraft] = useState<"private" | "public">("private");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const loadFeed = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id ?? null;
    setUserId(uid);
    setPhoneVerified(Boolean(auth.user?.phone_confirmed_at));
    setVerifiedPhone(auth.user?.phone || "");
    if (uid) {
      const [ownProfile, followRows] = await Promise.all([
        supabase.schema("globorabook").from("profiles").select("user_id,username,display_name,bio,profile_visibility").eq("user_id", uid).maybeSingle(),
        supabase.schema("globorabook").from("follow_requests").select("id,requester_id,target_id,status,created_at").or(`requester_id.eq.${uid},target_id.eq.${uid}`).order("created_at", { ascending: false }).limit(100)
      ]);
      if (ownProfile.data) {
        setProfile(ownProfile.data as Profile);
        setBioDraft(ownProfile.data.bio || "");
        setDisplayDraft(ownProfile.data.display_name || "");
        setVisibilityDraft(ownProfile.data.profile_visibility);
      }
      setRequests((followRows.data || []) as FollowRequest[]);
      if (ownProfile.error || followRows.error) setNotice(ownProfile.error?.message || followRows.error?.message || "");
    } else {
      setProfile(null); setRequests([]);
    }
    const { data: rows, error } = await supabase.schema("globorabook").from("posts")
      .select("id,author_id,body,media_path,created_at")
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
      postIds.length ? supabase.schema("globorabook").from("post_comments").select("id,post_id,author_id,body").in("post_id", postIds).eq("moderation_status", "approved").order("created_at", { ascending: true }) : Promise.resolve({ data: [], error: null })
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
    const firstError = [profileResult, likeResult, myLikeResult, commentResult].find(result => result.error)?.error;
    if (firstError) setNotice(firstError.message);
    setLoading(false);
  }, []);

  useEffect(() => { void loadFeed(); }, [loadFeed]);

  async function searchProfiles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) { setNotice("Sign in to discover public profiles."); return; }
    const term = profileSearch.trim();
    if (term.length < 2) { setNotice("Enter at least 2 characters to search."); return; }
    const { data, error } = await supabase.schema("globorabook").from("profiles")
      .select("user_id,username,display_name,bio,profile_visibility")
      .eq("profile_visibility", "public")
      .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
      .neq("user_id", userId).limit(20);
    setProfiles((data || []) as Profile[]);
    setNotice(error?.message || (data?.length ? "" : "No public profiles found."));
  }

  async function createProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || !phoneVerified || !verifiedPhone) {
      setNotice("Verify your mobile number with SMS before creating your GLOBORA Book profile.");
      return;
    }
    const username = usernameDraft.trim().toLowerCase();
    const first = firstName.trim();
    const middle = middleName.trim();
    const last = lastName.trim();
    const displayName = [first, middle, last].filter(Boolean).join(" ");
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      setNotice("Username must be 3–30 characters and use lowercase letters, numbers or underscores.");
      return;
    }
    if (!first || !last) {
      setNotice("Enter your first and last name.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.schema("globorabook").from("profiles").insert({
      user_id: userId,
      username,
      display_name: displayName.slice(0, 80),
      first_name: first,
      middle_name: middle,
      last_name: last,
      phone_number: verifiedPhone,
      bio: "",
      profile_visibility: "private"
    });
    setNotice(error ? (error.code === "23505" ? "That username or phone number is already in use. Choose another username." : error.message) : "Your GLOBORA Book profile is ready.");
    if (!error) await loadFeed();
    setBusy(false);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || !profile) return;
    setBusy(true);
    const { error } = await supabase.schema("globorabook").from("profiles").update({
      display_name: displayDraft.trim(), bio: bioDraft.trim(), profile_visibility: visibilityDraft, updated_at: new Date().toISOString()
    }).eq("user_id", userId);
    setNotice(error?.message || "Profile updated.");
    if (!error) await loadFeed();
    setBusy(false);
  }

  async function follow(targetId: string) {
    if (!userId) { setNotice("Please sign in to follow members."); return; }
    setBusy(true);
    const { error } = await supabase.schema("globorabook").from("follow_requests").insert({
      requester_id: userId, target_id: targetId, status: "pending"
    });
    setNotice(error ? (error.code === "23505" ? "A follow request already exists." : error.message) : "Follow request sent.");
    if (!error) await loadFeed();
    setBusy(false);
  }

  async function respondToFollow(request: FollowRequest, status: "accepted" | "declined") {
    setBusy(true);
    const { error } = await supabase.schema("globorabook").from("follow_requests").update({ status }).eq("id", request.id);
    setNotice(error?.message || `Follow request ${status}.`);
    if (!error) await loadFeed();
    setBusy(false);
  }

  async function publishPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || (!draft.trim() && !postMedia)) { setNotice("Sign in and add text or media first."); return; }
    setBusy(true);
    let mediaPath: string | null = null;
    if (postMedia) {
      const allowed = ["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime"];
      if (!allowed.includes(postMedia.type) || postMedia.size > 100 * 1024 * 1024) {
        setNotice("Choose a supported image/video up to 100 MB."); setBusy(false); return;
      }
      const ext = postMedia.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g,"") || "bin";
      mediaPath = userId + "/posts/" + crypto.randomUUID() + "." + ext;
      const { error: uploadError } = await supabase.storage.from("globora-media").upload(mediaPath, postMedia, { contentType: postMedia.type, upsert: false });
      if (uploadError) { setNotice(uploadError.message); setBusy(false); return; }
    }
    const { error } = await supabase.schema("globorabook").from("posts").insert({
      author_id: userId, body: draft.trim(), media_path: mediaPath, visibility: "public", moderation_status: "pending"
    });
    if (error && mediaPath) await supabase.storage.from("globora-media").remove([mediaPath]);
    setNotice(error ? error.message : "Post submitted for moderation. It will appear publicly after approval.");
    if (!error) { setDraft(""); setPostMedia(null); await loadFeed(); }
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

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || !reportTarget) { setNotice("Sign in to submit a report."); return; }
    setBusy(true);
    const post = posts.find(item => item.id === reportTarget);
    const { error } = await supabase.schema("globorabook").from("reports").insert({
      reporter_id: userId, reported_user_id: post?.author_id || null, post_id: reportTarget,
      reason: reportReason, details: reportDetails.trim(), status: "open"
    });
    setNotice(error?.message || "Report submitted to the GLOBORA moderation team.");
    if (!error) { setReportTarget(null); setReportDetails(""); }
    setBusy(false);
  }

  const incoming = requests.filter(r => r.target_id === userId && r.status === "pending");
  const outgoing = requests.filter(r => r.requester_id === userId && r.status === "pending");

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white"><div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4"><Link href="/" className="text-xl font-bold">GLOBORA <span className="text-blue-600">Book</span></Link><nav className="flex gap-4 text-sm"><Link href="/messages" className="text-blue-700">Messages</Link><Link href="/notifications" className="text-blue-700">Notifications</Link><Link href="/book/settings" className="text-blue-700">Settings</Link><Link href="/book/monetization" className="text-blue-700">Creator Studio</Link><Link href="/auth">Account</Link></nav></div></header>
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <section className="rounded-3xl bg-gradient-to-r from-blue-950 to-indigo-800 p-7 text-white"><p className="text-xs font-semibold uppercase tracking-widest text-blue-200">GLOBORA social</p><h1 className="mt-2 text-3xl font-bold">Share what matters.</h1><p className="mt-2 text-blue-100">Posts, profiles, follow requests and community—connected to your GLOBORA account.</p></section>
        {notice && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm">{notice}</p>}
        {userId && !profile && <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
          <div><h2 className="text-xl font-bold">Set up your GLOBORA Book profile</h2><p className="text-sm text-slate-500">Complete your name and verified mobile number to start using the community.</p></div>
          {!phoneVerified || !verifiedPhone ? <div className="rounded-xl bg-amber-50 p-4 text-sm">Your mobile number is not verified yet. <Link href="/auth" className="font-semibold text-blue-700 underline">Open Account verification</Link>, complete SMS verification, then return here.</div> : <form onSubmit={createProfile} className="grid gap-3">
            <label className="grid gap-1 text-sm">First name<input required maxLength={80} value={firstName} onChange={e=>setFirstName(e.target.value)} className="rounded-xl border p-3"/></label>
            <label className="grid gap-1 text-sm">Middle name (optional)<input maxLength={80} value={middleName} onChange={e=>setMiddleName(e.target.value)} className="rounded-xl border p-3"/></label>
            <label className="grid gap-1 text-sm">Last name<input required maxLength={80} value={lastName} onChange={e=>setLastName(e.target.value)} className="rounded-xl border p-3"/></label>
            <label className="grid gap-1 text-sm">Username<input required minLength={3} maxLength={30} pattern="[a-z0-9_]{3,30}" value={usernameDraft} onChange={e=>setUsernameDraft(e.target.value.toLowerCase())} placeholder="your_username" className="rounded-xl border p-3"/><span className="text-xs text-slate-500">3–30 lowercase letters, numbers or underscores.</span></label>
            <p className="text-xs text-slate-500">Verified phone: {verifiedPhone}</p>
            <button disabled={busy} className="w-fit rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Please wait…" : "Create Book profile"}</button>
          </form>}
        </section>}
        {userId && profile && <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
          <div><h2 className="text-xl font-bold">Your profile</h2><p className="text-sm text-slate-500">@{profile.username}</p></div>
          <form onSubmit={saveProfile} className="grid gap-3">
            <label className="grid gap-1 text-sm">Display name<input required maxLength={80} value={displayDraft} onChange={e=>setDisplayDraft(e.target.value)} className="rounded-xl border p-3"/></label>
            <label className="grid gap-1 text-sm">Bio<textarea maxLength={500} rows={3} value={bioDraft} onChange={e=>setBioDraft(e.target.value)} className="rounded-xl border p-3"/></label>
            <label className="grid gap-1 text-sm">Profile visibility<select value={visibilityDraft} onChange={e=>setVisibilityDraft(e.target.value as "private"|"public")} className="rounded-xl border p-3"><option value="private">Private</option><option value="public">Public</option></select></label>
            <button disabled={busy || !displayDraft.trim()} className="w-fit rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Save profile</button>
          </form>
        </section>}
        {userId && <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold">Discover members</h2>
          <form onSubmit={searchProfiles} className="flex gap-2"><input value={profileSearch} onChange={e=>setProfileSearch(e.target.value)} placeholder="Search username or display name" className="min-w-0 flex-1 rounded-xl border p-3"/><button className="rounded-xl bg-blue-600 px-4 font-semibold text-white">Search</button></form>
          {profiles.map(person=><div key={person.user_id} className="flex items-center justify-between gap-3 border-t pt-3"><div><p className="font-semibold">{person.display_name}</p><p className="text-xs text-slate-500">@{person.username} · {person.bio}</p></div><button disabled={busy || requests.some(r=>r.requester_id===userId && r.target_id===person.user_id && r.status==="pending") || requests.some(r=>r.requester_id===userId && r.target_id===person.user_id && r.status==="accepted")} onClick={()=>void follow(person.user_id)} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">{requests.some(r=>r.requester_id===userId && r.target_id===person.user_id && r.status==="accepted")?"Following":requests.some(r=>r.requester_id===userId && r.target_id===person.user_id && r.status==="pending")?"Requested":"Follow"}</button></div>)}
        </section>}
        {userId && (incoming.length>0 || outgoing.length>0) && <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="text-xl font-bold">Follow requests</h2>
          {incoming.map(request=><div key={request.id} className="flex items-center justify-between gap-3 border-t pt-3"><span className="text-sm">New follow request</span><div className="flex gap-2"><button disabled={busy} onClick={()=>void respondToFollow(request,"accepted")} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white">Accept</button><button disabled={busy} onClick={()=>void respondToFollow(request,"declined")} className="rounded-lg border px-3 py-2 text-sm">Decline</button></div></div>)}
          {outgoing.map(request=><p key={request.id} className="border-t pt-3 text-sm text-slate-500">Your follow request is pending.</p>)}
        </section>}
        <form onSubmit={publishPost} className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="font-semibold">Create a post</h2><textarea value={draft} onChange={e => setDraft(e.target.value)} maxLength={10000} rows={4} placeholder="What would you like to share?" className="w-full rounded-xl border p-3"/><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={e=>setPostMedia(e.target.files?.[0]||null)} className="block w-full text-sm"/>{postMedia&&<p className="text-xs text-slate-500">Attached: {postMedia.name}</p>}<div className="flex items-center justify-between"><span className="text-xs text-slate-500">New posts are reviewed before public display. Media up to 100 MB.</span><button disabled={busy || !userId || (!draft.trim() && !postMedia)} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Please wait…" : "Publish post"}</button></div></form>
        <section className="space-y-4"><div><h2 className="text-2xl font-bold">Community feed</h2><p className="text-sm text-slate-500">Approved public posts from GLOBORA members.</p></div>
          {loading ? <p>Loading feed…</p> : posts.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-slate-500">No approved posts yet. Be the first to share something.</p> : posts.map(post => <article key={post.id} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h3 className="font-semibold">{post.display_name}</h3><time className="text-xs text-slate-500">{new Date(post.created_at).toLocaleString()}</time></div><div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">Public</span>{userId && userId!==post.author_id && <button onClick={()=>setReportTarget(post.id)} className="text-xs text-rose-600 underline">Report</button>}</div></div><p className="whitespace-pre-wrap break-words">{post.body}</p>{post.media_path&&<button onClick={async()=>{const {data,error}=await supabase.storage.from("globora-media").createSignedUrl(post.media_path!,300);if(error)setNotice(error.message);else if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");}} className="text-sm text-blue-700 underline">Open attached media</button>}<div className="flex items-center gap-4 border-y py-2 text-sm"><button disabled={busy || !userId} onClick={() => void toggleLike(post)} className={post.liked ? "font-semibold text-blue-700" : "text-slate-600"}>{post.liked ? "Liked" : "Like"} · {post.likes}</button><span className="text-slate-500">{post.comments.length} comments</span></div><div className="space-y-2">{post.comments.map(comment => <p key={comment.id} className="rounded-xl bg-slate-50 p-3 text-sm">{comment.body}</p>)}</div>{userId && <div className="flex gap-2"><input value={commentDrafts[post.id] || ""} onChange={e => setCommentDrafts(old => ({...old,[post.id]:e.target.value}))} maxLength={5000} placeholder="Write a comment…" className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm"/><button disabled={busy || !(commentDrafts[post.id] || "").trim()} onClick={() => void addComment(post)} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Send</button></div>}</article>)}
        </section>
        {reportTarget && <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"><form onSubmit={submitReport} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl"><div className="flex justify-between"><h2 className="text-lg font-bold">Report this post</h2><button type="button" onClick={()=>setReportTarget(null)} aria-label="Close">✕</button></div><label className="grid gap-1 text-sm">Reason<select value={reportReason} onChange={e=>setReportReason(e.target.value)} className="rounded-lg border p-2"><option value="spam">Spam</option><option value="harassment">Harassment</option><option value="impersonation">Impersonation</option><option value="unsafe_content">Unsafe content</option><option value="other">Other</option></select></label><label className="grid gap-1 text-sm">Details<textarea value={reportDetails} onChange={e=>setReportDetails(e.target.value)} maxLength={2000} rows={3} className="rounded-lg border p-2"/></label><button disabled={busy} className="w-full rounded-xl bg-rose-600 py-2.5 font-semibold text-white">Submit report</button></form></div>}
      </div>
    </main>
  );
}
