"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw, Cpu, Smartphone, Laptop, Code2, FlaskConical, Newspaper } from "lucide-react";

type Category = "all" | "ai" | "mobile" | "computers" | "software" | "science";
type Story = { title: string; description: string; url: string; publishedAt: string; source: string; image: string; category: string };

const categories: { id: Category; label: string; icon: typeof Newspaper }[] = [
  { id: "all", label: "All updates", icon: Newspaper },
  { id: "ai", label: "AI", icon: Cpu },
  { id: "mobile", label: "Smartphones", icon: Smartphone },
  { id: "computers", label: "Computers", icon: Laptop },
  { id: "software", label: "Software", icon: Code2 },
  { id: "science", label: "Science", icon: FlaskConical },
];

const fallbackImages: Record<string, string> = {
  ai: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=900&q=80",
  mobile: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900&q=80",
  computers: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=900&q=80",
  software: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=900&q=80",
  science: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900&q=80",
  all: "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=900&q=80",
};

function fallbackFor(category: string) {
  return fallbackImages[category] || fallbackImages.all;
}

export default function TechnologyUpdates() {
  const [category, setCategory] = useState<Category>("all");
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (selected: Category) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/technology-news?category=${selected}&refresh=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error("News feed unavailable");
      const data = await response.json();
      setStories(Array.isArray(data.results) ? data.results : []);
    } catch {
      setError("Updates could not be loaded right now. Please try again.");
      setStories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(category);

    const refreshHome = () => { void load(category); };
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") void load(category);
    };

    window.addEventListener("globora-home-refresh", refreshHome);
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);

    return () => {
      window.removeEventListener("globora-home-refresh", refreshHome);
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [category, load]);

  return (
    <section className="tech-updates" aria-labelledby="tech-updates-title">
      <div className="tech-heading">
        <div>
          <span className="tech-eyebrow">DISCOVER WHAT&apos;S NEXT</span>
          <h2 id="tech-updates-title">Technology Updates</h2>
          <p>Latest technology stories from around the world.</p>
        </div>
        <button className="tech-refresh" onClick={() => void load(category)} disabled={loading} aria-label="Refresh technology updates">
          <RefreshCw size={16} className={loading ? "tech-spinning" : ""} /> Refresh
        </button>
      </div>
      <div className="tech-categories" role="tablist" aria-label="Technology categories">
        {categories.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={category === id} className={category === id ? "selected" : ""} onClick={() => setCategory(id)}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>
      {loading ? <div className="tech-status">Loading latest technology updates…</div> :
       error ? <div className="tech-status">{error} <button onClick={() => void load(category)}>Retry</button></div> :
       stories.length === 0 ? <div className="tech-status">No updates found for this category yet.</div> :
       <div className="tech-grid">
        {stories.map((story, index) => (
          <article className="tech-card" key={story.url}>
            <a className="tech-image-link" href={story.url} target="_blank" rel="noopener noreferrer" aria-label={story.title}>
              <img src={story.image || fallbackFor(story.category || category)} alt="" loading={index < 4 ? "eager" : "lazy"} onError={(event) => { event.currentTarget.src = fallbackFor(story.category || category); }} />
              <span className="tech-image-tag">{story.source}</span>
            </a>
            <div className="tech-card-body">
              <div className="tech-meta">{story.publishedAt ? new Date(story.publishedAt).toLocaleDateString() : "Latest"} · {story.source}</div>
              <h3><a href={story.url} target="_blank" rel="noopener noreferrer">{story.title}</a></h3>
              <p>{story.description}</p>
              <a className="tech-read-link" href={story.url} target="_blank" rel="noopener noreferrer">Read update <ArrowUpRight size={15} /></a>
            </div>
          </article>
        ))}
       </div>}
    </section>
  );
}
