"use client";

import { useState } from "react";

/**
 * Inline-editovateľný text. Klik na hodnotu → input; Enter/blur uloží,
 * Escape zruší. Ak sa hodnota nezmenila, save sa nevolá (žiadny zbytočný
 * round-trip).
 *
 * Podpora `highlight` — jemné podfarbenie zhody s aktuálnym search
 * query (bez zmeny sémantiky textu, len wrapping v <mark>).
 */
export default function InlineText({
  value,
  onSave,
  placeholder,
  maxLength,
  className = "",
  inputClassName = "",
  emptyClassName = "text-slate-400 italic",
  highlight,
}: {
  value: string;
  onSave: (newValue: string) => void;
  placeholder: string;
  maxLength?: number;
  className?: string;
  inputClassName?: string;
  emptyClassName?: string;
  highlight?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  // Ak sa prop-hodnota zmení zvonku (napr. po refresh), synchronizuj draft —
  // ale iba keď užívateľ práve needituje (nech mu nezmizne rozpísaný text).
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    setPrevValue(value);
    if (!editing) setDraft(value);
  }

  function commit() {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onSave(trimmed);
    }
  }

  function cancel() {
    setEditing(false);
    setDraft(value);
  }

  if (editing) {
    return (
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
        autoFocus
        maxLength={maxLength}
        placeholder={placeholder}
        className={`px-2 py-0.5 border border-brand-300 rounded outline-none focus:ring-2 focus:ring-brand-300 ${inputClassName}`}
      />
    );
  }

  const isEmpty = value.trim() === "";

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      className={`text-left hover:bg-brand-50 rounded px-1 -mx-1 transition-colors cursor-text ${
        isEmpty ? emptyClassName : className
      }`}
      title="Kliknúť pre úpravu"
    >
      {isEmpty ? placeholder : <Highlighted text={value} query={highlight} />}
    </button>
  );
}

/**
 * Zvýrazní všetky výskyty `query` v texte (case-insensitive) obalením
 * do <mark>. Nesnaží sa o diakritiky-insenzitívne matching, ktoré by
 * ale posúvalo indexy — jednoduchá varianta je dostatočná na jemné UX
 * naznačenie („niečo tu je").
 */
function Highlighted({ text, query }: { text: string; query?: string }) {
  if (!query) return <>{text}</>;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const idx = lower.indexOf(q);
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-yellow-200 rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}
