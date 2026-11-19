import Link from "next/link";

import PageBackdrop from "./components/PageBackdrop";

export default function NotFound() {
  return (
    <main className="relative isolate flex-1 min-h-screen flex items-center justify-center p-6">
      <PageBackdrop />
      <div className="max-w-md text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-brand-700">Chyba 404</p>
        <h1 className="font-serif text-4xl md:text-5xl text-brand-900 mt-4">
          Túto stránku sme nenašli
        </h1>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Adresa je možno preklep, alebo stránka už neexistuje. Ak hľadáte svadbu, skontrolujte
          odkaz, ktorý ste dostali od snúbencov.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-600 text-white font-medium shadow-lg shadow-brand-500/20 hover:bg-brand-700 transition-colors"
        >
          Na úvodnú stránku
        </Link>
      </div>
    </main>
  );
}
