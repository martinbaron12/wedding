import Link from "next/link";

import LogoutButton from "@/app/components/LogoutButton";
import PageBackdrop from "@/app/components/PageBackdrop";
import { requireAdminPage } from "@/app/lib/auth";
import { getCustomFonts, getSavedThemes, getTheme } from "@/app/lib/theme-server";

import DesignEditor from "./DesignEditor";

export const metadata = {
  title: "Dizajn · admin",
};

export const dynamic = "force-dynamic";

export default async function DesignPage() {
  const weddingId = await requireAdminPage();
  const [theme, savedThemes, customFonts] = await Promise.all([
    getTheme(weddingId),
    getSavedThemes(weddingId),
    getCustomFonts(weddingId),
  ]);

  return (
    <main className="relative isolate min-h-screen py-16 px-6">
      <PageBackdrop />
      <div className="max-w-5xl mx-auto">
        <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/guests"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>Admin panel</span>
            </Link>
            <LogoutButton />
          </div>

          <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Dizajn stránky</h1>
        </header>

        <DesignEditor
          initialTheme={theme}
          initialSavedThemes={savedThemes}
          initialCustomFonts={customFonts}
        />
      </div>
    </main>
  );
}
