# GLOBORABook & GLOBORADin Repository Separation Audit

Date: 2026-12-28

## Scope and safety rules

- Preserve the existing `mydulm773-prog/globora` repository and its `main` branch.
- Do not merge or close existing pull requests as part of this audit.
- Do not alter, reset, or delete any Supabase project, schema, table, migration, bucket, auth configuration, or data.
- Do not modify GLOBORA Office or any other GLOBORA product.
- Keep all changes on this isolated planning branch until reviewed.

## Verified GitHub state

- The source repository is `mydulm773-prog/globora`.
- PR #21, `Implement persistent GLOBORABook and GLOBORADin workflows`, is open and Draft. It targets `main`, has 30 changed files, and its head is `7ac423128dc8027bf1bf63338eaf79a0ea0f6219`.
- PR #21 contains Book and Din application changes, middleware, account export/deletion functions, revenue-related work, and 12 dated SQL migration files.
- PR #22 and PR #23 both modify `app/din/page.tsx` and `middleware.ts`, and both target PR #21's work branch rather than `main`. PR #22 is reported non-mergeable; PR #23 is reported mergeable. Review the exact patches and CI before choosing either. Do not merge one by title alone.
- No independently named `globorabook` or `globoradin` repository was verified in the accessible repository inventory during this audit. The current source remains a combined repository.

## Verified Supabase state

- The connected project `GLOBORA` has project ID `pivvqzzvrgntrpvbyhcw`.
- The project contains separate PostgreSQL schemas `globorabook` and `globoradin`; the initial audit counted 31 Book tables and 10 Din tables.
- RLS was enabled on all 31 Book tables and all 10 Din tables in that schema inventory. This does not prove that the policies are correct or that cross-user isolation works.
- The linked database reports 59 migration records, while only 4 migration files were visible in the inspected `main`-branch migration directory. PR #21 proposes additional dated migrations. This mismatch must be reconciled against the complete repository history before any migration is applied.
- The Supabase Security Advisor reported warnings including executable SECURITY DEFINER functions, Leaked Password Protection disabled, RLS init-plan/performance warnings, multiple permissive policies, and unindexed foreign keys. Each finding needs review; do not bulk-change permissions without checking intended access.

## Work plan (ordered)

### 1. Freeze and inventory
- Record current default branch, commit SHAs, open PRs, deployment settings, environment-variable names (never values), and current Supabase project IDs.
- Download/inspect the complete source tree and identify Book-only, Din-only, shared, and unrelated modules.
- Inspect PR #21, #22, and #23 file patches and workflow results; identify duplicate or conflicting changes.
- Produce a migration ledger comparing every SQL file in Git with the 59 database migration records.

### 2. Prepare independent repositories
- Create `globorabook` and `globoradin` repositories without deleting or renaming the combined source.
- Preserve Git history where practical; otherwise document the source commit for each imported subtree.
- Move only product-specific routes, components, server actions, tests, assets, and migrations. Keep shared code intentionally duplicated or extracted only after dependency review.
- Add separate README, contribution guidance, CODEOWNERS (if applicable), CI, and environment-variable templates containing placeholders only.
- Keep the original combined repository as a recoverable source until both new repositories pass verification.

### 3. Prepare independent Supabase projects
- Create/confirm one dedicated project per product only after the repository inventory and migration ledger are reviewed.
- Reconstruct schema from version-controlled migrations; do not copy live production data by default.
- Verify Auth settings, redirect URLs, email confirmation, SMS OTP provider readiness, Storage buckets/policies, Realtime publication, extensions, functions, secrets, and RLS.
- Use separate project URL and publishable key per app. Never expose service-role keys in client code or commit secrets.
- Prove isolation with two test accounts and explicit negative-access tests.

