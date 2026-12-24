import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedSources = new Set([
  "ad_revenue",
  "affiliate_commission",
  "service_fee",
  "job_fee",
  "promotion",
]);

function safeEqualHex(received: string, expected: string) {
  if (!/^[a-f0-9]{64}$/i.test(received)) return false;
  const a = Buffer.from(received, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const secret = process.env.GLOBORA_REVENUE_WEBHOOK_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secret || !supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Revenue settlement integration is not configured." }, { status: 503 });
  }

  const rawBody = await request.text();
  if (rawBody.length > 32_000) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  const received = request.headers.get("x-globora-signature") ?? "";
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  if (!safeEqualHex(received, expected)) {
    return NextResponse.json({ error: "Invalid provider signature." }, { status: 401 });
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const provider = typeof event.provider === "string" ? event.provider.trim().toLowerCase() : "";
  const eventId = typeof event.event_id === "string" ? event.event_id.trim() : "";
  const userId = typeof event.user_id === "string" ? event.user_id : "";
  const sourceType = typeof event.source_type === "string" ? event.source_type : "";
  const sourceReference = typeof event.source_reference === "string" ? event.source_reference.trim() : "";
  const amount = typeof event.amount === "number" ? event.amount : Number.NaN;
  const currency = event.currency;
  const settlementReference = typeof event.settlement_reference === "string" ? event.settlement_reference.trim() : "";

  if (!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(provider) ||
      !/^[a-zA-Z0-9:_-]{3,160}$/.test(eventId) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId) ||
      !allowedSources.has(sourceType) ||
      !sourceReference || sourceReference.length > 160 ||
      !Number.isFinite(amount) || amount <= 0 || amount > 100_000_000 ||
      !["BDT", "USD"].includes(String(currency)) ||
      event.settlement_status !== "settled" ||
      !settlementReference || settlementReference.length > 160) {
    return NextResponse.json({ error: "Event is incomplete or not a confirmed settlement." }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const idempotencyReference = `${provider}:${eventId}:${sourceReference}`;
  const { data, error } = await supabase
    .schema("globoradin")
    .from("earnings_ledger")
    .insert({
      user_id: userId,
      source_type: sourceType,
      source_reference: idempotencyReference,
      amount: Math.round(amount * 100) / 100,
      currency,
      entry_status: "available",
    })
    .select("id")
    .maybeSingle();

  if (error?.code === "23505") {
    return NextResponse.json({ ok: true, duplicate: true }, { status: 200 });
  }
  if (error || !data) {
    return NextResponse.json({ error: "Could not record the verified settlement." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ledger_entry_id: data.id }, { status: 201 });
}
