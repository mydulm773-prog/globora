import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "globora-videos";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return NextResponse.json({ error: "Sign in is required to upload videos." }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: "Video storage is not configured." }, { status: 503 });
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${match[1]}` } },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser(match[1]);
    if (authError || !user) {
      return NextResponse.json({ error: "Your session is invalid. Please sign in again." }, { status: 401 });
    }

    const body = await request.json();
    const contentType = typeof body?.contentType === "string" ? body.contentType.toLowerCase() : "";
    const size = Number(body?.size);
    const extension = VIDEO_TYPES[contentType];

    if (!extension) {
      return NextResponse.json({ error: "Only MP4, WebM, and QuickTime videos are supported." }, { status: 415 });
    }
    if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_VIDEO_BYTES) {
      return NextResponse.json({ error: "Video must be between 1 byte and 100 MB." }, { status: 413 });
    }

    const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: false });
    if (error || !data) {
      console.error("Could not create video upload URL:", error?.message);
      return NextResponse.json({ error: "Could not prepare video upload." }, { status: 503 });
    }

    const { data: publicData } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return NextResponse.json({
      success: true,
      path: data.path,
      token: data.token,
      publicUrl: publicData.publicUrl,
    });
  } catch (error) {
    console.error("Video upload preparation failed:", error);
    return NextResponse.json({ error: "Could not prepare video upload." }, { status: 400 });
  }
}
