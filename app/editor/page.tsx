import Link from "next/link";
import { eq } from "drizzle-orm";

import LogoutButton from "@/app/components/LogoutButton";
import PageBackdrop from "@/app/components/PageBackdrop";
import { requireAdminPage } from "@/app/lib/auth";
import { getPage } from "@/app/lib/page-server";
import { db } from "@/db";
import { mainPage } from "@/db/schema";

import PageEditor from "./PageEditor";

export const metadata = {
  title: "Hlavná stránka · admin",
};

export const dynamic = "force-dynamic";

export default async function EditorPage() {
  const weddingId = await requireAdminPage();
  const [page, saved] = await Promise.all([
    getPage(weddingId),
    db.select({ weddingId: mainPage.weddingId }).from(mainPage).where(eq(mainPage.weddingId, weddingId)),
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
              href="/editor/potvrdenie"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
            >
              📝 Formulár potvrdenia
            </Link>
            <LogoutButton />
          </div>
          <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Hlavná stránka</h1>
        </header>

        <PageEditor initialPage={page} hasSavedPage={saved.length > 0} />
      </div>
    </main>
  );
}
