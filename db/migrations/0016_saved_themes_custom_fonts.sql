CREATE TABLE "custom_fonts" (
	"id" serial PRIMARY KEY NOT NULL,
	"family" varchar(80) NOT NULL,
	"css_url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_fonts_family_unique" UNIQUE("family")
);
--> statement-breakpoint
CREATE TABLE "saved_themes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(60) NOT NULL,
	"palette" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
