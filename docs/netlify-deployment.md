# GLOBORA Netlify deployment preparation

## Current status

- Hosting target: Netlify (selected as the proposed production host).
- Framework: Next.js App Router.
- Build command: `npm run build`.
- Next.js runtime: Netlify's automatic OpenNext adapter; do not pin a separate adapter version.
- Production deployment: not yet connected or published.
- Video uploads: the application now requests a short-lived, user-authenticated Supabase Storage upload token and uploads directly to the `globora-videos` bucket. The bucket/policies migration is committed but has not yet been applied to Supabase.
- Search: first-party web/image index migration and crawler/data population are still pending.

## Netlify project settings

Connect the GitHub repository `mydulm773-prog/globora` using an authorized adult-managed Netlify account.

Use:
- Production branch: `main` (only after the release PR is reviewed and merged).
- Build command: `npm run build`.
- Publish directory: `.next`.
- Node.js: 20.

Netlify detects Next.js and provisions its maintained Next.js runtime automatically. Do not add a catch-all SPA rewrite such as `/* /index.html 200`; it can break server-rendered pages and API routes.

## Environment variables

Set required production environment variables in Netlify's site configuration, not in this repository. Never commit secrets.

At minimum, verify the app's actual usage and configure the correct production values for:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Add any server-only secrets only after confirming their use in code. Never put a Supabase service-role or secret key in a `NEXT_PUBLIC_*` variable.

## Release gates before production

1. Review and merge the search foundation PR only after SQL, RLS, and API behavior have been reviewed.
2. Apply and verify the search database migration.
3. Implement a secure, rate-limited crawler and populate the index with permitted public pages; do not expose arbitrary URL fetching.
4. Apply `202612160005_globora_video_storage.sql` in Supabase and verify authenticated users can upload only into their own folder; verify public playback and the 100 MB bucket limit.
5. Verify web, images, videos, news, login, upload, and error handling in a deploy preview.
6. Persist feed post metadata in a real posts table; the current feed still uses in-memory demo posts, so uploaded video links do not survive a page reload as posts.
7. Add a custom domain only after its ownership and DNS are confirmed.

## How to watch progress

- GitHub Actions: open the repository's Actions tab. A green check means the automated build passed; it does not mean the site is live.
- Pull request: review the release PR and its checks before merge.
- Netlify: after an authorized account connects the repository, the Deploys page shows deploy status, build logs, and the preview URL.
- A deployment is considered live only after the production deploy succeeds and the public URL is tested.
