import type Stripe from "stripe";

import { fulfillCheckout, stripe } from "@/app/lib/billing";

/**
 * Stripe webhook — zdroj pravdy o zaplatení (aj keď používateľ zavrie
 * prehliadač pred návratom z platby). V Stripe Dashboard → Developers →
 * Webhooks nastav `https://<ROOT_DOMAIN>/api/stripe/webhook` s udalosťami
 * `checkout.session.completed` a `checkout.session.async_payment_succeeded`.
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

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    await fulfillCheckout(event.data.object);
  }
  return new Response(null, { status: 200 });
}
