-- Idempotentná migrácia: bezpečná aj keď časť už prebehla
-- (Neon HTTP driver nepodporuje transakcie, takže predchádzajúci pokus
--  aplikoval enums, ale nedotiahol timestamp konverziu.)

-- ── 1) Vytvor enum typy len ak ešte neexistujú ────────────────────────────
DO $$ BEGIN
    CREATE TYPE "public"."accommodation_status" AS ENUM('yes', 'no', 'unsure');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint

DO $$ BEGIN
    CREATE TYPE "public"."attendance_status" AS ENUM('pending', 'yes', 'no', 'unsure');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint

-- ── 2) attendance: varchar → enum (idempotentne cez ::text::enum) ────────
ALTER TABLE "guests" ALTER COLUMN "attendance" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "attendance" SET DATA TYPE "public"."attendance_status" USING "attendance"::text::"public"."attendance_status";--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "attendance" SET DEFAULT 'pending'::"public"."attendance_status";--> statement-breakpoint

-- ── 3) accommodation: varchar → enum ─────────────────────────────────────
ALTER TABLE "guests" ALTER COLUMN "accommodation" SET DATA TYPE "public"."accommodation_status" USING "accommodation"::text::"public"."accommodation_status";--> statement-breakpoint

-- ── 4) submitted default false ────────────────────────────────────────────
ALTER TABLE "guests" ALTER COLUMN "submitted" SET DEFAULT false;--> statement-breakpoint

-- ── 5) submitted_at: varchar → timestamptz (prázdny string → NULL) ───────
ALTER TABLE "guests" ALTER COLUMN "submitted_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "submitted_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "submitted_at" SET DATA TYPE timestamp with time zone USING NULLIF("submitted_at"::text, '')::timestamptz;--> statement-breakpoint

-- ── 6) edited_at: varchar → timestamptz (prázdny string → NULL) ──────────
ALTER TABLE "guests" ALTER COLUMN "edited_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "edited_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "edited_at" SET DATA TYPE timestamp with time zone USING NULLIF("edited_at"::text, '')::timestamptz;
