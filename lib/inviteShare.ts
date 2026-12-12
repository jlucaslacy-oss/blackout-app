import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, Share } from "react-native";
import { defineStrings } from "./i18n";
import { logFunnel } from "./funnel";
import { myReferral, noteShared, referralLink, type ReferralInfo } from "./referral";

// One message for every invite in the app (it doesn't change per screen)
const t = defineStrings({
  en: { shareMsg: "Come out with me on Danzo. See who's out tonight: {url}" },
  es: { shareMsg: "Sal conmigo en Danzo. Mira quién sale hoy: {url}" },
  de: { shareMsg: "Komm mit mir raus auf Danzo. Sieh, wer heute Abend unterwegs ist: {url}" },
  fr: { shareMsg: "Sors avec moi sur Danzo. Vois qui sort ce soir : {url}" },
  it: { shareMsg: "Esci con me su Danzo. Guarda chi esce stasera: {url}" },
  pt: { shareMsg: "Sai comigo no Danzo. Vê quem sai hoje: {url}" },
});

export type InviteOrigin = "paywall" | "cancel" | "invite" | "join" | "feed" | "plus";

// Share sheet, or Messages when they said who they'd bring. True if it went out
// (Messages doesn't tell us, so opening it counts).
export async function shareInvite(origin: InviteOrigin, info?: ReferralInfo | null, sms = false): Promise<boolean> {
  logFunnel("invite_share_tap", null, origin);
  const ref = info ?? (await myReferral());
  if (!ref) return false;
  const message = t("shareMsg", { url: referralLink(ref.code) });
  if (sms) {
    try {
      await Linking.openURL(`sms:&body=${encodeURIComponent(message)}`);
      logFunnel("invite_share_done", null, `${origin}:messages`);
      noteShared();
      return true;
    } catch {}
  }
  try {
    const res = await Share.share({ message });
    if (res.action !== Share.sharedAction) return false;
    const method = (res.activityType ?? "").split(".").pop() || "unknown";
    logFunnel("invite_share_done", null, `${origin}:${method}`);
    noteShared();
    return true;
  } catch {
    return false;
  }
}

// "Who would you bring?" (the result screen): only changes the button's words
export type Bring = "best_friend" | "coworker" | "someone_new";
const BRING_KEY = "danzo.bring";
export async function saveBring(b: Bring | null) {
  try {
    if (b) await AsyncStorage.setItem(BRING_KEY, b);
    else await AsyncStorage.removeItem(BRING_KEY);
  } catch {}
}
export async function savedBring(): Promise<Bring | null> {
  try {
    const v = await AsyncStorage.getItem(BRING_KEY);
    return v === "best_friend" || v === "coworker" || v === "someone_new" ? v : null;
  } catch {
    return null;
  }
}
