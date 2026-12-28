"use client";

import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Globe2, Search, Compass, Users,
  BriefcaseBusiness, FileText, Sparkles, ShieldCheck, Menu, X, Mail,
  Layers3, Zap, ChevronRight
} from "lucide-react";
import { useState } from "react";

const products = [
  { name: "GLOBORA Search", category: "DISCOVER", description: "Find useful information and explore the web through a search experience built around the GLOBORA identity.", icon: Search, tone: "cyan", mark: "S" },
  { name: "GLOBORA Browser", category: "EXPLORE", description: "A focused browsing experience designed to make moving around the web feel clear and effortless.", icon: Globe2, tone: "blue", mark: "B" },
  { name: "GLOBORABook", category: "CONNECT", description: "Share moments, follow interests and build meaningful connections in a social space of your own.", icon: Users, tone: "violet", mark: "B" },
  { name: "GLOBORADin", category: "PROFESSIONAL", description: "Bring people, professional identities, organisations and opportunities into one connected network.", icon: BriefcaseBusiness, tone: "amber", mark: "D" },
  { name: "GLOBORA Office", category: "CREATE", description: "A dedicated workspace for documents, spreadsheets, presentations and PDF workflows.", icon: FileText, tone: "mint", mark: "O" },
  { name: "GLOBORA AI", category: "ASSIST", description: "An intelligent assistant experience to help you think, learn and get everyday work done.", icon: Sparkles, tone: "rose", mark: "AI" },
];

