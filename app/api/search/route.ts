import { NextRequest, NextResponse } from "next/server";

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
  const rows = [...html.matchAll(/<a\\b[^>]*class=["'][^"']*result-link[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\\s\\S]*?)<\\/a>/gi)];
  return rows.map((match) => {
    let resultUrl = match[1] || "";
    try {
      const parsed = new URL(resultUrl, "https://lite.duckduckgo.com");
      resultUrl = parsed.searchParams.get("uddg") || resultUrl;
      resultUrl = decodeURIComponent(resultUrl);
    } catch {}
    const title = (match[2] || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").trim();
    const description = "";
    return { title, description, url: resultUrl, source: "DuckDuckGo" };
  }).filter((item) => {
    try {
      const parsed = new URL(item.url);
      return item.title && ["http:", "https:"].includes(parsed.protocol) && !parsed.hostname.includes("wikipedia.org");
    } catch { return false; }
  }).filter((item, index, all) => all.findIndex((other) => other.url === item.url) === index).slice(0, 20);
}

async function webSearch(q: string) {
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
  const items = xml.match(/<item\\b[\\s\\S]*?<\\/item>/gi) ?? [];
  const text = (item: string, tag: string) => {
    const match = item.match(new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)<\\/" + tag + ">", "i"));
    return (match?.[1] || "").replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, "$1").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").trim();
  };
  return items.map((item) => {
    const title = text(item, "title");
    const link = text(item, "link");
    const description = text(item, "description");
    const date = text(item, "pubDate");
    const source = text(item, "source");
    return { title, description: description.slice(0, 400), date, url: link, source: source || "Google News", image: "" };
  }).filter((item) => item.title && item.url).slice(0, 20);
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
