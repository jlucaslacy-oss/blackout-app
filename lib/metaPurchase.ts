import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppEventsLogger } from "react-native-fbsdk-next";
import type { Purchase } from "expo-iap";

// Tells Meta ads that someone paid (1.0.28), so campaigns can learn which ads
// bring paying people. Same rules as CompletedRegistration: aggregated
// measurement, no tracking prompt, no advertising ID.
//
// Only a first purchase the person just made in the app. Never a renewal, a
// restore, or a purchase iOS re-delivers on launch (the caller only calls this
// while a buy is in flight). Each App Store transaction is sent at most once,
// even across launches.

const SENT_KEY = "danzo.meta.subscribe.sent";

type Price = { amount: number | null; currency: string } | null;

export async function logMetaSubscribe(p: Purchase, price: Price) {
  try {
    const ios = p as Purchase & { reasonIOS?: string | null; environmentIOS?: string | null; currencyCodeIOS?: string | null };
    if ((ios.reasonIOS ?? "").toLowerCase() === "renewal") return;
    const txn = p.transactionId || p.id;
    if (!txn) return;

    const raw = await AsyncStorage.getItem(SENT_KEY);
    const sent: string[] = raw ? JSON.parse(raw) : [];
    if (sent.includes(txn)) return;
    // Saved before sending: a crash right after can lose one event, never double it
    await AsyncStorage.setItem(SENT_KEY, JSON.stringify([...sent, txn].slice(-50)));

    const amount = price?.amount ?? null;
    const currency = price?.currency || ios.currencyCodeIOS || "USD";
    const params = {
      [AppEventsLogger.AppEventParams.ContentID]: p.productId,
      [AppEventsLogger.AppEventParams.Currency]: currency,
      environment: ios.environmentIOS ?? "unknown",
    };
    if (amount != null) AppEventsLogger.logEvent(AppEventsLogger.AppEvents.Subscribe, amount, params);
    else AppEventsLogger.logEvent(AppEventsLogger.AppEvents.Subscribe, params);
    AppEventsLogger.flush();
  } catch {}
}
