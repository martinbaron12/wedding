"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { registerAction } from "@/app/actions/account";

const inputClass =
  "w-full px-3 py-2 rounded-lg border border-brand-100 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-300";
const labelClass = "block text-xs uppercase tracking-wider text-slate-500 mb-1";

export default function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== passwordConfirm) {
      setError("Heslá sa nezhodujú.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await registerAction(name, email, password);
        if (result.ok) {
          router.push(result.redirectTo);
          router.refresh();
        } else {
          setError(result.error);
        }
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Registrácia zlyhala.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <label className="block">
        <span className={labelClass}>Meno</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          autoComplete="name"
          placeholder="Peťka"
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className={labelClass}>E-mail</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          placeholder="meno@example.com"
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className={labelClass}>Heslo</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          placeholder="aspoň 8 znakov"
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className={labelClass}>Heslo znova</span>
        <input
          type="password"
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
          autoComplete="new-password"
          placeholder="zopakuj heslo"
          aria-invalid={passwordConfirm.length > 0 && password !== passwordConfirm}
          className={inputClass}
        />
        {passwordConfirm.length > 0 && password !== passwordConfirm && (
          <span className="block mt-1 text-xs text-red-600">Heslá sa nezhodujú.</span>
        )}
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
        disabled={isPending || !email.trim() || !password || !passwordConfirm}
        className="w-full px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isPending ? "Zakladám účet…" : "Vytvoriť účet"}
      </button>
    </form>
  );
}
