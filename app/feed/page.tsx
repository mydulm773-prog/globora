"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import {
  Bell, Bookmark, Compass, Film, Globe2, Home, ImagePlus, LogOut, Menu,
  MessageCircle, MoreHorizontal, Plus, Search, Send, Settings, ShieldCheck,
  Smile, Sparkles, ThumbsUp, Users, Video, X, Heart, MessageSquare,
  ChevronDown, Hash, PanelLeftClose, Camera, UserRound, Check
} from "lucide-react";

type Post = {
  id: number; name: string; handle: string; avatar: string; time: string;
  location: string; text: string; image?: string; video?: string; likes: number; comments: number;
  liked: boolean; verified?: boolean; commentList: string[];
};

const initialPosts: Post[] = [
  {
    id: 1, name: "Olivia Bennett", handle: "@oliviab", avatar: "https://i.pravatar.cc/100?img=47",
    time: "18 min ago", location: "Santorini, Greece", text: "Some places remind you to slow down, breathe, and enjoy the little things. Sending a little sunshine to everyone, wherever you are. ☀️",
    image: "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=85",
    likes: 248, comments: 32, liked: false, verified: true, commentList: []
  },
  {
    id: 2, name: "Noah Williams", handle: "@noahw", avatar: "https://i.pravatar.cc/100?img=12",
    time: "1 hour ago", location: "New York, USA", text: "Big ideas start with small steps. Keep learning, keep building, and keep showing up. What are you working on this week? 🚀",
    likes: 126, comments: 18, liked: false, commentList: []
  },
  {
    id: 3, name: "Maya Chen", handle: "@mayacreates", avatar: "https://i.pravatar.cc/100?img=44",
    time: "3 hours ago", location: "Tokyo, Japan", text: "A quiet afternoon, a good book, and a fresh perspective. Finding inspiration in the everyday. ✨",
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=85",
    likes: 391, comments: 47, liked: false, verified: true, commentList: []
  }
];

const people = [
  { name: "Sophia Martinez", handle: "@sophiam", img: "https://i.pravatar.cc/100?img=49", mutual: "12 mutual followers" },
  { name: "Ethan Brooks", handle: "@ethanb", img: "https://i.pravatar.cc/100?img=13", mutual: "8 mutual followers" },
  { name: "Ava Johnson", handle: "@avaj", img: "https://i.pravatar.cc/100?img=45", mutual: "5 mutual followers" }
];

const navItems = [
  { label: "Home", icon: Home }, { label: "Explore", icon: Compass },
  { label: "Reels", icon: Film }, { label: "Messages", icon: MessageCircle },
  { label: "Notifications", icon: Bell }, { label: "Groups", icon: Users },
  { label: "Bookmarks", icon: Bookmark }
];

