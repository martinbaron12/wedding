"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";

import { geocodeAddress, type GeocodeHit, type InvitationWithGuests, type VisitPatch } from "@/app/actions/invitations";
import DateInput from "@/app/components/DateInput";
import { useIsClient } from "@/app/guests/useIsClient";
import { DELIVERY_METHODS, type DeliveryKey } from "@/app/lib/visits";

import { PickMap } from "./VisitMap";

const input =
  "w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";
const label = "block text-[11px] uppercase tracking-[0.2em] text-slate-400 mb-1.5";

const ATTENDANCE: Record<string, { label: string; cls: string }> = {
  yes: { label: "príde", cls: "bg-emerald-50 border-emerald-200 text-emerald-800" },
  no: { label: "nepríde", cls: "bg-rose-50 border-rose-200 text-rose-800" },
  unsure: { label: "ešte nevie", cls: "bg-amber-50 border-amber-200 text-amber-800" },
  pending: { label: "bez odpovede", cls: "bg-slate-50 border-slate-200 text-slate-500" },
};

/**
 * Detail pozvánky — doručenie, adresa, termín návštevy, telefón, poznámka.
 * `mode="visit"` (osobné pozývanie): predvolí „Osobne". `mode="detail"`
 * (/invitations): ukáže aj zoznam hostí s ich odpoveďami.
 */
