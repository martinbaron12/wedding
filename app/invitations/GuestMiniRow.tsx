"use client";

import Link from "next/link";

import { CATEGORY_META } from "@/app/guests/categories";
import ResetRsvpButton from "@/app/guests/ResetRsvpButton";
import type { Guest } from "@/db/schema";

/**
 * Mini-riadok jedného hosťa v rozbalenej pozvánke.
 * Nie je editovateľný — plný edit je v /guests. Zobrazuje najdôležitejšie
 * stavy (RSVP status, dieťa, kategória) v malej ikonkovej forme.
 */
export default function GuestMiniRow({
  guest,
  highlight,
}: {
  guest: Guest;
  highlight?: string;
}) {
  const catMeta = guest.category ? CATEGORY_META[guest.category] : null;

  return (
    <li className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-brand-50/40 transition-colors">
      {/* Attendance ikona */}
      <span
        className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm ${attendanceClasses(guest.attendance)}`}
        title={attendanceLabel(guest.attendance)}
        aria-label={attendanceLabel(guest.attendance)}
      >
        {attendanceIcon(guest.attendance)}
      </span>

      {/* Meno + drobné meta */}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-800 truncate">
          <Highlight text={guest.name} query={highlight} />
          {guest.isChild && (
            <span
              className="ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-200 text-amber-800 text-[10px] uppercase tracking-wider align-middle"
              title="Dieťa"
            >
              🧒
            </span>
          )}
        </p>
        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-0.5">
          {catMeta && (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${catMeta.chipBg} ${catMeta.chipText} ${catMeta.chipBorder}`}
            >
              {catMeta.label}
            </span>
          )}
          {guest.submitted && (
            <span className="text-emerald-700 flex items-center gap-1">
              ✅ RSVP odoslané
              <ResetRsvpButton guestId={guest.id} guestName={guest.name} />
            </span>
          )}
          {guest.accommodation === "yes" && (
            <span className="text-brand-700">🛏 chce nocľah</span>
          )}
          {guest.intolerances.length > 0 && (
            <span className="text-amber-700">
              ⚠ {guest.intolerances.length} intolerancií
            </span>
          )}
        </div>
      </div>

      {/* Link do detailu v /guests */}
      <Link
        href={`/guests?guest=${guest.id}`}
        className="shrink-0 text-xs text-slate-500 hover:text-brand-700 underline underline-offset-2"
      >
        detail →
      </Link>
    </li>
  );
}

function attendanceIcon(status: Guest["attendance"]): string {
  switch (status) {
    case "yes":
      return "✅";
    case "no":
      return "❌";
    case "unsure":
      return "🤔";
    case "pending":
    default:
      return "⏳";
  }
}

function attendanceLabel(status: Guest["attendance"]): string {
  switch (status) {
    case "yes":
      return "Potvrdil účasť";
    case "no":
      return "Odmietol";
    case "unsure":
      return "Ešte nevie";
    case "pending":
    default:
      return "Čaká na odpoveď";
  }
}

function attendanceClasses(status: Guest["attendance"]): string {
  switch (status) {
    case "yes":
      return "bg-emerald-100 text-emerald-800";
    case "no":
      return "bg-rose-100 text-rose-800";
    case "unsure":
      return "bg-amber-100 text-amber-800";
    case "pending":
    default:
      return "bg-slate-100 text-slate-500";
  }
}

function Highlight({ text, query }: { text: string; query?: string }) {
  if (!query) return <>{text}</>;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const idx = lower.indexOf(q);
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-yellow-200 rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}
