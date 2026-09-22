CREATE TABLE "guests" (
	"id" serial PRIMARY KEY NOT NULL,
	"invitation_id" varchar(32) NOT NULL,
	"name" varchar(255) NOT NULL,
	"attendance" varchar(16) DEFAULT 'pending' NOT NULL,
	"accommodation" varchar(16),
	"intolerances" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"diet_note" text DEFAULT '' NOT NULL,
	"song" text DEFAULT '' NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"submitted" boolean DEFAULT true NOT NULL,
	"submitted_at" varchar(32) DEFAULT '' NOT NULL,
	"edited_at" varchar(32) DEFAULT '' NOT NULL
);
--> statement-breakpoint
DROP TABLE "rsvp_responses" CASCADE;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "name" varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN "primary_name";--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN "members";--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN "created_at";