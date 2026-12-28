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


## Product source-file ownership map (PR #21 inventory)

The current implementation is a single Next.js app with product routes, not two independently buildable apps yet. PR #21's 30 changed paths group as follows:

### Book-owned paths
- `app/book/**` (account, feed, settings, admin, monetization, main Book page)
- `supabase/functions/book-account-delete/**`
- `supabase/functions/book-data-export/**`
- Book migrations: `20261224154434_book_interactions_din_marketplace.sql` (shared migration; must be split by SQL object ownership), `20261224154547_book_social_messaging_media_profiles.sql`, `20261224160243_book_messaging_media_access_hardening.sql`, `20261224160500_protect_profile_phone_and_enable_book_realtime.sql` (contains both Book and Din profile grants; split), `20261225000100_book_user_settings.sql`, `20261225000200_book_privacy_and_notification_controls.sql`, `20261225000300_book_admin_activity_audit.sql`, `20261226000100_book_din_access_hardening.sql` (mixed; split).

### Din-owned paths
- `app/din/**` (currently represented by `app/din/page.tsx` in PR #21)
- Din migration objects in `20261224154434_book_interactions_din_marketplace.sql` and `20261224155050_globoradin_earnings_and_payout_workflow.sql`
- Din profile grants in `20261224160500_protect_profile_phone_and_enable_book_realtime.sql`
- Din schema grants and `globoradin.request_payout(numeric,text)` grant/revoke statements in `20261226000100_book_din_access_hardening.sql`.

### Shared concerns that must be deliberately redesigned, not copied blindly
- `app/auth/**`: one shared account/auth experience currently; choose whether each product gets a self-contained auth route and distinct Supabase client/env config. User requirement is separate auth/project isolation, so final clients must not point to the same project.
- `app/api/revenue/webhook/route.ts`: shared endpoint currently writes into the Din earnings ledger. Move it to Din only or make a strictly isolated Din endpoint; do not ship it in Book.
- `app/messages/**`, `app/notifications/**`, `app/feed/**`: currently shared top-level routes. Verify whether these are Book-only before moving; do not assume the path name implies product ownership.
- `app/page.tsx`, `middleware.ts`, `lib/**`, `package.json`, `tsconfig.json`, shared UI/styles/config: each new repository needs its own tested root app, product-specific middleware, and environment variable validation.
- `docs/production-integrations.md`: split product-specific provider requirements and keep secrets out of docs/source control.

### Important implementation gaps from source review
- The PR's `app/auth/page.tsx` uses the shared Supabase client and email/password plus a phone-verification flow; this does not itself prove separate Book and Din auth. Reimplement or configure each product's auth client against its own project and test confirmation/OTP end to end.
- `app/api/revenue/webhook/route.ts` requires server-only `SUPABASE_SERVICE_ROLE_KEY` and a signed webhook secret. It must remain server-side and must never be exposed in a browser bundle. A webhook endpoint is not evidence that a real settlement provider is connected.
- The Book UI and Din UI currently live under the same Next.js root and share package/config. They cannot be represented as two production-independent source repositories until root configs, imports, shared components, and deployment settings are split and independently built.
- Migration files combine Book and Din objects in at least three places. They must be decomposed into separate per-project migration histories and applied only after a clean-database rehearsal. Do not apply the existing mixed migration set to either new project unchanged.
- The current `middleware.ts` only redirects the root of `globorabook.vercel.app`; it is not a product-aware host router for two separate apps.

### Split execution order after destination resources exist
1. Create empty private destination repositories and confirm their default branches.
2. Create/approve two dedicated Supabase projects, one for Book and one for Din; capture project IDs, regions, and public project URLs without copying secrets into chat.
3. Extract Book-owned and Din-owned paths separately; resolve shared auth, shared top-level routes, UI components, package/config, and environment variables.
4. Produce two independent migration directories from reviewed SQL object ownership; rehearse each against a clean project and compare schema/policies.
5. Run independent typecheck/build/test and two-user cross-project negative-access tests.
6. Relink the existing Vercel projects to the correct new repositories, set product-specific environment variables, deploy preview, verify auth, storage, RLS, and only then request production approval.

This file inventory is a planning aid, not a claim that the extraction or migrations have been performed.


## Re-check: 2026-12-28 (Free-plan capacity and Vercel source verification)

### Supabase organization capacity
- The GLOBORA organization ID is `lqsdimqpaivojlleygpl`; its current plan is `free`.
- The organization currently has exactly two active healthy projects: `GLOBORA` (`pivvqzzvrgntrpvbyhcw`) and `GLOBORA Office` (`ecbvewqjhfvjjihftxxj`).
- A fresh project-cost quote returned `$0/month` for project creation, but project creation was rejected because the organization has reached the Free-plan limit of two active projects.
- No project was paused, deleted, upgraded, or modified. The Office project remains untouched.
- Safe decision: do not pause or delete either existing project to make room. Do not upgrade or incur charges without a separate explicit decision. Revisit dedicated projects only if a no-cost eligible organization/capacity becomes available, or after an explicitly approved plan change.

### Vercel source verification (latest project and deployment records)
- Vercel project `globorabook` (`prj_14nwT7wkIj1f1qyC92rckkbohPQU`) is not live (`live:false`). Its latest deployment is READY but has `target:null` (preview), branch `chore/book-din-repo-split-audit`, commit `92fad3800d5d1cdfc24d019b9cf6a8215f4803fe`, and source metadata `mydulm773-prog/globora`.
- Vercel project `globoradin` (`prj_XZgopPg3L8KHxQKGnLxAkSMeX8RK`) is not live (`live:false`). Its latest deployment is READY but has `target:null` (preview), branch `fix/gloradin-professional-network-home-clean`, commit `2cf6709c7233a6393c4a83917f709cae850c20a7`, and source metadata `mydulm773-prog/globora`.
- Therefore both Vercel projects currently deploy from the same combined GitHub repository. READY preview status must not be described as a live production deployment.
- The earlier Vercel source note above is superseded where it conflicts with these latest direct project/deployment records.

### Revised blockers and next safe sequence
1. Keep both existing Supabase projects intact; no Free-plan capacity remains for two new projects in this organization.
2. Continue read-only code ownership and migration-history review in the combined repository. Do not apply mixed migrations to production.
3. Obtain the two destination GitHub repositories through an available repository-creation capability or user-created empty private repositories. The connected GitHub action catalog currently has no repository-creation operation.
4. Do not relink Vercel projects until the matching destination repositories exist and independently pass build/test checks.
5. Do not change Supabase plan, create projects in another organization, pause projects, or move production data without explicit review and authorization.

This addendum records verified blockers only. No production code, Supabase resource, data, credentials, Vercel source link, or production deployment was changed.



## Re-check: 2026-12-28 (PR #26 head CI and deployment diagnostics)

### Pull request state at commit 4fb3a4bf2474999b4d49201a215433ce16550af3
- PR #26 remains Open and Draft; it is not merged.
- GitHub currently reports `mergeable=true` (the earlier `false` observation is stale). Mergeability does not mean required checks have passed and does not remove the Draft state.
- The GitHub Actions workflow `GLOBORA build check` completed successfully (run #374).
- The commit's reported Vercel statuses are: `globorabook` success, `globora-main-official` failure, and `globora-office` failure. These statuses are completed, not pending.

### Exact Vercel deployment evidence
- `globorabook` deployment `dpl_J9ZHh8pjidbLsGw9w5Dd1yPr7JnY` is READY, but `target=null`: it is a Preview deployment, not Production. Its source is still `mydulm773-prog/globora`, branch `chore/book-din-repo-split-audit`, commit `4fb3a4bf2474999b4d49201a215433ce16550af3`.
- `globora-main-official` deployment `dpl_BZT8DFFEdEsFgB7LrD6UFN5sK5fN` failed its build from the same source commit.
- `globora-office` deployment `dpl_5KbQZ26Eam1j3EtuaAi9wC7SZCG3` also failed its build from the same source commit. Its build was inspected read-only; no Office source, settings, environment variables, or deployment configuration was changed.
- The detailed build output for both failed projects shows Next.js static prerendering failed on `/admin/revenue`: `Error: Supabase URL or Key is missing. Check Vercel Environment Variables.` The build then exited with code 1. The generic Vercel error code is `lint_or_type_error`, but the captured terminal cause is the missing Supabase configuration during prerender, not a confirmed TypeScript diagnostic.
- The failures occur because these Vercel projects build the combined repository. They do not prove that an independently extracted Book or Din repository has been built.

### Updated decision
- Keep PR #26 as Draft and do not merge it while the split is still a plan and the Vercel failures remain unresolved.
- Do not add credentials, change environment settings, or alter the Office project to make these checks green as part of this audit.
- The actual repository/database split remains blocked: the connected GitHub actions do not expose repository creation, and the GLOBORA Supabase Free organization has reached its two-project limit. Do not delete/pause either existing project or upgrade/pay without explicit authorization.
- Continue only after the two destination repositories and two dedicated, eligible Supabase project slots are available. Then extract, test, and deploy each product independently before considering production release.

This re-check is documentation-only. No application source, Supabase resource or data, Vercel project setting, production deployment, or GLOBORA Office asset was changed.
