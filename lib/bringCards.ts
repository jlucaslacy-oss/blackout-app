import AsyncStorage from "@react-native-async-storage/async-storage";

// "Going alone? Bring someone": once per event. The feed card: at most once a
// week, and never again for someone who closed it.
const eventKey = (id: string) => `danzo.bring_event.${id}`;
export async function firstTimeForEvent(id: string): Promise<boolean> {
  try {
    if (await AsyncStorage.getItem(eventKey(id))) return false;
    await AsyncStorage.setItem(eventKey(id), "1");
    return true;
  } catch {
    return false;
  }
}

const FEED_AT = "danzo.bring_feed_at";
const FEED_OFF = "danzo.bring_feed_off";
const WEEK = 7 * 24 * 3600_000;
// Shown for this visit; next one a week later
export async function feedCardDue(): Promise<boolean> {
  try {
    if (await AsyncStorage.getItem(FEED_OFF)) return false;
    const last = Number((await AsyncStorage.getItem(FEED_AT)) ?? 0);
    if (Date.now() - last < WEEK) return false;
    await AsyncStorage.setItem(FEED_AT, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}
export async function closeFeedCard() {
  await AsyncStorage.setItem(FEED_OFF, "1").catch(() => {});
}
