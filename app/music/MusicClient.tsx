"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";

import {
  addSong,
  deleteSong,
  getSongs,
  setSongStatus,
  toggleVote,
  verifyDjPassword,
  type SongWithVotes,
} from "@/app/actions/music";
import { useIsClient } from "@/app/guests/useIsClient";
import type { SongStatus } from "@/db/schema";

import AddSongForm from "./AddSongForm";
import DjPanel from "./DjPanel";
import SongList from "./SongList";

/**
 * Localstorage klúče. Prefix „wedding-music-" aby sa jasne odlíšili
 * od prípadných iných modulov aplikácie (napr. keby sa v budúcnosti
 * pridala fotogaléria s vlastným local statom).
 */
const LS_VOTER_ID = "wedding-music-voter-id";
const LS_ADDED_BY = "wedding-music-added-by";
const LS_DJ_PASSWORD = "wedding-music-dj-password";

/**
 * Vygeneruje kryptograficky-slušné anonymné ID.
 * `crypto.randomUUID` je dostupné vo všetkých moderných prehliadačoch
 * (Safari 15.4+, Chrome 92+). Fallback pre veľmi staré ba prehliadače
 * neriešime — playlist je aj tak best-effort.
 */
function generateVoterId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Extrémne nepravdepodobný fallback (napr. staré Safari).
  return `v-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

type Section = {
  key: SongStatus;
  label: string;
  emptyLabel: string;
  emptyHint?: string;
};

const SECTIONS: Section[] = [
  {
    key: "queued",
    label: "🎧 Vo fronte",
    emptyLabel: "Zatiaľ tu nič nie je.",
    emptyHint: "Buď prvý, kto pridá pesničku!",
  },
  {
    key: "played",
    label: "✅ Už hrané",
    emptyLabel: "DJ zatiaľ nič neodškrtol.",
  },
  {
    key: "rejected",
    label: "🚫 Nezahrá",
    emptyLabel: "Nič tu nie je — všetko je stále v hre.",
  },
];

export default function MusicClient({
  initialSongs,
}: {
  initialSongs: SongWithVotes[];
}) {
  // Držíme kompletný zoznam v state, aby optimistické UI (like/unlike)
  // fungovalo bez čakania na round-trip a bez blikania celej stránky.
  const [songs, setSongs] = useState<SongWithVotes[]>(initialSongs);

  const [voterId, setVoterId] = useState<string | null>(null);
  const [addedBy, setAddedBy] = useState<string>("");

  // DJ režim — heslo v localStorage. `null` = nevie sa (SSR) alebo neprihlásený.
  const [djPassword, setDjPassword] = useState<string | null>(null);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Client-only marker cez useSyncExternalStore (bez setState v useEffect,
  // pretože React 19 pravidlo `react-hooks/set-state-in-effect` to zakazuje).
  const isClient = useIsClient();

  // 1) Inicializácia z localStorage — render-time, len raz.
  //    Pattern: „if prev !== current, setState during render" je odporúčaná
  //    náhrada za `useEffect(() => setState(...), [])` v React 19.
  //    Ten istý pattern používame v AddGuestModal.tsx.
  const [initialized, setInitialized] = useState(false);
  if (isClient && !initialized) {
    setInitialized(true);
    let vid = window.localStorage.getItem(LS_VOTER_ID);
    if (!vid) {
      vid = generateVoterId();
      window.localStorage.setItem(LS_VOTER_ID, vid);
    }
    setVoterId(vid);

    const savedName = window.localStorage.getItem(LS_ADDED_BY);
    if (savedName) setAddedBy(savedName);

    const savedDj = window.localStorage.getItem(LS_DJ_PASSWORD);
    if (savedDj) setDjPassword(savedDj);
  }

  // 2) Keď zistíme voterId, dofetchni znovu, aby sa doplnili „likedByMe" flagy.
  //    (SSR ich nevie, lebo voterId je len v localStorage klienta.)
  useEffect(() => {
    if (!voterId) return;
    let cancelled = false;
    (async () => {
      try {
        const fresh = await getSongs(voterId);
        if (!cancelled) setSongs(fresh);
      } catch (err) {
        console.error("Chyba pri načítaní pesničiek:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [voterId]);

  // Rozdelenie pesničiek do sekcií + zoradenie.
  const sections = useMemo(() => {
    const queued = songs
      .filter((s) => s.status === "queued")
      .sort((a, b) => {
        if (b.likes !== a.likes) return b.likes - a.likes;
        // Pri rovnosti staršie hore (spravodlivé pre skorých prispievateľov).
        return (
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      });
    const played = songs
      .filter((s) => s.status === "played")
      .sort((a, b) => {
        const at = a.statusChangedAt
          ? new Date(a.statusChangedAt).getTime()
          : 0;
        const bt = b.statusChangedAt
          ? new Date(b.statusChangedAt).getTime()
          : 0;
        return bt - at;
      });
    const rejected = songs
      .filter((s) => s.status === "rejected")
      .sort((a, b) => {
        const at = a.statusChangedAt
          ? new Date(a.statusChangedAt).getTime()
          : 0;
        const bt = b.statusChangedAt
          ? new Date(b.statusChangedAt).getTime()
          : 0;
        return bt - at;
      });
    return { queued, played, rejected };
  }, [songs]);

  const handleAddSong = useCallback(
    async (data: { title: string; artist: string; addedBy: string; note: string }) => {
      // Uložíme meno pre budúce použitie (nech ho user nemusí písať znova).
      if (data.addedBy.trim()) {
        window.localStorage.setItem(LS_ADDED_BY, data.addedBy.trim());
        setAddedBy(data.addedBy.trim());
      }

      const result = await addSong(data);

      // Refetchni celý zoznam (jednoduchšie ako patchovať manuálne — vzhľadom
      // na deduplikáciu a agregácie chceme mať pravdu vždy zo servera).
      const fresh = await getSongs(voterId);
      setSongs(fresh);

      if (!result.created) {
        setStatusMessage(
          "Táto pesnička už bola pridaná — zalajkuj ju v rebríčku ❤",
        );
        setTimeout(() => setStatusMessage(null), 4000);
      } else {
        setStatusMessage("Pesnička pridaná do playlistu 🎶");
        setTimeout(() => setStatusMessage(null), 3000);
      }
    },
    [voterId],
  );

  const handleToggleVote = useCallback(
    (songId: number) => {
      if (!voterId) return; // ešte pred hydration — user nemôže kliknúť, tlačidlá sú disabled

      // Optimistický update — user vidí zmenu okamžite, potom server potvrdí.
      setSongs((prev) =>
        prev.map((s) => {
          if (s.id !== songId) return s;
          const nowLiked = !s.likedByMe;
          return {
            ...s,
            likedByMe: nowLiked,
            likes: Math.max(0, s.likes + (nowLiked ? 1 : -1)),
          };
        }),
      );

      startTransition(async () => {
        try {
          const { likes, likedByMe } = await toggleVote(songId, voterId);
          setSongs((prev) =>
            prev.map((s) => (s.id === songId ? { ...s, likes, likedByMe } : s)),
          );
        } catch (err) {
          console.error(err);
          // Rollback pri chybe.
          setSongs((prev) =>
            prev.map((s) => {
              if (s.id !== songId) return s;
              const rolled = !s.likedByMe;
              return {
                ...s,
                likedByMe: rolled,
                likes: Math.max(0, s.likes + (rolled ? 1 : -1)),
              };
            }),
          );
        }
      });
    },
    [voterId],
  );

  const handleAdminSetStatus = useCallback(
    async (songId: number, status: SongStatus) => {
      if (!djPassword) return;
      // Optimisticky prepneme status; ak by server odmietol, rollback
      // spravíme cez refetch nižšie.
      const prevSnapshot = songs;
      setSongs((prev) =>
        prev.map((s) =>
          s.id === songId
            ? { ...s, status, statusChangedAt: new Date() }
            : s,
        ),
      );
      try {
        await setSongStatus(songId, status, djPassword);
      } catch (err) {
        console.error(err);
        setSongs(prevSnapshot);
        setStatusMessage("DJ akcia zlyhala. Skús sa znova prihlásiť.");
        setTimeout(() => setStatusMessage(null), 4000);
      }
    },
    [djPassword, songs],
  );

  const handleAdminDelete = useCallback(
    async (songId: number) => {
      if (!djPassword) return;
      const prevSnapshot = songs;
      setSongs((prev) => prev.filter((s) => s.id !== songId));
      try {
        await deleteSong(songId, djPassword);
      } catch (err) {
        console.error(err);
        setSongs(prevSnapshot);
        setStatusMessage("Zmazanie zlyhalo.");
        setTimeout(() => setStatusMessage(null), 4000);
      }
    },
    [djPassword, songs],
  );

  const handleDjLogin = useCallback(async (password: string): Promise<boolean> => {
    const ok = await verifyDjPassword(password);
    if (ok) {
      window.localStorage.setItem(LS_DJ_PASSWORD, password);
      setDjPassword(password);
    }
    return ok;
  }, []);

  const handleDjLogout = useCallback(() => {
    window.localStorage.removeItem(LS_DJ_PASSWORD);
    setDjPassword(null);
  }, []);

  const isDj = djPassword !== null;

  return (
    <div className="space-y-8">
      {/* Formulár na pridanie novej pesničky */}
      <AddSongForm
        defaultAddedBy={addedBy}
        onSubmit={handleAddSong}
        disabled={!voterId}
      />

      {/* Toast správa */}
      {statusMessage && (
        <div className="text-center">
          <span className="inline-block px-4 py-2 rounded-full bg-sky-100 border border-sky-200 text-sky-800 text-sm">
            {statusMessage}
          </span>
        </div>
      )}

      {/* Zoznamy po sekciách */}
      {SECTIONS.map((section) => {
        const list = sections[section.key];
        return (
          <section key={section.key}>
            <div className="flex items-baseline justify-between gap-3 mb-3 px-1">
              <h2 className="font-serif text-2xl sm:text-3xl text-sky-900">
                {section.label}
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {list.length}
              </span>
            </div>

            {list.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-sky-200 bg-white/50 p-6 text-center text-slate-500 text-sm">
                <p>{section.emptyLabel}</p>
                {section.emptyHint && (
                  <p className="text-xs text-slate-400 mt-1">
                    {section.emptyHint}
                  </p>
                )}
              </div>
            ) : (
              <SongList
                songs={list}
                showRankNumbers={section.key === "queued"}
                canVote={voterId !== null && !isPending}
                onToggleVote={handleToggleVote}
                isDj={isDj}
                onAdminSetStatus={handleAdminSetStatus}
                onAdminDelete={handleAdminDelete}
              />
            )}
          </section>
        );
      })}

      {/* DJ panel – fixný spodok obrazovky */}
      <DjPanel
        isDj={isDj}
        onLogin={handleDjLogin}
        onLogout={handleDjLogout}
      />
    </div>
  );
}
