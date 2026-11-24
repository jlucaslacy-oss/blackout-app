import { supabase } from "./supabase";

export type InviteCodeResult = "ok" | "invalid" | "already" | "expired" | "limit" | "error";

export async function redeemInviteCode(code: string): Promise<InviteCodeResult> {
  try {
    const { data, error } = await supabase.rpc("redeem_invite_code", { p_code: code });
    if (error) return "error";
    return (data as InviteCodeResult) ?? "error";
  } catch {
    return "error";
  }
}
