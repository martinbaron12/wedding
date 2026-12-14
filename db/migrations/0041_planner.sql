CREATE TABLE "planners" (
	"id" serial PRIMARY KEY NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"wedding_date" date,
	"budget_total" integer,
	"categories" jsonb,
	"moved_to_wedding_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "planners_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "budget_items" ALTER COLUMN "wedding_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_tasks" ALTER COLUMN "wedding_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "budget_items" ADD COLUMN "planner_id" integer;--> statement-breakpoint
ALTER TABLE "checklist_tasks" ADD COLUMN "planner_id" integer;--> statement-breakpoint
ALTER TABLE "planners" ADD CONSTRAINT "planners_moved_to_wedding_id_weddings_id_fk" FOREIGN KEY ("moved_to_wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_planner_id_planners_id_fk" FOREIGN KEY ("planner_id") REFERENCES "public"."planners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_tasks" ADD CONSTRAINT "checklist_tasks_planner_id_planners_id_fk" FOREIGN KEY ("planner_id") REFERENCES "public"."planners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budget_items_planner_idx" ON "budget_items" USING btree ("planner_id");--> statement-breakpoint
CREATE INDEX "checklist_tasks_planner_idx" ON "checklist_tasks" USING btree ("planner_id");--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_owner_check" CHECK (num_nonnulls("budget_items"."wedding_id", "budget_items"."planner_id") = 1);--> statement-breakpoint
ALTER TABLE "checklist_tasks" ADD CONSTRAINT "checklist_tasks_owner_check" CHECK (num_nonnulls("checklist_tasks"."wedding_id", "checklist_tasks"."planner_id") = 1);