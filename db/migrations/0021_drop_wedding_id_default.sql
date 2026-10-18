ALTER TABLE "custom_fonts" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "invitations" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "main_page" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "rsvp_form" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "saved_themes" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seating_couple" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seating_room" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seating_tables" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "site_theme" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "song_votes" ALTER COLUMN "wedding_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "songs" ALTER COLUMN "wedding_id" DROP DEFAULT;