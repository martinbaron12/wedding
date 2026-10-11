"use client";

import { useTransition } from "react";

import { logoutAction } from "@/app/actions/auth";

/**
 * Diskrétne tlačidlo „Odhlásiť" pre admin pages. Volá server action,
 * ktorá zmaže cookie a redirectne na `/`.
 *
 * Štýlom zapadne vedľa "Späť na hlavnú" buttonu, aby admin mal
 * konzistentnú UX v hornom paneli každej chránenej stránky.
 */
export default function LogoutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() =>
        startTransition(async () => {
          await logoutAction();
        })
      }
      disabled={isPending}
      aria-label="Odhlásiť sa"
      title="Odhlásiť sa z admin časti"
      className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors disabled:opacity-60"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        className="w-4 h-4"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M3 4.25A2.25 2.25 0 0 1 5.25 2h5.5A2.25 2.25 0 0 1 13 4.25v2a.75.75 0 0 1-1.5 0v-2a.75.75 0 0 0-.75-.75h-5.5a.75.75 0 0 0-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 0 0 .75-.75v-2a.75.75 0 0 1 1.5 0v2A2.25 2.25 0 0 1 10.75 18h-5.5A2.25 2.25 0 0 1 3 15.75V4.25Z"
          clipRule="evenodd"
        />
        <path
          fillRule="evenodd"
          d="M19 10a.75.75 0 0 0-.75-.75H8.704l1.048-.943a.75.75 0 1 0-1.004-1.114l-2.5 2.25a.75.75 0 0 0 0 1.114l2.5 2.25a.75.75 0 1 0 1.004-1.114L8.704 10.75H18.25A.75.75 0 0 0 19 10Z"
          clipRule="evenodd"
        />
      </svg>
      <span>{isPending ? "Odhlasujem…" : "Odhlásiť"}</span>
    </button>
  );
}
