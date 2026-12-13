ALTER TABLE "checklist_tasks" ADD COLUMN "priority" varchar(10) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_tasks" ADD COLUMN "link" text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Hviezdička → vysoká urgencia.
UPDATE "checklist_tasks" SET "priority" = 'high' WHERE "starred" = true;--> statement-breakpoint
-- Checklist už nemá fázy: termín odvodený z fázy sa zapíše ako skutočný dátum
-- (vlastné fázy svadby majú prednosť pred predvolenými).
UPDATE "checklist_tasks" AS t
SET "due_date" = w."wedding_date" - COALESCE(
  (SELECT (p->>'daysBefore')::int FROM jsonb_array_elements(w."checklist_phases") AS p WHERE p->>'key' = t."phase" LIMIT 1),
  CASE t."phase"
    WHEN '12m' THEN 365 WHEN '9m' THEN 270 WHEN '6m' THEN 180 WHEN '3m' THEN 90 WHEN '1m' THEN 30
    WHEN '2w' THEN 7 WHEN 'week' THEN 1 WHEN 'day' THEN 0 WHEN 'after' THEN -30
  END
)
FROM "weddings" AS w
WHERE w."id" = t."wedding_id" AND t."due_date" IS NULL AND w."wedding_date" IS NOT NULL;
