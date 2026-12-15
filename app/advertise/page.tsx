"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, CheckCircle2, Globe2, Megaphone, ShieldCheck } from "lucide-react";

const placements = [
  {
    title: "Search advertising",
    description: "Reach people while they are searching. Sponsored placements are clearly labelled and kept separate from organic results.",
    icon: Megaphone,
  },
  {
    title: "Homepage display",
    description: "Introduce your brand through reviewed promotional placements on the GLOBORA homepage.",
    icon: Globe2,
  },
  {
    title: "Business promotion",
    description: "Send your business details and campaign goals for a manual review by the GLOBORA team.",
    icon: BarChart3,
  },
];

const steps = [
  "Submit your business and campaign details.",
  "GLOBORA reviews the business, destination website and proposed creative.",
  "If the campaign is suitable, the team discusses placement, schedule and written terms.",
  "An advertisement is published only after approval and payment arrangements are confirmed.",
];

export default function AdvertisePage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-xl font-extrabold tracking-tight"><span className="text-blue-600">G</span>LOBORA</Link>
          <Link href="/monetize" className="rounded-full bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">Submit an enquiry</Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-14 pt-16 sm:pt-24">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-blue-700">GLOBORA FOR BUSINESSES</p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-6xl">Advertise with GLOBORA</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
            Introduce your product, service or business to people discovering the web with GLOBORA. Tell us what you want to promote and our team can review your enquiry.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/monetize" className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">Request a promotion review <ArrowRight size={18}/></Link>
            <Link href="/" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100">Explore GLOBORA</Link>
          </div>
          <p className="mt-4 text-sm text-slate-500">Submitting an enquiry is free and does not create a paid campaign or guarantee publication.</p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {placements.map(({ title, description, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon size={24}/></div>
              <h2 className="mt-5 text-xl font-bold">{title}</h2>
              <p className="mt-2 text-sm leading-7 text-slate-600">{description}</p>
            </article>
          ))}
        </div>

        <section className="mt-10 grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-9 md:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">How it works</p>
            <h2 className="mt-3 text-2xl font-bold">A clear review process</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">Every campaign is reviewed before publication. We do not promise audience size, impressions, clicks or sales in advance.</p>
            <div className="mt-5 flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
              <ShieldCheck size={20} className="mt-0.5 shrink-0"/>
              Sponsored content must be clearly identified. Misleading claims, unsafe products and deceptive destination pages are not accepted.
            </div>
          </div>
          <ol className="space-y-4">
            {steps.map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{index + 1}</span>
                <span className="pt-1 text-sm leading-6 text-slate-700">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-10 rounded-2xl bg-slate-900 px-6 py-9 text-white sm:px-9">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold">Have a business to promote?</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Send an enquiry through the GLOBORA promotion page. You will need to sign in before submitting business details.</p>
            </div>
            <Link href="/monetize" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 font-semibold text-slate-900 hover:bg-slate-100">Start an enquiry <ArrowRight size={18}/></Link>
          </div>
        </section>

        <p className="mt-8 flex items-center gap-2 text-xs leading-5 text-slate-500"><CheckCircle2 size={15}/> No campaign is activated and no payment is collected merely by submitting an enquiry.</p>
      </section>

      <footer className="border-t border-slate-200 bg-white px-5 py-6 text-center text-sm text-slate-500">
        <Link href="/" className="hover:text-blue-700">GLOBORA Home</Link>
        <span className="mx-3">·</span>
        <Link href="/monetize" className="hover:text-blue-700">Earn with GLOBORA</Link>
      </footer>
    </main>
  );
}
