import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_OFFICE_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_OFFICE_SUPABASE_ANON_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.GLOBORA_MAIL_FROM;
  if (!url || !anonKey) return NextResponse.json({ error: "Supabase server configuration is missing." }, { status: 503 });
  if (!resendKey || !from) return NextResponse.json({ error: "Server-side mail is not configured. Set RESEND_API_KEY and GLOBORA_MAIL_FROM in the server environment." }, { status: 503 });

  const cookieStore = await cookies();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(values) { try { values.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); } catch { /* cookies may be read-only in this route context */ } }
    }
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to send GLOBORA Mail." }, { status: 401 });

  let body: { to?: unknown; cc?: unknown; subject?: unknown; text?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 }); }
  const to = typeof body.to === "string" ? body.to.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const text = typeof body.text === "string" ? body.text : "";
  const cc = typeof body.cc === "string" && body.cc.trim() ? body.cc.trim() : undefined;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(to) || (cc && !emailPattern.test(cc)) || !subject || subject.length > 240 || !text.trim() || text.length > 100000) {
    return NextResponse.json({ error: "Enter a valid recipient, subject, and message (up to 100,000 characters)." }, { status: 400 });
  }

  const provider = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], ...(cc ? { cc: [cc] } : {}), subject, text })
  });
  const result = await provider.json().catch(() => ({})) as { id?: string; message?: string };
  if (!provider.ok || !result.id) return NextResponse.json({ error: result.message || "Mail provider rejected the message." }, { status: 502 });

  const { error: saveError } = await supabase.from("globora_office_mail_messages").insert({
    user_id: user.id, folder: "sent", from_address: from, to_addresses: [to], cc_addresses: cc ? [cc] : [],
    subject, body_text: text, provider_message_id: result.id, delivery_status: "sent", sent_at: new Date().toISOString()
  });
  if (saveError) return NextResponse.json({ sent: true, saved: false, providerMessageId: result.id, warning: "Message sent, but Sent folder record could not be saved." }, { status: 200 });
  return NextResponse.json({ sent: true, saved: true, providerMessageId: result.id });
}
