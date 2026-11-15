import { and, eq, isNull } from "drizzle-orm";
import Stripe from "stripe";

import { db } from "@/db";
import { weddings, type Wedding } from "@/db/schema";

/**
 * Predaj svadobných stránok (Stripe Checkout).
 *
 * Kým nie je `SELLING_ENABLED=1`, platby neexistujú: každá svadba je
 * verejná a zakladanie je zadarmo (tak beží petkamatko.sk). Po zapnutí:
 *   - svadbu si každý založí a pripraví zadarmo,
 *   - hostia ju uvidia až po jednorazovej platbe (`weddings.paid_at`),
 *   - dovtedy na subdoméne vidia „Stránka sa pripravuje“.
 *
 * Potrebné env premenné pri zapnutom predaji:
 *   STRIPE_SECRET_KEY       sk_test_… / sk_live_…
 *   STRIPE_WEBHOOK_SECRET   whsec_… (webhook na /api/stripe/webhook)
 *   WEDDING_PRICE_CENTS     voliteľné, predvolene 1500 (= 15 €)
 */
export function sellingEnabled(): boolean {
  return process.env.SELLING_ENABLED === "1" || process.env.SELLING_ENABLED === "true";
}

/** Cena stránky v centoch (EUR). */
export function weddingPriceCents(): number {
  const n = Number(process.env.WEDDING_PRICE_CENTS);
  return Number.isInteger(n) && n >= 50 ? n : 1500;
}

/** „15 €“, „19,90 €“ — na zobrazenie v UI. */
export function formatPrice(cents = weddingPriceCents()): string {
  const eur = cents / 100;
  return `${Number.isInteger(eur) ? eur : eur.toFixed(2).replace(".", ",")} €`;
}

/** Je svadba zaplatená? (Bez zapnutého predaja sa neplatí — vždy áno.) */
export function isPaid(wedding: Pick<Wedding, "paidAt">): boolean {
  return !sellingEnabled() || wedding.paidAt !== null;
}

/** Vidia hostia túto svadbu? Musí byť zaplatená a nie skrytá v /nastavenia. */
export function isPublished(wedding: Pick<Wedding, "paidAt" | "hidden">): boolean {
  return !wedding.hidden && isPaid(wedding);
}

let client: Stripe | null = null;

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Platby nie sú nastavené (chýba STRIPE_SECRET_KEY).");
  client ??= new Stripe(key);
  return client;
}

/**
 * Checkout Session na zaplatenie jednej svadby. Cena je inline
 * (`price_data`), takže v Stripe netreba zakladať produkt.
 */
export async function createWeddingCheckout(input: {
  wedding: Pick<Wedding, "id" | "slug" | "name">;
  userId: number;
  email: string;
  /** Origin hlavnej domény, kam sa používateľ vráti. */
  returnOrigin: string;
}): Promise<string> {
  const { wedding } = input;
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: input.email,
    client_reference_id: String(wedding.id),
    metadata: { weddingId: String(wedding.id), userId: String(input.userId) },
    payment_intent_data: {
      description: `Svadobná stránka ${wedding.slug}`,
      metadata: { weddingId: String(wedding.id) },
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: weddingPriceCents(),
          product_data: {
            name: `Svadobná stránka — ${wedding.name}`.slice(0, 250),
            description: "Zverejnenie svadobnej stránky natrvalo (jednorazová platba).",
          },
        },
      },
    ],
    success_url: `${input.returnOrigin}/moje-svadby?platba={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.returnOrigin}/moje-svadby`,
  });
  if (!session.url) throw new Error("Stripe nevrátil adresu platby.");
  return session.url;
}

/**
 * Ak je session zaplatená, označí jej svadbu ako zaplatenú (idempotentne —
 * webhook aj návrat z platby môžu prísť v ľubovoľnom poradí, aj viackrát).
 * Vracia ID svadby, ak je session zaplatená, inak null.
 */
export async function fulfillCheckout(session: Stripe.Checkout.Session): Promise<number | null> {
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    return null;
  }
  const weddingId = Number(session.metadata?.weddingId);
  if (!Number.isInteger(weddingId) || weddingId <= 0) return null;

  await db
    .update(weddings)
    .set({ paidAt: new Date(), stripeSessionId: session.id })
    .where(and(eq(weddings.id, weddingId), isNull(weddings.paidAt)));
  return weddingId;
}

/** Návrat z platby: overí session priamo v Stripe (nespolieha sa na URL). */
export async function fulfillCheckoutById(sessionId: string): Promise<number | null> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null;
  try {
    return await fulfillCheckout(await stripe().checkout.sessions.retrieve(sessionId));
  } catch (err) {
    console.error("Overenie platby zlyhalo", err);
    return null;
  }
}
