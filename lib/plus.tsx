import { AppState } from "react-native";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  initConnection,
  fetchProducts,
  requestPurchase,
  finishTransaction,
  getAvailablePurchases,
  restorePurchases,
  purchaseUpdatedListener,
  purchaseErrorListener,
  deepLinkToSubscriptions,
  isUserCancelledError,
  type Purchase,
} from "expo-iap";
import { supabase } from "./supabase";
import { logMetaSubscribe } from "./metaPurchase";

// Danzo+: weekly and monthly subscription, same group (1.0.21). See supabase-danzo-plus.sql and
// supabase/functions/plus-verify. The server decides who has Danzo+; the app
// only shows it.
export const PLUS_SKU = "danzo_plus_weekly";
export const MONTHLY_SKU = "danzo_plus_monthly";
export type PlusSku = typeof PLUS_SKU | typeof MONTHLY_SKU;
const PLUS_SKUS: string[] = [PLUS_SKU, MONTHLY_SKU];
export const FREE_SPARKS_PER_NIGHT = 7;

export type PlusInfo = {
  // Paywall and limits switched on (app_settings.plus_enabled, or a tester)
  enabled: boolean;
  active: boolean;
  plusUntil: string | null;
  sparksUsed: number;
  sparksLimit: number | null; // null = unlimited
  nextBoostAt: string | null;
  // Paid before "from anywhere" was removed: keeps it until the period ends
  anywhere: boolean;
};

// What the App Store says each plan costs here. Never a price of ours.
export type Plan = { price: string; amount: number | null; currency: string };
// weeklyOn: app_config plan_weekly. "off" = monthly only (James, from Dec 18).
export type Plans = { weekly: Plan | null; monthly: Plan | null; weeklyOn: boolean };
const NO_PLANS: Plans = { weekly: null, monthly: null, weeklyOn: true };

// How much less a year of months costs than a year of weeks, from the real
// prices. null = can't tell, or too little to mention.
export function monthlySaving(p: Plans): number | null {
  const w = p.weekly;
  const m = p.monthly;
  if (!w?.amount || !m?.amount || w.currency !== m.currency) return null;
  const pct = Math.floor((1 - (m.amount * 12) / (w.amount * 52)) * 100);
  return pct >= 5 && pct < 100 ? pct : null;
}

// public.app_config plan_monthly = on. Off, missing or unreadable = weekly only.
let monthlyOn: boolean | null = null;
async function monthlySwitch(): Promise<boolean> {
  try {
    const { data, error } = await supabase.from("app_config").select("value").eq("key", "plan_monthly").maybeSingle();
    if (!error) monthlyOn = data?.value === "on";
  } catch {}
  return monthlyOn === true;
}

// public.app_config plan_weekly = off hides the weekly plan (monthly only).
// Missing or unreadable = weekly stays, as before.
let weeklyOnCache = true;
async function weeklySwitch(): Promise<boolean> {
  try {
    const { data, error } = await supabase.from("app_config").select("value").eq("key", "plan_weekly").maybeSingle();
    if (!error) weeklyOnCache = data?.value !== "off";
  } catch {}
  return weeklyOnCache;
}

export type BuyResult = "ok" | "cancelled" | "pending" | "error";

const OFF: PlusInfo = { enabled: false, active: false, plusUntil: null, sparksUsed: 0, sparksLimit: null, nextBoostAt: null, anywhere: false };

type Ctx = {
  info: PlusInfo;
  // Price of the plan this screen sells: weekly, or monthly when weekly is off
  price: string | null;
  mainSku: PlusSku;
  // Monthly is null when it is switched off or the App Store didn't return it
  plans: Plans;
  refresh: () => Promise<PlusInfo>;
  buy: (sku?: PlusSku) => Promise<BuyResult>;
  restore: () => Promise<boolean>;
  // Re-sends purchases this Apple ID already owns (renewals), with no Apple
  // sign-in prompt. Used by the paywall before asking anyone to pay.
  sync: () => Promise<boolean>;
  manage: () => void;
};

const PlusContext = createContext<Ctx>({
  info: OFF,
  price: null,
  mainSku: PLUS_SKU,
  plans: NO_PLANS,
  refresh: async () => OFF,
  buy: async () => "error",
  restore: async () => false,
  sync: async () => false,
  manage: () => {},
});

