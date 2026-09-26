"use client";

import type { GuestCategory, Invitation } from "@/db/schema";

import { CATEGORY_META, CATEGORY_ORDER, UNCATEGORIZED_META } from "./categories";
import InvitationSelect from "./InvitationSelect";

/** Tri-stav (áno / nie / bez filtra) pre boolean stĺpce. */
export type TriState = "any" | "yes" | "no";

export type GuestsFilterState = {
  /** Množina kategórií, ktoré chceme zobraziť. Prázdna + !uncat = „všetky". */
  categories: Set<GuestCategory>;
  /** Zahrnúť aj hostí bez kategórie. */
  uncategorized: boolean;
  /** Zobraziť iba hostí označených ako dieťa. */
  onlyChildren: boolean;
  /**
   * Substring hľadanie v mene hosťa. Case-insensitive a
   * diakritiky-insenzitívne („zuz" → aj „Zuzana", aj „Žuža").
   */
  nameQuery: string;
  /**
   * Presná zhoda inviteCode pozvánky. UI ju vyberá dropdownom (label
   * „Meno rodiny (kód)"), do state ale ukladáme iba samotný kód —
   * zhoda voči `guests.invitationId` je case-insensitive.
   */
  invitationIdQuery: string;
  /** Filter: doručenie pozvánky (admin flag). */
  invitationSent: TriState;
  /** Filter: odoslanie RSVP hosťom. */
  submitted: TriState;
};

export function makeEmptyFilter(): GuestsFilterState {
  return {
    categories: new Set(),
    uncategorized: false,
    onlyChildren: false,
    nameQuery: "",
    invitationIdQuery: "",
    invitationSent: "any",
    submitted: "any",
  };
}

export function isFilterActive(f: GuestsFilterState): boolean {
  return (
    f.categories.size > 0 ||
    f.uncategorized ||
    f.onlyChildren ||
    f.nameQuery.trim() !== "" ||
    f.invitationIdQuery.trim() !== "" ||
    f.invitationSent !== "any" ||
    f.submitted !== "any"
  );
}

/**
 * Normalizácia stringu pre diakritiky-insenzitívne fulltext hľadanie:
 * lowercase + rozklad Unicode NFD + odstránenie diakritických znakov.
 *
 * Napr.:  „Žuža"  → „zuza"
 *         „Zuzana" → „zuzana"
 * Takže query „zuz" matchne obidve.
 */
export function normalizeForSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

type Props = {
  filter: GuestsFilterState;
  onChange: (next: GuestsFilterState) => void;
  totalCount: number;
  visibleCount: number;
  /** Zoznam všetkých pozvánok pre dropdown filter. */
  invitations: Invitation[];
};

/**
 * Panel filtrov pre admin tabuľku hostí.
 *
 * Layout je rozdelený do dvoch riadkov:
 *   1) textové hľadanie ID + tri-stavové toggly (pozvánka / RSVP)
 *   2) chipy kategórií + „iba deti" + counter / vyčistiť
 */
