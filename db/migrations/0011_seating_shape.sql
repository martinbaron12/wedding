CREATE TYPE "public"."seating_table_shape" AS ENUM('circle', 'rectangle');--> statement-breakpoint
ALTER TABLE "seating_tables" ADD COLUMN "shape" "public"."seating_table_shape" DEFAULT 'circle' NOT NULL;--> statement-breakpoint
ALTER TABLE "seating_tables" ADD COLUMN "seats_long" integer;--> statement-breakpoint
ALTER TABLE "seating_tables" ADD COLUMN "seats_short" integer;
