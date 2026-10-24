import AdminNav from "@/app/components/AdminNav";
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
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-8 pb-16 px-6">
        <PageBackdrop />
        <div className="max-w-5xl mx-auto">
          <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <h1 className="font-serif text-4xl md:text-5xl text-brand-900">Dizajn stránky</h1>
          </header>

          <DesignEditor
            initialTheme={theme}
            initialSavedThemes={savedThemes}
            initialCustomFonts={customFonts}
          />
        </div>
      </main>
    </>
  );
}
