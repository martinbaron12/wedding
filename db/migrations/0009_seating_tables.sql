CREATE TABLE "seating_tables" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"capacity" integer DEFAULT 8 NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "seating_table_id" integer;--> statement-breakpoint
ALTER TABLE "guests" ADD CONSTRAINT "guests_seating_table_id_seating_tables_id_fk" FOREIGN KEY ("seating_table_id") REFERENCES "public"."seating_tables"("id") ON DELETE set null ON UPDATE no action;