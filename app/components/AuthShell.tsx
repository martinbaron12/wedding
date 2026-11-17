import Link from "next/link";

import PageBackdrop from "./PageBackdrop";

/** Rám stránok účtu (zabudnuté heslo, nové heslo): karta s nadpisom a odkazom späť. */
export default function AuthShell({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="relative isolate min-h-screen flex items-center justify-center p-6">
      <PageBackdrop />
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-brand-700 transition-colors"
          >
            ← Späť na prihlásenie
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-brand-100 overflow-hidden">
          <div className="px-6 pt-6 pb-4 text-center border-b border-slate-100">
            <h1 className="font-serif text-3xl text-brand-900">{title}</h1>
            {intro && <p className="text-xs text-slate-500 mt-2 leading-relaxed">{intro}</p>}
          </div>
          {children}
        </div>

        {footer && <div className="mt-4 text-center text-sm text-slate-500">{footer}</div>}
      </div>
    </main>
  );
}
