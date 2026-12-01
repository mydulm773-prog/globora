"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Globe,
  PlayCircle,
  Newspaper,
  X,
  ArrowRight,
  Sparkles,
  Moon,
  Sun,
  Languages,
} from "lucide-react";

const tabs = [
  { id: "web", label: "Web", icon: Globe },
  { id: "videos", label: "Videos", icon: PlayCircle },
  { id: "news", label: "News", icon: Newspaper },
] as const;

export default function Home() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [type, setType] = useState<"web" | "videos" | "news">("web");
  const [language, setLanguage] = useState<"en" | "bn">("en");
  const [dark, setDark] = useState(false);

  const bn = language === "bn";

  const words = {
    subtitle: bn
      ? "আবিষ্কারের পথে, নতুন বিশ্বের দিকে।"
      : "Discover Beyond Borders.",
    description: bn
      ? "বিশ্বজুড়ে খুঁজুন। নতুন কিছু আবিষ্কার করুন।"
      : "Discover the world. Search everything.",
    placeholder: bn ? "যেকোনো কিছু খুঁজুন..." : "Search anything...",
    search: bn ? "GLOBORA-তে খুঁজুন" : "GLOBORA Search",
    explore: bn ? "অন্বেষণ করুন" : "Explore",
    available: bn ? "ভাষা নির্বাচন করুন:" : "Choose your language:",
    footer: bn
      ? "GLOBORA — আবিষ্কারের পথে, নতুন বিশ্বের দিকে।"
      : "GLOBORA — Discover Beyond Borders.",
    global: bn ? "বিশ্ব অনুসন্ধান" : "Global Search",
  };

  function search() {
    const text = query.trim();
    if (!text) return;

    router.push(
      `/search?q=${encodeURIComponent(text)}&type=${type}&lang=${language}`
    );
  }

  function explore() {
    const text = bn ? "বিশ্ব অন্বেষণ" : "Explore the world";
    setQuery(text);
    setType("web");
    router.push(
      `/search?q=${encodeURIComponent(text)}&type=web&lang=${language}`
    );
  }

  return (
    <main
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        dark ? "bg-[#101827] text-white" : "bg-[#f8faff] text-gray-800"
      }`}
    >
      {/* Header */}
      <header className="w-full border-b border-gray-200/40">
        <div className="max-w-7xl mx-auto h-16 px-5 sm:px-8 flex items-center justify-between">
          <a href="/" className="font-extrabold text-2xl tracking-tight">
            <span className="text-blue-500">G</span>
            <span className="text-red-500">L</span>
            <span className="text-yellow-500">O</span>
            <span className="text-blue-500">B</span>
            <span className="text-green-500">O</span>
            <span className="text-red-500">R</span>
            <span className="text-blue-500">A</span>
          </a>

          <div className="flex items-center gap-2 sm:gap-4">
            <span className="hidden md:block text-sm text-gray-500">
              {words.subtitle}
            </span>

            <button
              onClick={() => setDark(!dark)}
              aria-label="Toggle dark mode"
              className={`p-2.5 rounded-full transition ${
                dark
                  ? "bg-gray-700 text-yellow-300 hover:bg-gray-600"
                  : "bg-white text-gray-600 hover:bg-gray-100 shadow-sm"
              }`}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <button
              onClick={explore}
              className="rounded-full bg-blue-600 text-white px-4 py-2.5 text-sm font-semibold hover:bg-blue-700 transition shadow-md shadow-blue-500/20"
            >
              {words.explore}
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <section className="flex-1 flex flex-col items-center justify-center px-4 py-16 sm:py-20">
        <div className="w-full max-w-3xl">
          {/* Logo */}
          <div className="text-center mb-10">
            <h1 className="text-6xl sm:text-8xl font-black tracking-[-0.07em] drop-shadow-sm">
              <span className="text-blue-500">G</span>
              <span className="text-red-500">L</span>
              <span className="text-yellow-500">O</span>
              <span className="text-blue-500">B</span>
              <span className="text-green-500">O</span>
              <span className="text-red-500">R</span>
              <span className="text-blue-500">A</span>
            </h1>

            <p
              className={`mt-5 text-lg sm:text-xl font-semibold ${
                dark ? "text-blue-300" : "text-blue-700"
              }`}
            >
              {words.subtitle}
            </p>

            <p className="mt-2 text-sm sm:text-base text-gray-500">
              {words.description}
            </p>
          </div>

          {/* Search */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
            className={`group flex items-center gap-3 rounded-full px-5 py-3.5 border transition-all duration-300 ${
              dark
                ? "bg-[#1d293b] border-gray-700 focus-within:border-blue-400 shadow-lg shadow-black/20"
                : "bg-white border-gray-200 focus-within:border-blue-400 shadow-md hover:shadow-xl focus-within:shadow-xl"
            }`}
          >
            <Search className="w-5 h-5 text-gray-400 shrink-0" />

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={words.placeholder}
              aria-label="Search GLOBORA"
              className={`flex-1 min-w-0 bg-transparent outline-none text-base ${
                dark
                  ? "text-white placeholder:text-gray-500"
                  : "text-gray-800 placeholder:text-gray-400"
              }`}
            />

            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="text-gray-400 hover:text-red-500"
              >
                <X size={19} />
              </button>
            )}

            <button
              type="submit"
              aria-label="Search"
              className="bg-blue-600 text-white rounded-full p-2.5 hover:bg-blue-700 transition shadow-md"
            >
              <ArrowRight size={19} />
            </button>
          </form>

          {/* Search Categories */}
          <div className="flex flex-wrap justify-center gap-3 mt-7">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = type === tab.id;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setType(tab.id)}
                  className={`flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium border transition-all ${
                    active
                      ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20"
                      : dark
                        ? "bg-[#1d293b] border-gray-700 text-gray-300 hover:border-blue-400"
                        : "bg-white border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-600"
                  }`}
                >
                  <Icon size={17} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Buttons */}
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            <button
              onClick={search}
              className={`rounded-full px-6 py-3 text-sm font-semibold transition ${
                dark
                  ? "bg-gray-700 hover:bg-gray-600 text-white"
                  : "bg-white border border-gray-200 hover:border-blue-300 hover:text-blue-700 shadow-sm"
              }`}
            >
              {words.search}
            </button>

            <button
              onClick={explore}
              className={`rounded-full px-6 py-3 text-sm font-semibold flex items-center gap-2 transition ${
                dark
                  ? "bg-gray-700 hover:bg-gray-600 text-white"
                  : "bg-white border border-gray-200 hover:border-blue-300 hover:text-blue-700 shadow-sm"
              }`}
            >
              <Sparkles size={16} />
              {words.explore}
            </button>
          </div>

          {/* Language Selector */}
          <div className="mt-12 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Languages size={17} />
              {words.available}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setLanguage("bn")}
                className={`rounded-full px-5 py-2 text-sm font-medium border transition ${
                  bn
                    ? "bg-blue-600 text-white border-blue-600"
                    : dark
                      ? "border-gray-700 text-gray-300 hover:border-blue-400"
                      : "border-gray-200 bg-white text-gray-600 hover:border-blue-300"
                }`}
              >
                বাংলা
              </button>

              <button
                onClick={() => setLanguage("en")}
                className={`rounded-full px-5 py-2 text-sm font-medium border transition ${
                  !bn
                    ? "bg-blue-600 text-white border-blue-600"
                    : dark
                      ? "border-gray-700 text-gray-300 hover:border-blue-400"
                      : "border-gray-200 bg-white text-gray-600 hover:border-blue-300"
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        className={`border-t text-sm ${
          dark
            ? "bg-[#151f30] border-gray-700 text-gray-400"
            : "bg-white border-gray-200 text-gray-500"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 py-5">
          <div className="font-semibold">{words.footer}</div>

          <div className="flex flex-col sm:flex-row justify-between gap-3 mt-4">
            <div className="flex gap-5">
              <span>{words.global}</span>
              <span>Web</span>
              <span>Videos</span>
              <span>News</span>
            </div>

            <span>© 2026 GLOBORA</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
