"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { downloadUrl, type GalleryAlbum, type GalleryPhoto } from "@/app/lib/photos";
import { useIsClient } from "@/app/guests/useIsClient";

type Props = {
  photos: GalleryPhoto[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  isAdmin: boolean;
  albums: GalleryAlbum[];
  busy: boolean;
  onToggleHidden: (p: GalleryPhoto) => void;
  onMove: (p: GalleryPhoto, albumId: number) => void;
  onDelete: (p: GalleryPhoto) => void;
};

const dateFmt = new Intl.DateTimeFormat("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

/** Fotka na celú obrazovku — šípky / swipe na ďalšiu, Esc zavrie. */
export default function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
  isAdmin,
  albums,
  busy,
  onToggleHidden,
  onMove,
  onDelete,
}: Props) {
  const isClient = useIsClient();
  const touchX = useRef<number | null>(null);
  const photo = photos[index];
  const hasPrev = index > 0;
  const hasNext = index < photos.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      else if (e.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, photos.length, onIndex, onClose]);

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  if (!isClient || !photo) return null;

  const navBtn =
    "absolute top-1/2 -translate-y-1/2 w-11 h-11 hidden sm:flex items-center justify-center rounded-full bg-white/10 text-white text-2xl hover:bg-white/25 transition-colors";
  const barBtn =
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white text-sm hover:bg-white/20 disabled:opacity-50 transition-colors";

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950" role="dialog" aria-modal="true" aria-label="Fotka">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white/80 text-sm">
        <span className="tabular-nums">
          {index + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zavrieť"
          className="w-10 h-10 flex items-center justify-center rounded-full text-2xl hover:bg-white/15"
        >
          ×
        </button>
      </div>

      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-2 sm:px-16"
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (dx > 50 && hasPrev) onIndex(index - 1);
          else if (dx < -50 && hasNext) onIndex(index + 1);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- súbory z Blobu sú už zmenšené */}
        <img
          key={photo.id}
          src={photo.url}
          alt=""
          className={`max-w-full max-h-full object-contain rounded-lg shadow-2xl ${photo.hidden ? "opacity-50" : ""}`}
        />
        {hasPrev && (
          <button type="button" onClick={() => onIndex(index - 1)} aria-label="Predchádzajúca" className={`${navBtn} left-3`}>
            ‹
          </button>
        )}
        {hasNext && (
          <button type="button" onClick={() => onIndex(index + 1)} aria-label="Ďalšia" className={`${navBtn} right-3`}>
            ›
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-4 text-white/80 text-sm">
        {photo.uploaderName && <span className="mr-2">📷 {photo.uploaderName}</span>}
        <span className="mr-2 text-white/50">{dateFmt.format(new Date(photo.createdAt))}</span>
        <a href={downloadUrl(photo.originalUrl ?? photo.url)} className={barBtn}>
          ⬇ Stiahnuť
        </a>
        {isAdmin && (
          <>
            {photo.kind === "official" && albums.length > 1 && (
              <select
                value={photo.albumId ?? ""}
                onChange={(e) => onMove(photo, Number(e.target.value))}
                disabled={busy}
                aria-label="Presunúť do albumu"
                className="px-3 py-1.5 rounded-full bg-white/10 text-white text-sm border-0 focus:outline-none focus:ring-2 focus:ring-white/40"
              >
                {albums.map((a) => (
                  <option key={a.id} value={a.id} className="text-slate-900">
                    {a.name}
                  </option>
                ))}
              </select>
            )}
            <button type="button" onClick={() => onToggleHidden(photo)} disabled={busy} className={barBtn}>
              {photo.hidden ? "👁 Zobraziť hosťom" : "🙈 Skryť"}
            </button>
            <button type="button" onClick={() => onDelete(photo)} disabled={busy} className={`${barBtn} hover:bg-rose-500/80`}>
              🗑 Zmazať
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
