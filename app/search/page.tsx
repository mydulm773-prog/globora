"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RevenueAd, type RevenueAdItem } from "../components/RevenueAd";
import { supabase } from "../../lib/supabase";

type SearchType = "web" | "videos" | "news";

type SearchResult = {
  title?: string;
  url?: string;
  description?: string;
  image?: string;
  source?: string;
  date?: string;
};

type SearchResponse = {
  results?: SearchResult[];
  count?: number;
  error?: string;
};

function isSafeHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("web");
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [ads, setAds] = useState<RevenueAdItem[]>([]);
  const requestSequence = useRef(0);

  const labels = {
    en: {
      title: "Discover the world",
      subtitle: "Search the web, videos and news",
      placeholder: "What are you looking for?",
      search: "Search",
      web: "Web",
      videos: "Videos",
      news: "News",
      loading: "Searching...",
      empty: "No results found. Try another search.",
      initial: "Enter something to start exploring.",
      open: "Open result",
      youtube: "Open YouTube results",
      results: "results found",
    },
    bn: {
      title: "বিশ্বকে আবিষ্কার করুন",
      subtitle: "ওয়েব, ভিডিও এবং সংবাদ খুঁজুন",
      placeholder: "আপনি কী খুঁজছেন?",
      search: "খুঁজুন",
      web: "ওয়েব",
      videos: "ভিডিও",
      news: "সংবাদ",
      loading: "খোঁজা হচ্ছে...",
      empty: "কোনো ফলাফল পাওয়া যায়নি। অন্য কিছু লিখে দেখুন।",
      initial: "অনুসন্ধান শুরু করতে কিছু লিখুন।",
      open: "ফলাফল খুলুন",
      youtube: "YouTube-এ ভিডিও দেখুন",
      results: "টি ফলাফল পাওয়া গেছে",
    },
  };

  const t = labels[lang];

  async function runSearch(
    text: string,
    searchType: SearchType,
    searchLang: "en" | "bn"
  ) {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError("");
    setResults([]);
    setAds([]);
    setSearched(true);

    // Load sponsored placements independently so an ad-service issue never
    // blocks organic search results or turns a successful search into an error.
    void supabase.rpc("get_globora_ads", {
      p_placement: "search",
      p_query: text,
    }).then(({ data, error: adError }) => {
      if (requestId !== requestSequence.current) return;
      const eligibleAds = adError ? [] : ((data || []) as RevenueAdItem[])
        .filter((ad) => isSafeHttpUrl(ad.destination_url));
      setAds(eligibleAds);
    }).catch(() => {
      if (requestId === requestSequence.current) setAds([]);
    });

    try {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(text)}&type=${searchType}&lang=${searchLang}`
      );
      const data = (await response.json()) as SearchResponse;

      if (!response.ok) {
        throw new Error(data.error || "Search failed");
      }

      if (requestId === requestSequence.current) {
        setResults((data.results || []).filter((item) => isSafeHttpUrl(item.url)));
      }
    } catch (err) {
      if (requestId === requestSequence.current) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("q")?.trim();
    const requestedType = params.get("type");

    const validTypes: SearchType[] = [
      "web", "videos", "news"
    ];

    const initialType: SearchType =
      validTypes.includes(requestedType as SearchType)
        ? (requestedType as SearchType)
        : "web";

    if (initialQuery) {
      setQuery(initialQuery);
      setType(initialType);
      void runSearch(initialQuery, initialType, "en");
    }
  }, []);

  async function handleSearch(event: React.FormEvent) {
    event.preventDefault();

    const text = query.trim();
    if (!text) return;

    await runSearch(text, type, lang);
  }

  const tabs: { id: SearchType; label: string }[] = [
    { id: "web", label: t.web },
    { id: "videos", label: t.videos },
    { id: "news", label: t.news },
  ];

  return (
    <main className="globora-search-page">
      <header className="gs-header">
        <Link className="gs-logo" href="/">GLOBORA</Link>
        <button
          className="gs-language"
          onClick={() => setLang(lang === "en" ? "bn" : "en")}
        >
          {lang === "en" ? "বাংলা" : "English"}
        </button>
      </header>

      <section className="gs-hero">
        <div className="gs-brand-mark">G</div>
        <h1>{t.title}</h1>
        <p>{t.subtitle}</p>

        <form className="gs-search-form" onSubmit={handleSearch}>
          <span className="gs-search-icon">⌕</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
          />
          <button type="submit" disabled={loading || !query.trim()}>
            {t.search}
          </button>
        </form>

        <nav className="gs-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={type === tab.id ? "active" : ""}
              onClick={() => {
                requestSequence.current += 1;
                setType(tab.id);
                setResults([]);
                setAds([]);
                setError("");
                setSearched(false);
              }}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </section>

      <section className="gs-results">
        {ads.length > 0 && (
          <div className="mb-5 grid gap-3" aria-label="Sponsored results">
            {ads.map((ad) => <RevenueAd key={ad.id} ad={ad} />)}
          </div>
        )}
        {!loading && !error && searched && results.length === 0 && (
          <p className="gs-message">{t.empty}</p>
        )}

        {!loading && results.length > 0 && (
          <>
            <p className="gs-count">
              {results.length} {t.results}
            </p>

            <div className="gs-result-list">
              {results.map((item, index) => (
                <article className="gs-result-card" key={`${item.url}-${index}`}>
                  {type === "news" && item.image && (
                    <img
                      className="gs-news-image"
                      src={item.image}
                      alt=""
                      loading="lazy"
                    />
                  )}

                  {item.source && (
                    <span className="gs-source">{item.source}</span>
                  )}

                  <h2>{item.title || "Untitled result"}</h2>

                  {item.description && type === "web" && (
                    <p>{item.description}</p>
                  )}

                  {item.date && <small>{item.date}</small>}

                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gs-result-link"
                    >
                      {type === "videos" ? t.youtube : t.open} →
                    </a>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      <footer className="gs-footer">
        GLOBORA · Discover beyond borders
      </footer>
    </main>
  );
}
