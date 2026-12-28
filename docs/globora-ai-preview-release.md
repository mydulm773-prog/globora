# GLOBORA AI preview release checklist

## Current architecture
- The AI page and API route live in the existing `mydulm773-prog/globora` repository.
- The current preview target is the existing Vercel `globorabook` project, linked to this repository.
- Do not create a second repository or Vercel project for GLOBORA AI unless it is later split into an independently maintained product with its own deployment and data boundary.

## Server-only provider credentials
In Vercel, open the `globorabook` project → Settings → Environment Variables. Add the following names as Sensitive/Encrypted values, targeting Preview and Production (and Development only if needed locally):
- `GROQ_API_KEY`
- `OPENAI_API_KEY`

Enter values directly in Vercel's secure editor. Never put values in source files, GitHub Actions logs, browser variables, screenshots, issue comments, or chat. Do not prefix these names with `NEXT_PUBLIC_`. Redeploy the preview after saving them.

## Authentication and abuse protection
- `POST /api/ai` requires a valid Supabase access token in the Authorization Bearer header.
- The server validates the token with Supabase Auth before invoking any model.
- A database-backed atomic rolling-window limiter allows 10 requests per authenticated user per 60 seconds.
- Rate-limit records are inaccessible directly to anon/authenticated table clients; the narrowly granted RPC is the only application path.
- The API rejects malformed JSON, non-JSON bodies, oversized requests, invalid message shapes, and excessive context.

## Preview verification after credentials are configured
1. Confirm the Vercel deployment for branch `fix/globora-ai-api-hardening` reaches READY.
2. Sign in with a valid test account for the connected Supabase project.
3. Submit a short harmless test prompt in Bengali and another in English; confirm a non-empty answer is rendered.
4. Confirm a signed-out API request returns 401.
5. Confirm repeated requests over the per-user threshold return 429 with Retry-After, then recover after the window expires.
6. Confirm no provider credential appears in browser bundles, response bodies, or logs.
7. Only promote after the Preview and CI checks pass.

## Known external dependency
A live model response cannot be verified until both provider credentials are added to the Vercel project. The repository must not contain either secret.