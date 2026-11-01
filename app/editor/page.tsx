import { eq } from "drizzle-orm";

import AdminNav from "@/app/components/AdminNav";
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
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-10 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-[1600px] mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Hlavná stránka</h1>
          </header>

          <PageEditor initialPage={page} hasSavedPage={saved.length > 0} weddingId={weddingId} />
        </div>
      </main>
    </>
  );
}
