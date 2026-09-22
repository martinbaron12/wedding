CREATE TABLE "invitations" (
	"id" serial PRIMARY KEY NOT NULL,
	"invite_code" varchar(32) NOT NULL,
	"primary_name" varchar(255) NOT NULL,
	"members" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitations_invite_code_unique" UNIQUE("invite_code")
);
--> statement-breakpoint
CREATE TABLE "rsvp_responses" (
	"id" serial PRIMARY KEY NOT NULL,
	"invite_code" varchar(32) NOT NULL,
	"member_id" varchar(64) NOT NULL,
	"member_name" varchar(255) NOT NULL,
	"attendance" varchar(16) NOT NULL,
	"intolerances" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"diet_note" text DEFAULT '' NOT NULL,
	"accommodation" varchar(16),
	"song" text DEFAULT '' NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"submitted" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
