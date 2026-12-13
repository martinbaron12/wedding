"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { PHASE_ICON_CHOICES, cleanPhaseIcon } from "@/app/lib/checklist";

type Props = {
  icon: string;
  /** Názov fázy (pre čítačky obrazovky). */
  phaseLabel: string;
  onPick: (icon: string) => void;
  /** Vzhľad tlačidla — obsah (ikonka, ✓…) dodá volajúci. */
  className?: string;
  wrapperClassName?: string;
  title?: string;
  /** Doplnok pod výberom, napr. „Prejsť na fázu“. */
  footer?: (close: () => void) => React.ReactNode;
  children: React.ReactNode;
};

/** Klik na ikonku fázy otvorí výber emoji (v portáli — nad všetkým, neoreže ho overflow). */
export default function PhaseIconPicker({ icon, phaseLabel, onPick, className, wrapperClassName = "", title = "Zmeniť ikonku fázy", footer, children }: Props) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const customOk = cleanPhaseIcon(custom) !== null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !popRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const b = btnRef.current?.getBoundingClientRect();
      if (!b) return;
      const w = popRef.current?.offsetWidth ?? 272;
      const h = popRef.current?.offsetHeight ?? 340;
      const left = Math.min(Math.max(8, b.left + b.width / 2 - w / 2), window.innerWidth - w - 8);
      const below = b.bottom + 8;
      const top = below + h > window.innerHeight - 8 && b.top - h - 8 > 8 ? b.top - h - 8 : below;
      setPos({ top, left });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  const close = () => setOpen(false);
  const pick = (v: string) => {
    close();
    setCustom("");
    if (v !== icon) onPick(v);
  };

  return (
    <div ref={ref} className={`relative inline-flex ${wrapperClassName}`}>
      <button ref={btnRef} type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} title={title} className={className}>
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
            role="dialog"
            aria-label={`Ikonka fázy ${phaseLabel}`}
            className="cl-pop fixed z-[90] w-[17rem] max-w-[calc(100vw-1rem)] rounded-2xl border border-white/80 bg-white/95 backdrop-blur-md p-3 shadow-xl shadow-brand-900/15 text-left"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 truncate">Ikonka · {phaseLabel}</p>
            <div className="grid grid-cols-8 gap-0.5">
              {PHASE_ICON_CHOICES.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => pick(e)}
                  className={`h-8 rounded-lg text-lg leading-none transition-transform hover:scale-125 hover:bg-brand-50 ${e === icon ? "bg-brand-100 ring-2 ring-brand-400" : ""}`}
                >
                  {e}
                </button>
              ))}
            </div>
            <form
              className="mt-3 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (customOk) pick(custom.trim());
              }}
            >
              <input
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="Iné emoji…"
                aria-label="Vlastné emoji"
                className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
              <button type="submit" disabled={!customOk} className="h-9 shrink-0 px-3 rounded-xl bg-brand-600 text-white text-sm font-semibold disabled:opacity-40">
                OK
              </button>
            </form>
            {footer?.(close)}
          </div>,
          document.body,
        )}
    </div>
  );
}
