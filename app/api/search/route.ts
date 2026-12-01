import { NextRequest, NextResponse } from "next/server";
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

type PeerTubeVideoFile = {
  fileUrl?: string;
  resolution?: {
    id?: number | string;
  };
};

type PeerTubeVideoDetails = {
  files?: PeerTubeVideoFile[];
};

type SepiaVideo = {
  name?: string;
  url?: string;
  description?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
};

type SepiaSearchResponse = {
  data?: SepiaVideo[];
};

async function getPeerTubeFileUrl(watchUrl: string): Promise<string> {
  try {
    const watch = new URL(watchUrl);

    if (
      watch.protocol !== "https:" ||
      !watch.pathname.startsWith("/videos/watch/")
    ) {
      return "";
    }

    const videoId = watch.pathname.split("/").filter(Boolean).pop();
    if (!videoId) return "";

    const apiUrl = new URL(
      `/api/v1/videos/${encodeURIComponent(videoId)}`,
      watch.origin
    );

    const response = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) return "";

    const data = await response.json() as PeerTubeVideoDetails;
    const files = Array.isArray(data.files) ? data.files : [];

    const playableFiles = files
      .filter((file) => {
        const resolution = Number(file.resolution?.id ?? 0);
        return file.fileUrl && resolution > 0;
      })
      .sort((a, b) =>
        Number(b.resolution?.id ?? 0) - Number(a.resolution?.id ?? 0)
      );

    const selectedFile = playableFiles[0];
  if (!selectedFile?.fileUrl) return "";

  const fileUrl = new URL(selectedFile.fileUrl, watch.origin);

    if (
      fileUrl.protocol !== "https:" ||
      fileUrl.origin !== watch.origin
    ) {
      return "";
    }

    return fileUrl.toString();
  } catch {
    return "";
  }
}

async function videoSearch(q: string) {
  const url = new URL("https://sepiasearch.org/api/v1/search/videos");
  url.searchParams.set("search", q);
  url.searchParams.set("count", "20");

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error(`SepiaSearch unavailable: HTTP ${response.status}`);
  }

  const data = await response.json() as SepiaSearchResponse;
  const videos = Array.isArray(data.data) ? data.data : [];

  return Promise.all(
    videos.map(async (item, index) => {
      const watchUrl = item.url || "";
      const fileUrl = index < 12
        ? await getPeerTubeFileUrl(watchUrl)
        : "";

      return {
        title: item.name || "Untitled video",
        description: item.description || "",
        url: watchUrl,
        fileUrl,
        embedUrl: item.embedUrl || "",
        thumbnail: item.thumbnailUrl || "",
        image: item.thumbnailUrl || "",
        source: "PeerTube",
      };
    })
  ).then((results) => results.filter((item) => item.url));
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
