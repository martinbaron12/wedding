"use client";

import { useState } from "react";

import GuestDetailModal from "@/app/guests/GuestDetailModal";
import { categoryMeta, guestCategoryIds } from "@/app/guests/categories";
import { useCategories } from "@/app/guests/CategoriesContext";
import ResetRsvpButton from "@/app/guests/ResetRsvpButton";
import type { Guest, Invitation } from "@/db/schema";

import { isPlainClick } from "./isPlainClick";

/**
 * Mini-riadok jedného hosťa v rozbalenej pozvánke.
 * Nie je editovateľný — plný edit je v /guests. Zobrazuje najdôležitejšie
 * stavy (RSVP status, dieťa, kategória) v malej ikonkovej forme.
 */
export default function GuestMiniRow({
  guest,
  highlight,
  invitations,
}: {
  guest: Guest;
  highlight?: string;
  /** Pre výber pozvánky v detaile hosťa. */
  invitations: Invitation[];
}) {
  const categories = useCategories();
  const [detailOpen, setDetailOpen] = useState(false);
  // Hosť môže byť vo viacerých kategóriách — ukážeme všetky.
  const catMetas = guestCategoryIds(categories, guest.categoryIds).map((id) => categoryMeta(categories, id));

  return (
    <li
      onClick={(e) => isPlainClick(e) && setDetailOpen(true)}
      className="flex items-center gap-3 px-4 sm:px-5 py-2.5 cursor-pointer hover:bg-brand-50/60 transition-colors"
    >
      {/* Attendance ikona */}
      <span
        className={`shrink-0 w-8 h-8 rounded-full ring-2 ring-white flex items-center justify-center text-sm ${attendanceClasses(guest.attendance)}`}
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
              className="ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-semibold uppercase tracking-wider align-middle"
              title="Dieťa"
            >
              <span aria-hidden="true">🧒</span>
              dieťa
            </span>
          )}
        </p>
        <div className="flex items-center gap-1.5 flex-wrap text-xs mt-1">
          {catMetas.map((catMeta) => (
            <span
              key={catMeta.label}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-medium ${catMeta.chipBg} ${catMeta.chipText} ${catMeta.chipBorder}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${catMeta.dot}`} aria-hidden="true" />
              {catMeta.label}
            </span>
          ))}
          {guest.submitted && (
            <span className="inline-flex items-center gap-1">
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 ring-1 ring-emerald-200 text-emerald-700 font-medium">
                ✓ RSVP odoslané
              </span>
              <ResetRsvpButton guestId={guest.id} guestName={guest.name} />
            </span>
          )}
          {guest.accommodation === "yes" && (
            <span className="px-2 py-0.5 rounded-full bg-brand-50 ring-1 ring-brand-100 text-brand-700">
              🛏 chce nocľah
            </span>
          )}
          {guest.intolerances.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 ring-1 ring-amber-200 text-amber-700">
              ⚠ {guest.intolerances.length} intolerancií
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setDetailOpen(true)}
        className="group shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white ring-1 ring-brand-100 text-brand-700 text-xs font-medium shadow-sm shadow-brand-500/5 hover:bg-brand-50 hover:ring-brand-200 transition-colors"
      >
        Detail
        <span aria-hidden="true" className="text-brand-400 group-hover:translate-x-0.5 transition-transform">
          →
        </span>
      </button>

      <GuestDetailModal guest={guest} invitations={invitations} open={detailOpen} onClose={() => setDetailOpen(false)} />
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
      return "bg-brand-50 text-slate-500";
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
