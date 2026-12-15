# GLOBORA Search: owned search-engine foundation

## Goal

Move GLOBORA Web Search from third-party result APIs to a first-party crawl, index, and ranking pipeline. Keep the existing GLOBORA search UI. Do not use Bing or Brave. Keep Google News RSS for News as an explicitly separate, temporary source until a first-party news publisher feed/index is ready.

This document is an implementation contract, not a claim that a crawler or index is already deployed.

## Current baseline (audited 2026-12-16)

- `app/api/search/route.ts` sends Web queries to Purili.
- The same route uses DuckDuckGo HTML results to discover YouTube videos.
- News uses Google News RSS with Bangladesh/Bengali parameters.
- There is no first-party crawler or persistent web-document index in the repository's current search implementation.
- The Search UI now exposes Web, Images, Videos, and News. The Images tab calls a first-party image-index RPC, but the image index is empty until a reviewed ingestion worker is built and run.

## Target architecture

1. **Seed manager** — a reviewed list of public sites and sitemap URLs. Start with a small, curated set; do not attempt unrestricted whole-web crawling.
2. **URL frontier** — persistent queue with canonical URL, host, discovery source, priority, next-fetch time, retry count, and crawl status.
3. **Policy gate** — fetch and cache each host's robots.txt; obey allow/disallow and crawl-delay where present; identify the crawler with a descriptive User-Agent and contact URL. Do not crawl login pages, private areas, paywalls, or pages that disallow indexing.
4. **Safe fetcher** — allow only HTTP/HTTPS; block loopback, private, link-local, multicast, reserved, and cloud-metadata IP ranges; re-check every redirect and DNS resolution; cap redirects, response size, time, and per-host concurrency; accept HTML only.
5. **Parser** — extract canonical URL, title, description, language, headings, main text, published/updated dates where reliable, and outbound links. Respect `noindex`, canonical tags, and duplicate content hashes.
6. **Document index** — store only the minimum metadata and searchable text needed for results. Use PostgreSQL full-text search initially, with a GIN index and language-aware ranking; do not require embeddings for the first release.
7. **Ranker** — combine text relevance, title/headings matches, freshness, canonical/duplicate handling, and source quality. Do not sell ranking positions; sponsored results must remain separately labelled.
8. **Search API** — query the first-party index first, return a clear empty-index state when it has no matches, and only use explicitly disclosed temporary fallback sources during migration.
9. **Operations** — crawl logs, per-host rate limits, queue retries, removal/re-crawl requests, abuse monitoring, and an admin-only seed review workflow.

## Proposed data model (to be implemented in a reviewed database migration)

- `search_crawl_seeds`: approved seed URLs, enabled flag, owner/review notes.
- `search_url_frontier`: unique normalized URL, host, priority, status, retry schedule.
- `search_documents`: canonical URL, title, description, language, extracted text, content hash, source host, fetch time, approval and noindex state.
- `search_images`: HTTPS image URL, source page, title/alt/caption, MIME type and dimensions, approval and noindex state.
- `search_crawl_runs`: URL, start/end, outcome, response bytes, error category, parser version.
- `search_removal_requests`: URL, request reason, review status, timestamps.

Public users must not be able to enqueue arbitrary URLs, edit crawl records, or read internal crawl logs. Only a trusted server-side worker may write frontier/document/run rows. Public search must expose only approved, indexable documents through a narrow read-only query. Enable RLS on all exposed tables and test anon/authenticated permissions before launch.

## Crawl safety and quality requirements

- Start with manually approved public domains and their published sitemaps.
- Respect robots.txt, noindex, canonical links, site terms, and reasonable per-host request spacing.
- Do not bypass authentication, paywalls, CAPTCHAs, rate limits, or technical access controls.
- Do not fetch arbitrary user-submitted URLs from the public request path.
- Defend against SSRF, DNS rebinding, redirect-to-private-IP, decompression bombs, oversized HTML, and malformed URLs.
- Store concise snippets for display; link users to the original publisher. Provide a visible way to report/remove stale or disallowed URLs.
- Do not crawl personal data, private profiles, or sensitive account areas.

## Rollout sequence

### Phase 1 — foundation
- Add and review the database migration and least-privilege policies.
- Add URL normalization, robots policy handling, safe-fetch, and parser modules.
- Add unit tests for URL/IP/redirect/robots/noindex/duplicate cases.
- Add a protected worker endpoint; no public crawl trigger.

### Phase 2 — small controlled index
- Seed a small set of public sites with permission-compatible content.
- Crawl at conservative rates and inspect logs.
- Verify Bengali and English title/body matching and deduplication.
- Keep third-party Web fallback clearly isolated and temporary.

### Phase 3 — first-party Web Search
- Read from the first-party index first.
- Add result pagination, snippets, freshness, and ranking tests.
- Remove Purili/DuckDuckGo Web dependency only after the owned index has useful coverage and reliability.

### Phase 4 — other verticals
- Populate the first-party image index through a reviewed ingestion workflow with source attribution, HTTPS-only raster image URLs, and rights-aware thumbnails. The UI/API wiring exists, but no images are indexed yet.
- Keep Videos and News separate until their first-party datasets and ingestion rules are ready.
- Google News RSS remains only for the News tab in the interim; it must not be represented as GLOBORA-owned news indexing.

## Launch acceptance checks

- No search query requires Purili, DuckDuckGo, Bing, or Brave for first-party Web results.
- Crawler obeys robots/noindex and host rate limits.
- SSRF and redirect protections pass tests.
- Anonymous clients cannot write seeds/frontier/documents or inspect crawl logs.
- Search returns only approved indexable documents and stable pagination.
- Empty/low-coverage queries are labelled honestly; no fabricated results.
- Crawl health, index size, freshness, and error rates are observable.

## Current status (PR #6 branch)

- Added a draft SQL migration for the first-party document and image indexes, private crawl seeds/frontier/run tables, GIN full-text indexes, RLS, and read-only SECURITY INVOKER search RPCs.
- Updated the Search UI/API with an Images tab backed by the first-party image RPC; no image records exist until ingestion is implemented.
- Updated the Web API to query the GLOBORA index first and retain Purili only as a temporary fallback while the index is empty or unavailable.
- The migration has not been applied to Supabase; no documents are indexed yet.
- No crawler, safe-fetch worker, scheduler, seed administration, or crawl monitoring is deployed.
- This work is on a draft pull request and is not live. Do not merge/deploy until SQL and TypeScript checks pass, the migration is reviewed/applied, and the crawler safety controls are implemented.
