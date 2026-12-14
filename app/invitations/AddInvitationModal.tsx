"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

import { createInvitation } from "@/app/actions/invitations";
import { useIsClient } from "@/app/guests/useIsClient";
import { DELIVERY_METHODS, type DeliveryKey } from "@/app/lib/visits";

/** Hosť na výber — `invitation` je názov jeho súčasnej pozvánky ("" = žiadna). */
export type GuestOption = { id: number; name: string; invitation: string };

type Props = {
  open: boolean;
  onClose: () => void;
  guests: GuestOption[];
};

const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Návrh kódu z mena: „Novákovci" → „novakovci". */
const codeFromName = (v: string) =>
  norm(v).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);

/**
 * Modal na pridanie novej pozvánky. Rovnaký pattern ako AddGuestModal —
 * portál cez document.body, escape na zavretie, prev-state pattern na
 * reset formulára pri otváraní.
 */
export default function AddInvitationModal({ open, onClose, guests }: Props) {
  const [inviteCode, setInviteCode] = useState("");
  const [codeTouched, setCodeTouched] = useState(false);
  const [name, setName] = useState("");
  const [delivery, setDelivery] = useState<DeliveryKey>("");
  const [picked, setPicked] = useState<number[]>([]);
  const [newGuests, setNewGuests] = useState<string[]>([]);
  const [newGuest, setNewGuest] = useState("");
  const [guestQuery, setGuestQuery] = useState("");
  const [note, setNote] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const isClient = useIsClient();

  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setInviteCode("");
      setCodeTouched(false);
      setName("");
      setDelivery("");
      setPicked([]);
      setNewGuests([]);
      setNewGuest("");
      setGuestQuery("");
      setNote("");
      setAddress("");
      setCity("");
      setPhone("");
      setError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isPending, onClose]);

  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  const byId = useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);
  const shownGuests = useMemo(() => {
    const q = norm(guestQuery);
    return guests
      .filter((g) => !q || norm(g.name).includes(q) || norm(g.invitation).includes(q))
      // Najprv hostia bez pozvánky, potom ostatní.
      .sort((a, b) => Number(!!a.invitation) - Number(!!b.invitation));
  }, [guests, guestQuery]);

  if (!open || !isClient) return null;

  function togglePick(id: number) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  function addNewGuest() {
    const n = newGuest.trim();
    if (!n) return;
    setNewGuests((list) => [...list, n]);
    setNewGuest("");
  }

  const totalPeople = picked.length + newGuests.length;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedCode = inviteCode.trim();
    if (!trimmedCode) {
      setError("Kód pozvánky je povinný.");
      return;
    }

    startTransition(async () => {
      try {
        await createInvitation({
          inviteCode: trimmedCode,
          name: name.trim(),
          guestIds: picked,
          newGuests: [...newGuests, newGuest].map((n) => n.trim()).filter(Boolean),
          delivery,
          note,
          address,
          city,
          phone,
        });
        onClose();
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
      }
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-inv-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isPending && onClose()}
      />

      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-brand-100">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Nová pozvánka
            </p>
            <h2
              id="add-inv-title"
              className="font-serif text-2xl text-brand-900"
            >
              Pridať pozvánku
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="w-9 h-9 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 text-xl disabled:opacity-50"
            aria-label="Zavrieť"
          >
            ×
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6 space-y-5">
          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Meno rodiny / skupiny
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!codeTouched) setInviteCode(codeFromName(e.target.value));
              }}
              autoFocus
              placeholder="napr. Novákovci"
              maxLength={255}
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Voliteľné — pomôže vám odlíšiť pozvánky v zozname.
            </span>
          </label>
          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Kód pozvánky <span className="text-red-500">*</span>
            </span>
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => {
                setInviteCode(e.target.value);
                setCodeTouched(true);
              }}
              placeholder="napr. novakovci"
              maxLength={32}
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Používa sa v URL potvrdenia. Musí byť unikátny naprieč
              pozvánkami.
            </span>
          </label>


          <div>
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Kto je na pozvánke{" "}
              {totalPeople > 0 && <span className="normal-case tracking-normal text-brand-700">· {totalPeople}</span>}
            </span>
            {(picked.length > 0 || newGuests.length > 0) && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {picked.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => togglePick(id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-100 border border-brand-200 text-xs text-brand-900 hover:bg-brand-200"
                    aria-label={`Odobrať ${byId.get(id)?.name}`}
                  >
                    {byId.get(id)?.name} <span aria-hidden="true">×</span>
                  </button>
                ))}
                {newGuests.map((n, i) => (
                  <button
                    key={`new-${i}`}
                    type="button"
                    onClick={() => setNewGuests((list) => list.filter((_, j) => j !== i))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 hover:bg-emerald-100"
                    aria-label={`Odobrať ${n}`}
                  >
                    <span className="text-[10px] font-semibold uppercase">nový</span> {n} <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            )}
            {guests.length > 0 && (
              <div className="rounded-xl border border-brand-100 overflow-hidden">
                <input
                  type="search"
                  value={guestQuery}
                  onChange={(e) => setGuestQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                  placeholder="🔍 Hľadať hosťa…"
                  className="w-full px-3 py-2 border-b border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:bg-brand-50/40"
                />
                <ul className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {shownGuests.map((g) => {
                    const on = picked.includes(g.id);
                    return (
                      <li key={g.id}>
                        <label className={`flex items-center gap-2.5 px-3 py-1.5 text-sm cursor-pointer ${on ? "bg-brand-50" : "hover:bg-slate-50"}`}>
                          <input type="checkbox" checked={on} onChange={() => togglePick(g.id)} className="accent-brand-600" />
                          <span className="flex-1 min-w-0 truncate text-slate-800">{g.name}</span>
                          <span className={`shrink-0 max-w-[45%] truncate text-[11px] ${g.invitation ? "text-slate-400" : "text-amber-600"}`}>
                            {g.invitation ? `teraz: ${g.invitation}` : "bez pozvánky"}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                  {shownGuests.length === 0 && <li className="px-3 py-2 text-xs text-slate-400">Nikto sa nenašiel.</li>}
                </ul>
              </div>
            )}
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newGuest}
                onChange={(e) => setNewGuest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addNewGuest();
                  }
                }}
                placeholder="Nový hosť — meno"
                maxLength={255}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
              <button
                type="button"
                onClick={addNewGuest}
                disabled={!newGuest.trim()}
                className="px-3 py-2 rounded-lg border border-brand-200 text-sm text-brand-800 hover:bg-brand-50 disabled:opacity-40"
              >
                + Pridať
              </button>
            </div>
            <span className="mt-1 block text-[11px] text-slate-500">
              Vybraní hostia sa presunú z ich doterajšej pozvánky. Voliteľné — ľudí môžeš pridať aj neskôr.
            </span>
          </div>

          <div>
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Spôsob doručenia <span className="normal-case tracking-normal text-slate-400">· voliteľné</span>
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Spôsob doručenia">
              {DELIVERY_METHODS.map((d) => {
                const active = delivery === d.key;
                return (
                  <button
                    key={d.key || "none"}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDelivery(d.key)}
                    className={`px-3 py-1.5 rounded-full border text-xs transition-colors ${
                      active ? "bg-brand-600 border-brand-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                    }`}
                  >
                    {d.emoji} {d.label}
                  </button>
                );
              })}
            </div>
            {delivery === "personal" && (
              <span className="mt-1 block text-[11px] text-slate-500">
                Termín a adresu návštevy doplníš v 🗺️ Osobnom pozývaní.
              </span>
            )}
          </div>

          <div>
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Adresa a telefón <span className="normal-case tracking-normal text-slate-400">· voliteľné</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)] gap-2">
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ulica a číslo"
                aria-label="Ulica a číslo"
                maxLength={300}
                className="w-full min-w-0 px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mesto / obec"
                aria-label="Mesto alebo obec"
                maxLength={120}
                className="w-full min-w-0 px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Telefón, napr. +421 …"
                aria-label="Telefón"
                maxLength={40}
                className="w-full min-w-0 px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300 sm:col-span-2"
              />
            </div>
            {(address + city).trim().length >= 3 && (
              <span className="mt-1 block text-[11px] text-slate-500">📍 Polohu na mape dohľadáme automaticky, upraviť ju môžeš v detaile.</span>
            )}
          </div>

          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Poznámka <span className="normal-case tracking-normal text-slate-400">· voliteľné</span>
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Napr. čo im nezabudnúť povedať…"
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </label>
        </div>

        <div className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-brand-50 border-t border-brand-100 rounded-b-3xl">
          <div className="text-xs">
            {error && <span className="text-red-600">{error}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 rounded-lg border border-brand-200 text-slate-700 text-sm hover:bg-slate-100 disabled:opacity-50"
            >
              Zrušiť
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? "Pridávam…" : "Pridať pozvánku"}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
