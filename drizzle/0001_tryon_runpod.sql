ALTER TABLE "looks" ADD COLUMN "hair_ref_key" text;--> statement-breakpoint
ALTER TABLE "looks" ADD COLUMN "hair_ref_job_id" text;--> statement-breakpoint
ALTER TABLE "looks" ADD COLUMN "hair_ref_approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "looks" ADD COLUMN "tryon_description" text;--> statement-breakpoint
ALTER TABLE "looks" ADD COLUMN "tryon_extra" text;--> statement-breakpoint
ALTER TABLE "looks" ADD COLUMN "tryon_touchup" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "tryons" ADD COLUMN "external_job_id" text;