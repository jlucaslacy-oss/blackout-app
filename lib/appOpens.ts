// Records that this user opened the app today (one row per user per day, in
// public.app_opens). Best effort: it never blocks the UI and a failure just
// retries on the next open. The server decides the day; the local value only
// avoids repeat calls.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { supabase } from "./supabase";

const KEY = "danzo.app_open_day";
const pending = new Set<string>();

function chicagoDay(): string | null {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return null;
  }
}

export async function logAppOpen(userId: string) {
  if (pending.has(userId)) return;
  pending.add(userId);
  try {
    const day = chicagoDay();
    const key = `${KEY}.${userId}`;
    if (day && (await AsyncStorage.getItem(key)) === day) return;
    const { error } = await supabase.rpc("log_app_open", {
      p_app_version: Constants.expoConfig?.version ?? null,
      // Android accounts skip the paywall while app_config android_free is on (James, Dec 7)
      p_platform: Platform.OS === "android" || Platform.OS === "ios" ? Platform.OS : null,
    });
    if (!error && day) await AsyncStorage.setItem(key, day);
  } catch {
    // retry on next open
  } finally {
    pending.delete(userId);
  }
}
