# GLOBORA production integration checklist

This document records the exact external configuration needed before claiming live production readiness. Never commit provider credentials or service-role keys.

## Supabase Auth: SMS phone verification

1. In the GLOBORA Supabase project, enable Phone Auth.
2. Configure an approved SMS provider in Authentication > Providers > Phone. Add its credentials only in the Supabase dashboard's secure provider configuration.
3. Keep email/password as the primary login identifier. Phone is an additional verification factor; do not require phone as the login identifier.
4. Configure SMS templates, rate limits, OTP expiry and the production redirect/site URL.
5. Test a real, consenting phone number with send OTP, correct OTP, incorrect OTP, expired OTP and resend throttling.
6. Current frontend flow uses `updateUser({ phone })` and `verifyOtp({ phone, token, type: "phone_change" })`; this requires a signed-in user session.

## Email confirmation and SMTP

1. Configure a verified sender domain and SMTP provider in Supabase Authentication > SMTP Settings.
2. Verify SPF, DKIM and DMARC for the sending domain.
3. Set the production Site URL and allow-list the exact callback URL `https://<GLOBORA-owned-host>/auth/confirm`.
4. Keep email confirmations enabled. Test Gmail, Yahoo and Outlook delivery, link exchange, expired links and resend behavior.
5. Never place SMTP credentials in `NEXT_PUBLIC_*` variables or source control.

## Revenue settlement webhook

Endpoint: `POST /api/revenue/webhook`

Required server-only Vercel environment variables:
- `SUPABASE_SERVICE_ROLE_KEY` — server-only service role key for the GLOBORA Supabase project.
- `GLOBORA_REVENUE_WEBHOOK_SECRET` — high-entropy shared HMAC secret.

The provider adapter must send raw JSON signed as lowercase/uppercase hex HMAC-SHA256 in `x-globora-signature`, using the shared secret. Payload fields:
- `provider`, `event_id`, `user_id`
- `source_type`: ad_revenue, affiliate_commission, service_fee, job_fee, or promotion
- `source_reference`, `settlement_reference`
- `amount`, `currency` (BDT or USD)
- `settlement_status` must be exactly `settled`

Only the provider's authenticated settlement/paid event may be forwarded. Impressions, clicks, pending orders, client-side requests and unverified callbacks must never create available earnings. Unique source reference prevents duplicate credits. Provider-specific signature verification and webhook IP/replay policy must be added in the provider adapter before going live; the generic HMAC endpoint is not a substitute for provider verification.

## Payouts

The current app creates review requests only. No payout provider is connected. Do not mark a request paid without a provider-confirmed transfer and reconciliation reference. Before production integration, an authorized adult/legal account owner must onboard with a supported provider, complete its compliance requirements, and configure the provider API credentials server-side. Implement provider-specific create-transfer, status-query, signed webhook, idempotency and reconciliation flows. Keep payouts disabled until then.

## Two-user E2E test plan

Use two independently registered, consenting test identities (A and B), with separate email inboxes and phone numbers controlled by the authorized account owners. Never share passwords or OTPs. Verify:
- email confirmation on each account and phone OTP verification;
- private profile visibility, follow request, accept/decline, block and report;
- A sends B a message, B receives it in realtime, and non-participants cannot read it;
- private media upload/download works for participants and fails for outsiders;
- marketplace job application and service inquiry are visible only to the correct parties;
- a verified sandbox settlement creates one ledger entry, a duplicate event creates none;
- payout remains disabled unless provider eligibility and provider transaction status are verified.

No test user should be inserted directly into `auth.users`; use the Auth signup flow.

## Vercel deployment

Both projects are configured as Next.js projects and have public Supabase URL/publishable-key variables. Deployments must be built from the reviewed PR commit, then smoke-tested on the resulting preview before production promotion. If a Vercel quota blocks deployment, wait for quota reset or request the account owner to raise limits; do not claim the current production deployment contains an unbuilt PR commit.
