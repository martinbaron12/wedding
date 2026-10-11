"use client";

import { useState, useTransition } from "react";

import type { SongWithVotes } from "@/app/actions/music";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import type { SongStatus } from "@/db/schema";

/**
 * Zoznam pesničiek v jednej sekcii (queued / played / rejected).
 * Karty sú prispôsobené na palce — celý riadok je jasne oddelený,
 * like button je dostatočne veľký (min-h-11 = 44px = Apple/Google target).
 *
 * Delete UX: namiesto natívneho `window.confirm` používame zdieľaný
 * `ConfirmDialog` (ten istý ako v /seating). Jedna inštancia na celý
 * zoznam — stav `deletingSong` drží práve kliknutý song, dialog je
 * otvorený práve keď je != null.
 */
export default function SongList({
  songs,
  showRankNumbers,
  canVote,
  onToggleVote,
  isDj,
  onAdminSetStatus,
  onAdminDelete,
}: {
  songs: SongWithVotes[];
  showRankNumbers: boolean;
  canVote: boolean;
  onToggleVote: (songId: number) => void;
  isDj: boolean;
  onAdminSetStatus: (songId: number, status: SongStatus) => void;
  onAdminDelete: (songId: number) => void | Promise<void>;
}) {
  const [deletingSong, setDeletingSong] = useState<SongWithVotes | null>(null);
  const [isDeleting, startDelete] = useTransition();

  function handleConfirmDelete() {
    const target = deletingSong;
    if (!target) return;
    startDelete(async () => {
      try {
        await onAdminDelete(target.id);
      } finally {
        setDeletingSong(null);
      }
    });
  }

  return (
    <>
      <ul className="space-y-2">
        {songs.map((song, idx) => (
          <SongRow
            key={song.id}
            song={song}
            rank={showRankNumbers ? idx + 1 : null}
            canVote={canVote}
            onToggleVote={onToggleVote}
            isDj={isDj}
            onAdminSetStatus={onAdminSetStatus}
            onRequestDelete={(s) => setDeletingSong(s)}
          />
        ))}
      </ul>

      <ConfirmDialog
        open={deletingSong !== null}
        variant="danger"
        title="Zmazať pesničku?"
        message={
          deletingSong ? (
            <>
              Naozaj chceš zmazať pesničku{" "}
              <span className="font-semibold text-slate-800">
                „{deletingSong.title}&ldquo;
              </span>
              {deletingSong.artist && (
                <>
                  {" "}
                  od{" "}
                  <span className="text-slate-700">{deletingSong.artist}</span>
                </>
              )}
              ?
              <span className="block mt-2 text-slate-500 text-xs">
                Zmažú sa aj všetky lajky k tejto pesničke. Akcia sa nedá
                vrátiť.
              </span>
            </>
          ) : null
        }
        confirmLabel="Zmazať"
        cancelLabel="Zrušiť"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeletingSong(null);
        }}
      />
    </>
  );
}

function SongRow({
  song,
  rank,
  canVote,
  onToggleVote,
  isDj,
  onAdminSetStatus,
  onRequestDelete,
}: {
  song: SongWithVotes;
  rank: number | null;
  canVote: boolean;
  onToggleVote: (songId: number) => void;
  isDj: boolean;
  onAdminSetStatus: (songId: number, status: SongStatus) => void;
  /** Otvorí shared ConfirmDialog pre túto pesničku (bez priameho mazania). */
  onRequestDelete: (song: SongWithVotes) => void;
}) {
  const isPlayed = song.status === "played";
  const isRejected = song.status === "rejected";
  const dimmed = isPlayed || isRejected;

  return (
    <li
      className={`rounded-3xl border shadow-sm shadow-brand-500/10 transition-colors ${
        isPlayed
          ? "bg-emerald-50/60 border-emerald-100"
          : isRejected
            ? "bg-rose-50/60 border-rose-100"
            : "bg-white border-brand-100"
      }`}
    >
      <div className="flex items-stretch gap-3 p-3 sm:p-4">
        {/* Rank číslo (len pre queued) */}
        {rank !== null && (
          <div
            className="shrink-0 self-center w-8 text-center font-serif text-2xl text-brand-400 tabular-nums"
            aria-hidden="true"
          >
            {rank}
          </div>
        )}

        {/* Info o pesničke */}
        <div className="flex-1 min-w-0 self-center">
          <p
            className={`font-medium text-slate-900 truncate ${
              dimmed ? "line-through decoration-slate-300" : ""
            }`}
          >
            {song.title}
          </p>
          {song.artist && (
            <p className="text-sm text-slate-500 truncate">{song.artist}</p>
          )}
          {(song.addedBy || song.note) && (
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {song.addedBy && <span>Pridal(a): {song.addedBy}</span>}
              {song.addedBy && song.note && <span> · </span>}
              {song.note && (
                <span className="italic">&bdquo;{song.note}&ldquo;</span>
              )}
            </p>
          )}
        </div>

        {/* Like tlačidlo */}
        <button
          type="button"
          onClick={() => onToggleVote(song.id)}
          disabled={!canVote}
          aria-label={
            song.likedByMe
              ? `Odobrať lajk pesničke ${song.title}`
              : `Zalajkovať pesničku ${song.title}`
          }
          aria-pressed={song.likedByMe}
          className={`shrink-0 self-center flex flex-col items-center justify-center gap-0.5 min-w-[3.5rem] min-h-11 px-3 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
            song.likedByMe
              ? "bg-rose-500 text-white shadow-sm shadow-rose-500/30 hover:bg-rose-600"
              : "bg-white text-slate-600 border border-brand-100 hover:border-rose-200 hover:text-rose-600"
          }`}
        >
          <span aria-hidden="true" className="text-base leading-none">
            {song.likedByMe ? "❤" : "🤍"}
          </span>
          <span className="tabular-nums text-xs leading-none">
            {song.likes}
          </span>
        </button>
      </div>

      {/* Admin (DJ) ovládanie — len ak je user DJ */}
      {isDj && (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 px-3 sm:px-4 py-2 bg-brand-50/60 rounded-b-3xl">
          {song.status !== "played" && (
            <button
              type="button"
              onClick={() => onAdminSetStatus(song.id, "played")}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition-colors"
            >
              ✅ Zahrané
            </button>
          )}
          {song.status !== "rejected" && (
            <button
              type="button"
              onClick={() => onAdminSetStatus(song.id, "rejected")}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 transition-colors"
            >
              🚫 Nezahrám
            </button>
          )}
          {song.status !== "queued" && (
            <button
              type="button"
              onClick={() => onAdminSetStatus(song.id, "queued")}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-brand-200 text-slate-700 text-xs font-medium hover:bg-slate-100 transition-colors"
            >
              ↩ Späť do fronty
            </button>
          )}
          <button
            type="button"
            onClick={() => onRequestDelete(song)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-brand-200 text-slate-500 text-xs font-medium hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors ml-auto"
          >
            🗑 Zmazať
          </button>
        </div>
      )}
    </li>
  );
}
