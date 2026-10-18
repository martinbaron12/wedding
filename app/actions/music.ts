"use server";

import { and, asc, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdminOrDj } from "@/app/lib/auth";
import { requireWedding } from "@/app/lib/wedding";
import { db } from "@/db";
import {
  songs,
  songVotes,
  type Song,
  type SongStatus,
} from "@/db/schema";

/**
 * Verejný „view model" pesničky pre klienta — nie priamo DB row,
 * pretože k nej pripájame:
 *  - `likes`: agregovaný počet hlasov cez LEFT JOIN
 *  - `likedByMe`: či daný voter už hlasoval (na základe voterId z klienta)
 *
 * Prečo jeden endpoint namiesto dvoch (list + „moje like-y"):
 * jedno round-trip, žiadny „flicker" po prvom renderi, a rebríček
 * je vždy konzistentný s tým, ako sú like-y označené.
 */
export type SongWithVotes = Song & {
  likes: number;
  likedByMe: boolean;
};

/**
 * Vráti VŠETKY pesničky (queued + played + rejected) v jednej dávke,
 * s počtom lajkov a informáciou, či ich lajkol konkrétny `voterId`.
 *
 * Zoradenie:
 *  - queued  → podľa lajkov DESC, pri rovnosti podľa `createdAt` ASC
 *    (staršie vyššie, aby prví „poctiví" hlasujúci neboli utopení
 *    novšou pesničkou s rovnakým počtom lajkov v neskoršej vlne).
 *  - played  → podľa `statusChangedAt` DESC (najnovšie zahrané hore)
 *  - rejected → rovnako podľa `statusChangedAt` DESC.
 *
 * Filtrujeme až na strane klienta / cez `status` v UI — takto máme
 * len jeden SELECT namiesto troch.
 */
export async function getSongs(voterId: string | null): Promise<SongWithVotes[]> {
  const { id: weddingId } = await requireWedding();
  // COUNT lajkov ako agregát v hlavnom SELECTe.
  // MAX(...) trik na "existence" flag: ak existuje riadok s daným voterom,
  // MAX vráti 1, inak NULL → prevedieme na boolean v JS.
  const rows = await db
    .select({
      id: songs.id,
      weddingId: songs.weddingId,
      title: songs.title,
      artist: songs.artist,
      addedBy: songs.addedBy,
      note: songs.note,
      status: songs.status,
      createdAt: songs.createdAt,
      statusChangedAt: songs.statusChangedAt,
      likes: sql<number>`COUNT(${songVotes.id})::int`,
      likedByMe: voterId
        ? sql<number>`COALESCE(MAX(CASE WHEN ${songVotes.voterId} = ${voterId} THEN 1 ELSE 0 END), 0)::int`
        : sql<number>`0::int`,
    })
    .from(songs)
    .leftJoin(songVotes, eq(songVotes.songId, songs.id))
    .where(eq(songs.weddingId, weddingId))
    .groupBy(songs.id)
    // Základné poradie z DB — v aplikácii ešte pretriedime podľa statusu.
    .orderBy(desc(sql`COUNT(${songVotes.id})`), asc(songs.createdAt));

  return rows.map((r) => ({
    ...r,
    likes: Number(r.likes),
    likedByMe: Number(r.likedByMe) === 1,
  }));
}

/** Jednoduchá server-side normalizácia inputov pred zápisom. */
function clean(input: string, max: number): string {
  return input.replace(/\s+/g, " ").trim().slice(0, max);
}

/**
 * Pridá novú pesničku do fronty. Deduplikácia: ak už existuje pesnička
 * s rovnakým (case-insensitive) titulom + interpretom (nezávisle od
 * statusu), vrátime existujúcu namiesto vytvárania duplikátu — to je
 * lepšie UX ako „chyba: už existuje", pretože user chce prakticky
 * povedať „aj ja chcem túto" (a asi ju rovno zalajkuje).
 */
