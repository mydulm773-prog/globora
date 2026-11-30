import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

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
    if (type === "videos") {
      const apiKey = process.env.YOUTUBE_API_KEY;

      if (!apiKey) {
        return NextResponse.json(
          { error: "YouTube API key is not configured" },
          { status: 503 }
        );
      }

      const url = new URL(
        "https://www.googleapis.com/youtube/v3/search"
      );

      url.searchParams.set("part", "snippet");
      url.searchParams.set("type", "video");
      url.searchParams.set("maxResults", "20");
      url.searchParams.set("q", query);
      url.searchParams.set("key", apiKey);

      if (lang === "bn") {
        url.searchParams.set("relevanceLanguage", "bn");
      }

      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("YouTube API error:", data);
        return NextResponse.json(
          { error: "YouTube video search failed" },
          { status: response.status }
        );
      }

      const results = (data.items || [])
        .filter((item: any) => item.id?.videoId)
        .map((item: any) => ({
          title: item.snippet?.title || "Video",
          description: item.snippet?.description || "",
          url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
          thumbnail:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            item.snippet?.thumbnails?.default?.url ||
            "",
          videoId: item.id.videoId,
          source: "YouTube",
          channel: item.snippet?.channelTitle || "",
        }));

      return NextResponse.json({
        query,
        type,
        results,
        count: results.length,
      });
    }

    return NextResponse.json(
      { error: "Only video search is configured in this version" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Globora search error:", error);

    return NextResponse.json(
      { error: "Video search service temporarily unavailable" },
      { status: 502 }
    );
  }
}
