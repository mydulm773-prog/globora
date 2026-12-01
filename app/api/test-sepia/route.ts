import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const url = new URL("https://sepiasearch.org/api/v1/search/videos");
    url.searchParams.set("search", "Bangladesh");
    url.searchParams.set("count", "5");

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { success: false, status: response.status },
        { status: 502 }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      success: true,
      total: data.total,
      count: data.data?.length ?? 0,
      firstVideo: data.data?.[0]?.name ?? null,
    });
  } catch (error) {
    console.error("Sepia test failed:", error);
    return NextResponse.json(
      { success: false, error: "SepiaSearch unavailable" },
      { status: 502 }
    );
  }
}
