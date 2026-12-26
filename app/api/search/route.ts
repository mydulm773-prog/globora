import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";

type SearchResult = {
  title: string;
  description: string;
  url: string;
  source: string;
  date?: string;
  videoId?: string;
  image?: string;
  thumbnail?: string;
};

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeResult(value: unknown, source: string): SearchResult | null {
  const item = asRecord(value);
  const title = text(item.title);
  const url = text(item.url);
  const description =
    text(item.description) || text(item.content) || text(item.snippet);

  if (!title || !url) return null;

  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return null;

    return {
      title,
      description,
      url: parsed.toString(),
      source,
      ...(text(item.published_date) ? { date: text(item.published_date) } : {}),
    };
  } catch {
    return null;
  }
}

function canonicalUrl(value: string): string {
  try {
    const url = new URL(value);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");

    for (const key of [...url.searchParams.keys()]) {
      if (
        key.toLowerCase().startsWith("utm_") ||
        ["fbclid", "gclid", "ref", "source"].includes(key.toLowerCase())
      ) {
        url.searchParams.delete(key);
      }
    }

    url.pathname = url.pathname.replace(/\/$/, "") || "/";
    return url.toString();
  } catch {
    return value;
  }
}

async function firecrawlSearch(q: string): Promise<SearchResult[]> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const apiKey = process.env.FIRECRAWL_API_KEY?.trim();
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const response = await fetch("https://api.firecrawl.dev/v2/search", {
    method: "POST",
    headers,
    body: JSON.stringify({ query: q, limit: 20 }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Firecrawl unavailable: HTTP ${response.status}`);
  }

  const payload = asRecord(await response.json());
  const items = Array.isArray(payload.data) ? payload.data : [];
  return items
    .map((item) => normalizeResult(item, "Firecrawl"))
    .filter((item): item is SearchResult => item !== null);
}

async function freeSearch(q: string): Promise<SearchResult[]> {
  const base = process.env.FREESEARCH_BASE_URL?.trim();
  if (!base) return [];

  const url = new URL(`${base.replace(/\/+$/, "")}/search`);
  url.searchParams.set("q", q);
  url.searchParams.set("max_results", "50");
  url.searchParams.set("page", "1");
  url.searchParams.set("region", "bd-bn");
  url.searchParams.set("mode", "full");
  url.searchParams.set("engines", "brave,bing,yahoo,wikipedia");

  const headers: Record<string, string> = { Accept: "application/json" };
  const apiKey = process.env.FREESEARCH_API_KEY?.trim();
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const response = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`FreeSearch unavailable: HTTP ${response.status}`);
  }

  const payload = asRecord(await response.json());
  const items = Array.isArray(payload.results) ? payload.results : [];
  return items
    .map((item) => normalizeResult(item, "FreeSearch"))
    .filter((item): item is SearchResult => item !== null);
}

async function searxngSearch(
  q: string,
  category: "general" | "news" | "images" | "videos" = "general"
): Promise<SearchResult[]> {
  const base = process.env.SEARXNG_BASE_URL?.trim();
  if (!base) return [];

  const url = new URL(`${base.replace(/\/+$/, "")}/search`);
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("language", "auto");
  url.searchParams.set("safesearch", "1");
  url.searchParams.set("pageno", "1");
  url.searchParams.set("categories", category);

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`SearXNG unavailable: HTTP ${response.status}`);
  }

  const payload = asRecord(await response.json());
  const items = Array.isArray(payload.results) ? payload.results : [];
  return items
    .map((item) => normalizeResult(item, "SearXNG"))
    .filter((item): item is SearchResult => item !== null);
}

async function webSearch(q: string): Promise<SearchResult[]> {
  const providers = await Promise.allSettled([
    firecrawlSearch(q),
    freeSearch(q),
    searxngSearch(q, "general"),
  ]);

  const combined: SearchResult[] = [];
  const seen = new Set<string>();
  const failures: string[] = [];

  for (const provider of providers) {
    if (provider.status === "rejected") {
      failures.push(
        provider.reason instanceof Error
          ? provider.reason.message
          : "Unknown provider error"
      );
      continue;
    }

    for (const result of provider.value) {
      const key = canonicalUrl(result.url);
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(result);
      if (combined.length >= 50) break;
    }
    if (combined.length >= 50) break;
  }

  if (combined.length === 0) {
    console.error("All GLOBORA search providers returned no results", failures);
    throw new Error("All configured search providers are unavailable");
  }

  return combined.slice(0, 50);
}

async function newsSearch(q: string): Promise<SearchResult[]> {
  const providers = await Promise.allSettled([
    newsRssSearch(q),
    searxngSearch(q, "news"),
  ]);
  const results = providers.flatMap((provider) =>
    provider.status === "fulfilled" ? provider.value : []
  );
  const seen = new Set<string>();
  return results
    .filter((item) => {
      const key = canonicalUrl(item.url);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 20);
}

async function newsRssSearch(q: string): Promise<SearchResult[]> {
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", q);
  url.searchParams.set("hl", "bn");
  url.searchParams.set("gl", "BD");
  url.searchParams.set("ceid", "BD:bn");

  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "application/rss+xml, application/xml, text/xml",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) throw new Error("Google News RSS unavailable");

  const xml = await response.text();
  const $ = cheerio.load(xml, { xmlMode: true });

  return $("item")
    .map((_, element) => {
      const item = $(element);
      const title = item.find("title").first().text().trim();
      const link = item.find("link").first().text().trim();
      const description = item
        .find("description")
        .first()
        .text()
        .trim()
        .replace(/<[^>]*>/g, "")
        .slice(0, 400);
      const date = item.find("pubDate").first().text().trim();
      const source = item.find("source").first().text().trim();

      return {
        title,
        description,
        url: link,
        source: source || "Google News",
        date,
      };
    })
    .get()
    .filter((item) => item.title && item.url)
    .slice(0, 20);
}

function youtubeIdFromUrl(value: string): string {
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
  const [providerResults, searxResults] = await Promise.all([
    webSearch(`${q} site:youtube.com/watch`).catch(() => []),
    searxngSearch(q, "videos").catch(() => []),
  ]);
  const results = [...providerResults, ...searxResults];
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
