CREATE TABLE "countdown_custom_templates" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"name" varchar(80) NOT NULL,
	"kind" varchar(16) DEFAULT 'countdown' NOT NULL,
	"style" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
