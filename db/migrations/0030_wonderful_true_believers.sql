CREATE TABLE "countdowns" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(63) NOT NULL,
	"edit_token_hash" varchar(64) NOT NULL,
	"event_at" timestamp with time zone NOT NULL,
	"data" jsonb NOT NULL,
	"image_url" text,
	"views" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "countdowns_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE INDEX "countdowns_event_at_idx" ON "countdowns" USING btree ("event_at");