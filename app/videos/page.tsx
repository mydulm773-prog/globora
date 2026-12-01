"use client";

import { useState } from "react";

type VideoResult = {
  title?: string;
  url?: string;
  link?: string;
  description?: string;
  thumbnail?: string;
  embedUrl?: string;
  fileUrl?: string;
};

function youtubeId(value: string) {
  try {
    const url = new URL(value);
    if (url.hostname.includes("youtu.be")) {
      return url.pathname.slice(1);
    }
    return url.searchParams.get("v") ||
      url.pathname.split("/").filter(Boolean).pop() || "";
  } catch {
    return "";
  }
}

export default function VideosPage() {
  const [query, setQuery] = useState("");
  const [url, setUrl] = useState("");
  const [results, setResults] = useState<VideoResult[]>([]);
  const [selected, setSelected] = useState("");
  const [selectedEmbed, setSelectedEmbed] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function searchVideos(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(query)}&type=videos&lang=en`
      );

      if (!response.ok) throw new Error("Search failed");

      const data = await response.json();
      setResults(Array.isArray(data.results) ? data.results : []);
      if (!data.results?.length) setError("কোনো ভিডিও পাওয়া যায়নি।");
    } catch {
      setError("ভিডিও সার্চ করা যাচ্ছে না। আবার চেষ্টা করো।");
    } finally {
      setLoading(false);
    }
  }

  function playVideo(value: string, embed = "") {
    setSelected(value);
    setSelectedEmbed(embed);
  }

  const id = youtubeId(selected);
  const isYouTube = selected.includes("youtube.com") ||
    selected.includes("youtu.be");

  return (
    <main style={{
      minHeight: "100vh",
      background: "#080d18",
      color: "white",
      padding: "24px",
      fontFamily: "Arial, sans-serif"
    }}>
      <header style={{maxWidth: 1100, margin: "auto"}}>
        <h1 style={{fontSize: 32, color: "#38bdf8"}}>
          GLOBORA Video
        </h1>
        <p style={{color: "#aab6ca"}}>
          Search and Watch Videos
        </p>

        <form onSubmit={searchVideos} style={{
          display: "flex",
          gap: 8,
          margin: "24px 0"
        }}>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="ভিডিও সার্চ করো..."
            style={{
              flex: 1,
              minWidth: 0,
              padding: 14,
              borderRadius: 10,
              border: "1px solid #334155",
              background: "#172033",
              color: "white"
            }}
          />
          <button style={{
            padding: "12px 20px",
            borderRadius: 10,
            background: "#0284c7",
            color: "white",
            border: 0
          }}>
            Search
          </button>
        </form>

        <h2>ভিডিও লিংক দিয়ে দেখো</h2>
        <form onSubmit={e => {
          e.preventDefault();
          if (url.trim()) playVideo(url.trim());
        }} style={{display:"flex", gap:8, marginBottom:24}}>
          <input
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="YouTube অথবা MP4 ভিডিও URL"
            style={{
              flex:1, minWidth:0, padding:13,
              borderRadius:10, background:"#172033",
              color:"white", border:"1px solid #334155"
            }}
          />
          <button style={{
            background:"#16a34a", color:"white",
            border:0, borderRadius:10, padding:12
          }}>
            Play
          </button>
        </form>

        {selected && (
          <section style={{marginBottom:30}}>
            <h2>Now Playing</h2>
            <div style={{
              width:"100%", aspectRatio:"16/9",
              background:"#000", borderRadius:12,
              overflow:"hidden"
            }}>
              {selectedEmbed ? (
                <iframe
                  src={selectedEmbed}
                  title="GLOBORA PeerTube Video Player"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  style={{width:"100%",height:"100%",border:0}}
                />
              ) : isYouTube && id ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`}
                  title="GLOBORA Video Player"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  style={{width:"100%",height:"100%",border:0}}
                />
              ) : (
                <video
                  src={selected}
                  controls
                  playsInline
                  style={{width:"100%",height:"100%"}}
                >
                  Your browser does not support video.
                </video>
              )}
            </div>
          </section>
        )}

        <h2>ভিডিও সার্চ রেজাল্ট</h2>

        {loading && <p>ভিডিও খোঁজা হচ্ছে...</p>}
        {error && <p style={{color:"#f87171"}}>{error}</p>}

        <div style={{
          display:"grid",
          gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",
          gap:16
        }}>
          {results.map((video,index) => {
            const videoUrl = video.url || video.link || "";
            return (
              <button
                key={index}
                onClick={() => playVideo(
                  video.fileUrl || videoUrl,
                  video.fileUrl ? "" : (video.embedUrl || "")
                )}
                style={{
                  textAlign:"left", padding:16,
                  borderRadius:12, border:"1px solid #334155",
                  background:"#172033", color:"white",
                  cursor:"pointer"
                }}
              >
                {video.thumbnail && (
                  <img
                    src={video.thumbnail}
                    alt=""
                    style={{width:"100%",borderRadius:8}}
                  />
                )}
                <strong>{video.title || "Video"}</strong>
                <p style={{color:"#aab6ca"}}>
                  {video.description || "ভিডিও দেখতে চাপ দাও"}
                </p>
                ▶ Watch Video
              </button>
            );
          })}
        </div>
      </header>
    </main>
  );
}
