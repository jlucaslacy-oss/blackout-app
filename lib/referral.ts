// Referrals (1.0.19): one person you invite who signs up and finishes their
// profile = one free week of Danzo+ for you. No limit. The server decides
// what counts (supabase-v1019.sql); the app only shows and shares.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { supabase } from "./supabase";

const DEVICE_KEY = "danzo.device_id";
const PENDING_KEY = "danzo.ref_code";
const RESULT_KEY = "danzo.ref_result";
const LINK_BASE = "https://jlucaslacy-oss.github.io/blackout-app/r/";

export type ReferralInfo = {
  code: string;
  shares: number;
  counted: number;
  pending: number;
  weeksEarned: number;
  // The referral week running now (not while paying Apple)
  weekStart: string | null;
  weekEnd: string | null;
  // When all referral time ends (running weeks + saved ones)
  accessUntil: string | null;
  // Apple subscription, if paying
  paidUntil: string | null;
  // Days saved for after the subscription ends
  savedDays: number;
  // New account (under 7 days) that hasn't used a code yet
  canUseCode: boolean;
};

export type Referred = {
  username: string | null;
  joinedAt: string;
  status: "pending" | "counted" | "rejected" | "review";
  countedAt: string | null;
};

export type ApplyResult = "ok" | "counted" | "flagged" | "rejected" | "invalid" | "self" | "already" | "too_old" | "error";

function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// A random id in the iPhone keychain: it survives a reinstall, so one phone
// can't make many accounts to collect weeks. Nothing about the person.
let deviceId: string | null = null;
export async function getDeviceId(): Promise<string | null> {
  if (deviceId) return deviceId;
  try {
    let id = await SecureStore.getItemAsync(DEVICE_KEY);
    if (!id) {
      id = uuid();
      await SecureStore.setItemAsync(DEVICE_KEY, id, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
    }
    deviceId = id;
    return id;
  } catch {
    // No keychain (rare): an id in app storage, which a reinstall resets
    try {
      let id = await AsyncStorage.getItem(DEVICE_KEY);
      if (!id) {
        id = "a-" + uuid();
        await AsyncStorage.setItem(DEVICE_KEY, id);
      }
      deviceId = id;
      return id;
    } catch {
      return null;
    }
  }
}

// Signed in: remember this phone for this account
export async function linkDevice() {
  const id = await getDeviceId();
  if (!id) return;
  try {
    await supabase.rpc("link_device", { p_device: id });
  } catch {}
}

export function referralLink(code: string) {
  return `${LINK_BASE}?c=${encodeURIComponent(code)}`;
}

// "You both get a week" is on (public.app_config referral_both, same switch the
// server uses). Off until 1.0.20 is out, so the words never promise too much.
let both: boolean | null = null;
export async function bothGetWeek(): Promise<boolean> {
  if (both !== null) return both;
  try {
    const { data, error } = await supabase.from("app_config").select("value").eq("key", "referral_both").maybeSingle();
    if (error) return false;
    both = data?.value === "on";
    return both;
  } catch {
    return false;
  }
}

export function useBothGetWeek(): boolean {
  const [on, setOn] = useState(both === true);
  useEffect(() => {
    bothGetWeek().then(setOn);
  }, []);
  return on;
}

export function cleanCode(raw: string) {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}

// A code that came in through a link before the account existed
export async function savePendingCode(code: string) {
  const c = cleanCode(code);
  if (c) await AsyncStorage.setItem(PENDING_KEY, c).catch(() => {});
}

export async function pendingCode(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

export async function clearPendingCode() {
  await AsyncStorage.removeItem(PENDING_KEY).catch(() => {});
}

export async function applyCode(code: string): Promise<ApplyResult> {
  const c = cleanCode(code);
  if (!c) return "invalid";
  const { data, error } = await supabase.rpc("apply_referral_code", {
    p_code: c,
    p_device: await getDeviceId(),
  });
  if (error) return "error";
  return (data as ApplyResult) ?? "error";
}

// Signed in with a saved code: send it. A network error keeps it for the next
// try; any answer clears it. Runs one at a time, and only clears the code it
// sent (a newer link may have arrived meanwhile).
let queue: Promise<unknown> = Promise.resolve();
export function applyPendingCode(): Promise<ApplyResult | null> {
  const next = queue.then(sendPendingCode, sendPendingCode);
  queue = next.catch(() => {});
  return next;
}

async function sendPendingCode(): Promise<ApplyResult | null> {
  const c = await pendingCode();
  if (!c) return null;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const r = await applyCode(c);
  if (r !== "error" && (await pendingCode()) === c) await clearPendingCode();
  await rememberResult(c, r);
  return r;
}

export function isCodeAccepted(r: ApplyResult) {
  return r === "ok" || r === "counted" || r === "flagged";
}

// The last code this account sent and the server's answer, so sign-up and the
// paywall can say whether it worked. Tied to the account: another one on the
// same phone doesn't see it.
const listeners = new Set<() => void>();
export function onCodeResult(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

async function myId() {
  return (await supabase.auth.getSession()).data.session?.user.id ?? null;
}

export async function rememberResult(code: string, result: ApplyResult) {
  try {
    const uid = await myId();
    // A code already accepted is never replaced by a later attempt
    const last = await lastAppliedCode();
    if (uid && !(last && isCodeAccepted(last.result))) {
      await AsyncStorage.setItem(RESULT_KEY, JSON.stringify({ uid, code, result }));
    }
  } catch {}
  listeners.forEach((fn) => fn());
}

export async function lastAppliedCode(): Promise<{ code: string; result: ApplyResult } | null> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(RESULT_KEY)) ?? "null");
    return v && v.uid === (await myId()) ? { code: v.code, result: v.result } : null;
  } catch {
    return null;
  }
}

export async function myReferral(): Promise<ReferralInfo | null> {
  const { data, error } = await supabase.rpc("my_referral");
  const row = (Array.isArray(data) ? data[0] : data) as any;
  if (error || !row?.code) return null;
  return {
    code: row.code,
    shares: row.shares ?? 0,
    counted: row.counted ?? 0,
    pending: row.pending ?? 0,
    weeksEarned: row.weeks_earned ?? 0,
    weekStart: row.week_start ?? null,
    weekEnd: row.week_end ?? null,
    accessUntil: row.access_until ?? null,
    paidUntil: row.paid_until ?? null,
    savedDays: row.saved_days ?? 0,
    canUseCode: row.can_use_code === true,
  };
}

export async function myReferrals(): Promise<Referred[]> {
  const { data, error } = await supabase.rpc("my_referrals");
  if (error || !Array.isArray(data)) return [];
  return data.map((r: any) => ({
    username: r.username ?? null,
    joinedAt: r.joined_at,
    status: r.status,
    countedAt: r.counted_at ?? null,
  }));
}

// "Invites sent": a share or a copied link
export function noteShared() {
  supabase.rpc("note_invite_shared").then(() => {}, () => {});
}
