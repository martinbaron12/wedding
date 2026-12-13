"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { UNCATEGORIZED_META, categoryMeta, guestCategoryIds } from "./categories";
import { useCategories } from "./CategoriesContext";
import { useAnchoredPopover } from "./useAnchoredPopover";

/** Pri viac kategóriách sa v zozname dá hľadať. */
const SEARCH_FROM = 9;

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

/**
 * Výber kategórií hosťa (hosť môže byť vo viacerých) — farebné bodky,
 * ✓ pri zvolených, kliknutie kategóriu zapne / vypne a zoznam ostane
 * otvorený; „Bez kategórie“ všetky zruší. V riadku tabuľky ako farebný
 * chip (`variant="chip"`), vo formulároch ako pole (`variant="input"`).
 * Zoznam je v portáli, ovláda sa aj šípkami, Enter/medzerník a Esc
 * (Esc nezavrie modal, v ktorom výber je).
 */
export default function CategorySelect({
  value,
  onChange,
  variant = "input",
  disabled = false,
  className = "",
  ariaLabel = "Kategórie",
}: {
  value: number[];
  onChange: (next: number[]) => void;
  variant?: "chip" | "input";
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const categories = useCategories();
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  // null = „Bez kategórie" (vždy prvá možnosť)
  const options = useMemo<(number | null)[]>(() => [null, ...categories.map((c) => c.id)], [categories]);
  const searchable = categories.length >= SEARCH_FROM;
  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return options;
    return options.filter((id) => id !== null && normalize(categoryMeta(categories, id).label).includes(q));
  }, [options, query, categories]);

  // Neznáme (napr. práve zmazané) kategórie vynecháme; poradie = poradie kategórií.
  const selected = guestCategoryIds(categories, value);
  const meta = categoryMeta(categories, selected[0] ?? null);
  const label = selected.length === 0 ? UNCATEGORIZED_META.label : selected.map((id) => categoryMeta(categories, id).label).join(", ");

  const closeSilently = useCallback(() => setOpen(false), []);
  const pos = useAnchoredPopover(open, triggerRef, popRef, closeSilently, 220);

  function openList() {
    if (disabled) return;
    setQuery("");
    setActive(Math.max(0, options.indexOf(selected[0] ?? null)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  /** Kategóriu zapne / vypne (zoznam ostane otvorený); `null` = zrušiť všetky a zavrieť. */
  function toggle(id: number | null | undefined) {
    if (id === undefined) return;
    if (id === null) {
      if (selected.length > 0) onChange([]);
      close();
      return;
    }
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    onChange(guestCategoryIds(categories, next));
  }

  // Bez vyhľadávania drží klávesnicu zoznam (inak pole hľadania).
  // (až keď je zoznam vykreslený — po výpočte polohy)
  const shown = pos !== null;
  useEffect(() => {
    if (shown && !searchable) listRef.current?.focus();
  }, [shown, searchable]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" || (e.key === " " && !searchable)) {
      e.preventDefault();
      toggle(filtered[active]);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  const chevron = (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform ${open ? "rotate-180" : ""}`}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  );

  const triggerCls =
    variant === "chip"
      ? selected.length > 1
        ? "inline-flex items-center gap-1 max-w-full p-0.5 pr-1.5 rounded-2xl border border-transparent text-xs text-slate-400 transition-colors hover:border-brand-200 hover:bg-white"
        : `inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-full border text-xs font-medium transition-shadow hover:shadow-sm ${meta.chipBg} ${meta.chipBorder} ${meta.chipText}`
      : "w-full inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-brand-100 bg-white text-sm text-slate-800 text-left focus:outline-none focus:ring-2 focus:ring-brand-300";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openList();
          }
        }}
        className={`${triggerCls} disabled:opacity-60 ${className}`}
      >
        {variant === "chip" && selected.length > 1 ? null : selected.length === 0 ? (
          <span className="w-2 h-2 shrink-0 rounded-full bg-slate-300" />
        ) : (
          <span className="flex shrink-0 -space-x-0.5">
            {selected.slice(0, 4).map((id) => (
              <span key={id} className={`w-2 h-2 rounded-full ring-1 ring-white ${categoryMeta(categories, id).dot}`} />
            ))}
          </span>
        )}
        {variant === "chip" && selected.length > 1 ? (
          // Viac kategórií = každá vlastný farebný štítok.
          <span className="flex flex-wrap gap-1 min-w-0" title={label}>
            {selected.map((id) => {
              const m = categoryMeta(categories, id);
              return (
                <span key={id} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium ${m.chipBg} ${m.chipBorder} ${m.chipText}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                  {m.label}
                </span>
              );
            })}
          </span>
        ) : variant === "input" && selected.length > 1 ? (
          <span className="flex flex-1 flex-wrap gap-1 min-w-0" title={label}>
            {selected.map((id) => {
              const m = categoryMeta(categories, id);
              return (
                <span key={id} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs ${m.chipBg} ${m.chipBorder} ${m.chipText}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                  {m.label}
                </span>
              );
            })}
          </span>
        ) : (
          <span
            className={`flex-1 min-w-0 truncate ${variant === "input" && selected.length === 0 ? "text-slate-400" : ""}`}
            title={selected.length > 1 ? label : undefined}
          >
            {label}
          </span>
        )}
        {chevron}
      </button>

      {pos &&
        createPortal(
          <div
            ref={popRef}
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
            className="fixed z-[70] flex flex-col rounded-2xl border border-brand-100 bg-white shadow-xl shadow-brand-900/15 overflow-hidden text-sm"
            onKeyDown={onKeyDown}
          >
            <div className="px-3.5 pt-2.5 pb-1.5 text-[11px] text-slate-400 border-b border-brand-50">
              Môžeš vybrať aj viac kategórií naraz.
            </div>
            {searchable && (
              <div className="p-2 border-b border-brand-50">
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  placeholder="Hľadať kategóriu…"
                  aria-label="Hľadať kategóriu"
                  aria-controls={listId}
                  aria-activedescendant={filtered[active] !== undefined ? `${listId}-${active}` : undefined}
                  className="w-full px-3 py-2 rounded-xl bg-brand-50/60 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
              </div>
            )}
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-label={ariaLabel}
              aria-multiselectable="true"
              aria-activedescendant={!searchable && filtered[active] !== undefined ? `${listId}-${active}` : undefined}
              className="flex-1 overflow-y-auto p-1.5 focus:outline-none"
            >
              {filtered.length === 0 && <li className="px-3 py-6 text-center text-slate-400">Nič sa nenašlo</li>}
              {filtered.map((id, i) => {
                const m = id === null ? UNCATEGORIZED_META : categoryMeta(categories, id);
                const isSelected = id === null ? selected.length === 0 : selected.includes(id);
                return (
                  <li
                    key={id ?? "none"}
                    id={`${listId}-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => toggle(id)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl cursor-pointer ${i === active ? "bg-brand-50" : ""} ${
                      id === null ? "text-slate-500" : "text-slate-800"
                    }`}
                  >
                    {id === null ? (
                      <span className="w-4 shrink-0 text-brand-600 text-center" aria-hidden="true">
                        {isSelected ? "✓" : ""}
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 shrink-0 rounded border flex items-center justify-center text-[10px] leading-none ${
                          isSelected ? "bg-brand-600 border-brand-600 text-white" : "border-slate-300 bg-white"
                        }`}
                      >
                        {isSelected ? "✓" : ""}
                      </span>
                    )}
                    <span
                      className={`w-2.5 h-2.5 shrink-0 rounded-full ${
                        id === null ? "border border-dashed border-slate-400" : m.dot
                      }`}
                    />
                    <span className={`flex-1 min-w-0 truncate ${isSelected ? "font-medium text-brand-900" : ""}`}>{m.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
