import { and, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import { guests, users, weddingMembers, type Wedding } from "@/db/schema";

import { esc, sendEmail } from "./email";
import { weddingOrigin } from "./wedding";

/**
 * E-mail organizátorom svadby (owner/admin so zapnutým `notify_rsvp`),
 * keď hosť odošle potvrdenie účasti. Volá sa v `after()` zo submitRsvp.
 */
export async function notifyRsvp(
  wedding: Pick<Wedding, "id" | "slug" | "name">,
  invitationName: string,
  responses: { id: number; attendance: "yes" | "no"; message: string }[],
  isEdit: boolean,
): Promise<void> {
  const recipients = await db
    .select({ email: users.email })
    .from(weddingMembers)
    .innerJoin(users, eq(users.id, weddingMembers.userId))
    .where(
      and(
        eq(weddingMembers.weddingId, wedding.id),
        inArray(weddingMembers.role, ["owner", "admin"]),
        eq(weddingMembers.notifyRsvp, true),
      ),
    );
  if (recipients.length === 0) return;

  const names = new Map(
    (
      await db
        .select({ id: guests.id, name: guests.name })
        .from(guests)
        .where(
          and(
            eq(guests.weddingId, wedding.id),
            inArray(
              guests.id,
              responses.map((r) => r.id),
            ),
          ),
        )
    ).map((g) => [g.id, g.name]),
  );

  const lines = responses.map((r) => {
    const name = esc(names.get(r.id) ?? "Hosť");
    const status = r.attendance === "yes" ? "✅ príde" : "❌ nepríde";
    const message = r.message ? `<br><em>„${esc(r.message)}“</em>` : "";
    return `<strong>${name}</strong> — ${status}${message}`;
  });
  const coming = responses.filter((r) => r.attendance === "yes").length;

  await sendEmail({
    to: recipients.map((r) => r.email),
    subject: `${isEdit ? "Zmena odpovede" : "Nové potvrdenie"}: ${invitationName || "pozvánka"} (${coming}/${responses.length} príde)`,
    paragraphs: [
      `${isEdit ? "Hostia upravili odpoveď" : "Hostia potvrdili účasť"} na svadbu <strong>${esc(wedding.name)}</strong>${
        invitationName ? ` (pozvánka <strong>${esc(invitationName)}</strong>)` : ""
      }:`,
      lines.join("<br><br>"),
      '<span style="font-size:12px;color:#64748b">Upozornenia si vypneš v administrácii svadby v časti Nastavenia.</span>',
    ],
    button: { label: "Zoznam hostí", url: `${await weddingOrigin(wedding.slug)}/guests` },
  });
}
