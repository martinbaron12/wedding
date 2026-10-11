CREATE TABLE "seating_room" (
	"id" integer PRIMARY KEY NOT NULL,
	"points" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "seating_tables" ADD COLUMN "map_x" real;--> statement-breakpoint
ALTER TABLE "seating_tables" ADD COLUMN "map_y" real;--> statement-breakpoint
ALTER TABLE "seating_tables" ADD COLUMN "map_rotation" real DEFAULT 0 NOT NULL;--> statement-breakpoint
INSERT INTO "seating_room" ("id", "points") VALUES (1, '[[0,0],[2000,0],[2000,1200],[0,1200]]');