export default function GuestsFilterBar({
  filter,
  onChange,
  totalCount,
  visibleCount,
  invitations,
}: Props) {
  const active = isFilterActive(filter);

  function toggleCategory(cat: GuestCategory) {
    const next = new Set(filter.categories);
    if (next.has(cat)) next.delete(cat);
    else next.add(cat);
    onChange({ ...filter, categories: next });
  }

  return (
    <div className="space-y-3">
      {/* ── Riadok 1: text search ───────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        {/* Meno – substring, diakritiky-insenzitívne */}
        <label className="inline-flex items-center gap-2">
          <span className="text-slate-500 uppercase tracking-wider">Meno</span>
          <SearchInput
            value={filter.nameQuery}
            onChange={(v) => onChange({ ...filter, nameQuery: v })}
            placeholder="hľadať… (napr. „zuz“)"
            mono={false}
            minWidthClass="min-w-44"
          />
        </label>

        {/* Pozvánka – presná zhoda cez dropdown */}
        <label className="inline-flex items-center gap-2">
          <span className="text-slate-500 uppercase tracking-wider">
            Pozvánka
          </span>
          <InvitationSelect
            value={filter.invitationIdQuery}
            onChange={(v) =>
              onChange({ ...filter, invitationIdQuery: v })
            }
            invitations={invitations}
            allowEmpty
            emptyLabel="— všetky —"
            className="min-w-40 max-w-[16rem] pl-3 pr-2 py-1.5 rounded-full border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-300 focus:border-sky-300"
          />
        </label>
      </div>

      {/* ── Riadok 2: stavové tri-state toggly ──────────────────── */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <TriStateToggle
          label="Pozvánka doručená"
          value={filter.invitationSent}
          onChange={(v) => onChange({ ...filter, invitationSent: v })}
        />

        <TriStateToggle
          label="Potvrdené"
          value={filter.submitted}
          onChange={(v) => onChange({ ...filter, submitted: v })}
        />
      </div>

      {/* ── Riadok 3: chipy kategórií + iba deti + reset ────────── */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 uppercase tracking-wider mr-1">
          Kategórie
        </span>

        {CATEGORY_ORDER.map((cat) => {
          const m = CATEGORY_META[cat];
          const on = filter.categories.has(cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => toggleCategory(cat)}
              aria-pressed={on}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border transition-colors ${
                on
                  ? `${m.chipBg} ${m.chipBorder} ${m.chipText} shadow-sm`
                  : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${on ? m.dot : "bg-slate-300"}`}
              />
              {m.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() =>
            onChange({ ...filter, uncategorized: !filter.uncategorized })
          }
          aria-pressed={filter.uncategorized}
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border transition-colors ${
            filter.uncategorized
              ? `${UNCATEGORIZED_META.chipBg} border-slate-400 text-slate-700 shadow-sm`
              : "bg-white border-slate-200 border-dashed text-slate-400 hover:bg-slate-50"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              filter.uncategorized ? "bg-slate-500" : "bg-slate-300"
            }`}
          />
          {UNCATEGORIZED_META.label}
        </button>

        <span
          className="mx-1 h-4 w-px bg-slate-300 hidden sm:inline-block"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={() =>
            onChange({ ...filter, onlyChildren: !filter.onlyChildren })
          }
          aria-pressed={filter.onlyChildren}
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border transition-colors ${
            filter.onlyChildren
              ? "bg-amber-100 border-amber-300 text-amber-800 shadow-sm"
              : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
          }`}
        >
          <span aria-hidden="true">🧒</span>
          Iba deti
        </button>

        {active && (
          <>
            <button
              type="button"
              onClick={() => onChange(makeEmptyFilter())}
              className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded-full text-sky-700 hover:bg-sky-50 border border-transparent hover:border-sky-200"
            >
              <span aria-hidden="true">✕</span> Vyčistiť
            </button>
            <span className="text-slate-500 ml-1 tabular-nums">
              {visibleCount} / {totalCount}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Helpers ─────────────────────────────────────────────────────── */

/**
 * Kompaktný 3-stavový segmentový prepínač: „Všetko / Áno / Nie".
 * „Áno" má emerald zvýraznenie (pozitívny stav), „Nie" tlmené slate.
 */
function TriStateToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: TriState;
  onChange: (v: TriState) => void;
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <span className="text-slate-500 uppercase tracking-wider">{label}</span>
      <div
        className="inline-flex rounded-full border border-slate-200 bg-white overflow-hidden"
        role="group"
        aria-label={label}
      >
        <SegBtn
          on={value === "any"}
          onClick={() => onChange("any")}
          activeCls="bg-slate-100 text-slate-700 font-medium"
        >
          Všetko
        </SegBtn>
        <SegBtn
          on={value === "yes"}
          onClick={() => onChange("yes")}
          activeCls="bg-emerald-100 text-emerald-800 font-medium"
        >
          Áno
        </SegBtn>
        <SegBtn
          on={value === "no"}
          onClick={() => onChange("no")}
          activeCls="bg-rose-100 text-rose-800 font-medium"
        >
          Nie
        </SegBtn>
      </div>
    </div>
  );
}

/**
 * Kompaktný search input s ikonou 🔍 a ✕ na reset.
 * `mono` prepne font-family na monospace (napr. pre technické identifikátory).
 */
function SearchInput({
  value,
  onChange,
  placeholder,
  mono,
  minWidthClass,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  mono: boolean;
  minWidthClass: string;
}) {
  return (
    <div className="relative">
      <span
        className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      >
        🔍
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`pl-7 pr-7 py-1.5 rounded-full border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-300 focus:border-sky-300 ${minWidthClass} ${
          mono ? "font-mono" : ""
        }`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Vyčistiť hľadanie"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          ×
        </button>
      )}
    </div>
  );
}

function SegBtn({
  on,
  onClick,
  activeCls,
  children,
}: {
  on: boolean;
  onClick: () => void;
  activeCls: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`px-2.5 py-1 text-xs transition-colors border-l first:border-l-0 border-slate-200 ${
        on ? activeCls : "text-slate-400 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}
