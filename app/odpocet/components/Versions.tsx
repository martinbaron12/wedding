"use client";

import { useEffect, useState } from "react";

import { parseCustom, type CustomDesign } from "../lib/custom";
import type { CountdownData } from "../lib/designs";
import CanvasPoster from "./CanvasPoster";
import StoryView from "./StoryView";

/** Uložená verzia návrhu (iba v tomto prehliadači). */
type Version = { id: string; name: string; at: number; design: CustomDesign };

const MAX_VERSIONS = 30;

export function loadVersions(key: string): Version[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((v) => {
      const design = parseCustom(v?.design);
      return design && typeof v.id === "string" ? [{ id: v.id, name: String(v.name ?? "Verzia").slice(0, 60), at: Number(v.at) || 0, design }] : [];
    });
  } catch {
    return [];
  }
}

function store(key: string, versions: Version[]): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(versions));
    return true;
  } catch {
    return false;
  }
}

const newVersion = (design: CustomDesign, name: string): Version => ({ id: crypto.randomUUID(), name, at: Date.now(), design: structuredClone(design) });

/**
 * Rýchle uloženie aktuálneho stavu bez otvárania zoznamu. Vráti názov verzie,
 * `"same"` ak presne tento stav už uložený je, alebo `null` pri chybe.
 */
export function quickSaveVersion(key: string, design: CustomDesign, label?: string): string | "same" | null {
  const list = loadVersions(key);
  if (list[0] && sameDesign(list[0].design, design)) return "same";
  const name = label ?? `Verzia ${list.length + 1}`;
  return store(key, [newVersion(design, name), ...list].slice(0, MAX_VERSIONS)) ? name : null;
}

/** Presunie verzie pod iný kľúč (rozpracovaný návrh → vytvorený odkaz). */
export function moveVersions(fromKey: string, toKey: string) {
  const list = loadVersions(fromKey);
  if (!list.length) return;
  if (store(toKey, [...loadVersions(toKey), ...list].slice(0, MAX_VERSIONS))) {
    try {
      localStorage.removeItem(fromKey);
    } catch {
      /* nič */
    }
  }
}

/** Porovnanie po prečistení — uložené verzie majú vlastnosti v inom poradí ako živý návrh. */
const canonical = (d: CustomDesign) => JSON.stringify(parseCustom(JSON.parse(JSON.stringify(d))));
const sameDesign = (a: CustomDesign, b: CustomDesign) => canonical(a) === canonical(b);

const when = (at: number) =>
  new Date(at).toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Verzie návrhu: aktuálny stav sa dá kedykoľvek odložiť a neskôr sa k nemu vrátiť.
 * Pred obnovením sa neuložený aktuálny stav odloží automaticky, aby sa nestratil.
 */
export default function Versions({
  storageKey,
  data,
  current,
  onRestore,
  onClose,
}: {
  storageKey: string;
  data: CountdownData;
  current: CustomDesign | null;
  onRestore: (design: CustomDesign) => void;
  onClose: () => void;
}) {
  const [versions, setVersions] = useState<Version[]>(() => loadVersions(storageKey));
  const [name, setName] = useState("");
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const commit = (next: Version[]) => {
    const trimmed = next.slice(0, MAX_VERSIONS);
    if (!store(storageKey, trimmed)) {
      setNote("Verziu sa nepodarilo uložiť — prehliadač nemá miesto. Zmaž niektorú staršiu.");
      return false;
    }
    setVersions(trimmed);
    return true;
  };

  const add = (design: CustomDesign, label: string, list = versions) =>
    commit([newVersion(design, label), ...list]);

  const saveCurrent = () => {
    if (!current) return;
    if (add(current, name.trim() || `Verzia ${versions.length + 1}`)) {
      setName("");
      setNote("Verzia je uložená.");
    }
  };

  const restore = (v: Version) => {
    if (current && !versions.some((x) => sameDesign(x.design, current))) add(current, "Pred obnovením");
    onRestore(structuredClone(v.design));
    onClose();
  };

  const isCurrent = (v: Version) => current != null && sameDesign(v.design, current);

  return (
    <div role="dialog" aria-modal="true" aria-label="Verzie návrhu" className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6" onClick={onClose}>
      <div className="w-full sm:max-w-3xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <div>
            <p className="font-semibold text-slate-900">Verzie návrhu</p>
            <p className="text-xs text-slate-500 mt-0.5">Odlož si aktuálny stav a kedykoľvek sa k nemu vráť. Verzie sú uložené v tomto prehliadači.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Zavrieť" className="size-10 shrink-0 rounded-full text-slate-500 hover:bg-slate-100">
            ✕
          </button>
        </div>

        <form
          className="flex gap-2 px-5 py-4 border-b border-slate-100"
          onSubmit={(e) => {
            e.preventDefault();
            saveCurrent();
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder={`Verzia ${versions.length + 1}`}
            aria-label="Názov verzie"
            className="flex-1 min-w-0 min-h-11 rounded-xl border border-slate-200 px-3 text-sm focus:outline-none focus:border-slate-400"
          />
          <button type="submit" disabled={!current} className="min-h-11 px-5 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50">
            💾 Uložiť aktuálnu
          </button>
        </form>
        {note && <p className="px-5 pt-3 text-sm text-slate-600">{note}</p>}

        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          {versions.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {versions.map((v) => (
                <div key={v.id} className="group">
                  <button
                    type="button"
                    onClick={() => restore(v)}
                    title="Obnoviť túto verziu"
                    className={`block w-full aspect-[4/5] overflow-hidden rounded-2xl border-2 transition ${isCurrent(v) ? "border-slate-900" : "border-slate-200 hover:border-slate-400"}`}
                  >
                    <div className="pointer-events-none">
                      {v.design.type === "blocks" ? (
                        <div style={{ zoom: 0.36, height: 640 }}>
                          <StoryView data={data} doc={v.design.story} fillParent />
                        </div>
                      ) : (
                        <CanvasPoster data={data} canvas={v.design.canvas} />
                      )}
                    </div>
                  </button>
                  <div className="mt-2 flex items-start gap-1">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{v.name}</p>
                      <p className="text-xs text-slate-500">{isCurrent(v) ? "práve otvorená" : when(v.at)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => commit(versions.filter((x) => x.id !== v.id))}
                      aria-label={`Zmazať verziu ${v.name}`}
                      className="size-8 shrink-0 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      ✕
                    </button>
                  </div>
                  {!isCurrent(v) && (
                    <button type="button" onClick={() => restore(v)} className="mt-1 text-xs font-medium text-slate-700 underline">
                      Obnoviť
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 text-center py-8">Zatiaľ nemáš žiadnu uloženú verziu.</p>
          )}
        </div>
      </div>
    </div>
  );
}
