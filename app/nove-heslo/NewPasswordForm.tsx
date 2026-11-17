"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { resetPassword } from "@/app/actions/password-reset";

const inputClass =
  "w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300";
const labelClass = "block text-xs uppercase tracking-wider text-slate-500 mb-1";

export default function NewPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const mismatch = confirm.length > 0 && password !== confirm;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Heslá sa nezhodujú.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await resetPassword(token, password);
        if (result.ok) {
          router.push(result.redirectTo);
          router.refresh();
        } else {
          setError(result.error);
        }
      } catch (err) {
        console.error(err);
        setError("Niečo sa pokazilo, skús to znova.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <label className="block">
        <span className={labelClass}>Nové heslo</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoComplete="new-password"
          placeholder="aspoň 8 znakov"
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>Heslo znova</span>
        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          placeholder="zopakuj heslo"
          aria-invalid={mismatch}
          className={inputClass}
        />
        {mismatch && <span className="block mt-1 text-xs text-red-600">Heslá sa nezhodujú.</span>}
      </label>

      {error && (
        <div
          role="alert"
          className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={isPending || !password || !confirm}
        className="w-full px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isPending ? "Ukladám…" : "Uložiť heslo"}
      </button>
    </form>
  );
}
