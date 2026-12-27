"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, ArrowLeft, ArrowRight, Globe } from "lucide-react";

type SearchResult = {
  title?: string;
  url?: string;
  description?: string;
  source?: string;
  host?: string;
};

type SearchResponse = {
  results?: SearchResult[];
  count?: number;
  error?: string;
};

export default function SearchPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const bn = lang === "bn";

  async function runSearch(text: string, searchLang: "en" | "bn") {
    setLoading(true);
    setError("");
    setResults([]);
    setSearched(true);
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(text)}&lang=${searchLang}&limit=50`, { cache: "no-store" });
      const data = await response.json() as SearchResponse;
      if (!response.ok) throw new Error(data.error || "Search failed");
      setResults(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("q")?.trim() || "";
    const initialLang = params.get("lang") === "bn" ? "bn" : "en";
    if (initialQuery) {
      setQuery(initialQuery);
      setLang(initialLang);
      void runSearch(initialQuery, initialLang);
    }
  }, []);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (!text) return;
    router.push(`/search?q=${encodeURIComponent(text)}&lang=${lang}`);
    void runSearch(text, lang);
  }

  function toggleLanguage() {
    const next = bn ? "en" : "bn";
    setLang(next);
    if (query.trim()) {
      router.replace(`/search?q=${encodeURIComponent(query.trim())}&lang=${next}`);
      void runSearch(query.trim(), next);
    }
  }

  return (
    <main className="min-h-screen bg-white text-slate-800">
      <header className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 px-4 py-3 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <Link href="/" aria-label="Back to GLOBORA Search home" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-50"><ArrowLeft size={20}/></Link>
          <Link href="/" className="hidden items-center gap-2 font-bold sm:flex"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-lg text-white">G</span><span>GLOBORA</span></Link>
          <form onSubmit={handleSearch} className="flex min-w-0 flex-1 items-center gap-3 rounded-full border border-slate-200 px-4 py-2.5 focus-within:border-blue-300">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={bn ? "যেকোনো কিছু খুঁজুন..." : "Search anything..."} aria-label="Search" className="min-w-0 flex-1 bg-transparent text-sm outline-none sm:text-base"/>
            <button type="submit" aria-label="Search" disabled={loading || !query.trim()} className="text-blue-700 disabled:opacity-40"><Search size={19}/></button>
          </form>
          <button onClick={toggleLanguage} className="shrink-0 rounded-full px-2 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">{bn ? "English" : "বাংলা"}</button>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-5 py-7 sm:grid-cols-[minmax(0,680px)_1fr] sm:px-8">
        <section>
          {searched && <p className="mb-5 text-xs text-slate-500">{loading ? (bn ? "অনুসন্ধান করা হচ্ছে..." : "Searching the web...") : (bn ? `${results.length}টি ফলাফল পাওয়া গেছে` : `${results.length} results`)}</p>}
          {loading && <div className="space-y-7" aria-label="Loading search results">{[1,2,3,4,5].map((item) => <div key={item} className="animate-pulse"><div className="mb-2 h-3 w-36 rounded bg-slate-100"/><div className="mb-2 h-5 w-3/4 rounded bg-slate-100"/><div className="h-3 w-full rounded bg-slate-100"/></div>)}</div>}
          {!loading && error && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">{error}</div>}
          {!loading && !error && searched && results.length === 0 && <div className="py-14 text-center"><Globe className="mx-auto mb-3 text-slate-300" size={32}/><p className="font-semibold">{bn ? "কোনো ফলাফল পাওয়া যায়নি" : "No results found"}</p><p className="mt-2 text-sm text-slate-500">{bn ? "অন্য শব্দ দিয়ে আবার চেষ্টা করুন।" : "Try another search phrase."}</p></div>}
          {!loading && results.length > 0 && <div className="space-y-7">{results.slice(0,50).map((item,index) => {
            let host = item.host || "";
            try { host = host || new URL(item.url || "").hostname; } catch {}
            return <article key={item.url || index} className="group">
              <p className="mb-1 truncate text-xs text-slate-500">{host || item.source || "Web result"}</p>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-lg font-medium leading-snug text-blue-700 hover:underline">{item.title || "Untitled result"}</a>
              {item.description && <p className="mt-1.5 text-sm leading-6 text-slate-600">{item.description}</p>}
              {item.source && <p className="mt-1 text-[11px] text-slate-400">{bn ? "সূত্র" : "Source"}: {item.source}</p>}
            </article>;
          })}</div>}
          {!searched && <div className="py-16 text-center text-sm text-slate-400">{bn ? "অনুসন্ধান শুরু করতে উপরে লিখুন।" : "Enter a search above to get started."}</div>}
        </section>
        <aside className="hidden sm:block">
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
            <p className="font-semibold text-slate-800">GLOBORA Search</p>
            <p className="mt-2 text-sm leading-6 text-slate-500">{bn ? "বাংলা ও ইংরেজিতে ওয়েব অনুসন্ধান।" : "Web search in Bangla and English."}</p>
            <Link href="/" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline">New search <ArrowRight size={15}/></Link>
          </div>
        </aside>
      </div>
      <footer className="mx-auto max-w-5xl border-t border-slate-100 px-5 py-5 text-xs text-slate-400 sm:px-8">© {new Date().getFullYear()} GLOBORA Search</footer>
    </main>
  );
}
