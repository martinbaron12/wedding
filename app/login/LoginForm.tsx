"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { loginAction } from "@/app/actions/auth";

/**
 * Login form. Volá server action `loginAction`, ktorá overí heslo
 * a nastaví httpOnly cookie. Pri úspechu robíme `router.push` na
 * cieľovú stránku a `router.refresh()`, aby server components videli
 * novú rolu z cookie.
 */
export default function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const result = await loginAction(password.trim(), nextPath);
        if (result.ok) {
          // Zavoláme refresh, aby server components (napr. music/page.tsx)
          // znova prečítali cookie a zobrazili admin UI.
          router.push(result.redirectTo);
          router.refresh();
        } else {
          setError(result.error);
          setPassword("");
        }
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Prihlásenie zlyhalo.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <label className="block">
        <span className="block text-xs uppercase tracking-wider text-slate-500 mb-1">
          Heslo
        </span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoComplete="current-password"
          placeholder="••••••••"
          className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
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
        disabled={isPending || !password.trim()}
        className="w-full px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isPending ? "Overujem…" : "Prihlásiť sa"}
      </button>
    </form>
  );
}
