"use client";

import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  checkPhotoCode,
  createAlbum,
  deleteAlbum,
  deletePhoto,
  movePhoto,
  regeneratePhotoKey,
  renameAlbum,
  reorderAlbums,
  setPhotoHidden,
} from "@/app/actions/photos";
import ConfirmDialog from "@/app/guests/ConfirmDialog";
import type { GalleryAlbum, GalleryPhoto, GuestIdentity } from "@/app/lib/photos";

import Lightbox from "./Lightbox";
import { uploadMany, uploadPhoto } from "./upload-photo";

type Props = {
  weddingId: number;
  initialAlbums: GalleryAlbum[];
  initialPhotos: GalleryPhoto[];
  isAdmin: boolean;
  /** Je nastavené úložisko (Vercel Blob)? */
  uploadsEnabled: boolean;
  /** Platný kľúč z QR odkazu (`?k=…`) — hosť sa potom preukáže iba menom. */
  urlKey: string | null;
  qr: { url: string; svg: string } | null;
};

type Tab = number | "guests";

/* ── Kto nahráva (uložené v prehliadači) ──────────────────────────── */

type StoredIdentity = GuestIdentity & { label: string };
const IDENTITY_KEY = "photoIdentity";
const identityListeners = new Set<() => void>();

function readIdentityRaw(): string | null {
  try {
    return localStorage.getItem(IDENTITY_KEY);
  } catch {
    return null;
  }
}

function saveIdentity(identity: StoredIdentity | null) {
  try {
    if (identity) localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
    else localStorage.removeItem(IDENTITY_KEY);
  } catch {
    // súkromné okno — identita platí iba do obnovenia stránky
  }
  identityListeners.forEach((l) => l());
}

