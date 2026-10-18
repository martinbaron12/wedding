import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentRole } from "@/app/lib/auth";
import PageBackdrop from "@/app/components/PageBackdrop";

import LoginForm from "./LoginForm";

export const metadata = {
  title: "Prihlásenie · admin",
};

/**
 * Univerzálna login stránka pre admin aj DJ.
 *
 * Ak už je návštevník prihlásený, hneď ho presmerujeme na default
 * stránku pre jeho rolu (nedáva zmysel vidieť login form, keď je už
 * autentikovaný).
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const role = await getCurrentRole();
  const { next } = await searchParams;

  if (role === "admin") {
    redirect(next && next.startsWith("/") ? next : "/guests");
  }
  if (role === "dj") {
    // DJ sa nedostane na admin stránky, len na music
    redirect("/music");
  }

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
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Interná časť
            </p>
            <h1 className="font-serif text-3xl text-brand-900 mt-1">
              Prihlásenie
            </h1>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Prihlás sa e-mailom a heslom organizátora. DJ sa
              prihlasuje priamo na stránke playlistu.
            </p>
          </div>

          <LoginForm nextPath={next} />
        </div>

        <p className="mt-4 text-center text-xs text-slate-400">
          Prístup ti pridá organizátor svadby.
        </p>
      </div>
    </main>
  );
}
