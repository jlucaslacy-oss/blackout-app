// One-time, optional "How did you find Danzo?" for new accounts.
// Saving is best effort: it never blocks the app.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { supabase } from "./supabase";

export type SignupSource = "instagram" | "tiktok" | "friend" | "app_store" | "ad" | "other";

const askedKey = (userId: string) => `danzo.signup_source.asked.${userId}`;

export async function shouldAskSignupSource(userId: string) {
  try {
    return !(await AsyncStorage.getItem(askedKey(userId)));
  } catch {
    return false;
  }
}

export async function markSignupSourceAsked(userId: string) {
  try {
    await AsyncStorage.setItem(askedKey(userId), "1");
  } catch {}
}

export async function saveSignupSource(userId: string, source: SignupSource) {
  await markSignupSourceAsked(userId);
  try {
    await supabase.from("signup_sources").insert({
      user_id: userId,
      source,
      app_version: Constants.expoConfig?.version ?? null,
    });
  } catch {}
}
