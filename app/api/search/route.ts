import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

type Result = {
  title: string;
  description: string;
  url: string;
  source: string;
  host?: string;
  language?: string;
};

function normalizeUrl(value: string) {
  try {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "";
  }
}

async function globoraIndexSearch(query: string, offset: number): Promise<Result[]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return [];

  const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/globora_search_web`, {
    method: "POST",
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ p_query: query, p_limit: 50, p_offset: offset }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`GLOBORA index unavailable (${response.status}): ${detail.slice(0, 180)}`);
  }

  const rows = await response.json() as Array<{
    title?: string; description?: string; url?: string; host?: string; language_code?: string;
  }>;

  return (Array.isArray(rows) ? rows : []).map((row) => ({
    title: row.title?.trim() || row.host || "Untitled page",
    description: row.description?.trim() || "",
    url: normalizeUrl(row.url || ""),
    source: "GLOBORA Index",
    host: row.host,
    language: row.language_code,
  })).filter((row) => row.url);
}

async function duckDuckGoSearch(query: string, language: string): Promise<Result[]> {
  const url = new URL("https://lite.duckduckgo.com/lite/");
  url.searchParams.set("q", query);
  url.searchParams.set("kl", language === "bn" ? "bd-bn" : "bd-en");

  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; GLOBORASearch/1.0)",
      Accept: "text/html,application/xhtml+xml",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) throw new Error(`DuckDuckGo unavailable: HTTP ${response.status}`);

  const $ = cheerio.load(await response.text());
  const seen = new Set<string>();
  const results: Result[] = [];

  $("a.result-link").each((_, element) => {
    if (results.length >= 50) return false;
    const anchor = $(element);
    let href = anchor.attr("href") || "";
    try {
      const parsed = new URL(href, "https://lite.duckduckgo.com");
      href = parsed.searchParams.get("uddg") || parsed.toString();
      href = decodeURIComponent(href);
    } catch {
      // normalizeUrl below validates the original link.
    }

    const resultUrl = normalizeUrl(href);
    const title = anchor.text().replace(/\s+/g, " ").trim();
    const description = anchor.closest("tr").next("tr").find(".result-snippet")
      .text().replace(/\s+/g, " ").trim();

    if (!resultUrl || !title || seen.has(resultUrl)) return;
    seen.add(resultUrl);
    results.push({ title, description, url: resultUrl, source: "DuckDuckGo" });
  });

  return results;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = params.get("q")?.trim() || "";
  const language = params.get("lang") === "bn" ? "bn" : "en";
  const offset = Math.max(0, Math.min(1000, Number(params.get("offset") || 0)));

  if (!query) return NextResponse.json({ error: "Search query is required" }, { status: 400 });
  if (query.length > 200) return NextResponse.json({ error: "Search query is too long" }, { status: 400 });

  const [indexResult, externalResult] = await Promise.allSettled([
    globoraIndexSearch(query, offset),
    duckDuckGoSearch(query, language),
  ]);

  const indexed = indexResult.status === "fulfilled" ? indexResult.value : [];
  const external = externalResult.status === "fulfilled" ? externalResult.value : [];

  if (indexResult.status === "rejected") console.error("GLOBORA Index Search:", indexResult.reason);
  if (externalResult.status === "rejected") console.error("DuckDuckGo Search:", externalResult.reason);

  const seen = new Set<string>();
  const results = [...indexed, ...external].filter((item) => {
    if (!item.url || seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  }).slice(0, 50);

  if (results.length === 0 && indexResult.status === "rejected" && externalResult.status === "rejected") {
    return NextResponse.json({ error: "Search services are temporarily unavailable" }, { status: 502 });
  }

  return NextResponse.json({
    query,
    type: "web",
    results,
    count: results.length,
    sources: [...new Set(results.map((item) => item.source))],
  });
}
