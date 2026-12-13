"use client";

import { useState, type InputHTMLAttributes } from "react";

import { isIsoDate } from "@/app/lib/checklist";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange"> & {
  value: string | null;
  /** Dostane iba úplný platný dátum, alebo `null`, keď pole vymažeš. */
  onCommit: (value: string | null) => void;
};

/**
 * `<input type="date">`, ktorý neposiela rozpísaný dátum. Prehliadač pri
 * písaní roka „2027“ hlási postupne 0002, 0020, 0202… — tie si nechá
 * iba v poli. Úplný dátum (aj výber z kalendára) sa uloží hneď, prázdne
 * pole až pri odchode z poľa; nedopísaný dátum sa pri odchode vráti.
 */
export default function DateInput({ value, onCommit, onBlur, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      {...rest}
      type="date"
      value={draft ?? value ?? ""}
      onChange={(e) => {
        const v = e.target.value;
        if (isIsoDate(v)) {
          setDraft(null);
          if (v !== value) onCommit(v);
        } else {
          setDraft(v);
        }
      }}
      onBlur={(e) => {
        if (draft !== null) {
          if (draft === "" && value !== null) onCommit(null);
          setDraft(null);
        }
        onBlur?.(e);
      }}
    />
  );
}
