import Link from "next/link";

import { getInvitationsWithGuests } from "@/app/actions/invitations";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";
import { requireAdminPage } from "@/app/lib/auth";

import VisitsClient from "./VisitsClient";

export const metadata = {
  title: "Trasa návštev · admin",
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ p?: string }> };

/** Plán osobného roznášania pozvánok — harmonogram po dňoch a mapa trás. */
export default async function VisitsPage({ searchParams }: Props) {
  await requireAdminPage();
  const [{ invitations }, { p }] = await Promise.all([getInvitationsWithGuests(), searchParams]);

  return (
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen pt-6 pb-16 px-4 sm:px-6">
        <PageBackdrop />
        <div className="max-w-7xl mx-auto">
          <Link href="/invitations" className="inline-flex items-center gap-1 mb-3 text-sm text-brand-700 hover:underline">
            ← Pozvánky
          </Link>
          <VisitsClient initialInvitations={invitations} initialSelected={Number(p) || null} />
        </div>
      </main>
    </>
  );
}
