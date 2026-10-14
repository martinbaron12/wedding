CREATE TABLE "site_theme" (
	"id" integer PRIMARY KEY NOT NULL,
	"palette" jsonb NOT NULL,
	"font" varchar(32) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
