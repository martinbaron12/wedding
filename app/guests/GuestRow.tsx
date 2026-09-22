"use client";

import { useState, useTransition } from "react";

import { updateGuest, type UpdateGuestInput } from "@/app/actions/guests";
import type {
  AccommodationStatus,
  AttendanceStatus,
  Guest,
} from "@/db/schema";

const ATTENDANCE_OPTIONS: AttendanceStatus[] = [
  "pending",
  "yes",
  "no",
  "unsure",
];
const ACCOMMODATION_OPTIONS: AccommodationStatus[] = ["yes", "no", "unsure"];

/**
 * Jeden editovateľný riadok tabuľky hostí.
 * Drží lokálny stav formulára, pri Save volá server action `updateGuest`.
 */
export default function GuestRow({ guest }: { guest: Guest }) {
  const [form, setForm] = useState<UpdateGuestInput>(() => ({
    invitationId: guest.invitationId,
    name: guest.name,
    attendance: guest.attendance,
    accommodation: guest.accommodation,
    intolerances: guest.intolerances,
    dietNote: guest.dietNote,
    song: guest.song,
    message: guest.message,
    submitted: guest.submitted,
    submittedAt: guest.submittedAt ? guest.submittedAt.toISOString() : null,
  }));
  const [isPending, startTransition] = useTransition();
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Jednoduchý helper na update jedného poľa
  function set<K extends keyof UpdateGuestInput>(
    key: K,
    value: UpdateGuestInput[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSavedAt(null);
  }

  function handleSave() {
    setError(null);
    startTransition(async () => {
      try {
        await updateGuest(guest.id, form);
        setSavedAt(new Date());
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Chyba pri ukladaní");
      }
    });
  }

  return (
    <tr className="border-t border-slate-100 align-top">
      {/* ID */}
      <td className="px-2 py-2 text-slate-500 text-xs">{guest.id}</td>

      {/* Invitation ID */}
      <td className="px-2 py-2">
        <input
          type="text"
          value={form.invitationId}
          onChange={(e) => set("invitationId", e.target.value)}
          className="w-20 px-2 py-1 rounded border border-slate-200 text-xs"
        />
      </td>

      {/* Name */}
      <td className="px-2 py-2">
        <input
          type="text"
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          className="w-40 px-2 py-1 rounded border border-slate-200 text-sm font-medium"
        />
      </td>

      {/* Attendance */}
      <td className="px-2 py-2">
        <select
          value={form.attendance}
          onChange={(e) => set("attendance", e.target.value as AttendanceStatus)}
          className="px-2 py-1 rounded border border-slate-200 text-xs bg-white"
        >
          {ATTENDANCE_OPTIONS.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </td>

      {/* Accommodation */}
      <td className="px-2 py-2">
        <select
          value={form.accommodation ?? ""}
          onChange={(e) =>
            set(
              "accommodation",
              e.target.value === "" ? null : (e.target.value as AccommodationStatus),
            )
          }
          className="px-2 py-1 rounded border border-slate-200 text-xs bg-white"
        >
          <option value="">—</option>
          {ACCOMMODATION_OPTIONS.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </td>

      {/* Intolerances (comma-separated) */}
      <td className="px-2 py-2">
        <input
          type="text"
          value={form.intolerances.join(", ")}
          onChange={(e) =>
            set(
              "intolerances",
              e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            )
          }
          placeholder="gluten, lactose"
          className="w-36 px-2 py-1 rounded border border-slate-200 text-xs"
        />
      </td>

      {/* Diet note */}
      <td className="px-2 py-2">
        <textarea
          value={form.dietNote}
          onChange={(e) => set("dietNote", e.target.value)}
          rows={1}
          className="w-40 px-2 py-1 rounded border border-slate-200 text-xs resize-y"
        />
      </td>

      {/* Song */}
      <td className="px-2 py-2">
        <input
          type="text"
          value={form.song}
          onChange={(e) => set("song", e.target.value)}
          className="w-40 px-2 py-1 rounded border border-slate-200 text-xs"
        />
      </td>

      {/* Message */}
      <td className="px-2 py-2">
        <textarea
          value={form.message}
          onChange={(e) => set("message", e.target.value)}
          rows={1}
          className="w-48 px-2 py-1 rounded border border-slate-200 text-xs resize-y"
        />
      </td>

      {/* Submitted */}
      <td className="px-2 py-2 text-center">
        <input
          type="checkbox"
          checked={form.submitted}
          onChange={(e) => set("submitted", e.target.checked)}
          className="w-4 h-4"
        />
      </td>

      {/* Submitted at (datetime-local) */}
      <td className="px-2 py-2">
        <input
          type="datetime-local"
          value={form.submittedAt ? toDatetimeLocal(form.submittedAt) : ""}
          onChange={(e) =>
            set(
              "submittedAt",
              e.target.value === "" ? null : new Date(e.target.value).toISOString(),
            )
          }
          className="px-2 py-1 rounded border border-slate-200 text-xs"
        />
      </td>

      {/* Edited at (read-only) */}
      <td className="px-2 py-2 text-slate-500 text-xs whitespace-nowrap">
        {guest.editedAt
          ? new Date(guest.editedAt).toLocaleString("sk-SK")
          : "—"}
      </td>

      {/* Save */}
      <td className="px-2 py-2 whitespace-nowrap">
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="px-3 py-1 rounded bg-sky-600 text-white text-xs font-medium hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isPending ? "…" : "Save"}
        </button>
        {savedAt && !error && (
          <div className="text-[10px] text-green-600 mt-1">
            ✓ {savedAt.toLocaleTimeString("sk-SK")}
          </div>
        )}
        {error && (
          <div className="text-[10px] text-red-600 mt-1 max-w-[120px] break-words">
            {error}
          </div>
        )}
      </td>
    </tr>
  );
}

/**
 * ISO string → hodnota vhodná pre <input type="datetime-local">
 * (potrebuje formát "YYYY-MM-DDTHH:mm" bez timezone info).
 */
function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
