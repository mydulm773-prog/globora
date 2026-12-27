"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X, ArrowRight } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<"en" | "bn">("en");
  const bn = language === "bn";

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    router.push(`/search?q=${encodeURIComponent(value)}&lang=${language}`);
  }

  return (
    <main className="min-h-screen bg-white text-slate-800 flex flex-col">
      <header className="w-full flex items-center justify-between px-5 sm:px-10 py-6">
        <a href="/" aria-label="GLOBORA Search home" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-700 text-white text-2xl font-extrabold shadow-sm">G</span>
          <span className="text-lg font-bold tracking-tight">GLOBORA <span className="font-medium text-slate-500">Search</span></span>
        </a>
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => setLanguage("bn")} className={`rounded-full px-3 py-2 ${bn ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>বাংলা</button>
          <button onClick={() => setLanguage("en")} className={`rounded-full px-3 py-2 ${!bn ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>English</button>
        </div>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center px-4 pb-24">
        <div className="w-full max-w-3xl text-center">
          <div className="mx-auto mb-7 grid h-20 w-20 place-items-center rounded-[28px] bg-blue-700 text-5xl font-extrabold text-white shadow-lg shadow-blue-700/15 sm:h-24 sm:w-24 sm:text-6xl">G</div>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">GLOBORA <span className="text-blue-700">Search</span></h1>
          <p className="mt-4 text-sm font-semibold tracking-wide text-slate-500 sm:text-base">Search Anything</p>
          <p className="mt-2 text-sm text-slate-500 sm:text-base">{bn ? "বিশ্বকে জানুন। সবকিছু খুঁজুন।" : "Discover the World. Search Everything."}</p>

          <form onSubmit={handleSearch} className="mx-auto mt-10 flex w-full max-w-2xl items-center gap-3 rounded-full border border-slate-200 bg-white px-5 py-3 shadow-sm transition hover:shadow-md focus-within:border-blue-300 focus-within:shadow-md sm:px-6 sm:py-4">
            <Search className="h-5 w-5 shrink-0 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={bn ? "যেকোনো কিছু খুঁজুন..." : "Search anything..."}
              aria-label="Search GLOBORA"
              className="min-w-0 flex-1 bg-transparent text-base text-slate-800 outline-none placeholder:text-slate-400 sm:text-lg"
              autoComplete="off"
            />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-slate-400 hover:text-slate-700"><X size={19}/></button>}
            <button type="submit" disabled={!query.trim()} aria-label="Search" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-700 text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"><ArrowRight size={19}/></button>
          </form>
          <p className="mt-5 text-xs text-slate-400">{bn ? "বাংলা ও ইংরেজিতে অনুসন্ধান করুন" : "Search in Bangla and English"}</p>
        </div>
      </section>

      <footer className="border-t border-slate-100 px-5 py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} GLOBORA Search
      </footer>
    </main>
  );
}
