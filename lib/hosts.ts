import { Ionicons } from "@expo/vector-icons";
import { supabase } from "./supabase";
import { defineStrings, lang } from "./i18n";

// Hosts (B2B): bars, run clubs, cafés, venues, gyms, promoters.
// See supabase-hosts.sql. Approval, Host Pro and paid featuring are done by
// Danzo outside the app; the app never sells them.

// The official account that lists public events it does not organize
export const OFFICIAL_ACCOUNT_ID = "d4a2f0e0-0000-4000-8000-000000000001";

export type HostCategory = "bar" | "run_club" | "cafe" | "venue" | "gym" | "promoter" | "other";
export const HOST_CATEGORIES: HostCategory[] = ["bar", "run_club", "cafe", "venue", "gym", "promoter", "other"];

const ICONS: Record<HostCategory, keyof typeof Ionicons.glyphMap> = {
  bar: "wine",
  run_club: "footsteps",
  cafe: "cafe",
  venue: "musical-notes",
  gym: "barbell",
  promoter: "megaphone",
  other: "storefront",
};

const t = defineStrings({
  en: {
    bar: "Bar / Rooftop",
    run_club: "Run club",
    cafe: "Café",
    venue: "Venue / Club",
    gym: "Gym / Studio",
    promoter: "Promoter",
    other: "Other",
  },
  es: {
    bar: "Bar / Rooftop",
    run_club: "Run club",
    cafe: "Café",
    venue: "Venue / Antro",
    gym: "Gym / Estudio",
    promoter: "Promotor",
    other: "Otro",
  },
});

export function categoryOf(v: unknown): HostCategory {
  return HOST_CATEGORIES.includes(v as HostCategory) ? (v as HostCategory) : "other";
}
export const categoryLabel = (v: unknown) => t(categoryOf(v));
export const categoryIcon = (v: unknown) => ICONS[categoryOf(v)];

// Where hosts reach Danzo for Host Pro / featured nights (sold outside the app)
export const HOST_CONTACT_URL = "https://ig.me/m/danzotoday";

export type MyHost = {
  name: string;
  category: HostCategory;
  address: string | null;
  instagram: string | null;
  status: "pending" | "approved" | "rejected";
  plan: "free" | "pro";
  pro_until: string | null;
  features_left: number;
};

export type HostEvent = {
  id: string;
  name: string;
  kind: string;
  emoji: string;
  starts_at: string;
  expires_at: string;
  featured: boolean;
  series_id: string | null;
  joined: number;
  photos: number;
  sparks: number;
  new_followers: number;
};

export type PublicHost = { name: string; category: HostCategory };

export async function fetchMyHost(): Promise<MyHost | null> {
  const { data, error } = await supabase.rpc("my_host");
  if (error || !data) return null;
  const row = Array.isArray(data) ? data[0] : data;
  return (row as MyHost) ?? null;
}

export async function applyHost(input: { name: string; category: HostCategory; address: string; instagram: string }) {
  const { data, error } = await supabase.rpc("apply_host", {
    p_name: input.name,
    p_category: input.category,
    p_address: input.address,
    p_instagram: input.instagram,
  });
  if (error) return "error";
  return data as "pending" | "approved" | "invalid";
}

export async function fetchHostEvents(): Promise<HostEvent[]> {
  const { data, error } = await supabase.rpc("host_events");
  if (error || !Array.isArray(data)) return [];
  return data as HostEvent[];
}

export async function featureMyEvent(pedaId: string) {
  const { data, error } = await supabase.rpc("feature_my_event", { p_peda: pedaId });
  if (error) return "error";
  return data as "featured" | "not_pro" | "quota" | "invalid";
}

export async function createSeries(input: {
  name: string;
  kind: string;
  emoji: string;
  lat: number;
  lng: number;
  address: string | null;
  weekday: number;
  startTime: string; // "19:00"
  durationHours: number;
}) {
  const { data, error } = await supabase.rpc("create_series", {
    p_name: input.name,
    p_kind: input.kind,
    p_emoji: input.emoji,
    lat: input.lat,
    lng: input.lng,
    p_address: input.address,
    p_weekday: input.weekday,
    p_start_time: input.startTime,
    p_duration: input.durationHours,
  });
  if (error) return null;
  return data as string;
}

export async function stopSeries(seriesId: string) {
  await supabase.from("peda_series").update({ active: false }).eq("id", seriesId);
}

// Approved host info for one person (null = not a host). Readable by anyone signed in.
export async function hostFor(userId: string): Promise<PublicHost | null> {
  const { data, error } = await supabase
    .from("hosts")
    .select("name, category, status")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data || (data as any).status !== "approved") return null;
  return { name: (data as any).name, category: categoryOf((data as any).category) };
}

export type UpcomingEvent = {
  id: string;
  name: string;
  kind: string;
  emoji: string;
  starts_at: string;
  expires_at: string;
  attendee_count: number;
  address: string | null;
};

export async function hostUpcoming(hostId: string): Promise<UpcomingEvent[]> {
  const { data, error } = await supabase.rpc("host_upcoming", { p_host: hostId });
  if (error || !Array.isArray(data)) return [];
  return data as UpcomingEvent[];
}

// "Tonight 9:00 PM" / "Tue 7:00 PM" / "Nov 20, 7:00 PM"
export function formatStart(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const loc = lang === "es" ? "es-MX" : "en-US";
  const time = d.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" });
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `${lang === "es" ? "Hoy" : "Today"} ${time}`;
  const days = (d.getTime() - now.getTime()) / 86_400_000;
  if (days < 6) return `${d.toLocaleDateString(loc, { weekday: "short" })} ${time}`;
  return `${d.toLocaleDateString(loc, { month: "short", day: "numeric" })}, ${time}`;
}

export const isUpcoming = (startsAt?: string | null) => !!startsAt && new Date(startsAt).getTime() > Date.now() + 60_000;
