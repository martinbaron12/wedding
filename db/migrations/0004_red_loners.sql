CREATE TYPE "public"."guest_category" AS ENUM('bride_family', 'groom_family', 'friends', 'colleagues', 'kids', 'other');--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "category" "guest_category";--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "order_index" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "guests" SET "order_index" = "id";