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

export async function setBlocked(myId: string, target: string, blocked: boolean) {
  const { error } = await supabase.rpc(blocked ? "block_user" : "unblock_user", { target });
  if (!error) return;
  const current = (await myBlockedUsers(myId)).filter((x) => x !== target);
  await supabase
    .from("profiles")
    .update({ blocked_users: blocked ? [...current, target] : current })
    .eq("id", myId);
}
