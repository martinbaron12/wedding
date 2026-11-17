import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";
import { getCurrentUser, requireAdminPage } from "@/app/lib/auth";
import { and, eq } from "drizzle-orm";

import { isPaid } from "@/app/lib/billing";
import { requireWedding, rootWeddingSlug } from "@/app/lib/wedding";
import { db } from "@/db";
import { weddingMembers } from "@/db/schema";

import SettingsForms from "./SettingsForms";

export const metadata = {
  title: "Nastavenia · admin",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdminPage();
  const [wedding, user] = await Promise.all([requireWedding(), getCurrentUser()]);
  const [member] = user
    ? await db
        .select({ role: weddingMembers.role, notifyRsvp: weddingMembers.notifyRsvp })
        .from(weddingMembers)
        .where(and(eq(weddingMembers.weddingId, wedding.id), eq(weddingMembers.userId, user.id)))
    : [];

  return (
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-16 px-6">
        <PageBackdrop />
        <div className="max-w-2xl mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Nastavenia</h1>
          </header>

          <SettingsForms
            email={user?.email ?? null}
            notifyRsvp={member ? member.notifyRsvp : null}
            djEnabled={Boolean(wedding.djPasswordHash)}
            hidden={wedding.hidden}
            paid={isPaid(wedding)}
            slug={wedding.slug}
            canDelete={member?.role === "owner" && wedding.slug !== rootWeddingSlug()}
          />
        </div>
      </main>
    </>
  );
}
