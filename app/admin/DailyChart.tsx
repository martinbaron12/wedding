import type { DayRow } from "./metrics";

/** Farby radov (kategorická paleta, sloty 1 a 2). */
const STD = "#2a78d6";
const CD = "#eb6834";

const dayLabel = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString("sk-SK", { ...opts, timeZone: "UTC" });

/** Ako „pekné“ zaokrúhlenie maxima osi (1, 2, 5, 10, 20, …). */
function niceMax(n: number) {
  if (n <= 4) return Math.max(n, 1);
  const pow = 10 ** Math.floor(Math.log10(n));
  const step = [1, 2, 5, 10].find((s) => s * pow >= n)!;
  return step * pow;
}

/**
 * Stĺpcový graf vytvorených po dňoch (Save the Date + odpočet na sebe).
 * Bez JS: popis pri prejdení myšou je čisté CSS, tabuľka je pod grafom.
 */
export default function DailyChart({ rows }: { rows: DayRow[] }) {
  const max = niceMax(Math.max(...rows.map((r) => r.std + r.countdown), 0));
  const totalStd = rows.reduce((a, r) => a + r.std, 0);
  const totalCd = rows.reduce((a, r) => a + r.countdown, 0);
  const ticks = [max, max / 2, 0];
  const labelEvery = rows.length <= 7 ? 1 : rows.length <= 31 ? 7 : 14;

  return (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600 mb-3">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-sm" style={{ background: STD }} aria-hidden="true" />
          Save the Date <span className="tabular-nums text-slate-900 font-medium">{totalStd}</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-sm" style={{ background: CD }} aria-hidden="true" />
          Odpočet <span className="tabular-nums text-slate-900 font-medium">{totalCd}</span>
        </span>
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
        {/* Os Y */}
        <div className="relative h-48 w-6 text-[11px] text-slate-400 tabular-nums" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - t / max) * 100}%` }}>
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </span>
          ))}
        </div>

        <div className="relative h-48">
          {ticks.map((t) => (
            <div key={t} className={`absolute inset-x-0 h-px ${t === 0 ? "bg-slate-300" : "bg-slate-100"}`} style={{ top: `${(1 - t / max) * 100}%` }} aria-hidden="true" />
          ))}
          <div className="absolute inset-0 flex items-end" style={{ gap: rows.length > 45 ? 1 : 3 }}>
            {rows.map((r) => {
              const total = r.std + r.countdown;
              return (
                <div key={r.day} className="group relative flex-1 h-full flex flex-col justify-end min-w-0">
                  {/* Väčšia plocha na prejdenie myšou ako samotný stĺpec */}
                  <div className="absolute inset-0 rounded group-hover:bg-slate-100/70" aria-hidden="true" />
                  {r.countdown > 0 && <div className="relative rounded-t-[3px]" style={{ height: `${(r.countdown / max) * 100}%`, background: CD, marginBottom: r.std > 0 ? 2 : 0 }} />}
                  {r.std > 0 && (
                    <div className={`relative ${r.countdown > 0 ? "" : "rounded-t-[3px]"}`} style={{ height: `${(r.std / max) * 100}%`, background: STD }} />
                  )}
                  <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg">
                    <p className="font-medium">{dayLabel(r.day, { weekday: "short", day: "numeric", month: "numeric" })}</p>
                    <p className="tabular-nums">
                      Spolu {total} · STD {r.std} · Odpočet {r.countdown}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Os X */}
        <div />
        <div className="relative h-5 mt-1 text-[11px] text-slate-400" aria-hidden="true">
          {rows.map((r, i) =>
            (rows.length - 1 - i) % labelEvery === 0 ? (
              <span key={r.day} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / rows.length) * 100}%` }}>
                {dayLabel(r.day, { day: "numeric", month: "numeric" })}
              </span>
            ) : null,
          )}
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-slate-500 hover:text-slate-800">Zobraziť ako tabuľku</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="font-medium py-1">Deň</th>
                <th className="font-medium py-1 text-right">Save the Date</th>
                <th className="font-medium py-1 text-right">Odpočet</th>
                <th className="font-medium py-1 text-right">Spolu</th>
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => (
                <tr key={r.day} className="border-t border-slate-100">
                  <td className="py-1">{dayLabel(r.day, { weekday: "short", day: "numeric", month: "numeric", year: "numeric" })}</td>
                  <td className="py-1 text-right">{r.std}</td>
                  <td className="py-1 text-right">{r.countdown}</td>
                  <td className="py-1 text-right font-medium">{r.std + r.countdown}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