export async function addSong(input: {
  title: string;
  artist: string;
  addedBy: string;
  note?: string;
}): Promise<{ song: Song; created: boolean }> {
  const { id: weddingId } = await requireWedding();
  const title = clean(input.title, 255);
  const artist = clean(input.artist, 255);
  const addedBy = clean(input.addedBy, 100);
  const note = clean(input.note ?? "", 500);

  if (!title) {
    throw new Error("Názov pesničky je povinný.");
  }

  const existing = await db
    .select()
    .from(songs)
    .where(
      and(
        eq(songs.weddingId, weddingId),
        sql`LOWER(${songs.title}) = LOWER(${title})`,
        sql`LOWER(${songs.artist}) = LOWER(${artist})`,
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    revalidatePath("/music");
    return { song: existing[0], created: false };
  }

  const [inserted] = await db
    .insert(songs)
    .values({
      weddingId,
      title,
      artist,
      addedBy,
      note,
    })
    .returning();

  revalidatePath("/music");
  return { song: inserted, created: true };
}

/**
 * Toggle lajku. Jeden `voterId` = najviac jeden hlas na pesničku
 * (zabezpečené unique indexom v DB). Ak už existuje → DELETE (unlike),
 * inak INSERT (like).
 *
 * Vracia nový stav (počet lajkov + či je pesnička teraz lajknutá),
 * aby si klient nemusel refetchnúť celý zoznam.
 */
export async function toggleVote(
  songId: number,
  voterId: string,
): Promise<{ likes: number; likedByMe: boolean }> {
  if (!voterId || voterId.length > 64) {
    throw new Error("Neplatné voter ID.");
  }
  const { id: weddingId } = await requireWedding();
  const [song] = await db
    .select({ id: songs.id })
    .from(songs)
    .where(and(eq(songs.weddingId, weddingId), eq(songs.id, songId)));
  if (!song) throw new Error("Pesnička neexistuje.");

  const existing = await db
    .select({ id: songVotes.id })
    .from(songVotes)
    .where(and(eq(songVotes.songId, songId), eq(songVotes.voterId, voterId)))
    .limit(1);

  let likedByMe: boolean;

  if (existing.length > 0) {
    await db.delete(songVotes).where(eq(songVotes.id, existing[0].id));
    likedByMe = false;
  } else {
    // ON CONFLICT DO NOTHING – ochrana proti race condition, keby
    // klient dvakrát rýchlo kliknul (a paralelne prišli 2 requesty
    // ktoré oba prešli cez read-check hore).
    await db
      .insert(songVotes)
      .values({ weddingId, songId, voterId })
      .onConflictDoNothing();
    likedByMe = true;
  }

  const [{ likes }] = await db
    .select({ likes: sql<number>`COUNT(*)::int` })
    .from(songVotes)
    .where(eq(songVotes.songId, songId));

  revalidatePath("/music");
  return { likes: Number(likes), likedByMe };
}

/**
 * Admin: presunutie pesničky do zvoleného stavu (played / rejected / queued).
 *
 * Autentikácia cez cookie (`requireAdminOrDj` prečíta `wedding_auth`
 * cookie a overí voči env premenným). Prihlasuje sa cez `/login`,
 * cookie je httpOnly → žiadne heslo v localStorage ani v parametroch.
 */
export async function setSongStatus(
  songId: number,
  status: SongStatus,
): Promise<void> {
  const weddingId = await requireAdminOrDj();

  await db
    .update(songs)
    .set({
      status,
      statusChangedAt: new Date(),
    })
    .where(and(eq(songs.weddingId, weddingId), eq(songs.id, songId)));

  revalidatePath("/music");
}

/** Admin: úplné odstránenie pesničky (aj s lajkami — cascade). */
export async function deleteSong(songId: number): Promise<void> {
  const weddingId = await requireAdminOrDj();
  await db.delete(songs).where(and(eq(songs.weddingId, weddingId), eq(songs.id, songId)));
  revalidatePath("/music");
}