export function usePlus() {
  return useContext(PlusContext);
}

// null = couldn't check (no signal): keep what we knew
async function fetchInfo(): Promise<PlusInfo | null> {
  const [{ data, error }, anywhere] = await Promise.all([
    supabase.rpc("my_plus"),
    supabase.rpc("my_plus_anywhere"),
  ]);
  if (error) return null;
  if (!data) return OFF; // backend without Danzo+ yet
  const row = (Array.isArray(data) ? data[0] : data) as any;
  if (!row) return OFF;
  return {
    enabled: !!row.enabled,
    active: !!row.plus_until,
    plusUntil: row.plus_until ?? null,
    sparksUsed: row.sparks_used ?? 0,
    sparksLimit: row.sparks_limit ?? null,
    nextBoostAt: row.next_boost_at ?? null,
    anywhere: anywhere.data === true,
  };
}

// Apple's signed transaction goes to the server, which checks it and saves
// until when this person has Danzo+.
// Why the last purchase failed, in short ("server: wrong_product", "E_SKU_NOT_FOUND"…),
// shown small under the error so a screenshot tells us what broke.
let lastError: string | null = null;
export const lastPlusError = () => lastError;

function describe(e: any): string {
  const code = e?.code ?? e?.errorCode;
  const msg = e?.message ?? e?.debugMessage ?? String(e ?? "");
  return [code, msg].filter(Boolean).join(": ").slice(0, 160) || "unknown";
}

// Ask to Buy or a bank check: not a failure, the listener lands it later
const isDeferred = (e: any) => /deferred|pending/i.test(String(e?.code ?? e?.errorCode ?? ""));
const failed = (e: any): BuyResult => (isUserCancelledError(e) ? "cancelled" : isDeferred(e) ? "pending" : "error");

async function verifyOnServer(purchase: Purchase): Promise<boolean> {
  const jws = purchase.purchaseToken;
  if (!jws) {
    lastError = "no_receipt";
    return false;
  }
  const { error } = await supabase.functions.invoke("plus-verify", { body: { jws } });
  if (!error) return true;
  let why = error.message;
  try {
    const body = await (error as any).context?.json?.();
    if (body?.error) why = body.error;
  } catch {}
  lastError = "server: " + why;
  return false;
}

