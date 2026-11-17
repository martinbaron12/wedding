import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { after } from "next/server";
import Stripe from "stripe";

import { db } from "@/db";
import { weddings, type Wedding } from "@/db/schema";

import { esc, sendEmail } from "./email";
import { operator } from "./operator";
import { weddingOrigin } from "./wedding";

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
 *
 * Webhook (app/api/stripe/webhook/route.ts) okrem zaplatenia rieši aj
 * vrátenie peňazí a spory — svadba sa vtedy znova stane nezverejnenou.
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
  /**
   * Kedy používateľ súhlasil so začatím poskytovania pred uplynutím lehoty
   * na odstúpenie (a stratou práva odstúpiť) — uložené v Stripe ako dôkaz.
   */
  waiverAcceptedAt: Date;
}): Promise<string> {
  const { wedding } = input;
  const op = operator();
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: input.email,
    client_reference_id: String(wedding.id),
    metadata: {
      weddingId: String(wedding.id),
      userId: String(input.userId),
      withdrawalWaiverAt: input.waiverAcceptedAt.toISOString(),
    },
    // Faktúra (PDF) — Stripe ju pošle zákazníkovi, ak je v Dashboard →
    // Settings → Customer emails zapnuté „Successful payments“.
    invoice_creation: {
      enabled: true,
      invoice_data: {
        description: `Zverejnenie svadobnej stránky ${wedding.slug}`,
        footer: [
          `${op.name}, ${op.address}, IČO ${op.ico}`,
          op.dic ? `DIČ ${op.dic}` : null,
          op.icDph ? `IČ DPH ${op.icDph}` : "Nie som platiteľ DPH.",
          op.register,
        ]
          .filter(Boolean)
          .join(" · ")
          .slice(0, 5000),
        metadata: { weddingId: String(wedding.id) },
      },
    },
    custom_text: {
      submit: {
        message:
          "Zaplatením súhlasíte so zverejnením stránky ihneď a beriete na vedomie, že tým strácate právo na odstúpenie od zmluvy do 14 dní.",
      },
    },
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
  // Session ostáva „paid“ aj po vrátení peňazí / spore — starý odkaz
  // z platby (?platba=cs_…) ani zopakovaný webhook nesmie svadbu znova zverejniť.
  if (await paymentReversed(session.payment_intent)) return null;

  const [newlyPaid] = await db
    .update(weddings)
    .set({ paidAt: new Date(), stripeSessionId: session.id })
    .where(and(eq(weddings.id, weddingId), isNull(weddings.paidAt)))
    .returning({ slug: weddings.slug, name: weddings.name });

  // E-mail iba raz — pri prvom označení ako zaplatenej.
  const to = session.customer_details?.email ?? session.customer_email;
  if (newlyPaid && to) {
    const url = await weddingOrigin(newlyPaid.slug);
    after(() =>
      sendEmail({
        to,
        subject: `Stránka ${newlyPaid.name} je zverejnená`,
        paragraphs: [
          "Ďakujeme za platbu!",
          `Svadobná stránka <strong>${esc(newlyPaid.name)}</strong> je zverejnená a hostia ju už vidia.`,
          "Faktúru ti pošle platobná brána Stripe v samostatnom e-maile.",
        ],
        button: { label: "Otvoriť stránku", url },
      }),
    );
  }
  return weddingId;
}

/** Boli peniaze za platbu vrátené (celé) alebo je na ňu spor? */
async function paymentReversed(
  paymentIntent: string | Stripe.PaymentIntent | null,
): Promise<boolean> {
  if (!paymentIntent) return false;
  const id = typeof paymentIntent === "string" ? paymentIntent : paymentIntent.id;
  const pi = await stripe().paymentIntents.retrieve(id, { expand: ["latest_charge"] });
  const charge = pi.latest_charge;
  return typeof charge === "object" && charge !== null && (charge.refunded || charge.disputed);
}

/**
 * Vrátenie peňazí alebo spor (chargeback): svadba prestane byť zaplatená
 * a hosťom sa znova ukáže „Stránka sa pripravuje“. Vyhraný spor ju vráti.
 * Svadbu hľadáme podľa metadát PaymentIntentu (`payment_intent_data`).
 */
export async function setPaidByPaymentIntent(
  paymentIntent: string | Stripe.PaymentIntent | null,
  paid: boolean,
): Promise<number | null> {
  if (!paymentIntent) return null;
  const pi =
    typeof paymentIntent === "string"
      ? await stripe().paymentIntents.retrieve(paymentIntent)
      : paymentIntent;
  const weddingId = Number(pi.metadata?.weddingId);
  if (!Number.isInteger(weddingId) || weddingId <= 0) return null;

  await db
    .update(weddings)
    .set({ paidAt: paid ? new Date() : null })
    .where(
      and(eq(weddings.id, weddingId), paid ? isNull(weddings.paidAt) : isNotNull(weddings.paidAt)),
    );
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
