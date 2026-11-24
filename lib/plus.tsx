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

// Danzo+ — weekly subscription. See supabase-danzo-plus.sql and
// supabase/functions/plus-verify. The server decides who has Danzo+; the app
// only shows it.
export const PLUS_SKU = "danzo_plus_weekly";
// The old monthly plan is no longer sold, but anyone who has it must keep working
const PLUS_SKUS: string[] = [PLUS_SKU, "danzo_plus_monthly"];
export const FREE_SPARKS_PER_NIGHT = 7;

export type PlusInfo = {
  // Paywall and limits switched on (app_settings.plus_enabled, or a tester)
  enabled: boolean;
  active: boolean;
  plusUntil: string | null;
  sparksUsed: number;
  sparksLimit: number | null; // null = unlimited
  nextBoostAt: string | null;
};

export type BuyResult = "ok" | "cancelled" | "pending" | "error";

const OFF: PlusInfo = { enabled: false, active: false, plusUntil: null, sparksUsed: 0, sparksLimit: null, nextBoostAt: null };

type Ctx = {
  info: PlusInfo;
  price: string | null;
  refresh: () => Promise<PlusInfo>;
  buy: () => Promise<BuyResult>;
  restore: () => Promise<boolean>;
  manage: () => void;
};

const PlusContext = createContext<Ctx>({
  info: OFF,
  price: null,
  refresh: async () => OFF,
  buy: async () => "error",
  restore: async () => false,
  manage: () => {},
});

export function usePlus() {
  return useContext(PlusContext);
}

async function fetchInfo(): Promise<PlusInfo> {
  const { data, error } = await supabase.rpc("my_plus");
  if (error || !data) return OFF; // backend without Danzo+ yet
  const row = (Array.isArray(data) ? data[0] : data) as any;
  if (!row) return OFF;
  return {
    enabled: !!row.enabled,
    active: !!row.plus_until,
    plusUntil: row.plus_until ?? null,
    sparksUsed: row.sparks_used ?? 0,
    sparksLimit: row.sparks_limit ?? null,
    nextBoostAt: row.next_boost_at ?? null,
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
  const [price, setPrice] = useState<string | null>(null);
  const connected = useRef(false);
  const waiting = useRef<((r: BuyResult) => void) | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) {
      setInfo(OFF);
      return OFF;
    }
    const next = await fetchInfo();
    setInfo(next);
    return next;
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const settle = (r: BuyResult) => {
    waiting.current?.(r);
    waiting.current = null;
  };

  // Talk to the App Store only once Danzo+ is switched on for this person
  useEffect(() => {
    if (!userId || !info.enabled || connected.current) return;
    let cancelled = false;
    let subs: { remove: () => void }[] = [];
    (async () => {
      try {
        await initConnection();
        if (cancelled) return;
        connected.current = true;

        subs = [
          purchaseUpdatedListener(async (p) => {
            if (!PLUS_SKUS.includes(p.productId)) return;
            const ok = await verifyOnServer(p);
            if (ok) {
              try {
                await finishTransaction({ purchase: p, isConsumable: false });
              } catch {}
              await refresh();
              settle("ok");
            } else {
              // Left unfinished on purpose: iOS hands it back on the next launch
              settle("error");
            }
          }),
          purchaseErrorListener((e) => {
            if (!isUserCancelledError(e as any)) lastError = describe(e);
            settle(isUserCancelledError(e as any) ? "cancelled" : "error");
          }),
        ];

        const products = await fetchProducts({ skus: [PLUS_SKU], type: "subs" });
        const p = (products as any[] | null)?.find((x) => (x.id ?? x.productId) === PLUS_SKU);
        if (!cancelled && p?.displayPrice) setPrice(p.displayPrice);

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
      subs.forEach((s) => s.remove());
      connected.current = false;
    };
  }, [userId, info.enabled, refresh]);

  const buy = useCallback(async (): Promise<BuyResult> => {
    if (!userId) return "error";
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
        request: { apple: { sku: PLUS_SKU, appAccountToken: userId } },
        type: "subs",
      });
    } catch (e) {
      if (!isUserCancelledError(e as any)) lastError = describe(e);
      settle(isUserCancelledError(e as any) ? "cancelled" : "error");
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

  const manage = useCallback(() => {
    deepLinkToSubscriptions({}).catch(() => {});
  }, []);

  return (
    <PlusContext.Provider value={{ info, price, refresh, buy, restore, manage }}>
      {children}
    </PlusContext.Provider>
  );
}
