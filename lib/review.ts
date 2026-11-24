import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";

// Apple's own "Enjoying DANZO?" rating sheet (SKStoreReviewController).
// We ask at a good moment: the first follow request someone sends or
// accepts, or right after onboarding if they already followed someone there.
// iOS decides whether the sheet actually shows (max 3 times a year, never in
// TestFlight), so we ask at most once per install, and again after 120 days.
const KEY = "review:askedAt";
const AGAIN_AFTER_MS = 120 * 24 * 60 * 60 * 1000;

let pending = false;

export async function askForReviewSoon(delayMs = 1500) {
  if (pending) return;
  try {
    const last = Number(await AsyncStorage.getItem(KEY)) || 0;
    if (last && Date.now() - last < AGAIN_AFTER_MS) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    pending = true;
    // Mark first so a double tap or a second follow can't ask twice
    await AsyncStorage.setItem(KEY, String(Date.now()));
    setTimeout(() => {
      pending = false;
      StoreReview.requestReview().catch(() => {});
    }, delayMs);
  } catch {
    pending = false;
  }
}
