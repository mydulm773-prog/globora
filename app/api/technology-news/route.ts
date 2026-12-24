import { NextResponse } from "next/server";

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

type Channel = { name: string; domain: string; region: "Bangladesh" | "International"; language: "bn" | "en" };

const channels: Channel[] = [
  { name: "Prothom Alo", domain: "prothomalo.com", region: "Bangladesh", language: "bn" },
  { name: "bdnews24.com", domain: "bdnews24.com", region: "Bangladesh", language: "en" },
  { name: "The Daily Star", domain: "thedailystar.net", region: "Bangladesh", language: "en" },
  { name: "Dhaka Tribune", domain: "dhakatribune.com", region: "Bangladesh", language: "en" },
  { name: "Jugantor", domain: "jugantor.com", region: "Bangladesh", language: "bn" },
  { name: "Somoy TV", domain: "somoynews.tv", region: "Bangladesh", language: "bn" },
  { name: "Jamuna TV", domain: "jamuna.tv", region: "Bangladesh", language: "bn" },
  { name: "Channel 24", domain: "channel24bd.tv", region: "Bangladesh", language: "bn" },
  { name: "Ekattor TV", domain: "ekattor.tv", region: "Bangladesh", language: "bn" },
  { name: "Independent TV", domain: "independent24.com", region: "Bangladesh", language: "bn" },
  { name: "Banglanews24", domain: "banglanews24.com", region: "Bangladesh", language: "bn" },
  { name: "Dhaka Post", domain: "dhakapost.com", region: "Bangladesh", language: "bn" },
  { name: "BBC News", domain: "bbc.com/news", region: "International", language: "en" },
  { name: "Reuters", domain: "reuters.com", region: "International", language: "en" },
  { name: "Associated Press", domain: "apnews.com", region: "International", language: "en" },
  { name: "Al Jazeera", domain: "aljazeera.com", region: "International", language: "en" },
  { name: "CNN", domain: "cnn.com", region: "International", language: "en" },
  { name: "DW", domain: "dw.com", region: "International", language: "en" },
  { name: "France 24", domain: "france24.com", region: "International", language: "en" },
  { name: "The Guardian", domain: "theguardian.com", region: "International", language: "en" },
  { name: "NPR", domain: "npr.org", region: "International", language: "en" },
  { name: "CNBC", domain: "cnbc.com", region: "International", language: "en" },
  { name: "TechCrunch", domain: "techcrunch.com", region: "International", language: "en" },
  { name: "The Verge", domain: "theverge.com", region: "International", language: "en" },
];

type Story = {
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  source: string;
  image: string;
  category: string;
  region: "Bangladesh" | "International";
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\\d+|amp|lt|gt|quot|apos);/gi, (entity, code: string) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    if (code[0] !== "#") return named[code.toLowerCase()] ?? entity;
    const number = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return Number.isFinite(number) ? String.fromCodePoint(number) : entity;
  });
}

function tagText(source: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
  const match = source.match(new RegExp("<" + escaped + "(?:\\\\s[^>]*)?>([\\\\s\\\\S]*?)<\\\\/" + escaped + "\\\\s*>", "i"));
  return match ? decodeEntities(match[1].replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, "$1").replace(/<[^>]*>/g, "").trim()) : "";
}

