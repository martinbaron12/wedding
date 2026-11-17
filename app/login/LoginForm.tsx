"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { accountLoginAction } from "@/app/actions/account";
import { loginAction } from "@/app/actions/auth";

/**
 * Login form. Volá server action `loginAction`, ktorá overí e-mail a heslo
 * a nastaví httpOnly session cookie. Pri úspechu robíme `router.push` na
 * cieľovú stránku a `router.refresh()`, aby server components videli
 * novú rolu z cookie.
 *
 * `account` = prihlásenie do účtu na hlavnej doméne (/moje-svadby),
 * inak do svadby aktuálnej domény.
 */
export default function LoginForm({
  nextPath,
  account = false,
  forgotHref,
}: {
  nextPath?: string;
  account?: boolean;
  /** Odkaz na obnovenie hesla (na doméne svadby vedie na hlavnú doménu). */
  forgotHref?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const result = await (account ? accountLoginAction : loginAction)(
          email,
          password,
          nextPath,
        );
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
          E-mail
        </span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          autoComplete="username"
          placeholder="meno@example.com"
          className="w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
      </label>

      <label className="block">
        <span className="flex items-baseline justify-between gap-2 text-xs uppercase tracking-wider text-slate-500 mb-1">
          Heslo
          {forgotHref && (
            <a
              href={forgotHref}
              className="normal-case tracking-normal text-brand-700 hover:underline"
            >
              Zabudnuté heslo?
            </a>
          )}
        </span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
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
        disabled={isPending || !email.trim() || !password}
        className="w-full px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isPending ? "Overujem…" : "Prihlásiť sa"}
      </button>
    </form>
  );
}
