ALTER TABLE "invitations" ADD COLUMN "invitation_sent" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Data migration: pozvánku označíme ako doručenú, ak ktorýkoľvek z jej
-- hostí mal doteraz guests.invitation_sent = true. Robíme to PRED dropom
-- stĺpca, aby sa neztratili doterajšie stavy z /guests admin editora.
UPDATE "invitations" SET "invitation_sent" = TRUE
WHERE "invite_code" IN (
  SELECT DISTINCT "invitation_id" FROM "guests" WHERE "invitation_sent" = TRUE
);--> statement-breakpoint
ALTER TABLE "guests" DROP COLUMN "invitation_sent";