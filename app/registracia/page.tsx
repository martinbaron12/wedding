import Link from "next/link";
import { redirect } from "next/navigation";

import PageBackdrop from "@/app/components/PageBackdrop";
import { getCurrentUser } from "@/app/lib/auth";
import { requirePlatformHost } from "@/app/lib/wedding";

import RegisterForm from "./RegisterForm";

export const metadata = {
  title: "Registrácia",
};

/** Založenie účtu na hlavnej doméne — potom si používateľ vytvorí svadbu. */
export default async function RegisterPage() {
  await requirePlatformHost();
  if (await getCurrentUser()) redirect("/moje-svadby");

  return (
    <main className="relative isolate min-h-screen flex items-center justify-center p-6">
      <PageBackdrop />
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-brand-700 transition-colors"
          >
            ← Späť na hlavnú
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-brand-100 overflow-hidden">
          <div className="px-6 pt-6 pb-4 text-center border-b border-slate-100">
            <h1 className="font-serif text-3xl text-brand-900">Registrácia</h1>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Založ si účet a vytvor svadobnú stránku pre svojich hostí.
            </p>
          </div>

          <RegisterForm />
        </div>

        <p className="mt-4 text-center text-sm text-slate-500">
          Už máš účet?{" "}
          <Link href="/login" className="text-brand-700 font-medium hover:underline">
            Prihlás sa
          </Link>
        </p>
      </div>
    </main>
  );
}
