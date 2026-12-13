import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { supabase } from "./supabase";

// Usage steps (supabase-v1020-medicion.SIN-APLICAR.sql). Fire and forget.
// Never answers, names or texts: only which step, and a short key.
export type FunnelEvent =
  | "howitworks_view" | "week_view" | "week_continue" | "bring_pick"
  | "paywall_view" | "paywall_close" | "purchase_start" | "purchase_ok" | "purchase_cancel" | "purchase_pending"
  | "purchase_error" | "restore_ok" | "restore_none" | "manage_subscription_tap" | "web_pay_tap" | "web_pay_error" | "web_pay_return" | "web_portal_tap"
  | "cancel_sheet_view" | "cancel_sheet_invite" | "cancel_sheet_dismiss" | "cancel_reason"
  | "share_event_tap" | "share_event_done"
  | "share_prompt_shown" | "share_prompt_tapped" | "share_prompt_done" | "share_prompt_skip"
  | "who_going_shown" | "who_going_tapped" | "share_link_opened"
  | "onb_step_view" | "onb_step_done" | "username_taken" | "photo_retry"
  | "photo_step_view" | "photo_picker_open" | "photo_picked" | "photo_picker_cancel" | "photo_permission_denied"
  | "photo_upload_error" | "photo_uploaded" | "photo_face" | "notif_prompt_view" | "notif_allowed" | "notif_denied"
  | "loc_prompt_view" | "loc_allowed" | "loc_denied"
  | "setup_shown" | "ready_shown" | "ready_tap" | "plans_shown"
  | "review_ask" | "rate_tap"
  | "email_add_view" | "email_add_sent" | "email_add_done" | "email_add_skip" | "email_add_error"
  | "question_view" | "question_done" | "questions_done"
  | "invite_view" | "invite_share_tap" | "invite_share_done" | "invite_copy" | "invite_code" | "paywall_invite_tap"
  | "wait_view" | "code_view" | "referral_counted"
  | "join_bring_view" | "join_bring_tap" | "feed_bring_view" | "feed_bring_tap"
  | "map_view" | "event_view" | "event_join" | "event_join_error" | "post_start" | "post_done" | "post_error"
  | "spark_start" | "spark_done" | "gift_seen"
  | "app_open" | "push_open" | "reminder_open" | "delete_view" | "logout";

// Before there's an account: an anonymous install id, nothing about the person
export type InstallEvent =
  | "first_open" | "login_view" | "signin_tap" | "signin_ok" | "signin_cancel" | "signin_error";

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9_:.-]/g, "_").slice(0, 60);

// Screens people see over and over count once every 30 minutes, so they never
// eat the daily limit
const REPEATS = new Set<FunnelEvent>(["map_view", "event_view", "invite_view", "paywall_view", "app_open", "wait_view", "feed_bring_view", "week_view", "code_view", "plans_shown"]);
const seenAt = new Map<string, number>();

// detail: a short key only (never personal data)
export function logFunnel(event: FunnelEvent, pedaId?: string | null, detail?: string) {
  if (REPEATS.has(event)) {
    const k = `${event}:${pedaId ?? ""}:${detail ?? ""}`;
    const last = seenAt.get(k) ?? 0;
    if (Date.now() - last < 30 * 60_000) return;
    seenAt.set(k, Date.now());
  }
  const args: Record<string, string | null> = { p_event: event, p_app_version: Constants.expoConfig?.version ?? null };
  if (pedaId) args.p_peda_id = pedaId;
  if (detail) args.p_detail = clean(detail);
  supabase.rpc("log_funnel", args).then(() => {}, () => {});
}

const INSTALL_KEY = "danzo.install_id";
export async function logInstall(event: InstallEvent, detail?: string) {
  try {
    // On the very first launch the login screen can show before
    // registerInstall() has saved the id: wait for it a few seconds
    let id = await AsyncStorage.getItem(INSTALL_KEY);
    for (let i = 0; !id && i < 8; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      id = await AsyncStorage.getItem(INSTALL_KEY);
    }
    if (!id) return;
    await supabase.rpc("log_install_event", {
      p_install: id,
      p_event: event,
      p_app_version: Constants.expoConfig?.version ?? null,
      p_detail: detail ? clean(detail) : null,
    });
  } catch {}
}

// Signed in: this install belongs to this account (once per account)
export async function linkInstall() {
  try {
    const id = await AsyncStorage.getItem(INSTALL_KEY);
    if (id) await supabase.rpc("link_install", { p_install: id });
  } catch {}
}