export default function VisitModal({
  invitation,
  onClose,
  onSave,
  mode = "visit",
}: {
  invitation: InvitationWithGuests;
  onClose: () => void;
  onSave: (patch: VisitPatch) => Promise<boolean>;
  mode?: "visit" | "detail";
}) {
  const isClient = useIsClient();
  const [delivery, setDelivery] = useState<DeliveryKey>(
    mode === "detail" ? (invitation.delivery as DeliveryKey) : (invitation.delivery as DeliveryKey) || "personal",
  );
  const [address, setAddress] = useState(invitation.address);
  const [city, setCity] = useState(invitation.city);
  const [pos, setPos] = useState(invitation.lat !== null && invitation.lng !== null ? { lat: invitation.lat, lng: invitation.lng } : null);
  const [phone, setPhone] = useState(invitation.phone);
  const [date, setDate] = useState<string | null>(invitation.visitDate);
  const [time, setTime] = useState(invitation.visitTime);
  const [note, setNote] = useState(invitation.visitNote);
  const [sent, setSent] = useState(invitation.invitationSent);
  const [hits, setHits] = useState<GeocodeHit[] | null>(null);
  const [searching, startSearch] = useTransition();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function search() {
    const q = [address, city].map((s) => s.trim()).filter(Boolean).join(", ");
    if (q.length < 3) return;
    startSearch(async () => {
      const found = await geocodeAddress(q);
      setHits(found);
      if (found.length === 1) choose(found[0]);
    });
  }

  function choose(h: GeocodeHit) {
    setPos({ lat: h.lat, lng: h.lng });
    if (!city.trim() && h.city) setCity(h.city);
    setHits(null);
  }

  async function save() {
    setSaving(true);
    const ok = await onSave({
      delivery,
      address,
      city,
      lat: pos?.lat ?? null,
      lng: pos?.lng ?? null,
      phone,
      visitDate: delivery === "personal" ? date : null,
      visitTime: delivery === "personal" && date ? time : "",
      visitNote: note,
      invitationSent: sent,
    });
    setSaving(false);
    if (ok) onClose();
  }

  if (!isClient) return null;
  const title = invitation.name || invitation.inviteCode;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Návšteva — ${title}`}>
      <button aria-label="Zavrieť" onClick={onClose} className="absolute inset-0 bg-brand-950/30 backdrop-blur-[2px]" />
      <div className="relative w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <div className="px-5 pt-5 pb-4 bg-gradient-to-br from-brand-50 to-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.25em] text-slate-400">
              {mode === "detail" ? "Detail pozvánky" : "Pozvánka"} · {invitation.inviteCode}
            </p>
            <h2 className="font-serif text-2xl text-brand-900 truncate">{title}</h2>
            {mode === "visit" && invitation.guests.length > 0 && (
              <p className="mt-1 text-xs text-slate-500 truncate">👥 {invitation.guests.map((g) => g.name).join(", ")}</p>
            )}
          </div>
          <button onClick={onClose} aria-label="Zavrieť" className="w-8 h-8 shrink-0 rounded-full text-slate-400 hover:bg-white hover:text-slate-700">
            ✕
          </button>
        </div>

        <div className="px-5 py-4 grid grid-cols-[minmax(0,1fr)] gap-5">
          {mode === "detail" && (
            <div>
              <span className={label}>Hostia · {invitation.guests.length}</span>
              {invitation.guests.length === 0 ? (
                <p className="text-sm text-slate-500">Na pozvánke zatiaľ nikto nie je.</p>
              ) : (
                <ul className="rounded-2xl border border-slate-100 divide-y divide-slate-100">
                  {invitation.guests.map((g) => {
                    const a = ATTENDANCE[g.attendance] ?? ATTENDANCE.pending;
                    return (
                      <li key={g.id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                        <span className="flex-1 min-w-0 truncate text-slate-800">
                          {g.name}
                          {g.isChild && <span className="ml-1 text-xs text-slate-400">dieťa</span>}
                        </span>
                        <span className={`shrink-0 px-2 py-0.5 rounded-full border text-[11px] ${a.cls}`}>{a.label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div>
            <span className={label}>Ako pozvánku doručíme</span>
            <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
              {DELIVERY_METHODS.map((d) => (
                <button
                  key={d.key || "none"}
                  type="button"
                  onClick={() => setDelivery(d.key)}
                  aria-pressed={delivery === d.key}
                  className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs transition-all ${
                    delivery === d.key ? "bg-white shadow-sm text-brand-900 font-semibold" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span className="text-base leading-none" aria-hidden="true">
                    {d.emoji}
                  </span>
                  <span className="truncate max-w-full px-0.5">{d.label}</span>
                </button>
              ))}
            </div>
          </div>

          {delivery === "personal" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={label}>Kedy prídeme</span>
                <DateInput value={date} onCommit={setDate} className={input} />
              </label>
              <label className="block">
                <span className={label}>Čas</span>
                <input type="time" value={time} disabled={!date} onChange={(e) => setTime(e.target.value)} className={`${input} disabled:opacity-50`} />
              </label>
            </div>
          )}

          <div>
            <span className={label}>Adresa</span>
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,11rem)_auto] gap-2">
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())}
                placeholder="Ulica a číslo"
                aria-label="Ulica a číslo"
                className={input}
              />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())}
                placeholder="Mesto / obec"
                aria-label="Mesto alebo obec"
                className={input}
              />
              <button
                type="button"
                onClick={search}
                disabled={searching || (address + city).trim().length < 3}
                className="h-10 px-4 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-40"
              >
                {searching ? "Hľadám…" : "🔍 Nájsť na mape"}
              </button>
            </div>
            {hits && (
              <div className="mt-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
                {hits.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-slate-500">Adresu sa nepodarilo nájsť — skús ju upraviť alebo klikni priamo do mapy.</p>
                ) : (
                  <ul>
                    {hits.map((h, i) => (
                      <li key={i}>
                        <button type="button" onClick={() => choose(h)} className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-brand-50 border-b last:border-0 border-slate-100">
                          📍 {h.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <PickMap value={pos} onPick={(lat, lng) => setPos({ lat, lng })} className="isolate mt-2 h-56 rounded-2xl overflow-hidden border border-slate-200" />
            <p className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>{pos ? "Špendlík môžeš potiahnuť na presné miesto." : "Nájdi adresu alebo klikni do mapy."}</span>
              {pos && (
                <button type="button" onClick={() => setPos(null)} className="text-slate-400 hover:text-rose-600">
                  Zrušiť polohu
                </button>
              )}
            </p>
          </div>

          <label className="block">
            <span className={label}>Telefón</span>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+421 …" className={input} />
          </label>

          <label className="block">
            <span className={label}>Poznámka</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Napr. doma sú po 17:00, prídu aj s deťmi, babka nepôjde na obrad…"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </label>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={sent} onChange={(e) => setSent(e.target.checked)} className="w-4 h-4 accent-[var(--color-brand-600)]" />
            Pozvánka je doručená
          </label>
        </div>

        <div className="sticky bottom-0 px-5 py-3 border-t border-slate-100 bg-white/95 backdrop-blur flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-sm text-slate-600 hover:bg-slate-100">
            Zrušiť
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="px-5 py-2 rounded-full bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-50"
          >
            {saving ? "Ukladám…" : "Uložiť"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
