import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SOURCES = {
  web: "https://api.duckduckgo.com/",
  images: "https://commons.wikimedia.org/w/api.php",
  videos: "https://www.youtube.com/results",
  news: "https://api.gdeltproject.org/api/v2/doc/doc"
};

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim();
  const type = request.nextUrl.searchParams.get("type") || "web";
  const lang = request.nextUrl.searchParams.get("lang") || "en";

  if (!query) {
    return NextResponse.json(
      { error: "Search query is required" },
      { status: 400 }
    );
  }

  if (query.length > 200) {
    return NextResponse.json(
      { error: "Search query is too long" },
      { status: 400 }
    );
  }

  try {
    let results: unknown[] = [];

    if (type === "web") {
      const url = new URL(SOURCES.web);
      url.searchParams.set("q", query);
      url.searchParams.set("format", "json");
      url.searchParams.set("no_html", "1");
      url.searchParams.set("kl", lang === "bn" ? "bd-bn" : "us-en");

      const response = await fetch(url, {
        headers: { "User-Agent": "GloboraSearch/1.0" },
        signal: AbortSignal.timeout(12000),
        cache: "no-store"
      });

      if (!response.ok) throw new Error("Web search unavailable");

      const data = await response.json();

      results = (data.RelatedTopics || [])
        .flatMap((item: any) => item.Topics || [item])
        .filter((item: any) => item.FirstURL && item.Text)
        .map((item: any) => ({
          title: item.Text,
          url: item.FirstURL,
          description: item.Text
        }));
    } else if (type === "images") {
      const url = new URL(SOURCES.images);
      url.searchParams.set("action", "query");
      url.searchParams.set("generator", "search");
      url.searchParams.set("gsrsearch", query);
      url.searchParams.set("gsrnamespace", "6");
      url.searchParams.set("gsrlimit", "20");
      url.searchParams.set("prop", "imageinfo");
      url.searchParams.set("iiprop", "url");
      url.searchParams.set("iiurlwidth", "500");
      url.searchParams.set("format", "json");
      url.searchParams.set("origin", "*");

      const response = await fetch(url, {
        signal: AbortSignal.timeout(12000),
        cache: "no-store"
      });

      if (!response.ok) throw new Error("Image search unavailable");

      const data = await response.json();

      results = Object.values(data.query?.pages || {}).map((page: any) => ({
        title: page.title,
        url: page.imageinfo?.[0]?.descriptionurl,
        image: page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url
      })).filter((item: any) => item.image);
    } else if (type === "news") {
      const url = new URL(SOURCES.news);
      url.searchParams.set("query", query);
      url.searchParams.set("mode", "ArtList");
      url.searchParams.set("format", "json");
      url.searchParams.set("maxrecords", "20");
      url.searchParams.set("sort", "HybridRel");
      url.searchParams.set("timespan", "7d");

      const response = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        cache: "no-store"
      });

      if (!response.ok) throw new Error("News search unavailable");

      const data = await response.json();

      results = (data.articles || []).map((item: any) => ({
        title: item.title,
        url: item.url,
        image: item.socialimage,
        source: item.domain,
        date: item.seendate
      }));
    } else if (type === "videos") {
      const url = new URL(SOURCES.videos);
      url.searchParams.set("search_query", query);

      results = [{
        title: `Search videos for ${query}`,
        url: url.toString(),
        source: "YouTube"
      }];
    } else {
      return NextResponse.json(
        { error: "Unsupported search type" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      query,
      type,
      results,
      count: results.length
    });

  } catch (error) {
    console.error("Globora search error:", error);

    return NextResponse.json(
      { error: "Search service temporarily unavailable. Please try again." },
      { status: 502 }
    );
  }
}
