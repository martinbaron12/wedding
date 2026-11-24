CREATE TABLE "countdown_template_settings" (
	"template_id" varchar(64) PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"badge" varchar(16) DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
