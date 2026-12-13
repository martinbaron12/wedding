CREATE TABLE "checklist_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"wedding_id" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"category" varchar(20) DEFAULT 'other' NOT NULL,
	"phase" varchar(10) DEFAULT '3m' NOT NULL,
	"due_date" date,
	"assignee" varchar(10) DEFAULT '' NOT NULL,
	"starred" boolean DEFAULT false NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"done_at" timestamp with time zone,
	"subtasks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "wedding_date" date;--> statement-breakpoint
ALTER TABLE "checklist_tasks" ADD CONSTRAINT "checklist_tasks_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checklist_tasks_wedding_idx" ON "checklist_tasks" USING btree ("wedding_id");