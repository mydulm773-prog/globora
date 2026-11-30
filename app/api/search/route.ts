import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";

async function webSearch(q: string) {
  const url = "https://lite.duckduckgo.com/lite/?q=" + encodeURIComponent(q);

  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "text/html",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) throw new Error("DuckDuckGo unavailable");

  const html = await response.text();
  const $ = cheerio.load(html);

  return $("a.result-link").map((_, el) => {
    const link = $(el);
    const title = link.text().trim();
    let resultUrl = link.attr("href") || "";

    try {
      const parsed = new URL(resultUrl, "https://lite.duckduckgo.com");
      resultUrl = parsed.searchParams.get("uddg") || resultUrl;
    } catch {}

    const description = link.closest("tr").next("tr")
      .find(".result-snippet").text().trim();

    return {
      title,
      description,
      url: resultUrl,
      source: "DuckDuckGo",
    };
  }).get()
    .filter((item) =>
      item.title && item.url &&
      !item.url.includes("wikipedia.org")
    )
    .slice(0, 20);
}

async function wikipediaSearch(q: string, lang: string) {
  const wikiLang = lang === "bn" ? "bn" : "en";
  const url = new URL(`https://${wikiLang}.wikipedia.org/w/api.php`);

  url.searchParams.set("action", "query");
  url.searchParams.set("list", "search");
  url.searchParams.set("srsearch", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("srlimit", "20");

  const response = await fetch(url, {
    headers: {
      "User-Agent": "GLOBORA/1.0 (search engine)",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) throw new Error("Wikipedia unavailable");

  const data = await response.json();

  return (data.query?.search || []).map((item: any) => ({
    title: item.title || "",
    description: (item.snippet || "").replace(/<[^>]*>/g, ""),
    url: `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`,
    source: "Wikipedia",
  })).filter((item: any) => item.title && item.url);
}

async function combinedWebSearch(q: string, lang: string) {
  const [duckResult, wikiResult] = await Promise.allSettled([
    webSearch(q),
    wikipediaSearch(q, lang),
  ]);

  const duckResults =
    duckResult.status === "fulfilled" ? duckResult.value : [];

  const wikiResults =
    wikiResult.status === "fulfilled" ? wikiResult.value : [];

  if (
    duckResult.status === "rejected" &&
    wikiResult.status === "rejected"
  ) {
    throw new Error("Both web search sources are unavailable");
  }

  const seen = new Set<string>();

  return [...duckResults, ...wikiResults].filter((item) => {
    const key = item.url.replace(/\/$/, "").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function imageSearch(q: string) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");

  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", q);
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrlimit", "20");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url");
  url.searchParams.set("iiurlwidth", "600");
  url.searchParams.set("format", "json");

  const response = await fetch(url, {
    headers: { "User-Agent": "GLOBORA/1.0 (search engine)" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) throw new Error("Image search unavailable");

  const data = await response.json();

  return Object.values(data.query?.pages || {}).map((page: any) => ({
    title: page.title?.replace("File:", "") || "Image",
    url: page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url || "",
    thumbnail: page.imageinfo?.[0]?.thumburl || "",
    source: "Wikimedia Commons",
    sourceUrl: page.imageinfo?.[0]?.descriptionurl || "",
  })).filter((item: any) => item.url);
}

async function newsSearch(q: string) {
  const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");

  url.searchParams.set("query", q);
  url.searchParams.set("mode", "ArtList");
  url.searchParams.set("format", "json");
  url.searchParams.set("maxrecords", "20");
  url.searchParams.set("sort", "HybridRel");

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) throw new Error("News search unavailable");

  const data = await response.json();

  return (data.articles || []).map((item: any) => ({
    title: item.title || "",
    description: item.seendate || "",
    url: item.url || "",
    source: item.domain || "",
    thumbnail: item.socialimage || "",
    age: item.seendate || "",
  })).filter((item: any) => item.title && item.url);
}

async function videoSearch(q: string, lang: string) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) throw new Error("YOUTUBE_API_KEY_MISSING");

  const url = new URL("https://www.googleapis.com/youtube/v3/search");

  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", "20");
  url.searchParams.set("q", q);
  url.searchParams.set("key", apiKey);

  if (lang === "bn") {
    url.searchParams.set("relevanceLanguage", "bn");
  }

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) throw new Error("YouTube search unavailable");

  const data = await response.json();

  return (data.items || []).map((item: any) => ({
    title: item.snippet?.title || "Video",
    description: item.snippet?.description || "",
    url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
    thumbnail:
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url || "",
    videoId: item.id?.videoId,
    source: "YouTube",
    channel: item.snippet?.channelTitle || "",
  })).filter((item: any) => item.videoId);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const q = params.get("q")?.trim();
  const type = params.get("type") || "web";
  const lang = params.get("lang") || "en";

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
        results = await combinedWebSearch(q, lang);
        break;
      case "images":
        results = await imageSearch(q);
        break;
      case "videos":
        results = await videoSearch(q, lang);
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
  } catch (error: any) {
    console.error("GLOBORA Search Error:", error);

    return NextResponse.json(
      {
        error: error.message === "YOUTUBE_API_KEY_MISSING"
          ? "YouTube API key is not configured"
          : "Search service temporarily unavailable",
      },
      { status: 502 }
    );
  }
}
