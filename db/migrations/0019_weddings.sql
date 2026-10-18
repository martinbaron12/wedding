CREATE TABLE "weddings" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(63) NOT NULL,
	"name" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weddings_slug_unique" UNIQUE("slug")
);--> statement-breakpoint
-- Pôvodná svadba — všetky existujúce dáta dostanú wedding_id = 1 (DEFAULT).
INSERT INTO "weddings" ("id", "slug", "name") VALUES (1, 'peta-mato', 'Peťka & Maťko');--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('weddings', 'id'), 1);--> statement-breakpoint
ALTER TABLE "custom_fonts" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "main_page" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "rsvp_form" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "saved_themes" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "seating_couple" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "seating_room" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "seating_tables" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "site_theme" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "song_votes" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "songs" ADD COLUMN "wedding_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "custom_fonts" ADD CONSTRAINT "custom_fonts_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guests" ADD CONSTRAINT "guests_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "main_page" ADD CONSTRAINT "main_page_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rsvp_form" ADD CONSTRAINT "rsvp_form_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_themes" ADD CONSTRAINT "saved_themes_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seating_couple" ADD CONSTRAINT "seating_couple_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seating_room" ADD CONSTRAINT "seating_room_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seating_tables" ADD CONSTRAINT "seating_tables_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_theme" ADD CONSTRAINT "site_theme_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_votes" ADD CONSTRAINT "song_votes_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "songs" ADD CONSTRAINT "songs_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_fonts" DROP CONSTRAINT "custom_fonts_family_unique";--> statement-breakpoint
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_invite_code_unique";--> statement-breakpoint
ALTER TABLE "seating_couple" DROP CONSTRAINT "seating_couple_pkey";--> statement-breakpoint
ALTER TABLE "seating_couple" ADD CONSTRAINT "seating_couple_wedding_id_role_pk" PRIMARY KEY("wedding_id","role");--> statement-breakpoint
CREATE UNIQUE INDEX "custom_fonts_wedding_family_uniq" ON "custom_fonts" USING btree ("wedding_id","family");--> statement-breakpoint
CREATE UNIQUE INDEX "invitations_wedding_code_uniq" ON "invitations" USING btree ("wedding_id","invite_code");
