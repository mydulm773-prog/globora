"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Profile = {
  user_id: string; username: string; display_name: string; headline: string;
  summary: string; location_label: string; visibility: "private" | "public";
  first_name: string | null; middle_name: string | null; last_name: string | null;
};
type Organization = { id: string; name: string; slug: string; description: string; website_url: string | null; verification_status: string };
type Connection = { id: string; requester_id: string; recipient_id: string; status: string; created_at: string };
type Job = { id: string; organization_id: string; created_by: string; title: string; description: string; location_label: string; work_type: string; status: string; created_at: string };

const db = () => supabase.schema("globoradin");

export default function GloboraDinPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [profileForm, setProfileForm] = useState({ username: "", display_name: "", headline: "", summary: "", location_label: "", visibility: "public" as "public" | "private", first_name: "", middle_name: "", last_name: "" });
  const [orgForm, setOrgForm] = useState({ name: "", slug: "", description: "", website_url: "" });
  const [jobForm, setJobForm] = useState({ organization_id: "", title: "", description: "", location_label: "", work_type: "remote" });

  const load = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id ?? null;
    setUserId(uid);
    if (!uid) {
      setProfile(null); setProfiles([]); setOrganizations([]); setConnections([]); setJobs([]);
      setLoading(false); return;
    }
    const [mine, people, orgs, links, openings] = await Promise.all([
      db().from("profiles").select("user_id,username,display_name,headline,summary,location_label,visibility,first_name,middle_name,last_name").eq("user_id", uid).maybeSingle(),
      db().from("profiles").select("user_id,username,display_name,headline,summary,location_label,visibility,first_name,middle_name,last_name").eq("visibility", "public").neq("user_id", uid).order("updated_at", { ascending: false }).limit(30),
      db().from("organizations").select("id,name,slug,description,website_url,verification_status").eq("owner_id", uid).order("created_at", { ascending: false }),
      db().from("connections").select("id,requester_id,recipient_id,status,created_at").or(`requester_id.eq.${uid},recipient_id.eq.${uid}`).order("created_at", { ascending: false }).limit(100),
      db().from("jobs").select("id,organization_id,created_by,title,description,location_label,work_type,status,created_at").eq("status", "open").order("created_at", { ascending: false }).limit(50)
    ]);
    if (mine.error) setMessage(mine.error.message);
    const own = mine.data as Profile | null;
    setProfile(own);
    if (own) setProfileForm({ username: own.username, display_name: own.display_name, headline: own.headline || "", summary: own.summary || "", location_label: own.location_label || "", visibility: own.visibility, first_name: own.first_name || "", middle_name: own.middle_name || "", last_name: own.last_name || "" });
    setProfiles((people.data || []) as Profile[]);
    setOrganizations((orgs.data || []) as Organization[]);
    setConnections((links.data || []) as Connection[]);
    setJobs((openings.data || []) as Job[]);
    const error = people.error || orgs.error || links.error || openings.error;
    if (error) setMessage(error.message);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setMessage(error ? error.message : "Signed in successfully.");
    if (!error) await load();
    setBusy(false);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) return;
    setBusy(true); setMessage("");
    const payload = { user_id: userId, username: profileForm.username.trim().toLowerCase(), display_name: profileForm.display_name.trim(), headline: profileForm.headline.trim(), summary: profileForm.summary.trim(), location_label: profileForm.location_label.trim(), visibility: profileForm.visibility, first_name: profileForm.first_name.trim() || null, middle_name: profileForm.middle_name.trim() || null, last_name: profileForm.last_name.trim() || null };
    const result = profile ? await db().from("profiles").update(payload).eq("user_id", userId) : await db().from("profiles").insert(payload);
    setMessage(result.error ? result.error.message : "Professional profile saved.");
    if (!result.error) await load();
    setBusy(false);
  }

  async function createOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!userId) return;
    setBusy(true); setMessage("");
    const { error } = await db().from("organizations").insert({ owner_id: userId, name: orgForm.name.trim(), slug: orgForm.slug.trim().toLowerCase(), description: orgForm.description.trim(), website_url: orgForm.website_url.trim() || null });
    setMessage(error ? error.message : "Organization profile created.");
    if (!error) { setOrgForm({ name: "", slug: "", description: "", website_url: "" }); await load(); }
    setBusy(false);
  }

  async function createJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!userId) return;
    setBusy(true); setMessage("");
    const { error } = await db().from("jobs").insert({ organization_id: jobForm.organization_id, created_by: userId, title: jobForm.title.trim(), description: jobForm.description.trim(), location_label: jobForm.location_label.trim(), work_type: jobForm.work_type, status: "open" });
    setMessage(error ? error.message : "Job published.");
    if (!error) { setJobForm({ organization_id: "", title: "", description: "", location_label: "", work_type: "remote" }); await load(); }
    setBusy(false);
  }

  async function connect(targetId: string) {
    if (!userId) return;
    setBusy(true); setMessage("");
    const { error } = await db().from("connections").insert({ requester_id: userId, recipient_id: targetId, status: "pending" });
    setMessage(error ? (error.code === "23505" ? "A connection request already exists." : error.message) : "Connection request sent.");
    if (!error) await load();
    setBusy(false);
  }

  async function updateConnection(link: Connection, status: "accepted" | "declined" | "cancelled") {
    setBusy(true); setMessage("");
    const { error } = await db().from("connections").update({ status }).eq("id", link.id);
    setMessage(error ? error.message : `Connection request ${status}.`);
    if (!error) await load();
    setBusy(false);
  }

  async function apply(job: Job) {
    if (!userId) return;
    setBusy(true); setMessage("");
    const { error } = await db().from("job_applications").insert({ job_id: job.id, applicant_id: userId, cover_letter: "", status: "pending" });
    setMessage(error ? (error.code === "23505" ? "You have already applied for this job." : error.message) : "Application submitted.");
    setBusy(false);
  }

  const incoming = connections.filter(c => c.recipient_id === userId && c.status === "pending");
  const outgoing = connections.filter(c => c.requester_id === userId && c.status === "pending");
  const accepted = connections.filter(c => c.status === "accepted");

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="text-xl font-bold tracking-tight">GLOBORA <span className="text-indigo-600">Din</span></Link>
          <nav className="flex flex-wrap gap-4 text-sm font-medium"><a href="#profile">Profile</a><a href="#organizations">Organizations</a><a href="#connections">Connections</a><a href="#jobs">Jobs</a></nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-7 px-4 py-8">
        <section className="rounded-3xl bg-gradient-to-r from-indigo-950 via-slate-900 to-blue-950 p-7 text-white sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-indigo-200">Professional social network</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-bold sm:text-5xl">Your professional world starts here.</h1>
          <p className="mt-4 max-w-2xl text-indigo-100">Build your professional identity, represent your organization, connect with people and discover career opportunities.</p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm"><a className="rounded-full bg-white px-5 py-2.5 font-semibold text-indigo-950" href="#profile">Create your profile</a><a className="rounded-full border border-white/40 px-5 py-2.5 font-semibold text-white" href="#connections">Find connections</a></div>
        </section>

        {message && <div role="status" className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm">{message}</div>}

        {!userId && !loading && <section className="rounded-2xl border bg-white p-6 shadow-sm"><h2 className="text-xl font-bold">Sign in to GLOBORADin</h2><p className="mt-1 text-sm text-slate-500">Sign in with your GLOBORA account to create a professional profile and connect.</p><form onSubmit={signIn} className="mt-4 grid gap-3 sm:grid-cols-2"><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" className="rounded-xl border p-3"/><input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password" className="rounded-xl border p-3"/><button disabled={busy} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50 sm:col-span-2">Sign in</button></form></section>}

        {userId && <section id="profile" className="scroll-mt-24 rounded-2xl border bg-white p-6 shadow-sm">
          <div className="mb-5"><p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">Professional identity</p><h2 className="mt-1 text-2xl font-bold">Professional Profile</h2><p className="text-sm text-slate-500">Your public profile helps people understand your work and experience. Phone details are not shown here.</p></div>
          <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-2">
            <input required minLength={3} maxLength={30} pattern="[a-z0-9_]+" value={profileForm.username} onChange={e=>setProfileForm(v=>({...v,username:e.target.value}))} placeholder="Username (a-z, 0-9, _)" className="rounded-xl border p-3"/>
            <input required maxLength={100} value={profileForm.display_name} onChange={e=>setProfileForm(v=>({...v,display_name:e.target.value}))} placeholder="Display name" className="rounded-xl border p-3"/>
            <input value={profileForm.first_name} onChange={e=>setProfileForm(v=>({...v,first_name:e.target.value}))} placeholder="First name" className="rounded-xl border p-3"/>
            <input value={profileForm.middle_name} onChange={e=>setProfileForm(v=>({...v,middle_name:e.target.value}))} placeholder="Middle name" className="rounded-xl border p-3"/>
            <input value={profileForm.last_name} onChange={e=>setProfileForm(v=>({...v,last_name:e.target.value}))} placeholder="Last name" className="rounded-xl border p-3"/>
            <input maxLength={180} value={profileForm.headline} onChange={e=>setProfileForm(v=>({...v,headline:e.target.value}))} placeholder="Professional headline" className="rounded-xl border p-3"/>
            <input maxLength={120} value={profileForm.location_label} onChange={e=>setProfileForm(v=>({...v,location_label:e.target.value}))} placeholder="Location" className="rounded-xl border p-3"/>
            <select value={profileForm.visibility} onChange={e=>setProfileForm(v=>({...v,visibility:e.target.value as "public"|"private"}))} className="rounded-xl border p-3"><option value="public">Public profile</option><option value="private">Private profile</option></select>
            <textarea maxLength={3000} rows={4} value={profileForm.summary} onChange={e=>setProfileForm(v=>({...v,summary:e.target.value}))} placeholder="About your professional experience" className="rounded-xl border p-3 sm:col-span-2"/>
            <button disabled={busy} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50 sm:col-span-2">{profile ? "Save profile" : "Create professional profile"}</button>
          </form>
        </section>}

        {userId && <section id="organizations" className="scroll-mt-24 rounded-2xl border bg-white p-6 shadow-sm">
          <div className="mb-5"><p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">Company & institution presence</p><h2 className="mt-1 text-2xl font-bold">Organization Profiles</h2><p className="text-sm text-slate-500">Create a page for your company, institution, team or organization.</p></div>
          {organizations.length > 0 && <div className="mb-5 grid gap-3 sm:grid-cols-2">{organizations.map(org=><article key={org.id} className="rounded-xl border p-4"><h3 className="font-semibold">{org.name}</h3><p className="text-xs text-slate-500">/{org.slug} · {org.verification_status}</p><p className="mt-2 text-sm">{org.description}</p>{org.website_url && <a className="mt-2 inline-block text-sm text-indigo-600 underline" href={org.website_url} target="_blank" rel="noreferrer">Website</a>}</article>)}</div>}
          <form onSubmit={createOrganization} className="grid gap-3 sm:grid-cols-2"><input required minLength={1} maxLength={160} value={orgForm.name} onChange={e=>setOrgForm(v=>({...v,name:e.target.value}))} placeholder="Organization name" className="rounded-xl border p-3"/><input required minLength={3} maxLength={80} pattern="[a-z0-9-]+" value={orgForm.slug} onChange={e=>setOrgForm(v=>({...v,slug:e.target.value}))} placeholder="Unique page address (e.g. globora-labs)" className="rounded-xl border p-3"/><input type="url" value={orgForm.website_url} onChange={e=>setOrgForm(v=>({...v,website_url:e.target.value}))} placeholder="Website URL (optional)" className="rounded-xl border p-3 sm:col-span-2"/><textarea maxLength={5000} rows={3} value={orgForm.description} onChange={e=>setOrgForm(v=>({...v,description:e.target.value}))} placeholder="Organization description" className="rounded-xl border p-3 sm:col-span-2"/><button disabled={busy} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50 sm:col-span-2">Create organization profile</button></form>
        </section>}

        {userId && <section id="connections" className="scroll-mt-24 rounded-2xl border bg-white p-6 shadow-sm">
          <div className="mb-5"><p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">Grow your network</p><h2 className="mt-1 text-2xl font-bold">Connections & Networking</h2><p className="text-sm text-slate-500">Discover public professional profiles and send connection requests.</p></div>
          <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Connections</p><p className="text-2xl font-bold">{accepted.length}</p></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Incoming requests</p><p className="text-2xl font-bold">{incoming.length}</p></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Sent requests</p><p className="text-2xl font-bold">{outgoing.length}</p></div></div>
          {incoming.length > 0 && <div className="mt-5"><h3 className="font-semibold">Incoming requests</h3><div className="mt-2 space-y-2">{incoming.map(link=><div key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"><span>Connection request</span><div className="flex gap-2"><button disabled={busy} onClick={()=>void updateConnection(link,"accepted")} className="rounded-lg bg-indigo-600 px-3 py-2 text-white">Accept</button><button disabled={busy} onClick={()=>void updateConnection(link,"declined")} className="rounded-lg border px-3 py-2">Decline</button></div></div>)}</div></div>}
          {outgoing.length > 0 && <div className="mt-5"><h3 className="font-semibold">Sent requests</h3><div className="mt-2 space-y-2">{outgoing.map(link=><div key={link.id} className="flex items-center justify-between rounded-xl border p-3 text-sm"><span>Pending connection request</span><button disabled={busy} onClick={()=>void updateConnection(link,"cancelled")} className="rounded-lg border px-3 py-2">Cancel</button></div>)}</div></div>}
          <h3 className="mt-6 font-semibold">People you may know</h3>
          {profiles.length===0 ? <p className="mt-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No public profiles are available yet. When professionals publish their profiles, they will appear here.</p> : <div className="mt-3 grid gap-3 sm:grid-cols-2">{profiles.map(person=>{const existing=connections.find(c=>(c.requester_id===userId&&c.recipient_id===person.user_id)||(c.recipient_id===userId&&c.requester_id===person.user_id));return <article key={person.user_id} className="rounded-xl border p-4"><h4 className="font-semibold">{person.display_name}</h4><p className="text-xs text-slate-500">@{person.username}{person.location_label? " · "+person.location_label:""}</p>{person.headline&&<p className="mt-2 text-sm font-medium">{person.headline}</p>}{person.summary&&<p className="mt-1 line-clamp-3 text-sm text-slate-600">{person.summary}</p>}<div className="mt-3">{!existing?<button disabled={busy} onClick={()=>void connect(person.user_id)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Connect</button>:<span className="text-xs font-medium capitalize text-slate-500">{existing.status==="accepted"?"Connected":existing.status.replace("_"," ")}</span>}</div></article>})}</div>}
        </section>}

        {userId && <section id="jobs" className="scroll-mt-24 space-y-4">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">Career opportunities</p><h2 className="mt-1 text-2xl font-bold">Jobs</h2><p className="text-sm text-slate-500">Discover roles from organizations and apply using your professional identity.</p></div>
          {organizations.length>0 && <form onSubmit={createJob} className="rounded-2xl border bg-white p-5 shadow-sm"><h3 className="font-semibold">Publish a job</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><select required value={jobForm.organization_id} onChange={e=>setJobForm(v=>({...v,organization_id:e.target.value}))} className="rounded-xl border p-3 sm:col-span-2"><option value="">Choose your organization</option>{organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select><input required maxLength={180} value={jobForm.title} onChange={e=>setJobForm(v=>({...v,title:e.target.value}))} placeholder="Job title" className="rounded-xl border p-3"/><input maxLength={160} value={jobForm.location_label} onChange={e=>setJobForm(v=>({...v,location_label:e.target.value}))} placeholder="Location" className="rounded-xl border p-3"/><select value={jobForm.work_type} onChange={e=>setJobForm(v=>({...v,work_type:e.target.value}))} className="rounded-xl border p-3"><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option><option value="unspecified">Unspecified</option></select><textarea required minLength={1} maxLength={10000} rows={4} value={jobForm.description} onChange={e=>setJobForm(v=>({...v,description:e.target.value}))} placeholder="Job description and requirements" className="rounded-xl border p-3 sm:col-span-2"/><button disabled={busy} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50 sm:col-span-2">Publish job</button></div></form>}
          {loading ? <p>Loading opportunities…</p> : jobs.length===0 ? <p className="rounded-2xl border bg-white p-6 text-sm text-slate-500">No open jobs yet. Organizations can publish opportunities here.</p> : <div className="grid gap-3 md:grid-cols-2">{jobs.map(job=><article key={job.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-lg font-semibold">{job.title}</h3><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">{job.work_type}</span></div><p className="mt-1 text-sm text-slate-500">{job.location_label||"Location not specified"}</p><p className="mt-3 whitespace-pre-wrap text-sm">{job.description}</p>{job.created_by!==userId&&<button disabled={busy} onClick={()=>void apply(job)} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Apply</button>}</article>)}</div>}
        </section>}
        {loading && <p className="text-sm text-slate-500">Loading GLOBORADin…</p>}
        <footer className="border-t py-5 text-center text-xs text-slate-500">GLOBORADin · Professional identity, organizations, connections and careers.</footer>
      </div>
    </main>
  );
}
