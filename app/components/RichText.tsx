import type { ReactNode } from "react";

/**
 * Jednoduché formátovanie v texte: `**tučné**` a `*zvýraznené*`
 * (kurzíva vo farbe témy — napr. „Peťka *&* Maťko").
 */
export default function Rich({ text, dark }: { text: string; dark: boolean }) {
  const parts: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      m[1] != null ? (
        <strong key={m.index} className={dark ? "text-white" : "text-slate-900"}>
          {m[1]}
        </strong>
      ) : (
        <span key={m.index} className={`italic ${dark ? "text-brand-200" : "text-brand-500"}`}>
          {m[2]}
        </span>
      ),
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
