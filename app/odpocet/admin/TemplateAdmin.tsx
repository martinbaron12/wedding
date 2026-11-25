"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";

import ConfirmDialog from "@/app/guests/ConfirmDialog";
import Poster from "@/app/odpocet/components/Poster";
import { BADGE_ICON, BADGES, type Badge, type CatalogEntry } from "@/app/odpocet/lib/catalog";
import { templateById, type Kind, type Template } from "@/app/odpocet/lib/designs";

import { deleteCustomTemplateAction, resetTemplateSettingsAction, saveTemplateSettingsAction } from "./actions";
import TemplateStudio, { sampleData } from "./TemplateStudio";

type Filter = "all" | "countdown" | "std" | "custom" | "hidden";

const FILTERS: [Filter, string][] = [
  ["all", "Všetky"],
  ["countdown", "⏳ Odpočet"],
  ["std", "💌 Save the Date"],
  ["custom", "🎨 Vlastné"],
  ["hidden", "🙈 Skryté"],
];

const BADGE_LABEL: Record<Badge, string> = { "": "Bez odznaku", new: "✨ new", hot: "🔥 hot", photo: "📷 photo" };

/** Šablóna z kódu alebo vlastná z DB. */
const templateOf = (e: CatalogEntry): Template => e.custom ?? templateById(e.id)!;
const kindOf = (e: CatalogEntry) => templateOf(e).kind ?? "countdown";

function matches(e: CatalogEntry, f: Filter): boolean {
  if (f === "hidden") return e.hidden;
  if (f === "custom") return Boolean(e.custom);
  if (f === "std") return kindOf(e) === "save-the-date";
  if (f === "countdown") return kindOf(e) === "countdown";
  return true;
}

