// Stripe -> Danzo+ access. The only place a web payment gives Danzo+.
//
// Stripe Dashboard > Developers > Webhooks > Add endpoint:
//   https://<project>.supabase.co/functions/v1/stripe-webhook
//   events: checkout.session.completed, customer.subscription.created,
//           customer.subscription.updated, customer.subscription.deleted,
//           invoice.paid
// Secrets (typed by James): STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
// Deploy with --no-verify-jwt (Stripe has no Supabase session).
//
// Every event re-reads the subscription from Stripe, so events arriving out
// of order can't leave an old state behind.

import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import Stripe from "npm:stripe@17.7.0";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "sk_test_missing", { httpClient: Stripe.createFetchHttpClient() });
const crypto = Stripe.createSubtleCryptoProvider();
const ACTIVE = ["active", "trialing", "past_due"];
const GRACE_MS = 60 * 60 * 1000; // renewal charge can land a bit after the period ends
const APPLE = ["danzo_plus_weekly", "danzo_plus_monthly"];

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function apply(subId: string, hintUser?: string | null) {
  const sub = await stripe.subscriptions.retrieve(subId);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let userId = sub.metadata?.user_id || hintUser || null;
  if (!userId) {
    const { data } = await admin.from("stripe_customers").select("user_id").eq("customer_id", customer).maybeSingle();
    userId = data?.user_id ?? null;
  }
  if (!userId) {
    console.error("no user for", subId);
    return;
  }
  // Account deleted (from a version that didn't cancel first): stop charging
  const { data: who } = await admin.auth.admin.getUserById(userId);
  if (!who?.user) {
    if (ACTIVE.includes(sub.status)) await stripe.subscriptions.cancel(sub.id);
    return;
  }
  // deno-lint-ignore no-explicit-any
  const item: any = sub.items?.data?.[0];
  // deno-lint-ignore no-explicit-any
  const periodEnd: number = item?.current_period_end ?? (sub as any).current_period_end ?? 0;
  const active = ACTIVE.includes(sub.status);
  const until = active ? new Date(periodEnd * 1000 + GRACE_MS) : new Date();

  const { error: e1 } = await admin.from("stripe_customers").upsert({
    user_id: userId,
    customer_id: customer,
    subscription_id: sub.id,
    status: sub.status,
    price_id: item?.price?.id ?? null,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
    livemode: sub.livemode,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (e1) throw new Error("stripe_customers: " + e1.message);

  // Someone who also pays through Apple for longer keeps the Apple date
  const { data: cur } = await admin.from("plus_status").select("plus_until, product_id").eq("user_id", userId).maybeSingle();
  if (cur?.plus_until && APPLE.includes(cur.product_id ?? "") && new Date(cur.plus_until) > until) return;

  const { error: e2 } = await admin.from("plus_status").upsert({
    user_id: userId,
    plus_until: until.toISOString(),
    product_id: "stripe_web_monthly",
    environment: sub.livemode ? "Production" : "StripeTest",
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (e2) throw new Error("plus_status: " + e2.message);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      req.headers.get("stripe-signature") ?? "",
      Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "",
      undefined,
      crypto,
    );
  } catch {
    return new Response("bad signature", { status: 400 });
  }

  try {
    const o = event.data.object as unknown as Record<string, unknown>;
    switch (event.type) {
      case "checkout.session.completed": {
        const s = o as unknown as Stripe.Checkout.Session;
        if (s.mode === "subscription" && s.subscription) {
          await apply(typeof s.subscription === "string" ? s.subscription : s.subscription.id, s.client_reference_id);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await apply(String(o.id));
        break;
      case "invoice.paid": {
        // deno-lint-ignore no-explicit-any
        const inv = o as any;
        const sub = inv.subscription ?? inv.parent?.subscription_details?.subscription;
        if (sub) await apply(typeof sub === "string" ? sub : sub.id);
        break;
      }
    }
  } catch (e) {
    console.error(event.type, (e as Error).message);
    return new Response("retry", { status: 500 }); // Stripe retries
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});
