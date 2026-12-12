import { supabase } from "./supabase";
import { OFFICIAL_ACCOUNT_ID, isUpcoming } from "./eventTime";

// Data for the "I'm going" Stories card (components/ShareCard.tsx).
// Rules: marketing/brand/share-card-im-going.md. Only the event's own data and,
// at most, the real count of 5+ paying members. Never other people's names.

export const FB_APP_ID = "1767489508332437";
const GO = "https://eryogltkczyqqbczreum.supabase.co/functions/v1/go";

export type ShareCardData = {
  look: "ink" | "ivory";
  live: boolean;
  name: string;
  rows: { label: string; value: string }[];
  count: number | null;
  venueNote: boolean;
  danzoNight: boolean;
};

type ShareablePeda = {
  id: string;
  name: string;
  address?: string | null;
  starts_at?: string | null;
  created_by?: string | null;
  danzo_night?: boolean | null;
};

export function shareLink(pedaId: string) {
  return `${GO}?s=share_event&e=${pedaId}`;
}

// "Fri, Dec 4 · 8:30 p.m." in Dallas time. Built from plain toLocale* calls:
// Hermes doesn't return hour/minute parts from formatToParts.
export function cardWhen(iso: string) {
  const d = new Date(iso);
  const tz = "America/Chicago";
  const weekday = d.toLocaleDateString("en-US", { timeZone: tz, weekday: "short" });
  const date = d.toLocaleDateString("en-US", { timeZone: tz, month: "short", day: "numeric" });
  const time = d.toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true });
  const m = time.match(/(\d{1,2}):(\d{2})\s*([AaPp])/);
  if (!m) return `${weekday}, ${date} · ${time}`;
  const mins = m[2] === "00" ? "" : `:${m[2]}`;
  return `${weekday}, ${date} · ${m[1]}${mins} ${m[3].toLowerCase() === "a" ? "a.m." : "p.m."}`;
}

// First part of the address ("2847 N Henderson Ave, Dallas · 21+" → "2847 N Henderson Ave")
export function cardWhere(address?: string | null) {
  if (!address) return null;
  const first = address.split(" · ")[0].split(",")[0].replace(/\b21\+/g, "").trim();
  return first || null;
}

export async function buildShareCard(peda: ShareablePeda): Promise<ShareCardData> {
  const live = !isUpcoming(peda.starts_at);
  const rows: ShareCardData["rows"] = [
    { label: "When", value: live || !peda.starts_at ? "Happening now" : cardWhen(peda.starts_at) },
  ];
  const where = cardWhere(peda.address);
  if (where) rows.push({ label: "Where", value: where });
  if (peda.address?.includes("21+")) rows.push({ label: "Age", value: "21+" });

  const count = await memberCount(peda.id);

  // Even / odd from the event id, so not every card looks the same
  const last = parseInt(peda.id.replace(/-/g, "").slice(-1), 16);
  return {
    look: Number.isNaN(last) || last % 2 === 0 ? "ink" : "ivory",
    live,
    name: peda.name,
    rows,
    count,
    venueNote: peda.created_by === OFFICIAL_ACCOUNT_ID,
    danzoNight: !!peda.danzo_night,
  };
}

// "N members going": paying members only, null below 5 (event_member_count)
export async function memberCount(pedaId: string): Promise<number | null> {
  try {
    const { data } = await supabase.rpc("event_member_count", { p_peda: pedaId });
    return typeof data === "number" && data >= 5 ? data : null;
  } catch {
    return null;
  }
}

// Same rule for many events at once (map pins): only events with 5+ come back
export async function memberCounts(pedaIds: string[]): Promise<Record<string, number>> {
  try {
    const { data } = await supabase.rpc("event_member_counts", { p_pedas: pedaIds.slice(0, 200) });
    return Object.fromEntries(((data as { peda_id: string; n: number }[]) ?? []).map((r) => [r.peda_id, r.n]));
  } catch {
    return {};
  }
}
