import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyResendSignature } from "./verify.mjs";

export const runtime = "nodejs";

type ResendEvent = {
  type?: string;
  data?: { email_id?: string; to?: string[]; from?: string; subject?: string };
};
type ReceivedEmail = {
  from?: string;
  to?: string[];
  cc?: string[];
  subject?: string;
  text?: string | null;
  html?: string | null;
};

function asAddresses(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.includes("@"))
    .map(item => item.trim().toLowerCase()).filter(Boolean);
}

function textFromHtml(html: string): string {
  return html
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .trim();
}

export async function POST(request: Request) {
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
  const resendKey = process.env.RESEND_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!webhookSecret || !resendKey || !supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: "Inbound mail server configuration is incomplete." }, { status: 503 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 1_000_000) return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });

  const payload = await request.text();
  if (payload.length > 1_000_000) return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });

  const verified = verifyResendSignature(payload, {
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    signature: request.headers.get("svix-signature")
  }, webhookSecret);
  if (!verified) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });

  let event: ResendEvent;
  try { event = JSON.parse(payload) as ResendEvent; }
  catch { return NextResponse.json({ error: "Invalid webhook JSON." }, { status: 400 }); }

  if (event.type !== "email.received") {
    return NextResponse.json({ received: true, ignored: true });
  }
  const emailId = event.data?.email_id;
  if (!emailId || typeof emailId !== "string") {
    return NextResponse.json({ error: "Inbound event is missing email_id." }, { status: 400 });
  }

  const inboundResponse = await fetch("https://api.resend.com/emails/receiving/" + encodeURIComponent(emailId), {
    headers: { Authorization: "Bearer " + resendKey }
  });
  const inboundJson = await inboundResponse.json().catch(() => ({})) as { data?: ReceivedEmail; message?: string } & ReceivedEmail;
  if (!inboundResponse.ok) {
    return NextResponse.json({ error: inboundJson.message || "Could not retrieve the received email from Resend." }, { status: 502 });
  }
  const email = inboundJson.data ?? inboundJson;
  const recipients = [...new Set([...asAddresses(email.to), ...asAddresses(event.data?.to)])];
  if (!recipients.length) return NextResponse.json({ received: true, stored: 0, reason: "No recipient address was supplied." });

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: mailboxes, error: mailboxError } = await supabase
    .from("mailboxes")
    .select("user_id,email_address")
    .eq("status", "active")
    .in("email_address", recipients);
  if (mailboxError) return NextResponse.json({ error: "Could not match the inbound recipient to a GLOBORA mailbox." }, { status: 500 });
  if (!mailboxes?.length) return NextResponse.json({ received: true, stored: 0, reason: "No active GLOBORA mailbox matched." });

  const bodyText = typeof email.text === "string" ? email.text : textFromHtml(typeof email.html === "string" ? email.html : "");
  const toAddresses = asAddresses(email.to?.length ? email.to : event.data?.to);
  const ccAddresses = asAddresses(email.cc);
  const fromAddress = typeof email.from === "string" ? email.from : (event.data?.from ?? null);
  const subject = typeof email.subject === "string" ? email.subject : (event.data?.subject ?? "");
  const rows = [...new Map(mailboxes.map(mailbox => [mailbox.user_id, {
    user_id: mailbox.user_id,
    folder: "inbox",
    from_address: fromAddress,
    to_addresses: toAddresses,
    cc_addresses: ccAddresses,
    subject,
    body_text: bodyText,
    provider_message_id: emailId,
    delivery_status: "received"
  }])).values()];

  const { error: saveError } = await supabase
    .from("globora_office_mail_messages")
    .upsert(rows, { onConflict: "user_id,provider_message_id", ignoreDuplicates: true });
  if (saveError) return NextResponse.json({ error: "Could not save the inbound message to GLOBORA Inbox." }, { status: 500 });

  return NextResponse.json({ received: true, stored: rows.length });
}
