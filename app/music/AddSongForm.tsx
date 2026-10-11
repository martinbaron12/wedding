"use client";

import { useState, useTransition } from "react";

/**
 * Kompaktný formulár na pridanie pesničky.
 *
 * Prečo <details>: chceme, aby formulár nezaberal priveľa miesta hore
 * na malých obrazovkách (aby bol rebríček hneď viditeľný), ale zároveň
 * aby bol zjavne k dispozícii. Natívny `<details>` element rieši toggle
 * bez extra JS a je 100% accessible (klávesnica, screen reader).
 */
export default function AddSongForm({
  defaultAddedBy,
  onSubmit,
  disabled,
}: {
  defaultAddedBy: string;
  onSubmit: (data: {
    title: string;
    artist: string;
    addedBy: string;
    note: string;
  }) => Promise<void>;
  disabled: boolean;
}) {
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [addedBy, setAddedBy] = useState(defaultAddedBy);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Synchronizácia defaultAddedBy → interný state (napr. keď sa načíta
  // z localStorage až po prvom renderi). Používame prev-state pattern
  // namiesto useEffect (rovnaký prístup ako v AddGuestModal).
  const [prevDefault, setPrevDefault] = useState(defaultAddedBy);
  if (prevDefault !== defaultAddedBy) {
    setPrevDefault(defaultAddedBy);
    // Nechceme prepísať, ak už user začal písať niečo iné.
    if (!addedBy) setAddedBy(defaultAddedBy);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Napíš aspoň názov pesničky.");
      return;
    }

    startTransition(async () => {
      try {
        await onSubmit({
          title: trimmedTitle,
          artist: artist.trim(),
          addedBy: addedBy.trim(),
          note: note.trim(),
        });
        // Reset len name/artist/note, meno necháme (na ďalšie pridanie).
        setTitle("");
        setArtist("");
        setNote("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Chyba pri pridávaní.");
      }
    });
  }

  return (
    <details className="group rounded-3xl border border-brand-200 bg-white/80 backdrop-blur shadow-sm shadow-brand-500/10 overflow-hidden">
      <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between gap-3 hover:bg-brand-50/50 transition-colors">
        <span className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-lg">
            ➕
          </span>
          <span>
            <span className="block font-serif text-lg text-brand-900 leading-tight">
              Pridať pesničku
            </span>
            <span className="block text-xs text-slate-500">
              Rozklikni a pošli návrh DJ-ovi.
            </span>
          </span>
        </span>
        <span
          className="text-slate-400 group-open:rotate-180 transition-transform"
          aria-hidden="true"
        >
          ▾
        </span>
      </summary>

      <form
        onSubmit={handleSubmit}
        className="px-5 pb-5 pt-2 space-y-3 border-t border-brand-100"
      >
        <label className="block">
          <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
            Názov pesničky <span className="text-red-500">*</span>
          </span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="napr. Mr. Brightside"
            maxLength={255}
            className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
          />
        </label>

        <label className="block">
          <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
            Interpret
          </span>
          <input
            type="text"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="napr. The Killers"
            maxLength={255}
            className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
          />
        </label>

        <label className="block">
          <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
            Tvoje meno (voliteľné)
          </span>
          <input
            type="text"
            value={addedBy}
            onChange={(e) => setAddedBy(e.target.value)}
            placeholder="napr. Jano"
            maxLength={100}
            className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
          />
        </label>

        <label className="block">
          <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
            Poznámka pre DJ-a (voliteľné)
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="napr. „ideálna na prvý tanec našich rodičov"
            maxLength={500}
            rows={2}
            className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300 resize-none"
          />
        </label>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="text-xs min-h-[1rem]">
            {error && <span className="text-red-600">{error}</span>}
          </div>
          <button
            type="submit"
            disabled={isPending || disabled}
            className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isPending ? "Pridávam…" : "Pridať do playlistu"}
          </button>
        </div>
      </form>
    </details>
  );
}
