import Constants from "expo-constants";
import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";

type DanzoTikTokNative = {
  start(accessToken: string, appId: string, tiktokAppId: string, skan: boolean): Promise<boolean>;
  trackRegistration(method: string): void;
};

// iPhone only for now. Optional: builds without the module simply skip it.
const native = Platform.OS === "ios" ? requireOptionalNativeModule<DanzoTikTokNative>("DanzoTikTok") : null;

type TikTokExtra = { appSecret?: string | null; tiktokAppId?: string | null; appStoreId?: string; skan?: boolean };

// Values come from app.config.js (extra.tiktok). Until the TikTok App ID and
// App Secret exist, nothing starts.
export async function startTikTok() {
  try {
    const t = (Constants.expoConfig?.extra?.tiktok ?? {}) as TikTokExtra;
    const ok = (v: unknown): v is string => typeof v === "string" && v.length > 0;
    if (!native || !ok(t.appSecret) || !ok(t.tiktokAppId) || !ok(t.appStoreId)) return;
    await native.start(t.appSecret, t.appStoreId, t.tiktokAppId, t.skan === true);
  } catch {}
}

export function tiktokRegistration(method: string) {
  try {
    native?.trackRegistration(method);
  } catch {}
}
