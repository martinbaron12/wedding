"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";

import {
  createSeatingTable,
  updateSeatingTable,
} from "@/app/actions/seating";
import { useIsClient } from "@/app/guests/useIsClient";
import type { SeatingTable, SeatingTableShape } from "@/db/schema";

type Mode =
  | { kind: "create"; defaultName?: string }
  | { kind: "edit"; table: SeatingTable };

type Props = {
  open: boolean;
  onClose: () => void;
  /** Callback s aktuálnym riadkom (vytvorený / aktualizovaný). */
  onSaved: (table: SeatingTable) => void;
  mode: Mode;
};

/**
 * Jediný modal pre vytvorenie aj úpravu stola — admin potrebuje
 * identickú UX pre „pridávam nový" aj „upravujem existujúci".
 *
 * Prečo zdieľaný komponent (a nie dve kópie)?
 *  - shape picker + výpočty rozmerov sú netriviálne → DRY
 *  - edit flow potrebuje predvyplniť aktuálne hodnoty, inak je štruktúra
 *    presne rovnaká
 *  - jediná zmena medzi režimami je submit action + tlačidlo
 *
 * Shape semantika:
 *  - `circle`    – admin zadá len „ľudí dookola" → kapacita = toto číslo
 *  - `rectangle` – admin zadá počet miest na dlhej a krátkej strane;
 *                  druhá rovnaká strana sa zrkadlí, kapacita sa
 *                  vypočíta ako 2·long + 2·short.
 */
