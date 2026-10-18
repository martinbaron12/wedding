ALTER TABLE "main_page" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "rsvp_form" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "seating_room" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "site_theme" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "main_page" ADD PRIMARY KEY ("wedding_id");--> statement-breakpoint
ALTER TABLE "rsvp_form" ADD PRIMARY KEY ("wedding_id");--> statement-breakpoint
ALTER TABLE "seating_room" ADD PRIMARY KEY ("wedding_id");--> statement-breakpoint
ALTER TABLE "site_theme" ADD PRIMARY KEY ("wedding_id");