### 4. Product verification
- Book: auth, profile/privacy, feed/posts, follows, likes/comments, reporting, messaging, media, settings, export/delete, notifications, monetization ledger.
- Din: auth, professional profile, organizations, connections, jobs/applications, messaging, media, settings, notifications, and any approved monetization workflow.
- Run typecheck, lint, unit/integration tests, production build, and end-to-end checks.

### 5. Independent production release
- Create separate Vercel projects and domains for Book and Din.
- Configure each project with only its own Supabase public configuration and server-side secrets.
- Deploy previews first; test web/mobile/tablet/desktop flows; then approve production.
- Keep rollback instructions and the original source repository available.

## Exit criteria

- Two independently buildable repositories with documented source commits.
- Two independent Supabase project IDs and verified app-specific credentials.
- Migration history reconciled with no unexplained drift.
- RLS and storage negative-access tests pass across two users and across the two products.
- Email confirmation and real SMS delivery tested (not merely UI presence).
- CI and production builds pass; preview deployments are verified.
- No unrelated product, Office project, or existing user data was changed.

## Current status

This document records a read-only audit and a proposed safe sequence. No production code, database schema, data, auth settings, storage policies, or deployments have been changed by this audit.


## Re-check: 2026-12-28 (connected-account inventory)

### GitHub repository inventory
The connected GitHub account's accessible repository listing currently includes:
- `mydulm773-prog/globora`
- `mydulm773-prog/globora-platform`
- `mydulm773-prog/globora-android`
- `mydulm773-prog/globora-office`
- `mydulm773-prog/globora-search`
- `mydulm773-prog/globora-infrastructure`

It does not include `mydulm773-prog/globorabook` or `mydulm773-prog/globoradin`. The connected GitHub action catalog exposes repository read/write operations for files, branches, commits and pull requests, but no repository-creation operation. Therefore this connection cannot complete the creation of the two destination repositories.

### Supabase project inventory
The connected Supabase organization currently lists only:
- `GLOBORA` — `pivvqzzvrgntrpvbyhcw`
- `GLOBORA Office` — `ecbvewqjhfvjjihftxxj`

No dedicated Book or Din Supabase projects are present in this account inventory. Book and Din remain schemas in the shared `GLOBORA` project. The Office project is separate and must remain untouched.

### Vercel source-link and preview check
The Vercel team currently has projects named `globorabook` and `globoradin`, but their Git source links are not the requested final architecture:
- Vercel `globorabook` is linked to `mydulm773-prog/globora` (the combined repository). A READY preview exists for branch `work/globorabook-globoradin-functional`, but its deployed commit is `ec5fb9e0507480e84a0da93217fa64aa4ee03560`, not PR #21's current head `7ac423128dc8027bf1bf63338eaf79a0ea0f6219`.
- Vercel `globoradin` is linked to `mydulm773-prog/globora-android`, not to a dedicated Din web repository. No preview deployment was found for `work/globorabook-globoradin-functional`.
- The PR #21 head commit's combined GitHub status reports successful Vercel checks, but those checks alone do not prove that separate, correctly sourced Book and Din production deployments exist.

### PR patch review note
PR #23 changes the Din page from a marketplace/payout-first experience to a professional network using the `globoradin` schema, and changes host routing in `middleware.ts`. It preserves the Book root redirect. PR #22 is a separate alternative change to the same two files and is non-mergeable. Neither PR should be merged until its base/head relationship and checks are reviewed in the intended final repository layout.

### Current blocker and safe next actions
The split cannot be completed solely with the currently exposed connected actions:
1. A GitHub repository-creation capability or user-created destination repositories are required for `globorabook` and `globoradin`.
2. Dedicated Supabase projects require the user to choose the target organization and approve any nonzero quoted cost. No project has been created.
3. After the repositories and free/approved Supabase projects exist, migrate only the reviewed product-specific code and version-controlled schema; then relink each Vercel project to its matching repository and run new builds from the final heads.

No source code from PR #21–#23 has been merged, no database migration has been applied during this re-check, and no production deployment or Office resource has been changed.
