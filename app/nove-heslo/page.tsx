import Link from "next/link";

import { resetTokenValid } from "@/app/actions/password-reset";
import AuthShell from "@/app/components/AuthShell";
import { requirePlatformHost } from "@/app/lib/wedding";

import NewPasswordForm from "./NewPasswordForm";

export const metadata = {
  title: "Nové heslo",
};

export const dynamic = "force-dynamic";

/** Odkaz z e-mailu na obnovenie hesla (app/actions/password-reset.ts). */
export default async function NewPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  await requirePlatformHost();
  const { t = "" } = await searchParams;

  if (!(await resetTokenValid(t))) {
    return (
      <AuthShell title="Odkaz neplatí">
        <div className="p-6 space-y-4 text-sm text-slate-600 leading-relaxed">
          <p>Odkaz na obnovenie hesla vypršal alebo už bol použitý.</p>
          <Link
            href="/zabudnute-heslo"
            className="inline-block px-4 py-2.5 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700 transition-colors"
          >
            Poslať nový odkaz
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Nové heslo" intro="Po uložení ťa odhlásime zo všetkých zariadení a prihlásime tu.">
      <NewPasswordForm token={t} />
    </AuthShell>
  );
}
