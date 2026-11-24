import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";
import { sendPushNotification } from "./notifications";

// ⚡ Spark: a private "I like you" on a party photo. See supabase-sparks.sql.

export type SendResult = "sent" | "matched" | "already" | "limit" | "not_here" | "invalid" | "error";

export interface IncomingSpark {
  spark_id: string;
  from_id: string;
  username: string;
  avatar_url: string | null;
  post_id: string | null;
  post_media: string | null;
  peda_name: string | null;
  created_at: string;
  expires_at: string;
  // Danzo+ note sent with the spark
  note?: string | null;
}

export interface SparkState {
  incoming_spark: string | null;
  matched: boolean;
  sent_recently: boolean;
  matched_at_party: string | null;
  // A match lasts 24h (48h with Danzo+); after that the chat closes unless they follow each other
  matched_until: string | null;
}

export type LiveMatch = { expires_at: string; peda_name: string | null };

export async function liveMatches(): Promise<Map<string, LiveMatch>> {
  const { data, error } = await supabase.rpc("my_live_matches");
  if (error || !data) return new Map();
  return new Map((data as any[]).map((m) => [m.other_id as string, { expires_at: m.expires_at, peda_name: m.peda_name }]));
}

// "18h" / "45m" left until a match ends
export function timeLeftShort(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "0m";
  const h = Math.floor(ms / 3_600_000);
  return h >= 1 ? `${h}h` : `${Math.max(1, Math.floor(ms / 60_000))}m`;
}

export async function sendSpark(
  postId: string,
  toUserId: string,
  coords: { latitude: number; longitude: number },
  note?: string
): Promise<SendResult> {
  const args: Record<string, unknown> = { p_post: postId, lat: coords.latitude, lng: coords.longitude };
  // Only sent when there is one, so backends without Danzo+ still work
  const clean = note?.trim();
  if (clean) args.p_note = clean.slice(0, 140);
  const { data, error } = await supabase.rpc("send_spark", args);
  if (error) return "error";
  const result = data as SendResult;
  // The push never says who: the Spark card does
  if (result === "sent") {
    sendPushNotification(toUserId, "Danzo", "Someone sent a spark to your photo", { screen: "sparks" });
  } else if (result === "matched") {
    sendPushNotification(toUserId, "It's a spark", "You both sparked each other. Say hi!", { screen: "sparks" });
  }
  return result;
}

export async function respondSpark(sparkId: string, action: "accept" | "dismiss", fromUserId?: string) {
  const { data, error } = await supabase.rpc("respond_spark", { p_spark: sparkId, action });
  if (error) return "error";
  if (data === "matched" && fromUserId) {
    sendPushNotification(fromUserId, "It's a spark", "Your spark was returned. Say hi!", { screen: "sparks" });
  }
  return data as string;
}

export async function incomingSparks(): Promise<IncomingSpark[]> {
  const { data, error } = await supabase.rpc("my_incoming_sparks");
  if (error || !data) return [];
  return data as IncomingSpark[];
}

// RPCs that return a set of single values can come back as ["a", "b"] or as
// [{ fn: "a" }, …]; accept both.
export function scalarList(data: unknown): string[] {
  if (!Array.isArray(data)) return [];
  return data
    .map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? Object.values(x)[0] : null))
    .filter((x): x is string => typeof x === "string" && x.length > 0);
}

// null = couldn't check (keep what's on screen)
export async function sparkedPostIds(postIds: string[]): Promise<Set<string> | null> {
  if (!postIds.length) return new Set();
  const { data, error } = await supabase.rpc("my_sparked_posts", { post_ids: postIds });
  if (error) return null;
  return new Set(scalarList(data));
}

export async function sparkState(otherId: string): Promise<SparkState | null> {
  const { data, error } = await supabase.rpc("spark_state", { other: otherId });
  if (error || !data) return null;
  const row = Array.isArray(data) ? data[0] : data;
  return (row as SparkState) ?? null;
}

export async function unmatch(otherId: string) {
  await supabase.rpc("unmatch", { other: otherId });
}

// Live matches with who they are, newest first (for the Sparks tab)
export type LiveMatchRow = {
  other_id: string;
  username: string;
  avatar_url: string | null;
  expires_at: string;
  peda_name: string | null;
};

export async function liveMatchList(): Promise<LiveMatchRow[]> {
  const live = await liveMatches();
  if (!live.size) return [];
  const { data } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .in("id", [...live.keys()]);
  return ((data ?? []) as { id: string; username: string; avatar_url: string | null }[])
    .map((p) => ({ other_id: p.id, username: p.username, avatar_url: p.avatar_url, ...live.get(p.id)! }))
    .sort((a, b) => b.expires_at.localeCompare(a.expires_at));
}

// Sparks the user has already been told about (so the "new sparks" pop-up
// shows once per spark, not every time the app opens)
const SEEN_KEY = "sparks_seen_v1";

export async function seenSparkIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export async function markSparksSeen(ids: string[]) {
  if (!ids.length) return;
  try {
    const seen = await seenSparkIds();
    ids.forEach((id) => seen.add(id));
    // Sparks last 24h: the newest 200 ids are plenty
    await AsyncStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-200)));
  } catch {}
}
