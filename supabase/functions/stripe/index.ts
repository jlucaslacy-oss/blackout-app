// Danzo+ on the web (Stripe), US App Store only (James, Dec 9).
//
// The app calls this with the person's session:
//   { action: "info" }     -> { on, price, amount, currency, interval, hasWeb }
//   { action: "checkout" } -> { url }  Stripe Checkout, opened in Safari
//   { action: "portal" }   -> { url }  Stripe Customer Portal (cancel, card)
//   { action: "cancel_now" } -> cancels at once (account deletion)
// Access itself is only given by stripe-webhook, never here.
//
// Off until public.app_config stripe_web = 'on'. Price: the Stripe price with
// lookup key danzo_plus_web_monthly; if missing (or app_config
// stripe_web_price_cents changed) it is created here, moving the lookup key.
// Secrets (Supabase > Edge Functions > Secrets, typed by James): STRIPE_SECRET_KEY.

import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import Stripe from "npm:stripe@17.7.0";

const LOOKUP = "danzo_plus_web_monthly";
const SITE = "https://jlucaslacy-oss.github.io/blackout-app/pago.html";
const ACTIVE = ["active", "trialing", "past_due"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const key = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const stripe = key ? new Stripe(key, { httpClient: Stripe.createFetchHttpClient() }) : null;

type Admin = ReturnType<typeof createClient>;

// stripe_web: 'on' = everyone on the US App Store; 'testers' = only the
// accounts in app_settings plus_testers (test keys, James's checks); else off
async function config(admin: Admin, userId: string) {
  const { data } = await admin.from("app_config").select("key, value").in("key", ["stripe_web", "stripe_web_price_cents"]);
  const get = (k: string) => (data ?? []).find((r: { key: string }) => r.key === k)?.value as string | undefined;
  const cents = parseInt(get("stripe_web_price_cents") ?? "", 10);
  let on = get("stripe_web") === "on";
  if (get("stripe_web") === "testers") {
    const { data: t } = await admin.from("app_settings").select("value").eq("key", "plus_testers").maybeSingle();
    on = Array.isArray(t?.value) && (t!.value as string[]).includes(userId);
  }
  return { on, cents: Number.isFinite(cents) && cents >= 99 ? cents : 1499 };
}

let priceCache: { at: number; price: Stripe.Price } | null = null;
async function monthlyPrice(cents: number): Promise<Stripe.Price> {
  if (priceCache && priceCache.price.unit_amount === cents && Date.now() - priceCache.at < 10 * 60_000) return priceCache.price;
  const found = await stripe!.prices.list({ lookup_keys: [LOOKUP], active: true, limit: 1 });
  let price = found.data[0];
  if (!price || price.unit_amount !== cents) {
    let product = typeof price?.product === "string" ? price.product : price?.product?.id;
    if (!product) product = (await stripe!.products.create({ name: "Danzo+", description: "Monthly membership" })).id;
    price = await stripe!.prices.create({
      product,
      currency: "usd",
      unit_amount: cents,
      recurring: { interval: "month" },
      lookup_key: LOOKUP,
      transfer_lookup_key: true,
      nickname: "Danzo+ monthly (web)",
    });
  }
  priceCache = { at: Date.now(), price };
  return price;
}

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);

async function portalUrl(customer: string) {
  const params = { customer, return_url: `${SITE}?r=portal` };
  try {
    return (await stripe!.billingPortal.sessions.create(params)).url;
  } catch (e) {
    // The test/live default portal isn't saved yet: make one
    if (!/configuration/i.test(String((e as Error).message))) throw e;
    const conf = await stripe!.billingPortal.configurations.create({
      business_profile: {
        privacy_policy_url: "https://jlucaslacy-oss.github.io/blackout-app/privacy.html",
        terms_of_service_url: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
      },
      features: {
        subscription_cancel: { enabled: true, mode: "at_period_end" },
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
      },
    });
    return (await stripe!.billingPortal.sessions.create({ ...params, configuration: conf.id })).url;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });

  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return reply(401, { error: "signed_out" });

  let action = "";
  try {
    action = String((await req.json())?.action ?? "");
  } catch {
    return reply(400, { error: "bad_body" });
  }

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: mine } = await admin
    .from("stripe_customers")
    .select("customer_id, status")
    .eq("user_id", user.id)
    .maybeSingle();
  const hasWeb = !!mine && ACTIVE.includes(mine.status ?? "");
  const cfg = await config(admin, user.id);

  try {
    if (action === "info") {
      if (!stripe || !cfg.on) return reply(200, { on: false, hasWeb: hasWeb && !!stripe });
      const p = await monthlyPrice(cfg.cents);
      return reply(200, {
        on: true,
        hasWeb,
        amount: p.unit_amount,
        currency: p.currency,
        interval: p.recurring?.interval ?? "month",
        price: money(p.unit_amount ?? 0, p.currency),
      });
    }

    if (action === "checkout") {
      if (!stripe || !cfg.on) return reply(403, { error: "off" });
      if (hasWeb) return reply(409, { error: "already_web" });
      const p = await monthlyPrice(cfg.cents);
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price: p.id, quantity: 1 }],
        client_reference_id: user.id,
        metadata: { user_id: user.id },
        subscription_data: { metadata: { user_id: user.id } },
        ...(mine?.customer_id
          ? { customer: mine.customer_id }
          : user.email && !/privaterelay\.appleid\.com$/i.test(user.email)
          ? { customer_email: user.email }
          : {}),
        success_url: `${SITE}?r=ok`,
        cancel_url: `${SITE}?r=cancel`,
      });
      return reply(200, { url: session.url });
    }

    // Deleting the account: stop charging right away (lib/deleteAccount.ts)
    if (action === "cancel_now") {
      if (!stripe || !mine) return reply(200, { ok: true });
      const { data: row } = await admin.from("stripe_customers").select("subscription_id").eq("user_id", user.id).maybeSingle();
      if (row?.subscription_id && hasWeb) await stripe.subscriptions.cancel(row.subscription_id);
      return reply(200, { ok: true });
    }

    if (action === "portal") {
      if (!stripe || !mine?.customer_id) return reply(404, { error: "no_web_plan" });
      return reply(200, { url: await portalUrl(mine.customer_id) });
    }
  } catch (e) {
    console.error(action, (e as Error).message);
    return reply(502, { error: "stripe" });
  }
  return reply(400, { error: "bad_action" });
});