function useStoredIdentity(): StoredIdentity | null {
  const raw = useSyncExternalStore(
    (cb) => {
      identityListeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        identityListeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    readIdentityRaw,
    () => null,
  );
  return useMemo(() => {
    if (!raw) return null;
    try {
      const v = JSON.parse(raw);
      return v?.type === "code" || v?.type === "key" ? (v as StoredIdentity) : null;
    } catch {
      return null;
    }
  }, [raw]);
}

/* ── Galéria ──────────────────────────────────────────────────────── */

export default function PhotosClient({
  weddingId,
  initialAlbums,
  initialPhotos,
  isAdmin,
  uploadsEnabled,
  urlKey,
  qr,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Fotky držíme lokálne (nové sa pridajú hneď po nahratí); po
  // router.refresh() prevezmeme čerstvé dáta zo servera.
  const [photos, setPhotos] = useState(initialPhotos);
  const [prevInitial, setPrevInitial] = useState(initialPhotos);
  if (prevInitial !== initialPhotos) {
    setPrevInitial(initialPhotos);
    setPhotos(initialPhotos);
  }
  const albums = initialAlbums;

  const countByAlbum = useMemo(() => {
    const m = new Map<number, number>();
    for (const p of photos) if (p.albumId !== null) m.set(p.albumId, (m.get(p.albumId) ?? 0) + 1);
    return m;
  }, [photos]);
  const guestPhotos = useMemo(() => photos.filter((p) => p.kind === "guest"), [photos]);

  // Hosť nevidí prázdne albumy.
  const visibleAlbums = isAdmin ? albums : albums.filter((a) => countByAlbum.has(a.id));
  const [tabState, setTab] = useState<Tab | null>(null);
  const tab: Tab =
    tabState !== null && (tabState === "guests" || visibleAlbums.some((a) => a.id === tabState))
      ? tabState
      : urlKey
        ? "guests" // prišiel cez QR kód — chce nahrávať
        : (visibleAlbums.find((a) => countByAlbum.has(a.id))?.id ?? visibleAlbums[0]?.id ?? "guests");

  const tabPhotos = useMemo(
    () =>
      tab === "guests"
        ? guestPhotos
        : photos
            .filter((p) => p.albumId === tab)
            // oficiálne fotky v poradí nahratia
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id),
    [tab, photos, guestPhotos],
  );

  const [lightbox, setLightbox] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<GalleryPhoto | null>(null);

  function run(action: () => Promise<unknown>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        after?.();
        router.refresh();
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Niečo sa nepodarilo.");
      }
    });
  }

  function patchPhoto(id: number, patch: Partial<GalleryPhoto>) {
    setPhotos((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  return (
    <div className="space-y-6">
      {/* Záložky */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {visibleAlbums.map((a) => (
          <TabButton key={a.id} active={tab === a.id} onClick={() => setTab(a.id)} count={countByAlbum.get(a.id) ?? 0}>
            {a.name}
          </TabButton>
        ))}
        <TabButton active={tab === "guests"} onClick={() => setTab("guests")} count={guestPhotos.length}>
          📷 Od hostí
        </TabButton>
        {isAdmin && <NewAlbumButton disabled={isPending} onCreate={(name) => run(async () => setTab((await createAlbum(name)).id))} />}
      </div>

      {error && (
        <p className="max-w-xl mx-auto text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2 text-center">
          {error}
        </p>
      )}

      {isAdmin && !uploadsEnabled && (
        <p className="max-w-xl mx-auto text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 text-center">
          Úložisko fotiek (Vercel Blob) ešte nie je nastavené, nahrávanie je vypnuté.
        </p>
      )}

      {/* Nástroje nad mriežkou */}
      {tab === "guests" ? (
        <>
          {uploadsEnabled && (
            <GuestUploader
              weddingId={weddingId}
              urlKey={urlKey}
              onPhoto={(p) => setPhotos((ps) => [p, ...ps])}
              onDone={() => router.refresh()}
            />
          )}
          {isAdmin && qr && <QrCard qr={qr} busy={isPending} onRegenerate={() => run(regeneratePhotoKey)} />}
        </>
      ) : (
        isAdmin && (
          <AlbumAdminBar
            key={tab}
            album={albums.find((a) => a.id === tab)!}
            index={albums.findIndex((a) => a.id === tab)}
            albumCount={albums.length}
            photoCount={tabPhotos.length}
            weddingId={weddingId}
            uploadsEnabled={uploadsEnabled}
            busy={isPending}
            onRename={(name) => run(() => renameAlbum(tab, name))}
            onMove={(dir) => {
              const ids = albums.map((a) => a.id);
              const i = ids.indexOf(tab);
              [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
              run(() => reorderAlbums(ids));
            }}
            onDelete={() => run(() => deleteAlbum(tab), () => setTab(null))}
            onPhoto={(p) => setPhotos((ps) => [...ps, p])}
            onDone={() => router.refresh()}
          />
        )
      )}

      {/* Mriežka */}
      {tabPhotos.length === 0 ? (
        <p className="text-center text-slate-500 text-sm py-16">
          {tab === "guests" ? "Zatiaľ tu nie sú žiadne fotky od hostí. Buď prvý!" : "V tomto albume zatiaľ nie sú fotky."}
        </p>
      ) : (
        <div className="columns-2 sm:columns-3 lg:columns-4 gap-2 sm:gap-3">
          {tabPhotos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setLightbox(i)}
              className="group relative block w-full mb-2 sm:mb-3 overflow-hidden rounded-xl bg-brand-50 shadow-sm shadow-brand-500/10 break-inside-avoid"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- náhľady sú už zmenšené */}
              <img
                src={p.thumbUrl}
                alt=""
                loading="lazy"
                width={p.width ?? undefined}
                height={p.height ?? undefined}
                className={`w-full h-auto transition-transform duration-300 group-hover:scale-[1.03] ${p.hidden ? "opacity-40" : ""}`}
              />
              {p.hidden && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/70 text-white text-[11px]">Skrytá</span>
              )}
              {p.uploaderName && (
                <span className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-slate-900/60 to-transparent text-left text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity truncate">
                  {p.uploaderName}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {lightbox !== null && tabPhotos[lightbox] && (
        <Lightbox
          photos={tabPhotos}
          index={lightbox}
          onIndex={setLightbox}
          onClose={() => setLightbox(null)}
          isAdmin={isAdmin}
          albums={albums}
          busy={isPending}
          onToggleHidden={(p) => {
            patchPhoto(p.id, { hidden: !p.hidden });
            run(() => setPhotoHidden(p.id, !p.hidden));
          }}
          onMove={(p, albumId) => {
            setLightbox(null);
            patchPhoto(p.id, { albumId });
            run(() => movePhoto(p.id, albumId));
          }}
          onDelete={setToDelete}
        />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Zmazať fotku?"
        message="Fotka sa natrvalo zmaže z galérie aj z úložiska."
        confirmLabel="Zmazať"
        variant="danger"
        isBusy={isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          const p = toDelete!;
          setToDelete(null);
          setLightbox(null);
          setPhotos((ps) => ps.filter((x) => x.id !== p.id));
          run(() => deletePhoto(p.id));
        }}
      />
    </div>
  );
}

function TabButton({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
        active
          ? "bg-brand-600 border-brand-600 text-white shadow-sm shadow-brand-500/20"
          : "bg-white/80 border-brand-100 text-slate-600 hover:bg-white hover:text-brand-700"
      }`}
    >
      {children}
      <span className={`text-xs tabular-nums ${active ? "text-white/70" : "text-slate-400"}`}>{count}</span>
    </button>
  );
}

function NewAlbumButton({ disabled, onCreate }: { disabled: boolean; onCreate: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 px-4 py-2 rounded-full text-sm font-medium border border-dashed border-brand-300 text-brand-700 bg-white/60 hover:bg-white"
      >
        + Album
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onCreate(name.trim());
        setName("");
        setOpen(false);
      }}
      className="inline-flex items-center gap-1"
    >
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        maxLength={80}
        placeholder="Názov albumu, napr. Obrad"
        className="w-52 px-3 py-2 rounded-full border border-brand-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
      />
      <button type="submit" disabled={disabled} className="px-4 py-2 rounded-full bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">
        Pridať
      </button>
      <button type="button" onClick={() => setOpen(false)} aria-label="Zrušiť" className="w-9 h-9 rounded-full text-slate-400 hover:bg-slate-100">
        ×
      </button>
    </form>
  );
}

/* ── Nahrávanie ───────────────────────────────────────────────────── */

type Progress = { total: number; done: number; failed: number; lastError: string | null; finished: boolean };

function useUploader(onDone: () => void) {
  const [progress, setProgress] = useState<Progress | null>(null);
  async function start(files: File[], upload1: (f: File) => Promise<GalleryPhoto>, onPhoto: (p: GalleryPhoto) => void) {
    if (files.length === 0) return;
    setProgress({ total: files.length, done: 0, failed: 0, lastError: null, finished: false });
    const res = await uploadMany(
      files,
      upload1,
      (done, failed) => setProgress((p) => p && { ...p, done, failed }),
      onPhoto,
    );
    setProgress((p) => p && { ...p, lastError: res.lastError, finished: true });
    onDone();
  }
  return { progress, start, uploading: progress !== null && !progress.finished };
}

function ProgressBar({ progress }: { progress: Progress }) {
  const pct = Math.round((progress.done / progress.total) * 100);
  const ok = progress.done - progress.failed;
  return (
    <div className="space-y-1.5" aria-live="polite">
      <div className="h-2 rounded-full bg-brand-100 overflow-hidden">
        <div className="h-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-slate-500">
        {progress.finished
          ? `Hotovo — pridaných ${ok} z ${progress.total}.`
          : `Nahrávam ${progress.done} / ${progress.total}…`}
        {progress.failed > 0 && <span className="text-rose-600"> Nepodarilo sa: {progress.failed} ({progress.lastError})</span>}
      </p>
    </div>
  );
}

function PickFilesButton({
  label,
  disabled,
  onFiles,
}: {
  label: string;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label
      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand-600 text-white text-sm font-medium shadow-sm shadow-brand-500/20 hover:bg-brand-700 transition-colors ${
        disabled ? "opacity-60 pointer-events-none" : ""
      }`}
    >
      <span aria-hidden="true">＋</span>
      {label}
      <input
        type="file"
        accept="image/*"
        multiple
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          onFiles(files);
        }}
      />
    </label>
  );
}

function GuestUploader({
  weddingId,
  urlKey,
  onPhoto,
  onDone,
}: {
  weddingId: number;
  urlKey: string | null;
  onPhoto: (p: GalleryPhoto) => void;
  onDone: () => void;
}) {
  const stored = useStoredIdentity();
  // QR odkaz s novým kľúčom má prednosť pred starým uloženým kľúčom.
  const identity: StoredIdentity | null =
    stored?.type === "key" && urlKey && stored.key !== urlKey ? { ...stored, key: urlKey } : stored;
  const { progress, start, uploading } = useUploader(onDone);
  const [mode, setMode] = useState<"name" | "code">(urlKey ? "name" : "code");
  const [value, setValue] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();

  function submitIdentity(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const v = value.trim();
    if (!v) return;
    if (mode === "name" && urlKey) {
      saveIdentity({ type: "key", key: urlKey, name: v, label: v });
      return;
    }
    startCheck(async () => {
      const res = await checkPhotoCode(v);
      if (res.ok) saveIdentity({ type: "code", code: v, label: res.name });
      else setFormError(res.error);
    });
  }

  return (
    <div className="max-w-xl mx-auto rounded-3xl bg-white/85 backdrop-blur border border-brand-100 shadow-sm shadow-brand-500/10 p-5 sm:p-6 text-center space-y-4">
      {identity ? (
        <>
          <p className="text-sm text-slate-600">
            Nahrávaš ako <strong className="text-brand-900">{identity.label}</strong>{" "}
            <button
              type="button"
              onClick={() => saveIdentity(null)}
              disabled={uploading}
              className="ml-1 text-xs text-brand-600 underline underline-offset-2 hover:text-brand-800"
            >
              zmeniť
            </button>
          </p>
          <PickFilesButton
            label="Pridať fotky"
            disabled={uploading}
            onFiles={(files) => {
              const guestIdentity: GuestIdentity =
                identity.type === "code"
                  ? { type: "code", code: identity.code }
                  : { type: "key", key: identity.key, name: identity.name };
              void start(files, (f) => uploadPhoto(f, weddingId, { kind: "guest", identity: guestIdentity }), onPhoto);
            }}
          />
          {progress && <ProgressBar progress={progress} />}
        </>
      ) : (
        <form onSubmit={submitIdentity} className="space-y-3">
          <p className="font-serif text-xl text-brand-900">Pridaj svoje fotky</p>
          <p className="text-sm text-slate-500">
            {mode === "name" ? "Napíš svoje meno, aby sme vedeli, od koho fotky sú." : "Zadaj kód, ktorý nájdeš na svojej pozvánke."}
          </p>
          <div className="flex gap-2 max-w-sm mx-auto">
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={mode === "name" ? 120 : 32}
              placeholder={mode === "name" ? "Tvoje meno" : "Kód z pozvánky"}
              autoCapitalize={mode === "code" ? "characters" : "words"}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full border border-brand-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
            <button
              type="submit"
              disabled={checking}
              className="px-5 py-2.5 rounded-full bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-60"
            >
              Pokračovať
            </button>
          </div>
          {formError && <p className="text-sm text-rose-700">{formError}</p>}
          {urlKey && (
            <button
              type="button"
              onClick={() => {
                setMode(mode === "name" ? "code" : "name");
                setValue("");
                setFormError(null);
              }}
              className="text-xs text-brand-600 underline underline-offset-2 hover:text-brand-800"
            >
              {mode === "name" ? "Mám kód z pozvánky" : "Nemám kód — napíšem meno"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}

/* ── Admin ────────────────────────────────────────────────────────── */

function AlbumAdminBar({
  album,
  index,
  albumCount,
  photoCount,
  weddingId,
  uploadsEnabled,
  busy,
  onRename,
  onMove,
  onDelete,
  onPhoto,
  onDone,
}: {
  album: GalleryAlbum;
  index: number;
  albumCount: number;
  photoCount: number;
  weddingId: number;
  uploadsEnabled: boolean;
  busy: boolean;
  onRename: (name: string) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
  onPhoto: (p: GalleryPhoto) => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(album.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { progress, start, uploading } = useUploader(onDone);
  const iconBtn =
    "w-9 h-9 flex items-center justify-center rounded-full text-slate-500 hover:bg-white hover:text-brand-700 disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="rounded-3xl bg-white/85 backdrop-blur border border-brand-100 shadow-sm shadow-brand-500/10 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] uppercase tracking-widest text-slate-400 mr-1">Album</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const n = name.trim();
            if (!n) setName(album.name);
            else if (n !== album.name) onRename(n);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          maxLength={80}
          aria-label="Názov albumu"
          className="flex-1 min-w-40 px-3 py-1.5 rounded-lg border border-transparent hover:border-brand-100 focus:border-brand-200 bg-transparent focus:bg-white font-serif text-lg text-brand-900 focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
        <button type="button" onClick={() => onMove(-1)} disabled={busy || index === 0} aria-label="Posunúť doľava" className={iconBtn}>
          ←
        </button>
        <button type="button" onClick={() => onMove(1)} disabled={busy || index === albumCount - 1} aria-label="Posunúť doprava" className={iconBtn}>
          →
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          disabled={busy || uploading}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm text-slate-500 hover:bg-rose-50 hover:text-rose-600"
        >
          🗑 Zmazať album
        </button>
        {uploadsEnabled && (
          <PickFilesButton
            label="Nahrať fotky"
            disabled={uploading}
            onFiles={(files) => void start(files, (f) => uploadPhoto(f, weddingId, { kind: "official", albumId: album.id }), onPhoto)}
          />
        )}
      </div>
      {progress && <ProgressBar progress={progress} />}

      <ConfirmDialog
        open={confirmDelete}
        title="Zmazať album?"
        message={
          <>
            Album <strong>{album.name}</strong> sa zmaže
            {photoCount > 0 ? ` aj so všetkými fotkami (${photoCount}).` : "."} Toto sa nedá vrátiť.
          </>
        }
        confirmLabel="Zmazať"
        variant="danger"
        isBusy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          onDelete();
        }}
      />
    </div>
  );
}

function QrCard({
  qr,
  busy,
  onRegenerate,
}: {
  qr: { url: string; svg: string };
  busy: boolean;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const svgHref = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.svg)}`;

  return (
    <details className="max-w-xl mx-auto rounded-3xl bg-white/85 backdrop-blur border border-brand-100 shadow-sm shadow-brand-500/10">
      <summary className="px-5 py-3 text-sm font-medium text-brand-800">QR kód na nahrávanie fotiek (iba pre vás)</summary>
      <div className="px-5 pb-5 flex flex-col sm:flex-row items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG vygenerované na serveri */}
        <img src={svgHref} alt="QR kód" className="w-44 h-44 rounded-xl border border-brand-100 bg-white p-2" />
        <div className="space-y-3 text-sm text-slate-600 min-w-0">
          <p>
            Vytlačte ho na stoly — hosť ho naskenuje, napíše meno a môže nahrávať aj bez kódu z pozvánky.
          </p>
          <p className="font-mono text-xs break-all text-slate-500">{qr.url}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(qr.url);
                setCopied(true);
              }}
              className="px-3 py-1.5 rounded-full border border-brand-200 bg-white text-brand-700 hover:bg-brand-50"
            >
              {copied ? "✓ Skopírované" : "Kopírovať odkaz"}
            </button>
            <a href={svgHref} download="fotky-qr.svg" className="px-3 py-1.5 rounded-full border border-brand-200 bg-white text-brand-700 hover:bg-brand-50">
              Stiahnuť QR
            </a>
            <button
              type="button"
              onClick={() => setConfirm(true)}
              disabled={busy}
              className="px-3 py-1.5 rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            >
              Nový odkaz
            </button>
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Vytvoriť nový odkaz?"
        message="Starý QR kód prestane fungovať (hostia, ktorí už nahrávajú, budú musieť naskenovať nový)."
        confirmLabel="Vytvoriť nový"
        variant="danger"
        isBusy={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          onRegenerate();
        }}
      />
    </details>
  );
}
