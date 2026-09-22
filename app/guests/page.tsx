import { getGuests } from "@/app/actions/guests";

export const metadata = {
  title: "Guests · debug",
};

// Vždy načítaj čerstvé dáta z DB (bez cache)
// – vhodné pre admin/debug view.
export const dynamic = "force-dynamic";

export default async function GuestsPage() {
  const guests = await getGuests();

  return (
    <main className="min-h-screen bg-slate-50 py-16 px-6">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8">
          <p className="uppercase tracking-[0.35em] text-xs text-sky-600 mb-2">
            Debug view
          </p>
          <h1 className="font-serif text-4xl md:text-5xl text-sky-900">
            Guests <span className="text-sky-400">·</span>{" "}
            <span className="text-slate-500 text-2xl align-middle">
              {guests.length} v DB
            </span>
          </h1>
          <p className="text-slate-600 mt-3 text-sm">
            Načítané server-side cez server action{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
              getGuests()
            </code>{" "}
            z <code className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
              app/actions/guests.ts
            </code>
            .
          </p>
        </header>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700 text-left">
              <tr>
                <th className="px-4 py-2">ID</th>
                <th className="px-4 py-2">Meno</th>
                <th className="px-4 py-2">Pozvánka</th>
                <th className="px-4 py-2">Účasť</th>
                <th className="px-4 py-2">Ubytovanie</th>
                <th className="px-4 py-2">Odoslané</th>
              </tr>
            </thead>
            <tbody>
              {guests.map((g) => (
                <tr key={g.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 text-slate-500">{g.id}</td>
                  <td className="px-4 py-2 font-medium text-slate-800">
                    {g.name}
                  </td>
                  <td className="px-4 py-2 text-slate-500">{g.invitationId}</td>
                  <td className="px-4 py-2">
                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs">
                      {g.attendance}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-slate-500">
                    {g.accommodation ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-slate-500">
                    {g.submitted ? "✓" : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
