"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TechnologyUpdates from "./TechnologyUpdates";
import { RevenueAd, type RevenueAdItem } from "./components/RevenueAd";
import { supabase } from "../lib/supabase";
import OriginalHomeVisuals from "./OriginalHomeVisuals";
import {
  Search,
  Globe,
  PlayCircle,
  Newspaper,
  X,
  ArrowRight,
} from "lucide-react";

const tabs = [
  { id: "web", label: "Web", icon: Globe },
  { id: "videos", label: "Videos", icon: PlayCircle },
  { id: "news", label: "News", icon: Newspaper },
] as const;

type SearchType = (typeof tabs)[number]["id"];

export default function Home() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("web");
  const [language, setLanguage] = useState<"en" | "bn">("en");
  const [ads, setAds] = useState<RevenueAdItem[]>([]);

  useEffect(() => {
    let alive = true;
    supabase.rpc("get_globora_ads", { p_placement: "homepage", p_query: null })
      .then(({ data }) => { if (alive && data) setAds(data as RevenueAdItem[]); });
    return () => { alive = false; };
  }, []);

  const bn = language === "bn";

  function search() {
    const text = query.trim();
    if (!text) return;

    router.push(
      `/search?q=${encodeURIComponent(text)}&type=${type}`
    );
  }

  function explore() {
    const text = bn ? "বিশ্ব অন্বেষণ" : "Explore the world";
    setQuery(text);
    setType("web");

    router.push(
      `/search?q=${encodeURIComponent(text)}&type=web`
    );
  }

  return (
    <main className="min-h-screen bg-white text-gray-800 flex flex-col">
      {/* Header */}
      <header className="h-16 px-5 sm:px-8 flex items-center justify-between">
        <Link href="/" onClick={() => { window.dispatchEvent(new Event("globora-home-refresh")); router.refresh(); }} className="font-bold text-xl tracking-tight">
          <span className="text-blue-600">G</span>
          <span className="text-red-500">L</span>
          <span className="text-yellow-500">O</span>
          <span className="text-blue-600">B</span>
          <span className="text-green-600">O</span>
          <span className="text-red-500">R</span>
          <span className="text-blue-600">A</span>
        </Link>

        <div className="flex items-center gap-3 text-sm">
          <button
            onClick={() => setLanguage("bn")}
            className={`hover:underline ${
              bn ? "text-blue-600 font-semibold" : "text-gray-600"
            }`}
          >
            বাংলা
          </button>

          <button
            onClick={() => setLanguage("en")}
            className={`hover:underline ${
              !bn ? "text-blue-600 font-semibold" : "text-gray-600"
            }`}
          >
            English
          </button>

          <button
            onClick={explore}
            className="rounded-full bg-blue-600 text-white px-4 py-2 hover:bg-blue-700 transition"
          >
            {bn ? "অন্বেষণ" : "Explore"}
          </button>
        </div>
      </header>

      {/* Main Search */}
      <section className="flex-1 flex flex-col items-center justify-center px-4 pb-24">
        <div className="w-full max-w-[650px]">

          {/* Logo */}
          <div className="text-center mb-8">
            <h1 className="text-6xl sm:text-8xl font-bold tracking-tight">
              <span className="text-blue-600">G</span>
              <span className="text-red-500">L</span>
              <span className="text-yellow-500">O</span>
              <span className="text-blue-600">B</span>
              <span className="text-green-600">O</span>
              <span className="text-red-500">R</span>
              <span className="text-blue-600">A</span>
            </h1>

            <p className="mt-4 text-gray-500 text-sm sm:text-base">
              {bn
                ? "আবিষ্কারের পথে, নতুন বিশ্বের দিকে।"
                : "Discover Beyond Borders."}
            </p>
          </div>

          {/* Search Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
            className="group flex items-center gap-3 rounded-full border border-gray-200 bg-white px-5 py-3.5 shadow-sm hover:shadow-lg focus-within:shadow-lg focus-within:border-blue-300 transition-all"
          >
            <Search className="w-5 h-5 text-gray-400 shrink-0" />

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                bn ? "যেকোনো কিছু খুঁজুন..." : "Search anything..."
              }
              aria-label="Search GLOBORA"
              className="flex-1 min-w-0 bg-transparent outline-none text-base text-gray-800 placeholder:text-gray-400"
            />

            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={19} />
              </button>
            )}

            <button
              type="submit"
              aria-label="Search"
              className="bg-blue-600 text-white rounded-full p-2 hover:bg-blue-700 transition"
            >
              <ArrowRight size={19} />
            </button>
          </form>

          {/* Search Categories */}
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = type === tab.id;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setType(tab.id)}
                  className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-sm border transition-all ${
                    active
                      ? "bg-blue-50 border-blue-200 text-blue-700"
                      : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300"
                  }`}
                >
                  <Icon size={17} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Buttons */}
          <div className="flex justify-center gap-3 mt-7">
            <button
              onClick={search}
              className="rounded-md bg-gray-50 border border-gray-100 px-5 py-2.5 text-sm hover:border-gray-300 hover:shadow-sm transition"
            >
              {bn ? "GLOBORA-তে খুঁজুন" : "GLOBORA Search"}
            </button>

            <button
              onClick={explore}
              className="rounded-md bg-gray-50 border border-gray-100 px-5 py-2.5 text-sm hover:border-gray-300 hover:shadow-sm transition flex items-center gap-2"
            >
              <span>{bn ? "অন্বেষণ" : "Explore"}</span>
            </button>
          </div>

          {/* Language */}
          <div className="mt-9 text-sm text-gray-500 text-center">
            {bn ? "GLOBORA-এর ভাষা:" : "GLOBORA available in:"}{" "}
            <button
              onClick={() => setLanguage("bn")}
              className="text-blue-600 hover:underline"
            >
              বাংলা
            </button>
            {" · "}
            <button
              onClick={() => setLanguage("en")}
              className="text-blue-600 hover:underline"
            >
              English
            </button>
          </div>
        </div>
      </section>

      {ads.length > 0 && (
        <section className="mx-auto w-full max-w-5xl px-5 pb-8" aria-label="Sponsored results">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ads.map((ad) => <RevenueAd key={ad.id} ad={ad} />)}
          </div>
        </section>
      )}

      <OriginalHomeVisuals />

      <TechnologyUpdates />

      {/* Footer */}
      <footer className="bg-gray-50 border-t border-gray-200 text-sm text-gray-500">
        <div className="px-6 py-4 border-b border-gray-200">
          GLOBORA — Discover Beyond Borders.
        </div>

        <div className="px-6 py-4 flex flex-col sm:flex-row justify-between gap-3">
          <div className="flex gap-5">
            <span>{bn ? "বিশ্ব অনুসন্ধান" : "Global Search"}</span>
            <span>Web</span>
            <span>Videos</span>
            <span>News</span>
            <Link href="/feed">GLOBORABook</Link>
            <Link href="/din">GLOBORADin</Link>
            <Link href="/monetize">Earn with GLOBORA</Link>
            <Link href="/advertise">Advertise with GLOBORA</Link>
            <Link href="/advertising-standards">Advertising standards</Link>
            <Link href="/affiliate-disclosure">Affiliate disclosure</Link>
          </div>

          <span>© 2026 GLOBORA</span>
        </div>
      </footer>
    </main>
  );
}
