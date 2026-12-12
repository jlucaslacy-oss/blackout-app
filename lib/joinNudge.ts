import AsyncStorage from "@react-native-async-storage/async-storage";
import { isConfirmedHere } from "./here";
import { supabase } from "./supabase";

// The message right after joining an event: at most once per event and person,
// and never if they already posted there.
export type JoinNudge = "here" | "away" | "away_plus" | "upcoming";

const seenKey = (userId: string, pedaId: string) => `danzo.join_nudge.${userId}.${pedaId}`;

export async function decideJoinNudge(opts: {
  userId: string;
  pedaId: string;
  location: unknown;
  upcoming: boolean;
  plusActive: boolean;
}): Promise<JoinNudge | null> {
  const { userId, pedaId, location, plusActive } = opts;
  try {
    if (await AsyncStorage.getItem(seenKey(userId, pedaId))) return null;
    const { count, error } = await supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("peda_id", pedaId);
    if (error || (count ?? 0) > 0) return null;

    // Photos open from the moment the event exists (1.0.18), so before it starts
    // the message is the same as during it: "here" or "away".
    const nudge: JoinNudge = (await isConfirmedHere(location))
        ? "here"
        : plusActive
          ? "away_plus"
          : "away";
    await AsyncStorage.setItem(seenKey(userId, pedaId), "1");
    return nudge;
  } catch {
    return null;
  }
}
