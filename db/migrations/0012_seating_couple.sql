CREATE TYPE "public"."couple_role" AS ENUM('bride', 'groom');--> statement-breakpoint
CREATE TABLE "seating_couple" (
	"role" "couple_role" PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"seating_table_id" integer,
	"seating_order_index" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "seating_couple" ADD CONSTRAINT "seating_couple_seating_table_id_seating_tables_id_fk" FOREIGN KEY ("seating_table_id") REFERENCES "public"."seating_tables"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "seating_couple" ("role", "name") VALUES ('bride', 'Nevesta'), ('groom', 'Ženích');
