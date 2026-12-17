# LOOQSY

See the look. Find the artist. Book it.

This is the Atlanta pilot MVP. Its scope and decisions are recorded in the LOOQSY Platform Manuscript, Chapter 33 (v0.7). The loop it proves: a client tries a stylist's portfolio look on their own selfie, saves it to LOOQ BOOK, and requests a booking with that look attached; the stylist confirms; the real result is captured.

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind CSS 4). Note: Next 16 renames middleware to `src/proxy.ts`.
- Clerk for sign-in. Roles (client, producer, admin) live in our `users` table.
- PostgreSQL with Drizzle ORM (`src/db/schema.ts`, migrations in `drizzle/`).
- Private image storage (`src/lib/storage`): `local` driver for development, `s3` for S3 / Cloudflare R2.
- LOOQ Engine adapter (`src/lib/engine`): `mock` provider for development, `replicate` for a hosted model. The baseline model is still open.
- Try-on jobs queue in the `tryons` table (`src/lib/jobs.ts`), drained after each request and by `POST /api/jobs/run` (cron, `CRON_SECRET`).

## Local setup

    cp .env.example .env          # fill in the Clerk keys
    npm install
    npm run db:migrate            # needs DATABASE_URL pointing at a Postgres database
    npm run dev

Smoke test for the try-on queue (uses the mock provider):

    npx tsx --conditions=react-server --env-file=.env scripts/smoke-queue.mts

## Build sequence

1. Foundation: auth, roles, schema, storage, engine adapter, job queue, funnel events. ← this branch
2. Producer side: onboarding, services, availability, portfolio, share link and QR.
3. Try-on and LOOQ BOOK.
4. Discovery and booking requests.
5. Outcome capture, analytics and admin.
6. Pilot readiness.
