import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";

import { canViewWedding, getCurrentRole } from "@/app/lib/auth";
import ComingSoon from "@/app/components/ComingSoon";
import { blobConfigured, getGalleryData, getOrCreatePhotoKey, photoKeyValid } from "@/app/lib/photos-server";
import { requireWedding } from "@/app/lib/wedding";
import AdminNav from "@/app/components/AdminNav";
import PageBackdrop from "@/app/components/PageBackdrop";

import PhotosClient from "./PhotosClient";

export async function generateMetadata() {
  const wedding = await requireWedding();
  return {
    title: `Fotky · ${wedding.name}`,
    description: "Svadobné fotky — oficiálne aj od hostí. Pridaj aj svoje!",
  };
}

// Nové fotky od hostí chceme vidieť hneď.
export const dynamic = "force-dynamic";

/**
 * Verejná galéria /fotky: oficiálne fotky v albumoch + fotky od hostí.
 * Hosť nahráva s kódom z pozvánky alebo cez QR odkaz (`?k=…`) s menom.
 * Admin tu spravuje albumy, nahráva oficiálne fotky a vidí QR kód.
 */
export default async function PhotosPage({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const wedding = await requireWedding();
  if (!(await canViewWedding(wedding))) return <ComingSoon name={wedding.name} />;
  const [role, { k }] = await Promise.all([getCurrentRole(), searchParams]);
  const isAdmin = role === "admin";

  const [gallery, keyOk] = await Promise.all([
    getGalleryData(wedding.id, isAdmin),
    k ? photoKeyValid(wedding.id, k) : Promise.resolve(false),
  ]);

  let qr: { url: string; svg: string } | null = null;
  if (isAdmin) {
    const h = await headers();
    const proto = h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
    const url = `${proto}://${h.get("host")}/fotky?k=${await getOrCreatePhotoKey(wedding.id)}`;
    const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    qr = { url, svg };
  }

  return (
    <>
      <AdminNav />
      <main className="relative isolate min-h-screen">
        <PageBackdrop />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <header className="mb-8">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white/70 backdrop-blur border border-brand-100 text-slate-600 text-sm font-medium shadow-sm shadow-brand-500/10 hover:bg-white hover:text-brand-700 hover:border-brand-200 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M17 10a.75.75 0 0 1-.75.75H5.612l3.7 3.7a.75.75 0 1 1-1.06 1.06l-5-5a.75.75 0 0 1 0-1.06l5-5a.75.75 0 1 1 1.06 1.06l-3.7 3.7H16.25A.75.75 0 0 1 17 10Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Späť</span>
            </Link>

            <div className="mt-6 text-center">
              <p className="uppercase tracking-[0.4em] text-brand-600 text-[11px] sm:text-xs mb-3">{wedding.name}</p>
              <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl text-brand-900 leading-tight">Fotky</h1>
              <p className="mt-4 text-slate-600 max-w-xl mx-auto text-sm sm:text-base leading-relaxed">
                Spomienky z nášho dňa. Fotil si aj ty? Pridaj svoje fotky do galérie hostí.
              </p>
            </div>
          </header>

          <PhotosClient
            weddingId={wedding.id}
            initialAlbums={gallery.albums}
            initialPhotos={gallery.photos}
            isAdmin={isAdmin}
            uploadsEnabled={blobConfigured()}
            urlKey={keyOk ? k! : null}
            qr={qr}
          />
        </div>
      </main>
    </>
  );
}
