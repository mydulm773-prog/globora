"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("web");

  const tabs = [
    { id: "web", label: "Web", icon: "🌐" },
    { id: "images", label: "Images", icon: "🖼️" },
    { id: "videos", label: "Videos", icon: "▶️" },
    { id: "news", label: "News", icon: "📰" },
  ];

  function search() {
    if (!query.trim()) return;
    router.push(
      `/search?q=${encodeURIComponent(query.trim())}&type=${type}`
    );
  }

  return (
    <main className="min-h-screen bg-white text-gray-800 flex flex-col">
      <header className="flex justify-between items-center px-5 py-5">
        <span className="font-bold text-xl tracking-tight">
          <span className="text-blue-600">G</span>
          <span className="text-red-500">L</span>
          <span className="text-yellow-500">O</span>
          <span className="text-blue-600">B</span>
          <span className="text-green-600">O</span>
          <span className="text-red-500">R</span>
          <span className="text-blue-600">A</span>
        </span>
        <span className="text-sm text-gray-500">Discover the world</span>
      </header>

      <section className="flex-1 flex flex-col items-center justify-center px-4 pb-32">
        <h1 className="text-5xl sm:text-7xl font-bold tracking-tight mb-3">
          <span className="text-blue-600">G</span>
          <span className="text-red-500">L</span>
          <span className="text-yellow-500">O</span>
          <span className="text-blue-600">B</span>
          <span className="text-green-600">O</span>
          <span className="text-red-500">R</span>
          <span className="text-blue-600">A</span>
        </h1>

        <p className="text-gray-500 text-sm mb-9">
          Discover the world. Search everything.
        </p>

        <div className="w-full max-w-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
            className="flex items-center gap-3 border border-gray-300 rounded-full px-5 py-3.5 shadow-sm hover:shadow-md focus-within:shadow-md transition"
          >
            <span className="text-gray-400 text-xl">⌕</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the web..."
              className="flex-1 outline-none bg-transparent text-base min-w-0"
            />
            <button type="submit" aria-label="Search">
              <span className="text-blue-600 text-xl">➜</span>
            </button>
          </form>

          <div className="flex justify-center gap-2 sm:gap-4 mt-6 flex-wrap">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setType(tab.id)}
                className={`rounded-full px-4 py-2 text-sm border transition ${
                  type === tab.id
                    ? "bg-blue-50 border-blue-300 text-blue-700"
                    : "bg-gray-50 border-transparent text-gray-600 hover:border-gray-300"
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          <div className="flex justify-center mt-7 gap-3">
            <button
              onClick={search}
              className="bg-gray-50 hover:border-gray-300 border border-transparent rounded-md px-5 py-2.5 text-sm"
            >
              GLOBORA Search
            </button>
            <button
              onClick={() => {
                setQuery("Explore the world");
                setType("web");
              }}
              className="bg-gray-50 hover:border-gray-300 border border-transparent rounded-md px-5 py-2.5 text-sm"
            >
              Explore
            </button>
          </div>
        </div>
      </section>

      <footer className="bg-gray-50 border-t border-gray-100 px-5 py-5 text-center text-xs text-gray-500">
        GLOBORA · Discover the world
      </footer>
    </main>
  );
}