export default function HomePage() {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setIsAuthenticated(Boolean(session));
        setAuthLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);
  const [authFirstName, setAuthFirstName] = useState("");
  const [authMiddleName, setAuthMiddleName] = useState("");
  const [authLastName, setAuthLastName] = useState("");
  const [authDisplayName, setAuthDisplayName] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirmPassword, setAuthConfirmPassword] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [active, setActive] = useState("Home");
  const [posts, setPosts] = useState(initialPosts);
  const [draft, setDraft] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState("");
  const [search, setSearch] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [following, setFollowing] = useState<string[]>([]);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState("");

  const visiblePosts = useMemo(() => posts.filter(p =>
    `${p.name} ${p.handle} ${p.text}`.toLowerCase().includes(search.toLowerCase())
  ), [posts, search]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  }


  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      notify(error.message);
      return;
    }

    setIsAuthenticated(false);
    setAuthPassword("");
    notify("You have been logged out.");
  }

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthNotice("");
    if (!authEmail.trim() || !authPassword) return;
    try {
      if (authMode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(), password: authPassword
        });
        if (error) { setAuthNotice(error.message); return; }
        setIsAuthenticated(true);
        const savedPhone = String(data.user.user_metadata?.phone_number || "");
        setAuthPhone(savedPhone);
        setPhoneVerified(Boolean(data.user.phone_confirmed_at));
        notify("Welcome back to GLOBORA!");
      } else {
        if (!authFirstName.trim() || !authLastName.trim() || !authDisplayName.trim() || !authPhone.trim()) {
          setAuthNotice("First name, last name, display name and phone number are required."); return;
        }
        if (authPassword.length < 8 || authPassword !== authConfirmPassword) {
          setAuthNotice("Passwords must match and contain at least 8 characters."); return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(), password: authPassword,
          options: {
            emailRedirectTo: `${window.location.origin}/feed`,
            data: {
              first_name: authFirstName.trim(),
              middle_name: authMiddleName.trim(),
              last_name: authLastName.trim(),
              display_name: authDisplayName.trim(),
              full_name: [authFirstName, authMiddleName, authLastName].filter(Boolean).join(" "),
              phone_number: authPhone.trim()
            }
          }
        });
        if (error) { setAuthNotice(error.message); return; }
        if (data.session) {
          setIsAuthenticated(true);
          setAuthNotice("Email account created. Verify your phone by SMS to complete verification.");
          setPhoneVerified(false);
        } else {
          setAuthNotice("Confirmation email sent. Open the link in your email, then sign in and complete SMS verification.");
        }
      }
    } catch {
      setAuthNotice("Connection failed. Please try again.");
    }
  }

  async function sendPhoneOtp() {
    if (!authPhone.trim()) { setAuthNotice("Add a phone number with country code."); return; }
    const { error } = await supabase.auth.updateUser({ phone: authPhone.trim() });
    if (error) { setAuthNotice(error.message); return; }
    setPhoneOtpSent(true);
    setAuthNotice("SMS verification code requested. Enter the code sent to your phone.");
  }

  async function verifyPhoneOtp() {
    if (!/^\\d{6}$/.test(phoneOtp)) { setAuthNotice("Enter the 6-digit SMS code."); return; }
    const { error } = await supabase.auth.verifyOtp({ phone: authPhone.trim(), token: phoneOtp, type: "phone_change" });
    if (error) { setAuthNotice(error.message); return; }
    setPhoneVerified(true);
    setPhoneOtpSent(false);
    setAuthNotice("Phone number verified successfully.");
  }

  function addPost() {
    if (!draft.trim() && !selectedVideo) return;
    const post: Post = {
      id: Date.now(), name: "Alex Morgan", handle: "@alexmorgan",
      avatar: "https://i.pravatar.cc/100?img=68", time: "Just now",
      location: "Earth", text: draft.trim(), video: selectedVideo ? URL.createObjectURL(selectedVideo) : undefined, likes: 0, comments: 0, liked: false, commentList: []
    };
    setPosts([post, ...posts]);
    setDraft("");
    setSelectedVideo(null);
    setVideoPreview("");
    setShowComposer(false);
    setActive(selectedVideo ? "Reels" : "Home");
    notify("Your post has been published!");
  }

  function toggleLike(id: number) {
    setPosts(posts.map(p => p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p));
  }

  const [commentInputs, setCommentInputs] = useState<Record<number, string>>({});
  const [openComments, setOpenComments] = useState<number[]>([]);

  function addComment(id: number) {
    const message = commentInputs[id]?.trim();
    if (!message) return;
    setPosts(old => old.map(post => post.id === id ? { ...post, comments: post.comments + 1, commentList: [...post.commentList, message] } : post));
    setCommentInputs(old => ({ ...old, [id]: "" }));
  }

  function toggleFollow(handle: string) {
    setFollowing(old => old.includes(handle) ? old.filter(x => x !== handle) : [...old, handle]);
  }

  const pageTitle = active === "Home" ? "Your Feed" : active;

  if (authLoading) {
    return (
      <main className="auth-shell">
        <div className="auth-form-wrap">
          <h2>GLOBORA</h2>
          <p>Checking your secure session...</p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="auth-shell">
        <section className="auth-brand-panel">
          <div className="auth-brand"><span className="brand-mark"><Globe2 size={24}/></span> GLOBORA</div>
          <div className="auth-hero-copy">
            <span className="auth-kicker"><Sparkles size={14}/> YOUR WORLD, CONNECTED</span>
            <h1>One world.<br/><em>Endless connections.</em></h1>
            <p>Share your story, discover new perspectives, and connect with people across the globe.</p>
            <div className="auth-social-proof">
              <div className="avatar-stack">
                {[47, 12, 44, 49].map(n => <img key={n} src={`https://i.pravatar.cc/80?img=${n}`} alt="GLOBORA community member"/>)}
              </div>
              <span><b>A world of possibilities</b><small>Made for meaningful connections</small></span>
            </div>
          </div>
          <div className="auth-panel-foot">© 2026 GLOBORA · CONNECT BEYOND BORDERS</div>
        </section>
        <section className="auth-form-panel">
          <div className="auth-mobile-brand"><Globe2 size={22}/> GLOBORA</div>
          <div className="auth-form-wrap">
            <div className="auth-welcome"><span>WELCOME TO GLOBORA</span><h2>{authMode === "login" ? "Welcome back" : "Create your account"}</h2><p>{authMode === "login" ? "Sign in to continue your global journey." : "Join a world of people, ideas and inspiration."}</p></div>
            <div className="auth-tabs">
              <button className={authMode === "login" ? "selected" : ""} onClick={() => setAuthMode("login")}>Log in</button>
              <button className={authMode === "register" ? "selected" : ""} onClick={() => setAuthMode("register")}>Sign up</button>
            </div>
            <form className="auth-form" onSubmit={handleAuth}>
              {authMode === "register" && <>
                <label>First name<input value={authFirstName} onChange={e => setAuthFirstName(e.target.value)} autoComplete="given-name" required/></label>
                <label>Middle name (optional)<input value={authMiddleName} onChange={e => setAuthMiddleName(e.target.value)} autoComplete="additional-name"/></label>
                <label>Last name<input value={authLastName} onChange={e => setAuthLastName(e.target.value)} autoComplete="family-name" required/></label>
                <label>Display name<input value={authDisplayName} onChange={e => setAuthDisplayName(e.target.value)} placeholder="Name shown on GLOBORA" required/></label>
                <label>Phone number (with country code)<input type="tel" value={authPhone} onChange={e => setAuthPhone(e.target.value)} placeholder="+8801XXXXXXXXX" autoComplete="tel" required/></label>
              </>}
              <label>Email address<input type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label>
              <label>Password<input type="password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength={8} required/></label>
              {authMode === "register" && <label>Confirm password<input type="password" value={authConfirmPassword} onChange={e => setAuthConfirmPassword(e.target.value)} autoComplete="new-password" minLength={8} required/></label>}
              {authMode === "login" && <button type="button" className="forgot-link" onClick={async () => { const {error}=await supabase.auth.resetPasswordForEmail(authEmail.trim(),{redirectTo:`${window.location.origin}/feed`}); setAuthNotice(error?.message || "If the email exists, a password reset link has been sent."); }}>Forgot password?</button>}
              {authNotice && <p role="status" className="text-sm text-blue-700">{authNotice}</p>}
              <button type="submit" className="auth-submit">{authMode === "login" ? "Log in to GLOBORA" : "Create my account"} <span>→</span></button>
            </form>

            <div className="auth-divider"><span>OR</span></div>
            <button className="google-demo" onClick={() => notify("Google sign-in needs OAuth configuration in the backend.")}><span className="google-g">G</span> Continue with Google</button>
            <p className="auth-terms">By continuing, you agree to our <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</p>
            <p className="auth-switch">{authMode === "login" ? "New to GLOBORA?" : "Already have an account?"} <button onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>{authMode === "login" ? "Create an account" : "Log in"}</button></p>
            <div className="demo-note"><ShieldCheck size={15}/> Secure authentication powered by Supabase.</div>
            {toast && <div className="toast" role="alert"><Check size={17}/>{toast}</div>}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className={`app-shell ${active === "Reels" ? "reels-mode" : ""}`}>
      {!phoneVerified && <section className="mx-auto mt-4 w-full max-w-2xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-slate-900">
        <h2 className="font-semibold">Verify your phone number</h2>
        <p className="mt-1 text-sm">Phone verification is required to complete account verification. Your phone is not used as your login name.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input type="tel" value={authPhone} onChange={e=>setAuthPhone(e.target.value)} placeholder="+8801XXXXXXXXX" className="min-w-0 flex-1 rounded-lg border p-2"/>
          {!phoneOtpSent ? <button type="button" onClick={()=>void sendPhoneOtp()} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Send SMS code</button> : <>
            <input inputMode="numeric" maxLength={6} value={phoneOtp} onChange={e=>setPhoneOtp(e.target.value.replace(/\\D/g,""))} placeholder="6-digit code" className="w-full rounded-lg border p-2 sm:w-32"/>
            <button type="button" onClick={()=>void verifyPhoneOtp()} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Verify phone</button>
          </>}
        </div>
        {authNotice && <p role="status" className="mt-2 text-sm">{authNotice}</p>}
      </section>}
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Globe2 size={23} strokeWidth={2.4}/></div>
          <span>GLOBORA</span>
          <button className="icon-btn mobile-close" onClick={() => setMobileMenu(false)}><X size={19}/></button>
        </div>
        <button className="profile-mini" onClick={() => setShowProfile(true)}>
          <img src="https://i.pravatar.cc/100?img=68" alt="Alex Morgan"/>
          <span><b>Alex Morgan</b><small>@alexmorgan</small></span>
          <ChevronDown size={16}/>
        </button>
        <div className="nav-label">MENU</div>
        <nav className="main-nav">
          {navItems.map(({label, icon: Icon}) => (
            <button key={label} onClick={() => { setActive(label); setMobileMenu(false); }} className={`nav-item ${active === label ? "active" : ""}`}>
              <Icon size={19}/><span>{label}</span>
              {label === "Notifications" && <i className="nav-dot"/>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><Sparkles size={17}/></div>
            <b>Make more happen</b>
            <p>Discover the possibilities with GLOBORA Premium.</p>
            <button onClick={() => notify("Premium plans are coming soon.")}>Explore Premium <span>→</span></button>
          </div>
          <button className="nav-item" onClick={() => notify("Settings will be available in the next release.")}><Settings size={19}/><span>Settings</span></button>
          <button className="nav-item" onClick={handleLogout}><LogOut size={19}/><span>Log out</span></button>
          <div className="sidebar-foot">© 2026 GLOBORA · Made for everyone</div>
        </div>
      </aside>

      {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)}/>}

      <section className="main-column">
        <header className="topbar">
          <button className="icon-btn mobile-menu-btn" onClick={() => setMobileMenu(true)}><Menu size={21}/></button>
          <div className="mobile-brand"><Globe2 size={20}/> GLOBORA</div>
          <div className="search-box"><Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search people, posts, topics..."/><kbd>⌘ K</kbd></div>
          <div className="top-actions">
            <button className="icon-btn top-bell" onClick={() => setActive("Notifications")}><Bell size={19}/><i/></button>
            <button className="top-avatar" onClick={() => setShowProfile(true)}><img src="https://i.pravatar.cc/100?img=68" alt="Your profile"/></button>
          </div>
        </header>

        <div className="content-wrap">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="live-dot"/> YOUR WORLD, CONNECTED</div><h1>{pageTitle}</h1><p>Discover what’s happening around the world.</p></div>
            <button className="primary-btn heading-create" onClick={() => setShowComposer(true)}><Plus size={18}/> Create post</button>
          </div>

          {active === "Home" ? <>
            <section className="stories-section">
              <div className="section-top"><h3>Stories</h3><button onClick={() => notify("All stories are up to date.")}>See all <span>→</span></button></div>
              <div className="stories">
                <button className="story add-story" onClick={() => setShowComposer(true)}><div className="story-ring add-ring"><img src="https://i.pravatar.cc/100?img=68" alt="Your story"/><span><Plus size={16}/></span></div><small>Your story</small></button>
                {[
                  ["Emma Wilson","https://i.pravatar.cc/100?img=48"],["Daniel Kim","https://i.pravatar.cc/100?img=11"],
                  ["Isabella","https://i.pravatar.cc/100?img=46"],["Lucas Reed","https://i.pravatar.cc/100?img=14"],
                  ["Zoe Parker","https://i.pravatar.cc/100?img=43"],["Arjun Patel","https://i.pravatar.cc/100?img=60"]
                ].map(([name,img]) => <button className="story" key={name} onClick={() => notify(`${name}'s story is a demo preview.`)}><div className="story-ring"><img src={img} alt={name}/></div><small>{name}</small></button>)}
              </div>
            </section>

            <section className="composer-card">
              <div className="composer-top"><img src="https://i.pravatar.cc/100?img=68" alt="Alex"/><button onClick={() => setShowComposer(true)}>What’s on your mind, Alex?</button></div>
              <div className="composer-actions">
                <button onClick={() => setShowComposer(true)}><ImagePlus className="green" size={19}/> Photo</button>
                <button onClick={() => setShowComposer(true)}><Video className="purple" size={19}/> Video</button>
                <button onClick={() => setShowComposer(true)}><Smile className="orange" size={19}/> Feeling</button>
                <button className="share-mini" onClick={() => setShowComposer(true)}>Post</button>
              </div>
            </section>

            <div className="feed-toolbar"><h3>Latest posts <span className="feed-count">{visiblePosts.length}</span></h3><button onClick={() => notify("Showing newest posts first.")}>Most recent <ChevronDown size={15}/></button></div>
            <div className="feed">
              {visiblePosts.map(post => <article className="post-card" key={post.id}>
                <div className="post-head">
                  <img className="post-avatar" src={post.avatar} alt={post.name}/>
                  <div className="post-author"><div><b>{post.name}</b>{post.verified && <span className="verified"><Check size={10}/></span>}<span className="post-time">· {post.time}</span></div><small>{post.handle} · <Globe2 size={11}/> {post.location}</small></div>
                  <button className="icon-btn more-btn" onClick={() => notify("Post options are coming soon.")}><MoreHorizontal size={21}/></button>
                </div>
                <p className="post-text">{post.text}</p>
                {post.image && <img className="post-image" src={post.image} alt="Shared post"/>}
                {post.video && <video className="post-video" controls playsInline src={post.video}/ >}
                <div className="post-stats"><span><span className="like-bubble"><Heart size={11} fill="white"/></span> {post.likes} likes</span><span>{post.comments} comments · 8 shares</span></div>
                <div className="post-actions">
                  <button className={post.liked ? "liked" : ""} onClick={() => toggleLike(post.id)}><Heart size={18} fill={post.liked ? "currentColor" : "none"}/> Like</button>
                  <button onClick={() => setOpenComments(old => old.includes(post.id) ? old.filter(id => id !== post.id) : [...old, post.id])}><MessageSquare size={18}/> Comment</button>
                  <button onClick={() => notify("Share link copied (demo).")}><Send size={17}/> Share</button>
                </div>
                {openComments.includes(post.id) && <div className="comment-section">
                  {post.commentList.map((comment, index) => <p className="comment-item" key={index}>{comment}</p>)}
                  <div className="comment-input-row">
                    <input value={commentInputs[post.id] || ""} onChange={e => setCommentInputs(old => ({ ...old, [post.id]: e.target.value }))} onKeyDown={e => { if (e.key === "Enter") addComment(post.id); }} placeholder="Write a comment..." />
                    <button onClick={() => addComment(post.id)}><Send size={16}/> Send</button>
                  </div>
                </div>}
              </article>)}
              {visiblePosts.length === 0 && <div className="empty-state"><Search size={25}/><b>No posts found</b><span>Try another search term.</span></div>}
            </div>
          </> : active === "Reels" ? (
            <section className="reels-feed">
              {posts.filter(post => post.video).length > 0 ? (
                posts.filter(post => post.video).map(post => (
                  <article className="reel-card" key={post.id}>
                    <video className="reel-video" src={post.video} controls playsInline loop />
                    <div className="reel-info">
                      <b>{post.name}</b>
                      <p>{post.text}</p>
                      <small>{post.handle}</small>
                    </div>
                    <div className="reel-actions">
                      <button onClick={() => toggleLike(post.id)}>
                        <Heart size={25} fill={post.liked ? "currentColor" : "none"}/>
                        <span>{post.likes} Likes</span>
                      </button>
                      <button onClick={() => setOpenComments(old => old.includes(post.id) ? old.filter(id => id !== post.id) : [...old, post.id])}>
                        <MessageSquare size={25}/>
                        <span>{post.comments} Comments</span>
                      </button>
                      <button onClick={() => notify("Share link copied (demo).")}>
                        <Send size={24}/>
                        <span>Share</span>
                      </button>
                    </div>
                    {openComments.includes(post.id) && (
                      <div className="reel-comments">
                        {post.commentList.map((comment, index) => <p key={index}>{comment}</p>)}
                        <div>
                          <input
                            value={commentInputs[post.id] || ""}
                            onChange={e => setCommentInputs(old => ({...old, [post.id]: e.target.value}))}
                            onKeyDown={e => { if (e.key === "Enter") addComment(post.id); }}
                            placeholder="Write a comment..."
                          />
                          <button onClick={() => addComment(post.id)}>Send</button>
                        </div>
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <div className="reels-empty">
                  <Film size={42}/>
                  <h2>No videos yet</h2>
                  <p>Share a video from Create Post to see it here.</p>
                  <button className="primary-btn" onClick={() => setShowComposer(true)}>Upload video</button>
                </div>
              )}
            </section>
          ) : <section className="placeholder-page">
            <div className="placeholder-icon">{active === "Explore" ? <Compass/> : active === "Messages" ? <MessageCircle/> : active === "Notifications" ? <Bell/> : active === "Groups" ? <Users/> : <Bookmark/>}</div>
            <h2>{active}</h2>
            <p>This space is ready for the next GLOBORA feature release.</p>
            <button className="primary-btn" onClick={() => setActive("Home")}>Back to home</button>
          </section>}
          <footer className="mobile-footer">About · Privacy · Terms · Help · © 2026 GLOBORA</footer>
        </div>
      </section>

      <aside className="rightbar">
        <div className="right-top"><span><Globe2 size={15}/> GLOBAL TRENDS</span><button onClick={() => setActive("Explore")}>Explore all</button></div>
        <div className="trend-card">
          <div className="trend-label">TRENDING WORLDWIDE <span>•••</span></div>
          {[["#CreativeMinds","12.8K posts"],["#TravelDiaries","8,420 posts"],["#TechForGood","6,102 posts"],["#DailyInspiration","4,890 posts"]].map(([tag,count],i) => <button className="trend-row" key={tag} onClick={() => {setSearch(tag.slice(1));setActive("Home");}}><span className="trend-number">0{i+1}</span><span><b>{tag}</b><small>{count}</small></span><Hash size={15}/></button>)}
        </div>
        <div className="suggestions">
          <div className="suggest-head"><h3>People to follow</h3><button onClick={() => setActive("Explore")}>See all</button></div>
          {people.map(person => <div className="person-row" key={person.handle}><img src={person.img} alt={person.name}/><span className="person-info"><b>{person.name}</b><small>{person.mutual}</small></span><button className={`follow-btn ${following.includes(person.handle) ? "is-following" : ""}`} onClick={() => toggleFollow(person.handle)}>{following.includes(person.handle) ? "Following" : "Follow"}</button></div>)}
        </div>
        <div className="world-card"><div className="world-glow"><Globe2 size={27}/></div><b>One world. Endless connections.</b><p>Meet new perspectives, share your story, and find your people.</p><span>CONNECT BEYOND BORDERS</span></div>
        <div className="right-footer">About · Guidelines · Privacy · Terms<br/>© 2026 GLOBORA Inc.</div>
      </aside>

      {showComposer && <div className="modal-backdrop" onClick={() => setShowComposer(false)}><div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head"><h2>Create a post</h2><button className="icon-btn" onClick={() => setShowComposer(false)}><X size={20}/></button></div>
        <div className="modal-user"><img src="https://i.pravatar.cc/100?img=68" alt="Alex"/><span><b>Alex Morgan</b><small>Public <ChevronDown size={12}/></small></span></div>
 <textarea
  autoFocus
  value={draft}
  onChange={e => setDraft(e.target.value)}
  placeholder="Share something with the world..."
/>

{videoPreview && (
  <div className="video-preview-wrap">
    <video
      key={videoPreview}
      className="video-preview"
      controls
      playsInline
      preload="metadata"
      src={videoPreview}
    />
    <button
      type="button"
      onClick={() => {
        URL.revokeObjectURL(videoPreview);
        setVideoPreview("");
        setSelectedVideo(null);
      }}
    >
      Remove video
    </button>
  </div>
)}

<div className="modal-attach">
  <span>Add to your post</span>
  <button
    type="button"
    onClick={() => document.getElementById("video-upload")?.click()}
  >
    <Video className="purple" size={21}/>
  </button>

  <input
    id="video-upload"
    type="file"
    accept="video/*"
    hidden
    onChange={e => {
      const file = e.currentTarget.files?.[0];
      if (!file) return;

      if (!file.type.startsWith("video/")) {
        notify("Please select a video file");
        return;
      }

      const url = URL.createObjectURL(file);
      setSelectedVideo(file);
      setVideoPreview(url);
    }}
  />
</div> 
  
  
 
        <button className="primary-btn publish-btn" disabled={!draft.trim() && !selectedVideo} onClick={addPost}>Publish post</button>
      </div></div>}

      {showProfile && <div className="modal-backdrop" onClick={() => setShowProfile(false)}><div className="modal profile-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head"><h2>Your profile</h2><button className="icon-btn" onClick={() => setShowProfile(false)}><X size={20}/></button></div>
        <div className="profile-cover"/><img className="profile-large" src="https://i.pravatar.cc/100?img=68" alt="Alex Morgan"/>
        <div className="profile-details"><h2>Alex Morgan</h2><span>@alexmorgan</span><p>Curious mind. Global citizen. Sharing moments and ideas.</p><div className="profile-numbers"><span><b>{posts.length + 12}</b> Posts</span><span><b>1.2K</b> Followers</span><span><b>386</b> Following</span></div><button className="primary-btn" onClick={() => notify("Profile editing is coming soon.")}>Edit profile</button></div>
      </div></div>}

      {toast && <div className="toast"><Check size={17}/>{toast}</div>}
    </main>
  );
}
