"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

import { useIsClient } from "./useIsClient";

type Variant = "danger" | "primary";

type Props = {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: Variant;
  isBusy?: boolean;
  /** Text tlačidla počas akcie (predvolene „Ukladám…“). */
  busyLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Univerzálny potvrdzovací dialóg. Rendered cez portal do document.body,
 * aby modal nebol vnorený v žiadnom obmedzujúcom parent-e (napr. <tbody>).
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Potvrdiť",
  cancelLabel = "Zrušiť",
  variant = "primary",
  isBusy = false,
  busyLabel = "Ukladám…",
  onConfirm,
  onCancel,
}: Props) {
  // Client-only marker (createPortal potrebuje document.body).
  // useSyncExternalStore-based hook namiesto useState + useEffect
  // (ESLint anti-pattern react-hooks/set-state-in-effect).
  const isClient = useIsClient();

  // Zatvorenie klávesou Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isBusy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isBusy, onCancel]);

  // Zamedzí scrollovaniu pozadia
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  if (!open || !isClient) return null;

  const confirmCls =
    variant === "danger"
      ? "bg-red-600 hover:bg-red-700 text-white"
      : "bg-brand-600 hover:bg-brand-700 text-white";

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={() => !isBusy && onCancel()}
      />

      {/* Panel */}
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl shadow-brand-900/20 border border-brand-100">
        <div className="px-6 pt-6 pb-4">
          <h2
            id="confirm-title"
            className="font-serif text-xl text-slate-900 mb-2"
          >
            {title}
          </h2>
          <div className="text-sm text-slate-600 leading-relaxed">{message}</div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 bg-brand-50 border-t border-brand-100 rounded-b-3xl">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="px-4 py-2 rounded-lg border border-brand-200 text-slate-700 text-sm hover:bg-slate-100 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={`px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed ${confirmCls}`}
          >
            {isBusy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
