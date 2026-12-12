import Constants from "expo-constants";
import { supabase } from "./supabase";

export const LEAVE_REASONS = ["nobody", "expensive", "confusing", "trying", "other"] as const;
export type LeaveReason = (typeof LEAVE_REASONS)[number];

// Deletes the account. The reason is optional and saved without the user id
// (supabase-v1020-account-deletions.sql). Deleting never depends on it: if that
// function fails for any reason but no network or no session, the plain delete
// every version has runs instead.
export async function deleteAccount(reason: LeaveReason | null): Promise<{ error: { message: string } | null }> {
  // A Danzo+ paid on the web (Stripe) stops charging first. Never blocks the
  // delete; the webhook also cancels plans whose account is gone.
  await supabase.functions.invoke("stripe", { body: { action: "cancel_now" } }).catch(() => {});
  const { error, status } = await supabase.rpc("delete_my_account", {
    p_reason: reason,
    p_app_version: Constants.expoConfig?.version ?? null,
  });
  if (!error) return { error: null };
  if (status === 0 || status === 401) return { error };
  const plain = await supabase.rpc("delete_user_account");
  return { error: plain.error };
}
