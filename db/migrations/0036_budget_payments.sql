ALTER TABLE "budget_items" ADD COLUMN "payments" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "budget_items" ADD COLUMN "deposit" integer;--> statement-breakpoint
-- Doterajšia suma „zaplatené“ sa prenesie ako jedna platba.
UPDATE "budget_items"
SET "payments" = jsonb_build_array(jsonb_build_object(
	'id', gen_random_uuid()::text,
	'amount', "paid",
	'kind', 'payment',
	'date', to_char("created_at", 'YYYY-MM-DD')
))
WHERE "paid" > 0 AND "payments" = '[]'::jsonb;
