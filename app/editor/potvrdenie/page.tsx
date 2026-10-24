import { eq } from "drizzle-orm";

import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";
import { requireAdminPage } from "@/app/lib/auth";
import { getRsvpForm } from "@/app/lib/rsvp-form-server";
import { db } from "@/db";
import { rsvpForm } from "@/db/schema";

import FormEditor from "./FormEditor";

export const metadata = {
  title: "Formulár potvrdenia · admin",
};

export const dynamic = "force-dynamic";

export default async function FormEditorPage() {
  const weddingId = await requireAdminPage();
  const [form, saved] = await Promise.all([
    getRsvpForm(weddingId),
    db.select({ weddingId: rsvpForm.weddingId }).from(rsvpForm).where(eq(rsvpForm.weddingId, weddingId)),
  ]);

  return (
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-10 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-[1600px] mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Formulár potvrdenia</h1>
          </header>

          <FormEditor initialForm={form} hasSavedForm={saved.length > 0} />
        </div>
      </main>
    </>
  );
}