function extractFeedImage(item: string): string {
  const candidates = [
    item.match(/<(?:media:content|media:thumbnail)\\b[^>]*\\burl=["']([^"']+)["']/i)?.[1],
    item.match(/<enclosure\\b(?=[^>]*\\btype=["']image\\/)[^>]*\\burl=["']([^"']+)["']/i)?.[1],
  ];
  for (const candidate of candidates) {
    if (candidate && /^https?:\\/\\//i.test(candidate)) return decodeEntities(candidate);
  }
  const rawDescription = tagText(item, "description");
  const image = rawDescription.match(/<img\\b[^>]*\\b(?:src|data-src)=["']([^"']+)["']/i)?.[1] || "";
  return /^https?:\\/\\//i.test(image) ? image : "";
}

async function fetchChannel(channel: Channel, topicQuery: string, category: string): Promise<Story[]> {
  const feedUrl = new URL("https://news.google.com/rss/search");
  feedUrl.searchParams.set("q", `site:${channel.domain} (${topicQuery}) when:3d`);
  feedUrl.searchParams.set("hl", channel.language === "bn" ? "bn" : "en-US");
  feedUrl.searchParams.set("gl", channel.region === "Bangladesh" ? "BD" : "US");
  feedUrl.searchParams.set("ceid", channel.region === "Bangladesh" ? (channel.language === "bn" ? "BD:bn" : "BD:en") : "US:en");

  const response = await fetch(feedUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; GLOBORA/1.0)", Accept: "application/rss+xml, application/xml, text/xml" },
    cache: "no-store",
    signal: AbortSignal.timeout(5500),
  });
  if (!response.ok) return [];

  const xml = await response.text();
  const items = xml.match(/<item\\b[\\s\\S]*?<\\/item>/gi) ?? [];
  return items.map((item) => {
    const title = tagText(item, "title");
    const url = tagText(item, "link");
    const rawDescription = tagText(item, "description");
    const description = rawDescription.replace(/<[^>]*>/g, "").trim().slice(0, 260);
    const publishedAt = tagText(item, "pubDate");
    return {
      title, description, url, publishedAt,
      source: channel.name,
      image: extractFeedImage(item),
      category,
      region: channel.region,
    };
  }).filter((story) => story.title && story.url).slice(0, 5);
}

async function getArticleImage(url: string): Promise<string> {
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    const response = await fetch(parsed, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GLOBORA/1.0)", Accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!response.ok) return "";
    const html = await response.text();
    const meta = (key: string, attribute: "property" | "name") => {
      const escaped = key.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
      const tag = html.match(new RegExp("<meta\\\\b(?=[^>]*\\\\b" + attribute + "=[\\\"']" + escaped + "[\\\"'])(?=[^>]*\\\\bcontent=[\\\"']([^\\\"']+)[\\\"'])[^>]*>", "i"));
      return tag?.[1] || "";
    };
    const candidate = meta("og:image", "property") || meta("twitter:image", "name") ||
      html.match(/<link\\b(?=[^>]*\\brel=["']image_src["'])(?=[^>]*\\bhref=["']([^"']+)["'])[^>]*>/i)?.[1] ||
      html.match(/<article\\b[\\s\\S]*?<img\\b[^>]*\\bsrc=["']([^"']+)["']/i)?.[1] ||
      html.match(/<article\\b[\\s\\S]*?<img\\b[^>]*\\bdata-src=["']([^"']+)["']/i)?.[1] || "";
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

  const channelResults = await Promise.allSettled(
    channels.map((channel) => fetchChannel(channel, topic.query, topic.id))
  );

  const bangladesh: Story[] = [];
  const international: Story[] = [];
  const seen = new Set<string>();

  for (const result of channelResults) {
    if (result.status !== "fulfilled") continue;
    for (const story of result.value) {
      try {
        const parsed = new URL(story.url);
        if (!["http:", "https:"].includes(parsed.protocol) || seen.has(story.url)) continue;
        seen.add(story.url);
        (story.region === "Bangladesh" ? bangladesh : international).push(story);
      } catch {
        // Skip malformed links from feeds.
      }
    }
  }

  const newest = (a: Story, b: Story) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0);
  bangladesh.sort(newest);
  international.sort(newest);

  // Keep both Bangladesh and international publishers visible instead of letting one region crowd out the other.
  const balanced = [
    ...bangladesh.slice(0, 18),
    ...international.slice(0, 18),
  ].sort(newest).slice(0, 36);

  const results = await Promise.all(balanced.map(async (story) => ({
    ...story,
    image: story.image || await getArticleImage(story.url),
  })));

  return NextResponse.json({
    results,
    updatedAt: new Date().toISOString(),
    category: topic.id,
    channelsChecked: channels.length,
    bangladeshCount: bangladesh.length,
    internationalCount: international.length,
    channels: channels.map(({ name, region }) => ({ name, region })),
  }, {
    headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" },
  });
}
