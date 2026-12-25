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
  out.globorabook = bookData;

  const din = client.schema("globoradin");
  const dinTasks = [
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
