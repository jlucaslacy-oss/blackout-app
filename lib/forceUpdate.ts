import Constants from "expo-constants";
import { Platform } from "react-native";
import { supabase } from "./supabase";

export const APP_STORE_URL =
  Platform.OS === "android"
    ? "market://details?id=com.danzo.app"
    : "itms-apps://apps.apple.com/app/id6781531385";

// "1.0.12" vs "1.0.9": numeric compare per part
export function isOlder(current: string, min: string): boolean {
  const a = current.split(".").map((n) => parseInt(n, 10) || 0);
  const b = min.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x < y;
  }
  return false;
}

// True when this build is below public.app_config ios_min_version
// (android_min_version on Android; no row = never blocks).
// Any error (offline, table missing) means "don't block".
export async function needsUpdate(): Promise<boolean> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return false;
  const current = Constants.expoConfig?.version;
  if (!current) return false;
  try {
    const { data, error } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", Platform.OS === "android" ? "android_min_version" : "ios_min_version")
      .maybeSingle();
    if (error || !data?.value) return false;
    return isOlder(current, data.value);
  } catch {
    return false;
  }
}
