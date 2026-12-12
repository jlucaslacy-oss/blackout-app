import { supabase } from "./supabase";

// The profile columns anyone signed in may read. Never select("*") or
// profiles(*) on profiles: phone, birthdate, push_token and blocked_users are
// private, and supabase-profiles-lockdown-4.sql makes them unreadable, which
// turns any `*` on profiles into a "permission denied" error.
export const PROFILE_COLUMNS =
  "id, username, avatar_url, bio, pedas_attended, eula_accepted_at, onboarding_completed, follower_count, following_count, created_at, verified_at";

// Who I blocked. Uses the RPC from supabase-profiles-lockdown-3.sql; falls
// back to reading my own row until that SQL runs.
export async function myBlockedUsers(myId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("my_blocked_users");
  if (!error) return (data as string[] | null) ?? [];
  const { data: mine } = await supabase
    .from("profiles")
    .select("blocked_users")
    .eq("id", myId)
    .single();
  return (mine?.blocked_users as string[] | null) ?? [];
}

// Everyone who should stay out of my lists (James Dec 9): people I blocked,
// people who blocked me and, with declines, people who said no to my follow
// request (follow_declines). Falls back to my own blocks on an older backend.
export async function myHiddenPeople(myId: string, declines = true): Promise<string[]> {
  const { data, error } = await supabase.rpc("people_hidden_from_me", { p_declines: declines });
  if (!error) return (data as string[] | null) ?? [];
  return myBlockedUsers(myId);
}

// false = it was not saved (no signal): never tell someone they blocked a person when they didn't
export async function setBlocked(myId: string, target: string, blocked: boolean): Promise<boolean> {
  const { error } = await supabase.rpc(blocked ? "block_user" : "unblock_user", { target });
  if (!error) return true;
  const current = (await myBlockedUsers(myId)).filter((x) => x !== target);
  const { error: e2 } = await supabase
    .from("profiles")
    .update({ blocked_users: blocked ? [...current, target] : current })
    .eq("id", myId);
  return !e2;
}
