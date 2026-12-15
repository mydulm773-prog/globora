import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";

async function duckSearch(q: string) {
  const url = "https://lite.duckduckgo.com/lite/?q=" + encodeURIComponent(q);

  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "text/html",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    console.error("DuckDuckGo HTTP Error:", response.status, response.statusText);
    throw new Error(`DuckDuckGo unavailable: HTTP ${response.status}`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  return $("a.result-link")
    .map((_, el) => {
      const link = $(el);
      let resultUrl = link.attr("href") || "";

      try {
        const parsed = new URL(resultUrl, "https://lite.duckduckgo.com");
        resultUrl = parsed.searchParams.get("uddg") || resultUrl;
        resultUrl = decodeURIComponent(resultUrl);
      } catch {}

      const description = link
        .closest("tr")
        .next("tr")
        .find(".result-snippet")
        .text()
        .trim();

      return {
        title: link.text().trim(),
        description,
        url: resultUrl,
        source: "DuckDuckGo",
      };
    })
    .get()
    .filter((item) => {
      try {
        const host = new URL(item.url).hostname;
        return (
          item.title &&
          ["http:", "https:"].includes(new URL(item.url).protocol) &&
          !host.includes("wikipedia.org")
        );
      } catch {
        return false;
      }
    })
    .filter((item, index, all) =>
      all.findIndex((other) => other.url === item.url) === index
    )
    .slice(0, 20);
}

async function puriliSearch(q: string) {
  const url = new URL("https://puri.li/api/search");
  url.searchParams.set("q", q);
  url.searchParams.set("page", "1");

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error(`Purili unavailable: HTTP ${response.status}`);
  }

  const data = await response.json() as {
    results?: Array<{
      title?: string;
      description?: string;
      url?: string;
    }>;
  };

  if (!Array.isArray(data.results)) {
    throw new Error("Purili returned an invalid response");
  }

  const seen = new Set<string>();

  return data.results
    .map((item) => {
      const title = item.title?.trim() || "";
      const description = item.description?.trim() || "";
      const resultUrl = item.url?.trim() || "";

      return { title, description, url: resultUrl, source: "Purili" };
    })
    .filter((item) => {
      if (!item.title || !item.url) return false;

      try {
        const parsed = new URL(item.url);
        const host = parsed.hostname.toLowerCase();

        return (
          ["http:", "https:"].includes(parsed.protocol) &&
          host !== "wikipedia.org" &&
          !host.endsWith(".wikipedia.org")
        );
      } catch {
        return false;
      }
    })
    .filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    })
    .slice(0, 20);
}


async function firstPartyWebSearch(q: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    throw new Error("GLOBORA search index is not configured");
  }

  const client = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.rpc("search_globora_web", {
    p_query: q,
    p_limit: 20,
  });

  if (error) throw error;

  return (data || []).map((item: {
    title: string;
    description: string | null;
    canonical_url: string;
    language: string;
    source_host: string;
    fetched_at: string;
  }) => ({
    title: item.title,
    description: item.description || "",
    url: item.canonical_url,
    source: "GLOBORA Index",
    language: item.language,
    domain: item.source_host,
    date: item.fetched_at,
  }));
}

async function webSearch(q: string) {
  try {
    const indexed = await firstPartyWebSearch(q);
    if (indexed.length > 0) return indexed;
  } catch (error) {
    // During rollout, preserve search availability while the first-party
    // index is being provisioned and populated. Remove this fallback only
    // after the owned index has adequate coverage and monitoring.
    console.warn("GLOBORA first-party index unavailable; using temporary fallback:", error);
  }

  return puriliSearch(q);
}


async function imageSearch(q: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    throw new Error("GLOBORA image index is not configured");
  }

  const client = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.rpc("search_globora_images", {
    p_query: q,
    p_limit: 30,
  });

  if (error) throw error;

  return (data || []).map((item: {
    title: string;
    alt_text: string;
    caption: string;
    image_url: string;
    source_page_url: string;
    source_host: string;
    mime_type: string;
    width: number | null;
    height: number | null;
  }) => ({
    title: item.title || item.alt_text || item.caption || "Image",
    description: item.caption || item.alt_text || "",
    url: item.source_page_url,
    image: item.image_url,
    source: item.source_host,
    mimeType: item.mime_type,
    width: item.width,
    height: item.height,
  }));
}

async function newsSearch(q: string) {
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", q);
  url.searchParams.set("hl", "bn");
  url.searchParams.set("gl", "BD");
  url.searchParams.set("ceid", "BD:bn");

  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/rss+xml, application/xml, text/xml",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) throw new Error("Google News RSS unavailable");

  const xml = await response.text();
  const $ = cheerio.load(xml, { xmlMode: true });

  return $("item").map((_, element) => {
    const item = $(element);
    const title = item.find("title").first().text().trim();
    const link = item.find("link").first().text().trim();
    const description = item.find("description").first().text().trim();
    const date = item.find("pubDate").first().text().trim();
    const source = item.find("source").first().text().trim();

    return {
      title,
      description: description.replace(/<[^>]*>/g, "").slice(0, 400),
      date,
      url: link,
      source: source || "Google News",
      image: "",
    };
  }).get().filter((item) => item.title && item.url).slice(0, 20);
}
function youtubeIdFromUrl(value: string) {
  try {
    const url = new URL(value);

    if (url.hostname.includes("youtu.be")) {
      return url.pathname.split("/").filter(Boolean)[0] || "";
    }

    return (
      url.searchParams.get("v") ||
      url.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1] ||
      ""
    );
  } catch {
    return "";
  }
}

async function videoSearch(q: string) {
  const results = await duckSearch(`${q} site:youtube.com/watch`);
  const videos = [];
  const seen = new Set<string>();

  for (const item of results) {
    const videoId = youtubeIdFromUrl(item.url);

    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);

    videos.push({
      title: item.title,
      description: item.description,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      videoId,
      image: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      source: "YouTube",
    });
  }

  return videos.slice(0, 20);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const q = params.get("q")?.trim();
  const type = params.get("type") || "web";

  if (!q) {
    return NextResponse.json(
      { error: "Search query is required" },
      { status: 400 }
    );
  }

  if (q.length > 200) {
    return NextResponse.json(
      { error: "Search query is too long" },
      { status: 400 }
    );
  }

  try {
    let results;

    switch (type) {
      case "web":
        results = await webSearch(q);
        break;
      case "images":
        results = await imageSearch(q);
        break;
      case "videos":
        results = await videoSearch(q);
        break;
      case "news":
        results = await newsSearch(q);
        break;
      default:
        return NextResponse.json(
          { error: "Unsupported search type" },
          { status: 400 }
        );
    }

    return NextResponse.json({
      query: q,
      type,
      results,
      count: results.length,
    });
  } catch (error) {
    console.error("GLOBORA Search Error:", error);

    return NextResponse.json(
      { error: "Search service temporarily unavailable" },
      { status: 502 }
    );
  }
}