const highlights = [
  { icon: Layers3, title: "One parent brand", text: "A consistent GLOBORA identity across a growing family of independent products." },
  { icon: ShieldCheck, title: "Designed with trust in mind", text: "Clear product boundaries, thoughtful privacy and security-focused foundations." },
  { icon: Zap, title: "Built to keep moving", text: "A connected ecosystem shaped to grow with people, creators and organisations." },
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="min-h-screen overflow-hidden bg-[#071426] text-white selection:bg-cyan-300 selection:text-[#071426]">
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-48 -top-48 h-[580px] w-[580px] rounded-full bg-cyan-500/[0.11] blur-[120px]" />
        <div className="absolute right-[-180px] top-[380px] h-[580px] w-[580px] rounded-full bg-violet-600/[0.13] blur-[130px]" />
        <div className="absolute inset-0 opacity-[0.13]" style={{backgroundImage:"linear-gradient(rgba(148,190,220,.12) 1px, transparent 1px),linear-gradient(90deg,rgba(148,190,220,.12) 1px,transparent 1px)",backgroundSize:"72px 72px",maskImage:"linear-gradient(to bottom,black,transparent 78%)"}} />
      </div>

      <header className="relative z-30 mx-auto flex h-[82px] max-w-[1240px] items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="GLOBORA home" className="group flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-[14px] border border-cyan-200/20 bg-gradient-to-br from-cyan-300 to-blue-500 text-lg font-black text-[#071426] shadow-[0_8px_30px_rgba(34,211,238,.2)]">G</span>
          <span className="text-[19px] font-extrabold tracking-[.18em]">GLOBORA<span className="text-cyan-300">.</span></span>
        </Link>

        <nav className="hidden items-center gap-9 text-[13px] font-medium text-slate-300 md:flex" aria-label="Main navigation">
          <a className="transition hover:text-cyan-200" href="#products">Products</a>
          <a className="transition hover:text-cyan-200" href="#vision">Our vision</a>
          <a className="transition hover:text-cyan-200" href="#principles">Principles</a>
          <a className="transition hover:text-cyan-200" href="#contact">Contact</a>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <a href="#products" className="group inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-cyan-200/50 hover:bg-white/5">
            Explore GLOBORA <ArrowUpRight size={15} className="text-cyan-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        </div>

        <button type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 text-slate-200 md:hidden">
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </header>

      {menuOpen && <nav className="relative z-30 mx-5 rounded-2xl border border-white/10 bg-[#0d2038] p-3 md:hidden" aria-label="Mobile navigation">
        {[["Products","#products"],["Our vision","#vision"],["Principles","#principles"],["Contact","#contact"]].map(([label,href]) => <a key={href} href={href} onClick={closeMenu} className="block rounded-xl px-4 py-3 text-sm text-slate-200 hover:bg-white/5">{label}</a>)}
      </nav>}

      <section className="relative z-10 mx-auto grid min-h-[690px] max-w-[1240px] items-center gap-12 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-8 lg:pb-28 lg:pt-20">
        <div className="max-w-[650px]">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-200/[0.06] px-3.5 py-2 text-[10px] font-bold tracking-[.2em] text-cyan-200">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_12px_#67e8f9]" /> A WORLD OF POSSIBILITIES
          </div>
          <h1 className="text-[clamp(3.5rem,8vw,6.8rem)] font-black leading-[.94] tracking-[-.075em]">
            Beyond<br />
            <span className="bg-gradient-to-r from-cyan-200 via-sky-300 to-violet-300 bg-clip-text text-transparent">boundaries.</span>
            <br /><span className="text-white">Built together.</span>
          </h1>
          <p className="mt-8 max-w-[520px] text-[15px] leading-8 text-slate-300 sm:text-[17px]">
            Welcome to GLOBORA — a world of digital experiences bringing discovery, connection, creativity and intelligence together under one independent brand.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a href="#products" className="group inline-flex items-center gap-3 rounded-full bg-cyan-300 px-6 py-3.5 text-[13px] font-extrabold text-[#071426] shadow-[0_12px_35px_rgba(34,211,238,.18)] transition hover:-translate-y-0.5 hover:bg-cyan-200">
              Discover our products <ArrowRight size={17} className="transition group-hover:translate-x-1" />
            </a>
            <a href="#vision" className="inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-[13px] font-semibold text-slate-200 transition hover:bg-white/5">
              Get to know us <ChevronRight size={16} className="text-cyan-300" />
            </a>
          </div>
          <div className="mt-16 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-white/10 pt-6 text-[10px] font-bold tracking-[.16em] text-slate-500">
            <span>DISCOVER</span><span className="text-cyan-300/60">/</span><span>CONNECT</span><span className="text-cyan-300/60">/</span><span>CREATE</span><span className="text-cyan-300/60">/</span><span>IMAGINE</span>
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-[540px] items-center justify-center py-8 lg:py-0">
          <div className="absolute h-[390px] w-[390px] rounded-full border border-cyan-100/10 sm:h-[470px] sm:w-[470px]" />
          <div className="absolute h-[310px] w-[310px] rounded-full border border-dashed border-violet-200/20 sm:h-[380px] sm:w-[380px]" />
          <div className="absolute h-[225px] w-[225px] rounded-full bg-gradient-to-br from-cyan-300/20 to-violet-500/20 blur-3xl" />
          <div className="relative grid h-[210px] w-[210px] place-items-center rounded-[48px] border border-white/20 bg-gradient-to-br from-[#173b5b] via-[#153052] to-[#25245a] shadow-[0_35px_100px_rgba(0,0,0,.4),inset_0_1px_0_rgba(255,255,255,.2)] sm:h-[250px] sm:w-[250px] sm:rounded-[58px]">
            <div className="absolute inset-3 rounded-[39px] border border-white/[0.07] sm:rounded-[49px]" />
            <span className="bg-gradient-to-br from-white via-cyan-100 to-cyan-300 bg-clip-text text-[112px] font-black leading-none tracking-[-.12em] text-transparent sm:text-[138px]">G</span>
            <span className="absolute bottom-7 text-[9px] font-bold tracking-[.42em] text-cyan-100/70">GLOBORA</span>
          </div>
          <div className="absolute left-0 top-[13%] flex items-center gap-2 rounded-2xl border border-white/10 bg-[#10243d]/90 px-3.5 py-3 shadow-2xl backdrop-blur">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-cyan-300/15 text-cyan-200"><Globe2 size={17}/></span>
            <span><b className="block text-[11px]">Discover</b><small className="text-[9px] text-slate-400">Explore more</small></span>
          </div>
          <div className="absolute right-0 top-[25%] flex items-center gap-2 rounded-2xl border border-white/10 bg-[#10243d]/90 px-3.5 py-3 shadow-2xl backdrop-blur">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-300/15 text-violet-200"><Users size={17}/></span>
            <span><b className="block text-[11px]">Connect</b><small className="text-[9px] text-slate-400">Find your people</small></span>
          </div>
          <div className="absolute bottom-[12%] left-[4%] flex items-center gap-2 rounded-2xl border border-white/10 bg-[#10243d]/90 px-3.5 py-3 shadow-2xl backdrop-blur">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-300/15 text-emerald-200"><FileText size={17}/></span>
            <span><b className="block text-[11px]">Create</b><small className="text-[9px] text-slate-400">Make ideas real</small></span>
          </div>
          <div className="absolute bottom-[5%] right-[2%] flex items-center gap-2 rounded-2xl border border-white/10 bg-[#10243d]/90 px-3.5 py-3 shadow-2xl backdrop-blur">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-300/15 text-amber-200"><Sparkles size={17}/></span>
            <span><b className="block text-[11px]">Imagine</b><small className="text-[9px] text-slate-400">Think forward</small></span>
          </div>
        </div>
      </section>

      <section id="products" className="relative z-10 border-y border-white/[0.08] bg-[#0a1a2e]/85 py-24 sm:py-28">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
          <div className="mb-12 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-4 text-[10px] font-extrabold tracking-[.24em] text-cyan-300">THE GLOBORA ECOSYSTEM</p>
              <h2 className="max-w-[650px] text-4xl font-extrabold leading-tight tracking-[-.05em] sm:text-5xl">One identity.<br/><span className="text-slate-400">Many ways forward.</span></h2>
            </div>
            <p className="max-w-[340px] text-sm leading-7 text-slate-400">Each GLOBORA product has its own purpose and experience, connected by a shared parent brand.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product, index) => {
              const Icon = product.icon;
              return <article key={product.name} className="group relative min-h-[255px] overflow-hidden rounded-[22px] border border-white/10 bg-gradient-to-br from-white/[0.075] to-white/[0.025] p-6 transition duration-300 hover:-translate-y-1 hover:border-cyan-200/30 hover:bg-white/[0.07]">
                <div className="mb-9 flex items-start justify-between">
                  <span className={`grid h-12 w-12 place-items-center rounded-[15px] border border-white/10 bg-${product.tone}-300/10 text-${product.tone}-200`}><Icon size={21}/></span>
                  <span className="text-[10px] font-bold tracking-[.18em] text-slate-600">0{index+1}</span>
                </div>
                <p className="mb-2 text-[9px] font-extrabold tracking-[.2em] text-cyan-300/70">{product.category}</p>
                <h3 className="text-[20px] font-extrabold tracking-[-.03em]">{product.name}</h3>
                <p className="mt-3 max-w-[330px] text-[12px] leading-6 text-slate-400">{product.description}</p>
                <div className="absolute bottom-6 right-6 grid h-8 w-8 place-items-center rounded-full border border-white/10 text-slate-500 transition group-hover:border-cyan-200/40 group-hover:text-cyan-200"><ArrowUpRight size={15}/></div>
              </article>;
            })}
          </div>
        </div>
      </section>

      <section id="vision" className="relative z-10 mx-auto grid max-w-[1240px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
        <div>
          <p className="mb-4 text-[10px] font-extrabold tracking-[.24em] text-cyan-300">WHY GLOBORA</p>
          <h2 className="text-4xl font-extrabold leading-[1.12] tracking-[-.055em] sm:text-5xl">The digital world should feel <span className="text-cyan-200">more connected.</span></h2>
        </div>
        <div className="space-y-6 text-[14px] leading-8 text-slate-300">
          <p>GLOBORA is a parent brand for distinct digital products. From finding information to building communities, professional connections and creative workspaces, every product is shaped for a clear purpose.</p>
          <p>We believe technology should open doors, help people move ideas forward and make useful digital experiences easier to reach.</p>
          <a href="#principles" className="inline-flex items-center gap-2 text-[12px] font-bold text-cyan-200 transition hover:gap-3">Explore our principles <ArrowRight size={15}/></a>
        </div>
      </section>

      <section id="principles" className="relative z-10 border-y border-white/[0.08] bg-gradient-to-b from-[#0a1a2e] to-[#0b1b31] py-24">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
          <div className="mb-12 text-center">
            <p className="mb-4 text-[10px] font-extrabold tracking-[.24em] text-cyan-300">WHAT GUIDES US</p>
            <h2 className="text-4xl font-extrabold tracking-[-.05em] sm:text-5xl">Built on clear principles.</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {highlights.map((item) => { const Icon=item.icon; return <article key={item.title} className="rounded-[22px] border border-white/10 bg-white/[0.035] p-7">
              <span className="mb-7 grid h-11 w-11 place-items-center rounded-[14px] bg-cyan-200/10 text-cyan-200"><Icon size={20}/></span>
              <h3 className="text-[17px] font-bold">{item.title}</h3>
              <p className="mt-3 text-[12px] leading-6 text-slate-400">{item.text}</p>
            </article>; })}
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-[1240px] px-5 py-24 sm:px-8 sm:py-28">
        <div className="relative overflow-hidden rounded-[30px] border border-cyan-100/15 bg-gradient-to-br from-[#12324d] via-[#142d4d] to-[#29265a] px-7 py-14 text-center sm:px-14 sm:py-20">
          <div className="absolute -right-20 -top-36 h-80 w-80 rounded-full border border-white/10" />
          <div className="absolute -bottom-48 -left-16 h-96 w-96 rounded-full border border-white/10" />
          <p className="relative mb-4 text-[10px] font-extrabold tracking-[.24em] text-cyan-200">STEP INTO THE GLOBORA WORLD</p>
          <h2 className="relative mx-auto max-w-[700px] text-4xl font-extrabold leading-tight tracking-[-.05em] sm:text-5xl">A new perspective starts here.</h2>
          <p className="relative mx-auto mt-5 max-w-[490px] text-[13px] leading-7 text-slate-300">Explore the GLOBORA ecosystem and discover the experience that moves you forward.</p>
          <a href="#products" className="relative mt-8 inline-flex items-center gap-3 rounded-full bg-white px-6 py-3.5 text-[12px] font-extrabold text-[#10233b] transition hover:-translate-y-0.5 hover:bg-cyan-100">Explore products <ArrowUpRight size={16}/></a>
        </div>
      </section>


      <section id="contact" className="relative z-10 border-t border-white/10 bg-[#08182a] py-24 sm:py-28">
        <div className="mx-auto grid max-w-[1240px] gap-12 px-5 sm:px-8 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <p className="mb-4 text-[10px] font-extrabold tracking-[.24em] text-cyan-300">CONTACT GLOBORA</p>
            <h2 className="text-4xl font-extrabold leading-tight tracking-[-.05em] sm:text-5xl">Let’s start a conversation.</h2>
            <p className="mt-6 max-w-[440px] text-sm leading-7 text-slate-300">For general questions, partnerships and funding enquiries, contact the GLOBORA team. This page does not collect payments or bank details.</p>
            <a href="mailto:support-sm@globora.com?subject=GLOBORA%20enquiry" className="mt-8 inline-flex items-center gap-3 rounded-full border border-cyan-200/25 bg-cyan-200/[0.06] px-5 py-3.5 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-200/10">
              <Mail size={17} /> Email GLOBORA <ArrowUpRight size={15} />
            </a>
            <p className="mt-4 text-xs leading-6 text-slate-500">Your email app will open with a prepared message. You will review and send it yourself.</p>
          </div>
          <form
            className="rounded-[24px] border border-white/10 bg-white/[0.035] p-6 sm:p-8"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const name = String(data.get("name") || "").trim();
              const email = String(data.get("email") || "").trim();
              const topic = String(data.get("topic") || "General enquiry");
              const message = String(data.get("message") || "").trim();
              const subject = encodeURIComponent("GLOBORA — " + topic);
              const body = encodeURIComponent("Name: " + name + "\\nReply email: " + email + "\\nTopic: " + topic + "\\n\\nMessage:\\n" + message);
              window.location.href = "mailto:support-sm@globora.com?subject=" + subject + "&body=" + body;
            }}
          >
            <h3 className="text-xl font-bold">Send an enquiry</h3>
            <p className="mt-2 text-xs leading-6 text-slate-400">Please do not include passwords, payment credentials or sensitive personal information.</p>
            <label className="mt-6 block text-xs font-semibold text-slate-300" htmlFor="contact-name">Name</label>
            <input id="contact-name" name="name" required maxLength={100} autoComplete="name" className="mt-2 w-full rounded-xl border border-white/10 bg-[#071426] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-200/50" placeholder="Your name" />
            <label className="mt-5 block text-xs font-semibold text-slate-300" htmlFor="contact-email">Reply email</label>
            <input id="contact-email" name="email" type="email" required maxLength={254} autoComplete="email" className="mt-2 w-full rounded-xl border border-white/10 bg-[#071426] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-200/50" placeholder="you@example.com" />
            <label className="mt-5 block text-xs font-semibold text-slate-300" htmlFor="contact-topic">Enquiry type</label>
            <select id="contact-topic" name="topic" className="mt-2 w-full rounded-xl border border-white/10 bg-[#071426] px-4 py-3 text-sm text-white outline-none focus:border-cyan-200/50">
              <option>General enquiry</option>
              <option>Partnership</option>
              <option>Funding enquiry</option>
              <option>Media enquiry</option>
            </select>
            <label className="mt-5 block text-xs font-semibold text-slate-300" htmlFor="contact-message">Message</label>
            <textarea id="contact-message" name="message" required minLength={10} maxLength={3000} rows={5} className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-[#071426] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-200/50" placeholder="How can we help?" />
            <button type="submit" className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-cyan-300 px-6 py-3.5 text-sm font-extrabold text-[#071426] transition hover:bg-cyan-200">
              Prepare email <ArrowRight size={16} />
            </button>
            <p className="mt-3 text-center text-[11px] leading-5 text-slate-500">Submitting opens your email app; it does not send or store the message automatically.</p>
          </form>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/10 bg-[#050f1d]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-blue-500 font-black text-[#071426]">G</span>
            <span><b className="block text-sm tracking-[.16em]">GLOBORA</b><small className="text-[10px] text-slate-500">Discover beyond boundaries.</small></span>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-3 text-[11px] text-slate-400" aria-label="Footer navigation">
            <a className="hover:text-cyan-200" href="#products">Products</a><a className="hover:text-cyan-200" href="#vision">Our vision</a><a className="hover:text-cyan-200" href="#principles">Principles</a><a className="hover:text-cyan-200" href="#contact">Contact</a>
          </nav>
          <p className="text-[10px] text-slate-600">© {new Date().getFullYear()} GLOBORA. All rights reserved.</p>
        </div>
      </footer>
    </main>
  );
}
