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

Smoke test for photo deletion, account deletion and photo metadata (local database and storage only):

    npx tsx --conditions=react-server --env-file=.env scripts/smoke-deletion.mts

Smoke test for the public "tried on" count on looks (local database only):

    npx tsx --conditions=react-server --env-file=.env scripts/smoke-tried-on.mts

## Deploying (confirmed hosting: Vercel, Neon, Cloudflare R2)

1. **Neon**: create a project and copy its pooled connection string into `DATABASE_URL`. Run `npm run db:migrate` against it.
2. **Cloudflare R2**: create a private bucket and an API token with read/write on it. Set `STORAGE_DRIVER=s3`, `S3_BUCKET`, `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
3. **Clerk**: create an application and set the two Clerk keys.
4. **Vercel**: import the GitHub repo and add the variables from `.env.example`, including `APP_URL`, `CRON_SECRET` and `ADMIN_EMAILS`.
   To use the confirmed try-on model (decision 12): set up R2 (`STORAGE_DRIVER=s3`), run migration 0001, then set `TRYON_PROVIDER=runpod`, `RUNPOD_ENDPOINT_ID`, `RUNPOD_API_KEY` (endpoint-restricted) and `TRYON_CALLBACK_SECRET`. RunPod calls `/api/tryon/callback` when a job finishes; the try-on page checks the job itself if that call is missed. Each look then needs setting up at `/admin/looks` (hair-only reference + description, approved by a person) before clients can try it on. Worker code: `workers/tryon`.
   New stylists' pages stay hidden until an admin approves them at `/admin`. This needs migration 0002, which must run before the code that uses it is deployed. Everyone in `ADMIN_EMAILS` is emailed when a stylist creates a profile (needs `RESEND_API_KEY` and `EMAIL_FROM`).
   Migration 0003 adds the column that saves the consent wording each client agreed to. Run it before the code that uses it is deployed, or selfie uploads and the look page fail.
   Migration 0004 adds the table for landing page email signups. Run it before the code that uses it is deployed, or signups and account deletion fail. The signup page is `/join` and signups are listed at `/admin/waitlist`. Share `/join?from=instagram` (or any short name) to record where a signup came from.
   Try-ons start processing right after each request. As a fallback, call `GET /api/jobs/run` with `Authorization: Bearer $CRON_SECRET` on a schedule (Vercel Cron sends this header automatically; Hobby plans only allow daily crons).

## Build sequence

1. Foundation: auth, roles, schema, storage, engine adapter, job queue, funnel events. ← this branch
2. Producer side: onboarding, services, availability, portfolio, share link and QR.
3. Try-on and LOOQ BOOK.
4. Discovery and booking requests.
5. Outcome capture, analytics and admin.
6. Pilot readiness.