export default function TemplateAdmin({ initial, primary }: { initial: CatalogEntry[]; primary: Kind }) {
  const std = primary === "save-the-date";
  const [saved, setSaved] = useState(initial);
  const [list, setList] = useState(initial);
  const [filter, setFilter] = useState<Filter>(std ? "std" : "countdown");
  const [dragId, setDragId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [resetOpen, setResetOpen] = useState(false);
  /** Štúdio: `null` zatvorené, `"new"` nová šablóna, inak úprava vlastnej. */
  const [studio, setStudio] = useState<"new" | Template | null>(null);
  const [deleting, setDeleting] = useState<Template | null>(null);

  const dirty = useMemo(() => JSON.stringify(list) !== JSON.stringify(saved), [list, saved]);
  const shown = list.filter((e) => matches(e, filter));
  const visibleCount = list.filter((e) => !e.hidden).length;

  // Neuložené zmeny sa nemajú stratiť zatvorením karty.
  useEffect(() => {
    if (!dirty) return;
    const warn = (ev: BeforeUnloadEvent) => ev.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (id: string, patch: Partial<CatalogEntry>) => setList((l) => l.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  /** Presunie šablónu `id` pred / za šablónu `target` v celom zozname. */
  const move = (id: string, target: string, after: boolean) =>
    setList((l) => {
      if (id === target) return l;
      const item = l.find((e) => e.id === id)!;
      const rest = l.filter((e) => e.id !== id);
      const at = rest.findIndex((e) => e.id === target) + (after ? 1 : 0);
      return [...rest.slice(0, at), item, ...rest.slice(at)];
    });

  const toEdge = (id: string, end: boolean) =>
    setList((l) => {
      const item = l.find((e) => e.id === id)!;
      const rest = l.filter((e) => e.id !== id);
      return end ? [...rest, item] : [item, ...rest];
    });

  const setAllShown = (hidden: boolean) => {
    const ids = new Set(shown.map((e) => e.id));
    setList((l) => l.map((e) => (ids.has(e.id) ? { ...e, hidden } : e)));
  };

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      try {
        const r = await saveTemplateSettingsAction(list);
        if (r.ok) {
          setSaved(list);
          setMessage({ ok: true, text: "Uložené. Zmeny už vidia návštevníci." });
        } else setMessage({ ok: false, text: r.error });
      } catch {
        setMessage({ ok: false, text: "Uloženie zlyhalo." });
      }
    });

  const reset = () =>
    startTransition(async () => {
      setMessage(null);
      try {
        const r = await resetTemplateSettingsAction();
        setSaved(r.catalog);
        setList(r.catalog);
        setMessage({ ok: true, text: "Obnovené predvolené nastavenia." });
      } catch {
        setMessage({ ok: false, text: "Obnovenie zlyhalo." });
      } finally {
        setResetOpen(false);
      }
    });

  /** Po uložení v štúdiu: nová ide na koniec, upravená sa nahradí (v uloženom aj rozpracovanom zozname). */
  const onStudioSaved = (tpl: Template, isNew: boolean) => {
    const apply = (l: CatalogEntry[]) =>
      isNew ? [...l, { id: tpl.id, hidden: false, badge: "" as Badge, custom: tpl }] : l.map((e) => (e.id === tpl.id ? { ...e, custom: tpl } : e));
    setSaved(apply);
    setList(apply);
    setStudio(null);
    setMessage({ ok: true, text: isNew ? `Šablóna „${tpl.name}“ pridaná na koniec zoznamu.` : `Šablóna „${tpl.name}“ uložená.` });
  };

  const removeCustom = () => {
    if (!deleting) return;
    const id = deleting.id;
    startTransition(async () => {
      try {
        await deleteCustomTemplateAction(id);
        setSaved((l) => l.filter((e) => e.id !== id));
        setList((l) => l.filter((e) => e.id !== id));
        setMessage({ ok: true, text: "Šablóna zmazaná." });
      } catch {
        setMessage({ ok: false, text: "Zmazanie zlyhalo." });
      } finally {
        setDeleting(null);
      }
    });
  };

  return (
    <main className="flex-1 bg-slate-50">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 justify-between">
          <div>
            <Link href="/moje-svadby" className="text-xs text-slate-500 hover:text-slate-800">
              ← Môj účet
            </Link>
            <h1 className="font-serif text-2xl text-slate-900">{std ? "Admin · Save the Date" : "Admin · Odpočet"}</h1>
            <p className="text-sm text-slate-500">
              Viditeľných {visibleCount} z {list.length} · poradie platí pre /odpocet aj /save-the-date (prvý typ stránky ide vždy na začiatok) ·{" "}
              <Link href={std ? "/save-the-date" : "/odpocet"} className="underline hover:text-slate-800">
                otvoriť stránku
              </Link>{" "}
              ·{" "}
              <Link href={std ? "/odpocet/admin" : "/save-the-date/admin"} className="underline hover:text-slate-800">
                {std ? "admin odpočtu" : "admin Save the Date"}
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {message && <span className={`text-sm ${message.ok ? "text-emerald-600" : "text-red-600"}`}>{message.text}</span>}
            <button
              type="button"
              onClick={() => setStudio("new")}
              disabled={pending}
              className="min-h-10 px-4 rounded-full bg-gradient-to-r from-fuchsia-500 to-amber-400 text-white text-sm font-medium shadow hover:opacity-90 disabled:opacity-50"
            >
              ✨ Nová z obrázka
            </button>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              disabled={pending}
              className="min-h-10 px-4 rounded-full text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              Obnoviť predvolené
            </button>
            <button
              type="button"
              onClick={() => setList(saved)}
              disabled={!dirty || pending}
              className="min-h-10 px-4 rounded-full border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Zahodiť zmeny
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!dirty || pending}
              className="min-h-10 px-5 rounded-full bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-40"
            >
              {pending ? "Ukladám…" : dirty ? "Uložiť zmeny" : "Uložené"}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-wrap items-center gap-2 mb-5">
          {FILTERS.map(([f, label]) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`min-h-10 px-4 rounded-full text-sm font-medium transition ${
                filter === f ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {label} <span className="opacity-60 tabular-nums">{list.filter((e) => matches(e, f)).length}</span>
            </button>
          ))}
          <span className="flex-1" />
          <button type="button" onClick={() => setAllShown(false)} className="min-h-10 px-3 rounded-full text-sm text-slate-600 hover:bg-slate-100">
            Zobraziť všetky vo výbere
          </button>
          <button type="button" onClick={() => setAllShown(true)} className="min-h-10 px-3 rounded-full text-sm text-slate-600 hover:bg-slate-100">
            Skryť všetky vo výbere
          </button>
        </div>

        <p className="text-sm text-slate-500 mb-4">Poradie zmeníš potiahnutím karty alebo šípkami.</p>

        <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {shown.map((e, i) => {
            const tpl = templateOf(e);
            const position = list.findIndex((x) => x.id === e.id) + 1;
            return (
              <li
                key={e.id}
                draggable
                onDragStart={(ev) => {
                  setDragId(e.id);
                  ev.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => setDragId(null)}
                onDragOver={(ev) => {
                  if (!dragId || dragId === e.id) return;
                  ev.preventDefault();
                  const box = ev.currentTarget.getBoundingClientRect();
                  move(dragId, e.id, ev.clientX > box.left + box.width / 2);
                }}
                onDrop={(ev) => ev.preventDefault()}
                className={`rounded-2xl bg-white border p-2 shadow-sm transition cursor-grab active:cursor-grabbing ${
                  dragId === e.id ? "opacity-40 border-brand-500" : "border-slate-200"
                }`}
              >
                <div className={`relative ${e.hidden ? "opacity-35 grayscale" : ""}`}>
                  <Poster demo data={sampleData(tpl)} className="rounded-xl pointer-events-none" />
                  <span className="absolute top-2 left-2 rounded-full bg-slate-900/80 text-white px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                    #{position}
                  </span>
                  {e.badge && (
                    <span className="absolute top-2 right-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700 shadow">
                      {BADGE_ICON[e.badge]} {e.badge}
                    </span>
                  )}
                </div>
                <div className="px-1 pt-2">
                  <div className="text-sm font-medium text-slate-800 truncate" title={tpl.name}>
                    {tpl.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {tpl.kind === "save-the-date" ? "💌 Save the Date" : "⏳ Odpočet"} · {e.custom ? "🎨 vlastná" : e.id}
                  </div>
                  {e.custom && (
                    <div className="mt-1.5 flex gap-1.5">
                      <button type="button" onClick={() => setStudio(e.custom!)} className="flex-1 min-h-8 rounded-lg bg-slate-50 hover:bg-slate-100 text-xs text-slate-700">
                        ✏️ Upraviť
                      </button>
                      <button type="button" onClick={() => setDeleting(e.custom!)} className="flex-1 min-h-8 rounded-lg bg-red-50 hover:bg-red-100 text-xs text-red-700">
                        🗑 Zmazať
                      </button>
                    </div>
                  )}
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => update(e.id, { hidden: !e.hidden })}
                      aria-pressed={!e.hidden}
                      className={`flex-1 min-h-9 rounded-lg text-xs font-medium transition ${
                        e.hidden ? "bg-slate-100 text-slate-500 hover:bg-slate-200" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {e.hidden ? "🙈 Skrytá" : "👁 Viditeľná"}
                    </button>
                    <select
                      value={e.badge}
                      onChange={(ev) => update(e.id, { badge: ev.target.value as Badge })}
                      aria-label="Odznak"
                      className="min-h-9 rounded-lg border border-slate-200 bg-white px-1.5 text-xs text-slate-700"
                    >
                      {BADGES.map((b) => (
                        <option key={b} value={b}>
                          {BADGE_LABEL[b]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mt-1.5 grid grid-cols-4 gap-1 text-xs text-slate-600">
                    <MoveButton label="Na začiatok" onClick={() => toEdge(e.id, false)} disabled={position === 1}>
                      ⇤
                    </MoveButton>
                    <MoveButton label="Dopredu" onClick={() => i > 0 && move(e.id, shown[i - 1].id, false)} disabled={i === 0}>
                      ←
                    </MoveButton>
                    <MoveButton label="Dozadu" onClick={() => i < shown.length - 1 && move(e.id, shown[i + 1].id, true)} disabled={i === shown.length - 1}>
                      →
                    </MoveButton>
                    <MoveButton label="Na koniec" onClick={() => toEdge(e.id, true)} disabled={position === list.length}>
                      ⇥
                    </MoveButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        {!shown.length && <p className="text-center text-slate-500 py-16">V tomto výbere nie sú žiadne šablóny.</p>}
      </div>

      {studio && <TemplateStudio editing={studio === "new" ? null : studio} onClose={() => setStudio(null)} onSaved={onStudioSaved} />}

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Zmazať šablónu „${deleting?.name ?? ""}“?`}
        message="Šablóna zmizne z editora aj z tohto zoznamu. Už vytvorené odpočty si dizajn ponechajú. Toto sa nedá vrátiť."
        confirmLabel="Áno, zmazať"
        variant="danger"
        isBusy={pending}
        busyLabel="Mažem…"
        onConfirm={removeCustom}
        onCancel={() => setDeleting(null)}
      />

      <ConfirmDialog
        open={resetOpen}
        title="Obnoviť predvolené nastavenia?"
        message="Poradie a odznaky sa vrátia na predvolené a všetky šablóny budú znova viditeľné (vlastné šablóny ostanú, na konci zoznamu). Uloží sa to hneď a neuložené zmeny sa zahodia."
        confirmLabel="Áno, obnoviť"
        variant="danger"
        isBusy={pending}
        busyLabel="Obnovujem…"
        onConfirm={reset}
        onCancel={() => setResetOpen(false)}
      />
    </main>
  );
}

function MoveButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="min-h-8 rounded-lg bg-slate-50 hover:bg-slate-100 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
