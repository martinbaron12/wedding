"use client";

import { useEffect, useState } from "react";

/**
 * Odpočítavanie do svadby (dni / hodiny / minúty / sekundy).
 * Na serveri a pred hydratáciou ukazuje pomlčky — čas klienta a servera
 * sa líši, takže by inak vznikol hydration mismatch.
 */
export default function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const diff = now == null ? null : Math.max(0, new Date(target).getTime() - now);
  const parts: [string, number | null][] = [
    ["dní", diff == null ? null : Math.floor(diff / 86_400_000)],
    ["hodín", diff == null ? null : Math.floor(diff / 3_600_000) % 24],
    ["minút", diff == null ? null : Math.floor(diff / 60_000) % 60],
    ["sekúnd", diff == null ? null : Math.floor(diff / 1000) % 60],
  ];

  return (
    <div className="flex justify-center gap-2.5 sm:gap-4" aria-label="Odpočítavanie do svadby">
      {parts.map(([label, value]) => (
        <div
          key={label}
          className="w-[4.5rem] sm:w-24 py-3 sm:py-4 rounded-2xl bg-white/60 backdrop-blur border border-white/80 shadow-sm shadow-brand-500/10"
        >
          <div className="font-serif text-3xl sm:text-4xl text-brand-800 tabular-nums">
            {value == null ? "–" : String(value).padStart(label === "dní" ? 1 : 2, "0")}
          </div>
          <div className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-brand-600 mt-0.5">
            {label}
          </div>
        </div>
      ))}
    </div>
  );
}
