import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";
import { getCurrentUser, requireAdminPage } from "@/app/lib/auth";
import { requireWedding } from "@/app/lib/wedding";

import SettingsForms from "./SettingsForms";

export const metadata = {
  title: "Nastavenia · admin",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdminPage();
  const [wedding, user] = await Promise.all([requireWedding(), getCurrentUser()]);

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
            djEnabled={Boolean(wedding.djPasswordHash)}
          />
        </div>
      </main>
    </>
  );
}
