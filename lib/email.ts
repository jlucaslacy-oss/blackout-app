import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

// 1.0.23: accounts are by email. People who joined with Apple's hidden email
// can add a real one (optional: Apple doesn't allow requiring it after Sign in
// with Apple). Same account, nothing else changes.
export const isHiddenEmail = (e?: string | null) => !e || /@privaterelay\.appleid\.com$/i.test(e);

const askedKey = (id: string) => `danzo.add_email.asked.${id}`;

export async function shouldAskEmail(): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user;
    if (!u || !isHiddenEmail(u.email)) return false;
    return !(await AsyncStorage.getItem(askedKey(u.id)));
  } catch {
    return false;
  }
}

export async function markAskedEmail() {
  try {
    const { data } = await supabase.auth.getSession();
    const id = data.session?.user.id;
    if (id) await AsyncStorage.setItem(askedKey(id), String(Date.now()));
  } catch {}
}

export type EmailStep = "ok" | "taken" | "rate" | "bad_code" | "error";

const kind = (e: any): EmailStep => {
  const s = `${e?.code ?? ""} ${e?.status ?? ""} ${e?.message ?? ""}`.toLowerCase();
  if (/already|exists|registered|422/.test(s)) return "taken";
  if (/rate|too many|429|seconds/.test(s)) return "rate";
  if (/expired|invalid|otp|token|403/.test(s)) return "bad_code";
  return "error";
};

// Sends a 6-digit code to the new address (only to it: "secure email change" is off)
export async function sendEmailCode(email: string): Promise<EmailStep> {
  const { error } = await supabase.auth.updateUser({ email: email.trim().toLowerCase() });
  return error ? kind(error) : "ok";
}

export async function confirmEmailCode(email: string, token: string): Promise<EmailStep> {
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: "email_change" });
  if (error) return kind(error);
  await supabase.auth.refreshSession().catch(() => {});
  return "ok";
}

export async function myEmail(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const e = data.session?.user.email ?? null;
  return isHiddenEmail(e) ? null : e;
}
