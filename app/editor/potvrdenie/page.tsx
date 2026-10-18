import Link from "next/link";
import { eq } from "drizzle-orm";

import LogoutButton from "@/app/components/LogoutButton";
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
    <main className="relative isolate min-h-screen py-10 px-4 sm:px-6">
      <PageBackdrop />
      <div className="max-w-[1600px] mx-auto">
        <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/guests"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>Admin panel</span>
            </Link>
            <Link
              href="/editor"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
            >
              ✏️ Hlavná stránka
            </Link>
            <LogoutButton />
          </div>
          <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Formulár potvrdenia</h1>
        </header>

        <FormEditor initialForm={form} hasSavedForm={saved.length > 0} />
      </div>
    </main>
  );
}
