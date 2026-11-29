# GLOBORA — Premium Global Social Network UI

A responsive Next.js frontend starter for a global social networking product.

## Requirements
- Node.js 20.9+
- npm

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000

## Production build
```bash
npm run build
npm start
```

## Included in this MVP
- Responsive premium desktop/mobile shell
- Global-style navigation and search
- Demo stories and social feed
- Create text posts (client-side state only)
- Like interactions
- Follow/unfollow suggestions
- Profile preview modal
- Placeholder sections for Explore, Reels, Messages, Notifications, Groups and Bookmarks
- Admin and backend integration are not included yet

## Important production notes
This is a frontend prototype, not a production-ready global social network. Posts, likes, follows and profile state are held in browser memory and reset on refresh. Demo profile photos and sample feed images use public image URLs.

Before public launch, implement:
1. Authentication with secure sessions, email verification, password reset and optional MFA.
2. PostgreSQL database, migrations, backups and data retention policies.
3. API authorization and rate limiting on every write endpoint.
4. Object storage + CDN for user media, signed uploads, image/video processing and quotas.
5. Real-time messaging and notifications.
6. Reporting, blocking, moderation queues, appeals and abuse prevention.
7. Privacy controls, consent, account deletion/export, regional legal compliance and age-appropriate protections.
8. Observability, security testing, incident response and disaster recovery.

Suggested architecture:
- Next.js frontend
- Node.js API (or Next.js route handlers for initial MVP)
- PostgreSQL + Prisma
- Redis for queues/rate limits/presence
- S3-compatible object storage + CDN
- WebSocket service for chat
- Managed email provider for verification and notifications

Do not use demo content or this prototype as a public production service without completing the security and backend work.
