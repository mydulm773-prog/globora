# GLOBORA production integration checklist

This document records external configuration required before claiming live production readiness. Never commit provider credentials or service-role keys.

## Supabase Auth: SMS phone verification

1. In the correct GLOBORA Supabase project, enable Phone Auth.
2. Configure an approved SMS provider in Authentication > Providers > Phone. Enter credentials only in the Supabase dashboard.
3. Keep email/password as the primary login identifier. Phone is an additional verification factor.
4. Configure SMS templates, rate limits, OTP expiry and production redirect/site URL.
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
- `SUPABASE_SERVICE_ROLE_KEY` — server-only service role key.
- `GLOBORA_REVENUE_WEBHOOK_SECRET` — high-entropy shared HMAC secret.

Only provider-authenticated settled events may create ledger entries. Provider-specific signature verification, replay protection and reconciliation are required before live settlements. Do not credit impressions, clicks, pending orders or client-side requests.

## Payouts

The current app creates review requests only. No payout provider is connected. Keep transfers disabled until an authorized account owner completes provider onboarding and server-side integration.

## Two-user E2E test plan

Use two independently registered, consenting test identities. Never share passwords or OTPs. Verify email confirmation and phone OTP; private profile and follow request acceptance; block/report; realtime messaging and non-participant denial; private media access; job application and service inquiry visibility; sandbox settlement idempotency; and payout-disabled behavior.

Do not insert test users directly into `auth.users`; use the Auth signup flow.

## Vercel deployment

Both projects must deploy the reviewed commit separately. Smoke-test preview routes and Auth callbacks before production promotion. If a quota blocks deployment, do not treat an older READY deployment as the new code.