# GLOBORA Office — inbound mail setup

The inbound endpoint is:

`POST /api/office/mail/inbound`

It accepts only Resend `email.received` events with a valid Svix signature. The endpoint retrieves the full received message from Resend, matches its recipient against active `mailboxes` rows, and stores the message in each matching user's GLOBORA Office Inbox. Duplicate webhook deliveries are ignored by the unique (user, provider message) index.

## Required server environment variables

Configure these only in the server environment (for example, Vercel Project Settings → Environment Variables):

- `RESEND_API_KEY` — existing Resend API key, server-only.
- `RESEND_WEBHOOK_SECRET` — signing secret for this specific Resend webhook (starts with `whsec_`), server-only.
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service-role key, server-only; never use a `NEXT_PUBLIC_` prefix.
- `NEXT_PUBLIC_SUPABASE_URL` — existing Supabase project URL.

Do not paste any of these values into chat, source files, commits, or screenshots.

## Resend configuration

1. Enable inbound receiving for the domain/subdomain you control and publish the exact MX record shown in that domain's Resend dashboard. Do not copy an MX target from a tutorial.
2. Create a webhook whose endpoint is `https://YOUR-APP-HOST/api/office/mail/inbound`.
3. Subscribe to `email.received` only.
4. Copy that webhook's signing secret into `RESEND_WEBHOOK_SECRET`.
5. Deploy the app and send a test message to an active `@globora.com` mailbox.

The webhook payload contains metadata only; this endpoint fetches the message body separately from Resend. Messages are saved as plain text. Attachment metadata and attachment downloads are not yet included in this first inbound-mail increment.

## Verification

The Node test suite checks valid signatures, payload tampering, stale timestamps, and malformed/missing signature inputs. A live delivery test still requires the real Resend webhook, a verified inbound domain, and the server environment variables above.
