CREATE TABLE "rsvp_form" (
	"id" integer PRIMARY KEY NOT NULL,
	"content" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "custom_answers" jsonb DEFAULT '{}'::jsonb NOT NULL;