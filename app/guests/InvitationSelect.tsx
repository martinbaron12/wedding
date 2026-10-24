"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { Invitation } from "@/db/schema";

import { formatInvitationLabel } from "@/app/invitations/formatInvitation";

/** Lowercase bez diakritiky — „žuž" nájde aj „zuz". */
function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

type Option = { value: string; label: string; code: string | null; orphan?: boolean };

/**
 * Výber pozvánky s vyhľadávaním — spoločný pre `GuestRow`,
 * `GuestDetailModal`, `AddGuestModal` a `GuestsFilterBar`.
 *
 * Zoznam sa otvára v portáli (`position: fixed`), aby ho neorezal modal
 * ani tabuľka s `overflow`. Hľadá sa v mene aj v kóde, bez diakritiky;
 * šípky / Enter / Esc fungujú ako pri natívnom selecte.
 *
 * Ak aktuálny `value` (kód) nezodpovedá žiadnej pozvánke, zobrazí sa ako
 * „⚠ neznámy: …" — admin vidí, že hosť je „orphan", a môže hneď vybrať
 * platnú pozvánku.
 */
export default function InvitationSelect({
  value,
  onChange,
  invitations,
  disabled = false,
  allowEmpty = false,
  emptyLabel = "— žiadna —",
  className = "",
  id,
  ariaLabel,
  counts,
}: {
  /** Aktuálny inviteCode (môže byť aj neexistujúci). */
  value: string;
  onChange: (nextCode: string) => void;
  invitations: Invitation[];
  disabled?: boolean;
  /** Ak true, prvá možnosť je „bez pozvánky" (empty string). */
  allowEmpty?: boolean;
  emptyLabel?: string;
  /** Triedy tlačidla (vzhľad ako input / select na danom mieste). */
  className?: string;
  id?: string;
  ariaLabel?: string;
  /** Voliteľne počet hostí podľa kódu pozvánky (zobrazí sa v zozname). */
  counts?: Record<string, number>;
}) {
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(
    null,
  );

  const options = useMemo<Option[]>(() => {
    const list: Option[] = invitations.map((inv) => ({
      value: inv.inviteCode,
      label: formatInvitationLabel(inv),
      code: inv.inviteCode,
    }));
    if (value !== "" && !invitations.some((i) => i.inviteCode === value)) {
      list.unshift({ value, label: `⚠ neznámy: ${value}`, code: null, orphan: true });
    }
    if (allowEmpty) list.unshift({ value: "", label: emptyLabel, code: null });
    return list;
  }, [invitations, value, allowEmpty, emptyLabel]);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return options;
    return options.filter((o) => o.value !== "" && normalize(`${o.label} ${o.code ?? ""}`).includes(q));
  }, [options, query]);

  const selected = options.find((o) => o.value === value);

  function openList() {
    if (disabled) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }

  function close(focusTrigger = true) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  function choose(o: Option | undefined) {
    if (!o) return;
    if (o.value !== value) onChange(o.value);
    close();
  }

  // Poloha zoznamu pod (alebo nad) tlačidlom; prepočet pri skrolovaní / zmene okna.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = triggerRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(Math.max(r.width, 300), window.innerWidth - 16);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      if (below >= 240 || below >= above) {
        setPos({ left, width, top: r.bottom + 6, maxHeight: Math.min(360, below) });
      } else {
        setPos({ left, width, bottom: window.innerHeight - r.top + 6, maxHeight: Math.min(360, above) });
      }
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  // Klik mimo zatvorí.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!popRef.current?.contains(t) && !triggerRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Aktívna položka vždy viditeľná.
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
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(filtered[active]);
    } else if (e.key === "Escape") {
      // Nech Esc nezavrie aj modal, v ktorom výber je.
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  }

  const showClear = allowEmpty && value !== "" && !disabled;

  return (
    <>
      <div className="relative">
        <button
          ref={triggerRef}
          id={id}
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
          className={`${className} inline-flex items-center gap-2 text-left disabled:opacity-60`}
        >
          <span
            className={`flex-1 min-w-0 truncate ${
              !selected || selected.value === "" ? "text-slate-400" : selected.orphan ? "text-amber-700" : ""
            }`}
          >
            {selected?.label ?? emptyLabel}
          </span>
          {showClear ? (
            // miesto pre ✕ (to je mimo tlačidla — button v buttone nesmie byť)
            <span className="w-4 shrink-0" aria-hidden="true" />
          ) : (
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </button>
        {showClear && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Zrušiť výber pozvánky"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ×
          </button>
        )}
      </div>

      {open &&
        pos &&
        createPortal(
          <div
            ref={popRef}
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
            className="fixed z-[70] flex flex-col rounded-2xl border border-brand-100 bg-white shadow-xl shadow-brand-900/15 overflow-hidden text-sm"
            onKeyDown={onKeyDown}
          >
            <div className="p-2 border-b border-brand-50">
              <div className="relative">
                <span
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"
                  aria-hidden="true"
                >
                  🔍
                </span>
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  placeholder="Hľadať meno alebo kód…"
                  aria-label="Hľadať pozvánku"
                  aria-controls={listId}
                  aria-activedescendant={filtered[active] ? `${listId}-${active}` : undefined}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-brand-50/60 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
              </div>
            </div>

            <ul ref={listRef} id={listId} role="listbox" className="flex-1 overflow-y-auto p-1.5">
              {filtered.length === 0 && <li className="px-3 py-6 text-center text-slate-400">Nič sa nenašlo</li>}
              {filtered.map((o, i) => {
                const isSelected = o.value === value;
                const count = o.code !== null ? counts?.[o.code] : undefined;
                return (
                  <li
                    key={`${o.orphan ? "orphan:" : ""}${o.value}`}
                    id={`${listId}-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(o)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl cursor-pointer ${
                      i === active ? "bg-brand-50" : ""
                    } ${o.value === "" ? "text-slate-500" : o.orphan ? "text-amber-700" : "text-slate-800"}`}
                  >
                    <span className="w-4 shrink-0 text-brand-600" aria-hidden="true">
                      {isSelected ? "✓" : ""}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className={`block truncate ${isSelected ? "font-medium text-brand-900" : ""}`}>{o.label}</span>
                      {o.code && o.code !== o.label && (
                        <span className="block truncate font-mono text-[11px] text-slate-400">{o.code}</span>
                      )}
                    </span>
                    {count !== undefined && (
                      <span className="shrink-0 min-w-6 px-1.5 py-0.5 rounded-full bg-slate-100 text-[11px] text-center text-slate-500 tabular-nums">
                        {count}
                      </span>
                    )}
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
