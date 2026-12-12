// When the map invites someone to create an event: only people who haven't
// created one or posted in one, at most once a day, and not for 3 days after
// they close it. Event posts are deleted when the event ends, so the "done"
// flag is saved on the device the first time we see that activity.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

const DISMISS_MS = 3 * 24 * 60 * 60 * 1000;

const doneKey = (userId: string) => `danzo.map_prompt.done.${userId}`;
const shownKey = (userId: string) => `danzo.map_prompt.shown.${userId}`;
const dismissedKey = (userId: string) => `danzo.map_prompt.dismissed.${userId}`;

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export async function markEventActivity(userId: string) {
  try {
    await AsyncStorage.setItem(doneKey(userId), "1");
  } catch {}
}

const welcomeKey = (userId: string) => `danzo.welcome_guide.seen.${userId}`;

export async function shouldShowWelcomeGuide(userId: string) {
  try {
    return !(await AsyncStorage.getItem(welcomeKey(userId)));
  } catch {
    return false;
  }
}

export async function markWelcomeGuideSeen(userId: string) {
  try {
    await AsyncStorage.setItem(welcomeKey(userId), "1");
  } catch {}
}

const welcomeAskKey = (userId: string) => `danzo.welcome_guide.pending.${userId}`;

// Set at signup: the guide waits until the person is approved
export async function markWelcomePending(userId: string) {
  try {
    await AsyncStorage.setItem(welcomeAskKey(userId), "1");
  } catch {}
}

export async function isWelcomePending(userId: string) {
  try {
    return !!(await AsyncStorage.getItem(welcomeAskKey(userId)));
  } catch {
    return false;
  }
}

export async function canShowMapPrompt(userId: string): Promise<boolean> {
  try {
    const [[, done], [, shown], [, dismissed]] = await AsyncStorage.multiGet([
      doneKey(userId),
      shownKey(userId),
      dismissedKey(userId),
    ]);
    if (done || shown === today() || Number(dismissed) > Date.now()) return false;

    const [created, posted] = await Promise.all([
      supabase
        .from("pedas")
        .select("id", { count: "exact", head: true })
        .eq("created_by", userId),
      supabase
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .not("peda_id", "is", null),
    ]);
    if (created.error || posted.error) return false;
    if ((created.count ?? 0) > 0 || (posted.count ?? 0) > 0) {
      await markEventActivity(userId);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function markMapPromptShown(userId: string) {
  try {
    await AsyncStorage.setItem(shownKey(userId), today());
  } catch {}
}

export async function dismissMapPrompt(userId: string) {
  try {
    await AsyncStorage.setItem(dismissedKey(userId), String(Date.now() + DISMISS_MS));
  } catch {}
}