export function PlusProvider({ userId, children }: { userId: string | null; children: React.ReactNode }) {
  const [info, setInfo] = useState<PlusInfo>(OFF);
  const [plans, setPlans] = useState<Plans>(NO_PLANS);
  const mainSku: PlusSku = plans.weeklyOn ? PLUS_SKU : MONTHLY_SKU;
  const price = (plans.weeklyOn ? plans.weekly?.price : plans.monthly?.price) ?? null;
  const mainRef = useRef<PlusSku>(PLUS_SKU);
  mainRef.current = mainSku;
  const plansRef = useRef<Plans>(NO_PLANS);
  plansRef.current = plans;
  const latest = useRef<PlusInfo>(OFF);
  const connected = useRef(false);
  const waiting = useRef<((r: BuyResult) => void) | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) {
      setInfo(OFF);
      return OFF;
    }
    const next = await fetchInfo();
    if (!next) return latest.current;
    latest.current = next;
    setInfo(next);
    return next;
  }, [userId]);

  // Another account: start from zero. A failed check tries again when the app
  // comes back to the front.
  useEffect(() => {
    latest.current = OFF;
    setInfo(OFF);
    refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const settle = (r: BuyResult) => {
    waiting.current?.(r);
    waiting.current = null;
  };

  // Always listening while signed in: a purchase started before the App Store
  // connection was ready must still reach the server
  useEffect(() => {
    if (!userId) return;
    const subs = [
      purchaseUpdatedListener(async (p) => {
        if (!PLUS_SKUS.includes(p.productId)) return;
        const ok = await verifyOnServer(p);
        if (ok) {
          try {
            await finishTransaction({ purchase: p, isConsumable: false });
          } catch {}
          // Meta hears about it only when this is the purchase someone just
          // tapped (a buy is waiting), never a renewal iOS hands back
          if (waiting.current) {
            const pl = plansRef.current;
            const plan = p.productId === MONTHLY_SKU ? pl.monthly : p.productId === PLUS_SKU ? pl.weekly : null;
            logMetaSubscribe(p, plan);
          }
          await refresh();
          settle("ok");
        } else {
          // Left unfinished on purpose: iOS hands it back on the next launch
          settle("error");
        }
      }),
      purchaseErrorListener((e) => {
        const r = failed(e);
        if (r === "error") lastError = describe(e);
        settle(r);
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [userId, refresh]);

  // Only what the App Store returned; a failed try keeps the last one
  const loadPlans = useCallback(async () => {
    try {
      const [products, withMonthly, weeklyOn] = await Promise.all([
        fetchProducts({ skus: PLUS_SKUS, type: "subs" }),
        monthlySwitch(),
        weeklySwitch(),
      ]);
      const read = (sku: string): Plan | null => {
        const p = (products as any[] | null)?.find((x) => (x.id ?? x.productId) === sku);
        if (!p?.displayPrice) return null;
        return { price: p.displayPrice, amount: typeof p.price === "number" ? p.price : null, currency: p.currency ?? "" };
      };
      const weekly = read(PLUS_SKU);
      const monthly = withMonthly || !weeklyOn ? read(MONTHLY_SKU) : null;
      setPlans((cur) => ({ weekly: weekly ?? cur.weekly, monthly: monthly ?? (weeklyOn ? null : cur.monthly), weeklyOn }));
    } catch {}
  }, []);

  // Talk to the App Store only once Danzo+ is switched on for this person
  useEffect(() => {
    if (!userId || !info.enabled || connected.current) return;
    let cancelled = false;
    (async () => {
      try {
        await initConnection();
        if (cancelled) return;
        connected.current = true;

        await loadPlans();

        // Renewals: re-send the current transaction so the server moves the date
        const owned = await getAvailablePurchases();
        const mine = (owned ?? []).filter((x) => PLUS_SKUS.includes(x.productId));
        if (mine.length) {
          await Promise.all(mine.map(verifyOnServer));
          if (!cancelled) refresh();
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
      connected.current = false;
    };
  }, [userId, info.enabled, refresh, loadPlans]);

  const buy = useCallback(async (pick?: PlusSku): Promise<BuyResult> => {
    if (!userId) return "error";
    const sku = pick ?? mainRef.current;
    lastError = null;
    const result = new Promise<BuyResult>((resolve) => {
      waiting.current = resolve;
      // Ask to Buy / slow networks: stop the spinner, the listener still lands it later
      setTimeout(() => {
        if (waiting.current === resolve) settle("pending");
      }, 120_000);
    });
    try {
      if (!connected.current) {
        await initConnection();
        connected.current = true;
      }
      await requestPurchase({
        request: { apple: { sku, appAccountToken: userId } },
        type: "subs",
      });
    } catch (e) {
      const r = failed(e);
      if (r === "error") lastError = describe(e);
      settle(r);
    }
    return result;
  }, [userId]);

  const restore = useCallback(async () => {
    try {
      if (!connected.current) {
        await initConnection();
        connected.current = true;
      }
      await restorePurchases();
      const owned = await getAvailablePurchases();
      const mine = (owned ?? []).filter((x) => PLUS_SKUS.includes(x.productId));
      await Promise.all(mine.map(verifyOnServer));
    } catch {}
    const next = await refresh();
    return next.active;
  }, [refresh]);

  const sync = useCallback(async () => {
    try {
      if (!connected.current) {
        await initConnection();
        connected.current = true;
      }
      await loadPlans();
      const owned = await getAvailablePurchases();
      const mine = (owned ?? []).filter((x) => PLUS_SKUS.includes(x.productId));
      await Promise.all(mine.map(verifyOnServer));
    } catch {}
    const next = await refresh();
    return next.active;
  }, [refresh, loadPlans]);

  const manage = useCallback(() => {
    deepLinkToSubscriptions({}).catch(() => {});
  }, []);

  return (
    <PlusContext.Provider value={{ info, price, mainSku, plans, refresh, buy, restore, sync, manage }}>
      {children}
    </PlusContext.Provider>
  );
}
