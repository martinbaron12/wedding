import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentRole } from "@/app/lib/auth";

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
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-sky-50 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-sky-700 transition-colors"
          >
            ← Späť na hlavnú
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="px-6 pt-6 pb-4 text-center border-b border-slate-100">
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Interná časť
            </p>
            <h1 className="font-serif text-3xl text-sky-900 mt-1">
              Prihlásenie
            </h1>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Zadaj heslo. Admin má prístup všade, DJ len k ovládaniu
              playlistu.
            </p>
          </div>

          <LoginForm nextPath={next} />
        </div>

        <p className="mt-4 text-center text-xs text-slate-400">
          Heslá dostaneš od organizátorov svadby.
        </p>
      </div>
    </main>
  );
}
