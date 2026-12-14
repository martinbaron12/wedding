"use client";

import { useState } from "react";

/**
 * Poznámka k pozvánke (stĺpec `invitations.visit_note`) — pre každý spôsob
 * doručenia, nie len osobný. Klik → textarea; blur alebo ⌘/Ctrl+Enter
 * uloží, Escape zruší. Prázdna = len malý odkaz „+ poznámka".
 */
export default function InvitationNote({
  value,
  onSave,
  className = "",
}: {
  value: string;
  onSave: (next: string) => void;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    if (!editing) setDraft(value);
  }

  function commit() {
    setEditing(false);
    const next = draft.trim();
    if (next !== value.trim()) onSave(next);
  }

  if (editing) {
    return (
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setDraft(value);
            setEditing(false);
          } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            (e.target as HTMLTextAreaElement).blur();
          }
        }}
        autoFocus
        rows={Math.min(8, Math.max(2, draft.split("\n").length + 1))}
        maxLength={2000}
        placeholder="Napr. čo sme sa dozvedeli, čo im nezabudnúť povedať…"
        className={`block w-full px-3 py-2 rounded-xl border border-brand-300 bg-white text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand-300 ${className}`}
      />
    );
  }

  if (!value.trim()) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={`text-xs text-slate-400 hover:text-brand-700 ${className}`}
      >
        📝 + poznámka
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title="Upraviť poznámku"
      className={`block w-full text-left rounded-xl bg-amber-50/80 border border-amber-100 px-3 py-1.5 text-sm text-slate-700 whitespace-pre-wrap break-words hover:border-amber-300 transition-colors ${className}`}
    >
      <span aria-hidden="true">📝 </span>
      {value}
    </button>
  );
}
