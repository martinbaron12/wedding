CREATE TABLE "guest_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"wedding_id" integer NOT NULL,
	"label" varchar(60) NOT NULL,
	"color" varchar(20) NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "category_id" integer;--> statement-breakpoint
ALTER TABLE "guest_categories" ADD CONSTRAINT "guest_categories_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guest_categories_wedding_idx" ON "guest_categories" USING btree ("wedding_id");--> statement-breakpoint
ALTER TABLE "guests" ADD CONSTRAINT "guests_category_id_guest_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."guest_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Každej existujúcej svadbe doterajších 5 pevných kategórií (rovnaké farby ako predtým).
INSERT INTO "guest_categories" ("wedding_id", "label", "color", "order_index")
SELECT w."id", v."label", v."color", v."ord"
FROM "weddings" w
CROSS JOIN (VALUES
	('Rodina nevesty', 'rose', 0),
	('Rodina ženícha', 'sky', 1),
	('Družičky', 'orange', 2),
	('Družbovia', 'emerald', 3),
	('Kamaráti', 'purple', 4)
) AS v("label", "color", "ord");--> statement-breakpoint
-- Hostia dostanú zodpovedajúcu novú kategóriu podľa starého enumu.
UPDATE "guests" g
SET "category_id" = gc."id"
FROM "guest_categories" gc
WHERE g."category" IS NOT NULL
	AND gc."wedding_id" = g."wedding_id"
	AND gc."order_index" = CASE g."category"
		WHEN 'bride_family' THEN 0
		WHEN 'groom_family' THEN 1
		WHEN 'bridesmaids' THEN 2
		WHEN 'groomsmen' THEN 3
		WHEN 'friends' THEN 4
	END;
