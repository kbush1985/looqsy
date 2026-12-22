ALTER TABLE "producers" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
-- Stylists who were already public stay public. Only new ones wait for approval.
UPDATE "producers" SET "approved_at" = now() WHERE "verification" <> 'rejected';
