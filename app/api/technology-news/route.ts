import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const topics = [
  { id: "all", label: "All", query: "technology OR artificial intelligence OR smartphone OR computer OR software" },
  { id: "ai", label: "AI", query: "artificial intelligence OR AI technology" },
  { id: "mobile", label: "Smartphones", query: "smartphone OR mobile technology" },
  { id: "computers", label: "Computers", query: "computer OR laptop OR hardware technology" },
  { id: "software", label: "Software", query: "software OR apps OR cybersecurity" },
  { id: "science", label: "Science", query: "science OR space technology OR innovation" },
];

function extractImage(item: cheerio.Cheerio<any>, $: cheerio.CheerioAPI) {
  const mediaImage =
    item.find("media\\:content").first().attr("url") ||
    item.find("media\\:thumbnail").first().attr("url") ||
    item.find("enclosure[type^='image/']").first().attr("url") ||
    "";
  if (mediaImage) return mediaImage;

  const html = item.find("description").first().text();
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match?.[1]) return cheerio.load("<img src='" + match[1].replace(/'/g, "&#39;") + "'")("img").attr("src") || "";
  return "";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const selected = searchParams.get("category") || "all";
  const topic = topics.find((item) => item.id === selected) || topics[0];
  const feedUrl = new URL("https://news.google.com/rss/search");
  feedUrl.searchParams.set("q", topic.query);
  feedUrl.searchParams.set("hl", "en-US");
  feedUrl.searchParams.set("gl", "US");
  feedUrl.searchParams.set("ceid", "US:en");

  try {
    const response = await fetch(feedUrl, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/rss+xml, application/xml, text/xml" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`News feed returned HTTP ${response.status}`);

    const xml = await response.text();
    const $ = cheerio.load(xml, { xmlMode: true });
    const seen = new Set<string>();
    const results = $("item").map((_, element) => {
      const item = $(element);
      const title = item.find("title").first().text().trim();
      const url = item.find("link").first().text().trim();
      const rawDescription = item.find("description").first().text().trim();
      const description = cheerio.load(rawDescription).text().trim().slice(0, 260);
      const publishedAt = item.find("pubDate").first().text().trim();
      const source = item.find("source").first().text().trim() || "News";
      const image = extractImage(item, $);
      return { title, description, url, publishedAt, source, image, category: topic.id };
    }).get().filter((item) => {
      if (!item.title || !item.url || seen.has(item.url)) return false;
      try {
        const parsed = new URL(item.url);
        if (!["http:", "https:"].includes(parsed.protocol)) return false;
        seen.add(item.url);
        return true;
      } catch {
        return false;
      }
    }).slice(0, 18);

    return NextResponse.json({ results, updatedAt: new Date().toISOString(), category: topic.id });
  } catch (error) {
    console.error("GLOBORA technology updates:", error);
    return NextResponse.json({ error: "Technology updates are temporarily unavailable." }, { status: 502 });
  }
}
