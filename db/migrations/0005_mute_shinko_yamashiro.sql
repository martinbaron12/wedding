ALTER TABLE "guests" ALTER COLUMN "category" SET DATA TYPE text;--> statement-breakpoint
UPDATE "guests" SET "category" = NULL WHERE "category" NOT IN ('bride_family', 'groom_family', 'bridesmaids', 'groomsmen', 'friends');--> statement-breakpoint
DROP TYPE "public"."guest_category";--> statement-breakpoint
CREATE TYPE "public"."guest_category" AS ENUM('bride_family', 'groom_family', 'bridesmaids', 'groomsmen', 'friends');--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "category" SET DATA TYPE "public"."guest_category" USING "category"::"public"."guest_category";