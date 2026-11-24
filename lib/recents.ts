import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

// Per-account, on-device history for the People screen: recent search terms
// and recently viewed profiles. Nothing here is sent to the server.

export interface RecentUser {
  id: string;
  username: string;
  avatar_url: string | null;
}

// Only the latest search is kept; older ones are dropped
const MAX_SEARCHES = 1;
const MAX_USERS = 15;

async function keyFor(kind: "searches" | "users") {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const uid = session?.user?.id;
  return uid ? `recents:${kind}:${uid}` : null;
}

async function read<T>(kind: "searches" | "users"): Promise<T[]> {
  try {
    const key = await keyFor(kind);
    if (!key) return [];
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

async function write<T>(kind: "searches" | "users", items: T[]) {
  try {
    const key = await keyFor(kind);
    if (key) await AsyncStorage.setItem(key, JSON.stringify(items));
  } catch {}
}

export const getRecentSearches = async () =>
  (await read<string>("searches")).slice(0, MAX_SEARCHES);
export const getRecentUsers = () => read<RecentUser>("users");

export async function addRecentSearch(query: string) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return;
  const items = await getRecentSearches();
  await write("searches", [q, ...items.filter((s) => s !== q)].slice(0, MAX_SEARCHES));
}

export async function addRecentUser(user: RecentUser) {
  const items = await getRecentUsers();
  await write("users", [user, ...items.filter((u) => u.id !== user.id)].slice(0, MAX_USERS));
}

export async function removeRecentSearch(query: string) {
  await write("searches", (await getRecentSearches()).filter((s) => s !== query));
}

export async function removeRecentUser(id: string) {
  await write("users", (await getRecentUsers()).filter((u) => u.id !== id));
}

export async function clearRecents() {
  await write("searches", []);
  await write("users", []);
}
