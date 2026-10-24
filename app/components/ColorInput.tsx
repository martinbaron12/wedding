"use client";

import { useState } from "react";

import { hexToRgb, parseColor } from "@/app/lib/color";

/**
 * Textové pole na farbu — prijme HEX aj RGB (viď app/lib/color.ts).
 * Kým píšeš, drží rozpísaný text; `onChange` dostane `#rrggbb`, až keď
 * je farba platná. Po opustení poľa sa zobrazí uložená hodnota.
 */
export default function ColorInput({
  value,
  onChange,
  className = "",
  showRgb = false,
}: {
  /** `#rrggbb`, alebo "" ak farba ešte nie je zadaná */
  value: string;
  onChange: (hex: string) => void;
  className?: string;
  /** pod poľom ukáže aj RGB zápis */
  showRgb?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  const invalid = draft !== null && draft.trim() !== "" && parseColor(draft) === null;

  return (
    <span className="block min-w-0">
      <input
        type="text"
        value={text}
        placeholder="#5e88ba alebo rgb(94, 136, 186)"
        spellCheck={false}
        aria-invalid={invalid}
        onChange={(e) => {
          setDraft(e.target.value);
          const hex = parseColor(e.target.value);
          if (hex) onChange(hex);
        }}
        onBlur={() => setDraft(null)}
        className={`${className} font-mono ${invalid ? "!border-rose-300 !ring-rose-200" : ""}`}
      />
      {invalid ? (
        <span className="block text-[11px] text-rose-500 mt-0.5">Zadaj HEX (#5e88ba) alebo RGB (94, 136, 186).</span>
      ) : (
        showRgb && value && <span className="block text-[11px] text-slate-400 font-mono mt-0.5">{hexToRgb(value)}</span>
      )}
    </span>
  );
}
