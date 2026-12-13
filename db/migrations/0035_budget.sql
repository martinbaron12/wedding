CREATE TABLE "budget_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"wedding_id" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"category" varchar(20) DEFAULT 'other' NOT NULL,
	"planned" integer DEFAULT 0 NOT NULL,
	"actual" integer,
	"paid" integer DEFAULT 0 NOT NULL,
	"vendor" varchar(120) DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"due_date" date,
	"task_id" integer,
	"order_index" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "budget_total" integer;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_task_id_checklist_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."checklist_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budget_items_wedding_idx" ON "budget_items" USING btree ("wedding_id");--> statement-breakpoint
CREATE INDEX "budget_items_task_idx" ON "budget_items" USING btree ("task_id");