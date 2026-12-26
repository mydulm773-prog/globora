# GLOBORA Search providers

The web-search route queries three independent providers in parallel:

1. Firecrawl Search (keyless mode by default; optional `FIRECRAWL_API_KEY`).
2. FreeSearch API (self-hosted; configure `FREESEARCH_BASE_URL`).
3. SearXNG (self-hosted; configure `SEARXNG_BASE_URL`).

Results are normalized, deduplicated by canonical URL, and capped at 50. A provider failure does not stop the other providers from returning results. News search combines Google News RSS with the SearXNG `news` category. Video search uses the provider pool with a YouTube query filter and the SearXNG `videos` category.

## Vercel environment variables

Set these as server-side environment variables (Production, Preview, and Development as needed):

- `FIRECRAWL_API_KEY` — optional. Without it, Firecrawl keyless limits apply.
- `FREESEARCH_BASE_URL` — required to activate the self-hosted FreeSearch provider.
- `FREESEARCH_API_KEY` — optional; set only if the FreeSearch server is configured to require it.
- `SEARXNG_BASE_URL` — required to activate the self-hosted SearXNG provider.

Do not use `NEXT_PUBLIC_` prefixes for provider URLs or credentials. Do not put API keys in client-side code.

## Self-hosting

FreeSearch and SearXNG are separate services and cannot run inside a Vercel Next.js function. Deploy them on infrastructure you control, then set their HTTPS base URLs in Vercel. The SearXNG adapter uses the documented `categories` parameter (`general`, `news`, and `videos`) and requests JSON output. The JSON format must be enabled in the SearXNG instance's `search.formats` setting.

A local SearXNG configuration is provided in `infra/searxng/`. It binds only to localhost for safe local testing. A Vercel deployment cannot reach a developer's localhost; production integration requires a separately hosted HTTPS endpoint. Do not expose an unprotected instance to the public internet. Add authentication and rate limiting at the reverse proxy before connecting it to the application.

Firecrawl keyless use is rate-limited. Any free-tier availability or quota can change; do not enable pay-as-you-go or add a payment card for this integration.

## Validation

After deploying the application and a reachable SearXNG instance, test:

- `/api/search?q=বাংলাদেশ&type=web`
- `/api/search?q=climate&type=web`
- `/api/search?q=technology&type=videos`
- `/api/search?q=বাংলাদেশ&type=news`

The API response includes the normalized provider name in each result's `source` field. The presence of a provider in code does not mean its self-hosted service is deployed; FreeSearch and SearXNG remain inactive until their URLs are configured.
