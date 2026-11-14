"use server";

import { del, list, put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";

import { requireAdmin } from "@/app/lib/auth";
import { pageImageUrls, sanitizePage, type PageContent } from "@/app/lib/page-blocks";
import { pageTag } from "@/app/lib/page-server";
import { ALLOWED_IMAGE_TYPES, blobPrefix } from "@/app/lib/photos";
import { blobConfigured, isOwnBlobUrl } from "@/app/lib/photos-server";
import { db } from "@/db";
import { mainPage } from "@/db/schema";

async function savedContent(weddingId: number): Promise<PageContent | null> {
  const [row] = await db.select({ content: mainPage.content }).from(mainPage).where(eq(mainPage.weddingId, weddingId));
  return row ? sanitizePage(row.content) : null;
}

/**
 * Zmaže z Blobu fotky nahrané v editore, ktoré stránka už nepoužíva.
 * Iba súbory z priečinka stránky — fotky z galérie nechá tak. Chyba
 * úložiska nesmie zablokovať uloženie.
 */
async function deleteUnusedImages(weddingId: number, before: PageContent | null, after: PageContent | null) {
  if (!before) return;
  const kept = new Set(after ? pageImageUrls(after) : []);
  const unused = pageImageUrls(before).filter((u) => !kept.has(u) && isOwnBlobUrl(u, weddingId, "page"));
  if (unused.length === 0) return;
  try {
    await del(unused);
  } catch (err) {
    console.error("Mazanie fotiek stránky z Blobu zlyhalo", err);
  }
}

function invalidatePage(weddingId: number) {
  updateTag(pageTag(weddingId));
  revalidatePath("/");
  revalidatePath("/editor");
}

/** Uloží obsah hlavnej stránky z /editor. */
export async function savePage(content: PageContent): Promise<void> {
  const weddingId = await requireAdmin();
  if (JSON.stringify(content).length > 500_000) throw new Error("Stránka je príliš veľká.");
  const clean = sanitizePage(content);
  if (!clean) throw new Error("Neplatný obsah stránky.");

  const before = await savedContent(weddingId);
  await db
    .insert(mainPage)
    .values({ weddingId, content: clean, updatedAt: new Date() })
    .onConflictDoUpdate({ target: mainPage.weddingId, set: { content: clean, updatedAt: new Date() } });
  await deleteUnusedImages(weddingId, before, clean);
  invalidatePage(weddingId);
}

/** Vráti hlavnú stránku na pôvodný obsah. */
export async function resetPage(): Promise<void> {
  const weddingId = await requireAdmin();
  const before = await savedContent(weddingId);
  await db.delete(mainPage).where(eq(mainPage.weddingId, weddingId));
  await deleteUnusedImages(weddingId, before, null);
  invalidatePage(weddingId);
}

/* ---------- import z iného prostredia (napr. lokál → produkcia) ---------- */

const BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/;
const MAX_IMPORT_IMAGE = 30 * 1024 * 1024;

/**
 * Verejná doména nášho Blob store — z tokenu sa odvodiť nedá, tak ju zistíme
 * z ľubovoľného nášho súboru. Prázdny store → `null` (skopíruje sa všetko).
 */
async function ownBlobHost(): Promise<string | null> {
  try {
    const { blobs } = await list({ limit: 1 });
    return blobs[0] ? new URL(blobs[0].url).hostname : null;
  } catch {
    return null;
  }
}

/** Stiahne fotku z cudzieho Blob store a nahrá ju do nášho (priečinok stránky). */
async function copyImage(url: string, weddingId: number): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!ALLOWED_IMAGE_TYPES.includes(type)) throw new Error(`nepodporovaný typ ${type || "?"}`);
  const body = await res.arrayBuffer();
  if (body.byteLength > MAX_IMPORT_IMAGE) throw new Error("príliš veľký súbor");
  const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "foto").replace(/[^\w.-]+/g, "-");
  const blob = await put(`${blobPrefix(weddingId, "page")}${name}`, body, {
    access: "public",
    addRandomSuffix: true,
    contentType: type,
    cacheControlMaxAge: 365 * 24 * 60 * 60,
  });
  return blob.url;
}

/**
 * Pripraví obsah z exportu na import: zvaliduje ho a fotky z iného Blob store
 * (napr. z lokálu) skopíruje do nášho, aby stránka nezávisela od cudzieho
 * úložiska. Neukladá — obsah ide do editora a uloží sa tlačidlom Uložiť.
 */
export async function prepareImport(
  content: unknown,
): Promise<{ page: PageContent; copied: number; failed: number }> {
  const weddingId = await requireAdmin();
  if (JSON.stringify(content ?? null).length > 500_000) throw new Error("Súbor je príliš veľký.");
  const clean = sanitizePage(content);
  if (!clean) throw new Error("Súbor neobsahuje obsah hlavnej stránky.");
  if (!blobConfigured()) return { page: clean, copied: 0, failed: 0 };

  const own = await ownBlobHost();
  // Iba súbory z Vercel Blob (nie ľubovoľné adresy) a iba z cudzieho store.
  const foreign = pageImageUrls(clean).filter((u) => {
    const host = new URL(u).hostname;
    return BLOB_HOST.test(host) && host !== own;
  });

  const replaced = new Map<string, string>();
  let failed = 0;
  for (let i = 0; i < foreign.length; i += 4) {
    await Promise.all(
      foreign.slice(i, i + 4).map(async (url) => {
        try {
          replaced.set(url, await copyImage(url, weddingId));
        } catch (err) {
          failed++;
          console.error("Import: kopírovanie fotky zlyhalo", url, err);
        }
      }),
    );
  }

  const swap = <T extends { url: string; thumbUrl: string }>(img: T): T => ({
    ...img,
    url: replaced.get(img.url) ?? img.url,
    thumbUrl: replaced.get(img.thumbUrl) ?? img.thumbUrl,
  });
  const page: PageContent = {
    ...clean,
    blocks: clean.blocks.map((b) => ({
      ...b,
      style: { ...b.style, photos: b.style.photos.map(swap) },
      elements: b.elements.map((e) => (e.type === "photos" ? { ...e, images: e.images.map(swap) } : e)),
    })),
  };
  return { page, copied: replaced.size, failed };
}
