ALTER TABLE "weddings" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "stripe_session_id" varchar(255);--> statement-breakpoint
-- Svadby spred zavedenia platieb (vrátane pôvodnej Peťka & Maťko) ostávajú verejné.
UPDATE "weddings" SET "paid_at" = "created_at" WHERE "paid_at" IS NULL;
