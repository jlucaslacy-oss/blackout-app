import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking, Platform } from "react-native";
import { logFunnel } from "./funnel";
import { getStorefront } from "expo-iap";
import { supabase } from "./supabase";

// Danzo+ paid on the web with Stripe (James, Dec 9). Only offered to people on
// the US App Store, where Apple allows a link to pay outside the app. The
// server (supabase/functions/stripe) decides if it's on (app_config
// stripe_web) and the price; access comes only from stripe-webhook.

export type WebPlan = {
  on: boolean; // can buy on the web now (US App Store + switch on)
  price: string | null; // "$14.99"
  hasWeb: boolean; // already pays on the web: show "Manage" (portal)
};

const NONE: WebPlan = { on: false, price: null, hasWeb: false };
let cache: { at: number; plan: WebPlan } | null = null;

async function usStore(): Promise<boolean> {
  if (Platform.OS !== "ios") return false;
  try {
    const s = String((await getStorefront()) ?? "").toUpperCase();
    return s === "USA" || s === "US";
  } catch {
    return false;
  }
}

export async function webPlan(force = false): Promise<WebPlan> {
  if (!force && cache && Date.now() - cache.at < 5 * 60_000) return cache.plan;
  let plan = NONE;
  try {
    const [us, res] = await Promise.all([usStore(), supabase.functions.invoke("stripe", { body: { action: "info" } })]);
    const d = res.data as { on?: boolean; price?: string; hasWeb?: boolean } | null;
    if (!res.error && d) plan = { on: !!d.on && !!d.price && us, price: d.price ?? null, hasWeb: !!d.hasWeb };
  } catch {}
  cache = { at: Date.now(), plan };
  return plan;
}

async function open(action: "checkout" | "portal"): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke("stripe", { body: { action } });
    const url = (data as { url?: string } | null)?.url;
    if (error || !url) return false;
    cache = null;
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Opens Stripe Checkout in Safari. Access arrives by webhook a few seconds after paying. */
export const startWebCheckout = () => open("checkout");
/** Opens the Stripe customer portal (cancel, change card, receipts). */
export const openWebPortal = () => open("portal");

/**
 * Paywall helper. `isPaid` re-reads Danzo+ from the server; after Safari, when
 * the app comes back, it is asked a few times while the webhook lands.
 */
export function useWebPay(isPaid: () => Promise<boolean>, errorText: string, origin: string) {
  const [plan, setPlan] = useState<WebPlan>(NONE);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const away = useRef(false);
  const check = useRef(isPaid);
  check.current = isPaid;

  useEffect(() => {
    let alive = true;
    webPlan().then((p) => alive && setPlan(p));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", async (s) => {
      if (s !== "active" || !away.current) return;
      away.current = false;
      setWaiting(true);
      let ok = false;
      for (let i = 0; i < 8 && !ok; i++) {
        ok = await check.current().catch(() => false);
        if (!ok) await new Promise((r) => setTimeout(r, 2500));
      }
      logFunnel("web_pay_return", null, ok ? `${origin}:ok` : `${origin}:none`);
      setWaiting(false);
      setPlan(await webPlan(true));
    });
    return () => sub.remove();
  }, [origin]);

  const pay = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    logFunnel("web_pay_tap", null, origin);
    const ok = await startWebCheckout();
    setBusy(false);
    if (ok) away.current = true;
    else {
      logFunnel("web_pay_error", null, origin);
      Alert.alert("Danzo+", errorText);
    }
  }, [busy, errorText, origin]);

  const portal = useCallback(async () => {
    logFunnel("web_portal_tap", null, origin);
    if (!(await openWebPortal())) Alert.alert("Danzo+", errorText);
  }, [errorText, origin]);

  return { plan, busy, waiting, pay, portal };
}
