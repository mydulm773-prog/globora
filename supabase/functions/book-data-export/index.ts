import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return Response.json({ error: "Export service is not configured." }, { status: 503 });

  const authorization = req.headers.get("Authorization") || "";
  const client = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const out: Record<string, unknown> = {
    format: "GLOBORA account data export",
    version: 2,
    exported_at: new Date().toISOString(),
    account: { user_id: user.id, email: user.email ?? null, phone: user.phone ?? null },
    globorabook: {},
    globoradin: {},
  };

  const book = client.schema("globorabook");
  const bookTasks = [
    ["profiles", () => book.from("profiles").select("*").eq("user_id", user.id)],
    ["posts", () => book.from("posts").select("*").eq("author_id", user.id)],
    ["post_likes", () => book.from("post_likes").select("*").eq("user_id", user.id)],
    ["post_comments", () => book.from("post_comments").select("*").eq("author_id", user.id)],
    ["follow_requests", () => book.from("follow_requests").select("*").or("requester_id.eq." + user.id + ",target_id.eq." + user.id)],
    ["blocks", () => book.from("blocks").select("*").or("blocker_id.eq." + user.id + ",blocked_id.eq." + user.id)],
    ["conversations", () => book.from("conversations").select("*").or("user_a.eq." + user.id + ",user_b.eq." + user.id)],
    ["notifications", () => book.from("notifications").select("*").eq("recipient_id", user.id)],
    ["reports", () => book.from("reports").select("*").eq("reporter_id", user.id)],
    ["user_settings", () => book.from("user_settings").select("*").eq("user_id", user.id)],
    ["account_deletion_requests", () => book.from("account_deletion_requests").select("*").eq("user_id", user.id)],
    ["creator_monetization_profiles", () => book.from("creator_monetization_profiles").select("*").eq("user_id", user.id)],
    ["ad_campaigns", () => book.from("ad_campaigns").select("*").eq("advertiser_id", user.id)],
    ["creator_subscriptions", () => book.from("creator_subscriptions").select("*").or("creator_id.eq." + user.id + ",subscriber_id.eq." + user.id)],
    ["gift_transactions", () => book.from("gift_transactions").select("*").or("sender_id.eq." + user.id + ",creator_id.eq." + user.id)],
    ["sponsored_posts", () => book.from("sponsored_posts").select("*").eq("owner_id", user.id)],
    ["affiliate_links", () => book.from("affiliate_links").select("*").eq("owner_id", user.id)],
    ["monetization_reviews", () => book.from("monetization_reviews").select("*").eq("user_id", user.id)],
    ["revenue_ledger", () => book.from("revenue_ledger").select("*").eq("creator_id", user.id)],
    ["refund_records", () => book.from("refund_records").select("*").eq("user_id", user.id)],
    ["withdrawal_requests", () => book.from("withdrawal_requests").select("*").eq("user_id", user.id)],
    ["fraud_flags", () => book.from("fraud_flags").select("*").eq("user_id", user.id)],
    ["monetization_audit_logs", () => book.from("monetization_audit_logs").select("*").eq("actor_id", user.id)],
    ["individual_payment_requests", () => book.from("individual_payment_requests").select("*").or("payee_id.eq." + user.id + ",requested_by.eq." + user.id)],
    ["individual_payment_records", () => book.from("individual_payment_records").select("*").or("payee_id.eq." + user.id + ",recorded_by.eq." + user.id)],
    ["creator_payout_allocations", () => book.from("creator_payout_allocations").select("*").or("creator_id.eq." + user.id + ",created_by.eq." + user.id)],
    ["admin_activity_events", () => book.from("admin_activity_events").select("*").or("actor_id.eq." + user.id + ",target_user_id.eq." + user.id)],
  ] as const;

  const bookData: Record<string, unknown> = {};
  for (const [name, run] of bookTasks) {
    const { data, error } = await run();
    if (error) return Response.json({ error: "Book export failed for " + name, details: error.message }, { status: 500 });
    bookData[name] = data ?? [];
  }
  const conversations = bookData.conversations as { id: string }[];
  if (conversations.length) {
    const { data, error } = await book.from("messages").select("*").in("conversation_id", conversations.map(row => row.id));
    if (error) return Response.json({ error: "Book export failed for messages", details: error.message }, { status: 500 });
    bookData.messages = data ?? [];
  } else {
    bookData.messages = [];
  }
  const ownAffiliateIds = (bookData.affiliate_links as { id: string }[]).map((row) => row.id);
  if (ownAffiliateIds.length) {
    const { data, error } = await book.from("affiliate_conversions").select("*").in("affiliate_link_id", ownAffiliateIds);
    if (error) return Response.json({ error: "Book export failed for affiliate conversions", details: error.message }, { status: 500 });
    bookData.affiliate_conversions = data ?? [];
  } else { bookData.affiliate_conversions = []; }
  const ownCampaignIds = (bookData.ad_campaigns as { id: string }[]).map((row) => row.id);
  if (ownCampaignIds.length) {
    const { data, error } = await book.from("ad_events").select("*").in("campaign_id", ownCampaignIds);
    if (error) return Response.json({ error: "Book export failed for campaign events", details: error.message }, { status: 500 });
    bookData.ad_events = data ?? [];
  } else {
    const { data, error } = await book.from("ad_events").select("*").eq("actor_id", user.id);
    if (error) return Response.json({ error: "Book export failed for ad events", details: error.message }, { status: 500 });
    bookData.ad_events = data ?? [];
  }
  out.globorabook = bookData;

  const din = client.schema("globoradin");
  const dinTasks = [
    ["profiles", () => din.from("profiles").select("*").eq("user_id", user.id)],
    ["organizations", () => din.from("organizations").select("*").eq("owner_id", user.id)],
    ["connections", () => din.from("connections").select("*").or("requester_id.eq." + user.id + ",recipient_id.eq." + user.id)],
    ["jobs", () => din.from("jobs").select("*").eq("created_by", user.id)],
    ["job_applications", () => din.from("job_applications").select("*").eq("applicant_id", user.id)],
    ["services", () => din.from("services").select("*").eq("created_by", user.id)],
    ["service_inquiries", () => din.from("service_inquiries").select("*").eq("requester_id", user.id)],
    ["earnings_ledger", () => din.from("earnings_ledger").select("*").eq("user_id", user.id)],
    ["payout_requests", () => din.from("payout_requests").select("*").eq("user_id", user.id)],
    ["payout_eligibility", () => din.from("payout_eligibility").select("*").eq("user_id", user.id)],
  ] as const;

  const dinData: Record<string, unknown> = {};
  for (const [name, run] of dinTasks) {
    const { data, error } = await run();
    if (error) return Response.json({ error: "Din export failed for " + name, details: error.message }, { status: 500 });
    dinData[name] = data ?? [];
  }
  // Include applications and inquiries received on the user's own listings.
  const ownJobIds = (dinData.jobs as { id: string }[]).map((row) => row.id);
  if (ownJobIds.length) {
    const { data, error } = await din.from("job_applications").select("*").in("job_id", ownJobIds);
    if (error) return Response.json({ error: "Din export failed for received job applications", details: error.message }, { status: 500 });
    const combined = new Map<string, unknown>();
    for (const row of [...(dinData.job_applications as { id: string }[]), ...((data ?? []) as { id: string }[])]) combined.set(row.id, row);
    dinData.job_applications = [...combined.values()];
  }
  const ownServiceIds = (dinData.services as { id: string }[]).map((row) => row.id);
  if (ownServiceIds.length) {
    const { data, error } = await din.from("service_inquiries").select("*").in("service_id", ownServiceIds);
    if (error) return Response.json({ error: "Din export failed for received service inquiries", details: error.message }, { status: 500 });
    const combined = new Map<string, unknown>();
    for (const row of [...(dinData.service_inquiries as { id: string }[]), ...((data ?? []) as { id: string }[])]) combined.set(row.id, row);
    dinData.service_inquiries = [...combined.values()];
  }
  out.globoradin = dinData;

  return new Response(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="globora-complete-account-export.json"',
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
    },
  });
});
