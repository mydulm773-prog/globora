import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const topics = [
  { id: "all", query: "technology OR artificial intelligence OR smartphone OR computer OR software OR space technology" },
  { id: "ai", query: "artificial intelligence OR AI technology OR machine learning" },
  { id: "mobile", query: "smartphone OR mobile technology OR Android OR iPhone" },
  { id: "computers", query: "computer OR laptop OR processor OR hardware technology" },
  { id: "software", query: "software OR apps OR cybersecurity OR internet" },
  { id: "science", query: "science OR space technology OR innovation OR robotics" },
];

const editions = [
  { hl: "en-US", gl: "US", ceid: "US:en" },
  { hl: "en-GB", gl: "GB", ceid: "GB:en" },
  { hl: "en-IN", gl: "IN", ceid: "IN:en" },
  { hl: "en-AU", gl: "AU", ceid: "AU:en" },
  { hl: "en-SG", gl: "SG", ceid: "SG:en" },
  { hl: "bn", gl: "BD", ceid: "BD:bn" },
];

type Story = {
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  source: string;
  image: string;
  category: string;
};

function extractImage(item: cheerio.Cheerio<any>) {
  const mediaImage =
    item.find("media\\:content").first().attr("url") ||
    item.find("media\\:thumbnail").first().attr("url") ||
    item.find("enclosure[type^='image/']").first().attr("url") ||
    "";
  if (mediaImage.startsWith("https://") || mediaImage.startsWith("http://")) return mediaImage;

  const html = item.find("description").first().text();
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match?.[1] && /^https?:\/\//i.test(match[1])) return match[1];
  return "";
}

async function fetchEdition(topicQuery: string, edition: (typeof editions)[number]) {
  const feedUrl = new URL("https://news.google.com/rss/search");
  feedUrl.searchParams.set("q", topicQuery);
  feedUrl.searchParams.set("hl", edition.hl);
  feedUrl.searchParams.set("gl", edition.gl);
  feedUrl.searchParams.set("ceid", edition.ceid);

  const response = await fetch(feedUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; GLOBORA/1.0)", Accept: "application/rss+xml, application/xml, text/xml" },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`News feed returned HTTP ${response.status}`);

  const xml = await response.text();
  const $ = cheerio.load(xml, { xmlMode: true });
  return $("item").map((_, element) => {
    const item = $(element);
    const title = item.find("title").first().text().trim();
    const url = item.find("link").first().text().trim();
    const rawDescription = item.find("description").first().text().trim();
    const description = cheerio.load(rawDescription).text().trim().slice(0, 260);
    const publishedAt = item.find("pubDate").first().text().trim();
    const source = item.find("source").first().text().trim() || edition.gl;
    const image = extractImage(item);
    return { title, description, url, publishedAt, source, image, category: "all" };
  }).get();
}

async function getArticleImage(url: string): Promise<string> {
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    const response = await fetch(parsed, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GLOBORA/1.0)", Accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(6500),
      cache: "no-store",
    });
    if (!response.ok) return "";
    const html = await response.text();
    const $ = cheerio.load(html);
    const candidate =
      $('meta[property="og:image"]').attr("content") ||
      $('meta[name="twitter:image"]').attr("content") ||
      $('meta[property="og:image:secure_url"]').attr("content") ||
      "";
    if (!candidate) return "";
    const imageUrl = new URL(candidate, response.url);
    return ["http:", "https:"].includes(imageUrl.protocol) ? imageUrl.toString() : "";
  } catch {
    return "";
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const selected = searchParams.get("category") || "all";
  const topic = topics.find((item) => item.id === selected) || topics[0];

  try {
    const editionResults = await Promise.allSettled(
      editions.map((edition) => fetchEdition(topic.query, edition))
    );

    const collected: Story[] = [];
    const seen = new Set<string>();
    for (const result of editionResults) {
      if (result.status !== "fulfilled") continue;
      for (const story of result.value) {
        if (!story.title || !story.url || seen.has(story.url)) continue;
        try {
          const parsed = new URL(story.url);
          if (!["http:", "https:"].includes(parsed.protocol)) continue;
          seen.add(story.url);
          collected.push({ ...story, category: topic.id });
        } catch {
          // Ignore malformed feed links.
        }
      }
    }

    collected.sort((a, b) => {
      const aTime = Date.parse(a.publishedAt) || 0;
      const bTime = Date.parse(b.publishedAt) || 0;
      return bTime - aTime;
    });

    const results = await Promise.all(
      collected.slice(0, 18).map(async (story) => ({
        ...story,
        image: story.image || await getArticleImage(story.url),
      }))
    );

    return NextResponse.json({
      results,
      updatedAt: new Date().toISOString(),
      category: topic.id,
      editionsChecked: editions.length,
    });
  } catch (error) {
    console.error("GLOBORA technology updates:", error);
    return NextResponse.json({ error: "Technology updates are temporarily unavailable." }, { status: 502 });
  }
}
