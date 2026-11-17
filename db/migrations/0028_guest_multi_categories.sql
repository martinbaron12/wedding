ALTER TABLE "guests" ADD COLUMN "category_ids" integer[] DEFAULT '{}'::integer[] NOT NULL;--> statement-breakpoint
-- Doterajšia jedna kategória → prvá (a jediná) položka zoznamu.
UPDATE "guests" SET "category_ids" = ARRAY["category_id"] WHERE "category_id" IS NOT NULL;
