import type Stripe from "stripe";

import { fulfillCheckout, setPaidByPaymentIntent, stripe } from "@/app/lib/billing";

/**
 * Stripe webhook — zdroj pravdy o zaplatení (aj keď používateľ zavrie
 * prehliadač pred návratom z platby). V Stripe Dashboard → Developers →
 * Webhooks nastav `https://<ROOT_DOMAIN>/api/stripe/webhook` s udalosťami:
 *
 *   checkout.session.completed               zaplatené → zverejniť
 *   checkout.session.async_payment_succeeded zaplatené neskôr (prevod…)
 *   charge.refunded                          celé peniaze vrátené → skryť
 *   charge.dispute.created                   spor (chargeback) → skryť
 *   charge.dispute.closed                    spor vyhraný → znova zverejniť
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Webhook nie je nastavený.", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch (err) {
    console.error("Neplatný Stripe podpis", err);
    return new Response("Neplatný podpis.", { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfillCheckout(event.data.object);
      break;
    case "charge.refunded":
      // Čiastočné vrátenie (napr. zľava) stránku nechá zverejnenú.
      if (event.data.object.refunded) {
        await setPaidByPaymentIntent(event.data.object.payment_intent, false);
      }
      break;
    case "charge.dispute.created":
      await setPaidByPaymentIntent(event.data.object.payment_intent, false);
      break;
    case "charge.dispute.closed":
      if (event.data.object.status === "won") {
        await setPaidByPaymentIntent(event.data.object.payment_intent, true);
      }
      break;
  }
  return new Response(null, { status: 200 });
}
