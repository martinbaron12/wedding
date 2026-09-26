CREATE TYPE "public"."song_status" AS ENUM('queued', 'played', 'rejected');--> statement-breakpoint
CREATE TABLE "song_votes" (
	"id" serial PRIMARY KEY NOT NULL,
	"song_id" integer NOT NULL,
	"voter_id" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "songs" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"artist" varchar(255) DEFAULT '' NOT NULL,
	"added_by" varchar(100) DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" "song_status" DEFAULT 'queued' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status_changed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "song_votes" ADD CONSTRAINT "song_votes_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "song_votes_song_voter_uniq" ON "song_votes" USING btree ("song_id","voter_id");