"use client";

import { useState, useTransition } from "react";

import { requestPasswordReset } from "@/app/actions/password-reset";

const inputClass =
  "w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await requestPasswordReset(email);
        if (result.ok) setSent(true);
        else setError(result.error);
      } catch (err) {
        console.error(err);
        setError("Niečo sa pokazilo, skús to znova.");
      }
    });
  }

  if (sent) {
    return (
      <div role="status" className="p-6 text-sm text-slate-600 leading-relaxed">
        Ak k e-mailu <strong>{email.trim()}</strong> existuje účet, poslali sme naň odkaz na
        nastavenie nového hesla. Platí 1 hodinu. Pozri aj priečinok so spamom.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <label className="block">
        <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">E-mail</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          autoComplete="username"
          placeholder="meno@example.com"
          className={inputClass}
        />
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
        disabled={isPending || !email.trim()}
        className="w-full px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isPending ? "Posielam…" : "Poslať odkaz"}
      </button>
    </form>
  );
}
