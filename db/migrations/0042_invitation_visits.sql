ALTER TABLE "invitations" ADD COLUMN "delivery" varchar(10) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "address" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "city" varchar(120) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "lat" real;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "lng" real;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "phone" varchar(40) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "visit_date" date;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "visit_time" varchar(5) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "visit_note" text DEFAULT '' NOT NULL;