export default function TableFormModal({ open, onClose, onSaved, mode }: Props) {
  const isEdit = mode.kind === "edit";
  const defaults = useMemo(
    () =>
      mode.kind === "edit"
        ? {
            name: mode.table.name,
            shape: mode.table.shape,
            capacity: mode.table.capacity,
            seatsLong: mode.table.seatsLong ?? 4,
            seatsShort: mode.table.seatsShort ?? 1,
          }
        : {
            name: mode.defaultName ?? "",
            shape: "circle" as SeatingTableShape,
            capacity: 8,
            seatsLong: 4,
            seatsShort: 1,
          },
    [mode],
  );

  const [name, setName] = useState(defaults.name);
  const [shape, setShape] = useState<SeatingTableShape>(defaults.shape);
  const [circleCapacity, setCircleCapacity] = useState<number>(defaults.capacity);
  const [seatsLong, setSeatsLong] = useState<number>(defaults.seatsLong);
  const [seatsShort, setSeatsShort] = useState<number>(defaults.seatsShort);
  const [error, setError] = useState<string | null>(null);

  const isClient = useIsClient();
  const [isPending, startTransition] = useTransition();

  // Pri každom otvorení reset na defaults (bez useEffect — prev/state).
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setName(defaults.name);
      setShape(defaults.shape);
      setCircleCapacity(defaults.capacity);
      setSeatsLong(defaults.seatsLong);
      setSeatsShort(defaults.seatsShort);
      setError(null);
    }
  }

  // Escape → zatvoriť
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isPending, onClose]);

  // No-scroll pozadia
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  if (!open || !isClient) return null;

  const rectCapacity = 2 * seatsLong + 2 * seatsShort;
  const effectiveCapacity = shape === "circle" ? circleCapacity : rectCapacity;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Názov stola je povinný.");
      return;
    }

    const payload = {
      name: trimmed,
      shape,
      capacity: circleCapacity,
      seatsLong,
      seatsShort,
    };

    startTransition(async () => {
      try {
        const saved = isEdit
          ? await updateSeatingTable(mode.table.id, payload)
          : await createSeatingTable(payload);
        onSaved(saved);
        onClose();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Chyba pri ukladaní");
      }
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="table-form-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isPending && onClose()}
      />

      {/* Panel */}
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100 max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-brand-100 sticky top-0 bg-white rounded-t-3xl z-10">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Zasadací poriadok
            </p>
            <h2
              id="table-form-title"
              className="font-serif text-2xl text-brand-900"
            >
              {isEdit ? "Upraviť stôl" : "Pridať stôl"}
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

        {/* Body */}
        <div className="px-6 py-6 space-y-5">
          {/* Názov */}
          <label className="block">
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
              Názov stola <span className="text-red-500">*</span>
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus={!isEdit}
              placeholder="napr. Mladomanželský, Stôl 1, Rodičia"
              maxLength={100}
              className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </label>

          {/* Shape picker — veľké karty */}
          <div>
            <span className="block text-xs uppercase tracking-wider text-slate-500 mb-2">
              Tvar stola
            </span>
            <div className="grid grid-cols-2 gap-3">
              <ShapeOption
                active={shape === "circle"}
                onClick={() => setShape("circle")}
                label="Kruhový"
                hint="ľudia dookola"
                icon={
                  <svg viewBox="0 0 40 40" className="w-10 h-10" aria-hidden="true">
                    <circle
                      cx="20"
                      cy="20"
                      r="12"
                      className="fill-brand-100 stroke-brand-500"
                      strokeWidth="2"
                    />
                    {[0, 60, 120, 180, 240, 300].map((deg) => {
                      const r = 17;
                      const rad = (deg * Math.PI) / 180;
                      return (
                        <circle
                          key={deg}
                          cx={20 + r * Math.cos(rad)}
                          cy={20 + r * Math.sin(rad)}
                          r="2.2"
                          className="fill-brand-600"
                        />
                      );
                    })}
                  </svg>
                }
              />
              <ShapeOption
                active={shape === "rectangle"}
                onClick={() => setShape("rectangle")}
                label="Obdĺžnikový"
                hint="ľudia na stranách"
                icon={
                  <svg viewBox="0 0 40 40" className="w-10 h-10" aria-hidden="true">
                    <rect
                      x="6"
                      y="13"
                      width="28"
                      height="14"
                      rx="2"
                      className="fill-brand-100 stroke-brand-500"
                      strokeWidth="2"
                    />
                    {[11, 17, 23, 29].map((x) => (
                      <circle key={`t-${x}`} cx={x} cy="10" r="2" className="fill-brand-600" />
                    ))}
                    {[11, 17, 23, 29].map((x) => (
                      <circle key={`b-${x}`} cx={x} cy="30" r="2" className="fill-brand-600" />
                    ))}
                    <circle cx="4" cy="20" r="2" className="fill-brand-600" />
                    <circle cx="36" cy="20" r="2" className="fill-brand-600" />
                  </svg>
                }
              />
            </div>
          </div>

          {/* Dynamický blok podľa tvaru */}
          {shape === "circle" ? (
            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4 space-y-3">
              <Stepper
                label="Ľudí dookola"
                value={circleCapacity}
                min={1}
                max={50}
                onChange={setCircleCapacity}
              />
              <p className="text-[11px] text-slate-500">
                Odporúčaný počet miest. Preplnenie ti UI iba vizuálne zvýrazní,
                nikdy ho nezablokuje.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <Stepper
                  label="Dlhá strana"
                  value={seatsLong}
                  min={1}
                  max={20}
                  onChange={setSeatsLong}
                  hint="miesta na jednej dlhej strane (zrkadlí sa)"
                />
                <Stepper
                  label="Krátka strana"
                  value={seatsShort}
                  min={0}
                  max={20}
                  onChange={setSeatsShort}
                  hint="miesta na jednej krátkej strane (zrkadlí sa; 0 = prázdna)"
                />
              </div>

              {/* Live náhľad obdĺžnika */}
              <div className="flex items-center justify-between gap-4 pt-2 border-t border-brand-100">
                <RectanglePreview long={seatsLong} short={seatsShort} />
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">
                    Spolu miest
                  </p>
                  <p className="font-serif text-3xl text-brand-900">
                    {rectCapacity}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    = 2·{seatsLong} + 2·{seatsShort}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Súhrn kapacity */}
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-100 text-brand-800 border border-brand-200 font-medium">
              👥 {effectiveCapacity} {effectiveCapacity === 1 ? "miesto" : effectiveCapacity < 5 ? "miesta" : "miest"}
            </span>
            <span>celková kapacita stola</span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 bg-brand-50 border-t border-brand-100 rounded-b-3xl sticky bottom-0">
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
              {isPending
                ? "Ukladám…"
                : isEdit
                  ? "Uložiť zmeny"
                  : "Pridať stôl"}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// Pomocné sub-komponenty v tom istom súbore (sú malé a používa ich iba
// TableFormModal, takže ich nerozsekávame do vlastných súborov).

function ShapeOption({
  active,
  onClick,
  label,
  hint,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  hint: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
        active
          ? "border-brand-500 bg-brand-50 shadow-sm shadow-brand-500/10"
          : "border-brand-100 bg-white hover:border-brand-300 hover:bg-brand-50/40"
      }`}
    >
      <div className="shrink-0">{icon}</div>
      <div className="text-center">
        <p
          className={`text-sm font-medium ${
            active ? "text-brand-900" : "text-slate-700"
          }`}
        >
          {label}
        </p>
        <p className="text-[11px] text-slate-500">{hint}</p>
      </div>
    </button>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          className="w-9 h-9 grid place-items-center rounded-lg border border-brand-100 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          disabled={value <= min}
          aria-label={`${label} − 1`}
        >
          −
        </button>
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
          }}
          className="w-16 text-center px-2 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          className="w-9 h-9 grid place-items-center rounded-lg border border-brand-100 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          disabled={value >= max}
          aria-label={`${label} + 1`}
        >
          +
        </button>
      </div>
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

/**
 * Mini náhľad obdĺžnikového stola s bodkami predstavujúcimi stoličky.
 * Čisto vizuálna pomôcka — admin okamžite vidí ako bude stôl vyzerať.
 */
function RectanglePreview({ long, short }: { long: number; short: number }) {
  // SVG canvas 160×100; stôl 120×60 v strede. Stoličky = bodky okolo.
  const W = 160;
  const H = 100;
  const tx = (W - 120) / 2; // 20
  const ty = (H - 60) / 2; // 20
  const tw = 120;
  const th = 60;

  const topY = ty - 7;
  const bottomY = ty + th + 7;
  const leftX = tx - 7;
  const rightX = tx + tw + 7;

  const longDots = (y: number) =>
    Array.from({ length: long }, (_, i) => {
      const step = tw / (long + 1);
      return <circle key={`l-${y}-${i}`} cx={tx + step * (i + 1)} cy={y} r={2.5} className="fill-brand-600" />;
    });

  const shortDots = (x: number) =>
    Array.from({ length: short }, (_, i) => {
      const step = th / (short + 1);
      return <circle key={`s-${x}-${i}`} cx={x} cy={ty + step * (i + 1)} r={2.5} className="fill-brand-600" />;
    });

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-40 h-24"
      aria-label={`Náhľad stola ${long}×${short}`}
    >
      <rect
        x={tx}
        y={ty}
        width={tw}
        height={th}
        rx={6}
        className="fill-brand-100 stroke-brand-500"
        strokeWidth={2}
      />
      {longDots(topY)}
      {longDots(bottomY)}
      {shortDots(leftX)}
      {shortDots(rightX)}
    </svg>
  );
}
