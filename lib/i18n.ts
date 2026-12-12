import { getLocales } from "expo-localization";

export type Lang = "en" | "es" | "de" | "fr" | "it" | "pt";

const primary = getLocales()[0];

// English is the default (US launch). Spanish when the device is set to
// Spanish, so existing users in Mexico keep a Spanish app. 1.0.30 (James,
// Dec 8): German, French, Italian and Portuguese for a Europe test; any key a
// screen hasn't translated falls back to English.
const SUPPORTED: Lang[] = ["en", "es", "de", "fr", "it", "pt"];
const code = (primary?.languageCode ?? "en") as Lang;
export const lang: Lang = SUPPORTED.includes(code) ? code : "en";

// Locale for dates and times
export const locale: string = {
  en: "en-US",
  es: "es-MX",
  de: "de-DE",
  fr: "fr-FR",
  it: "it-IT",
  pt: primary?.regionCode === "BR" ? "pt-BR" : "pt-PT",
}[lang];

// Distances follow the device's measurement system, not the language:
// a Spanish-speaking phone in Dallas still reads miles.
export const usesMiles =
  primary?.measurementSystem === "us" ||
  (primary?.measurementSystem == null && primary?.regionCode === "US");

type Value = string | ((p: Record<string, any>) => string);

function fill(template: string, params?: Record<string, any>) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`
  );
}

// Colocated per-screen strings: English is the source of truth for the keys,
// Spanish must provide every one of them, and the European languages fall
// back to English for anything missing.
export function defineStrings<T extends Record<string, Value>>(dict: {
  en: T;
  es: { [K in keyof T]: Value };
  de?: { [K in keyof T]?: Value };
  fr?: { [K in keyof T]?: Value };
  it?: { [K in keyof T]?: Value };
  pt?: { [K in keyof T]?: Value };
}) {
  const table = (dict[lang] ?? dict.en) as Record<keyof T, Value>;
  return function t(key: keyof T, params?: Record<string, any>): string {
    const v = table[key] ?? dict.en[key];
    return typeof v === "function" ? v(params ?? {}) : fill(v, params);
  };
}

export function formatDistance(km: number): string {
  if (usesMiles) {
    const mi = km * 0.621371;
    if (mi < 0.1) return `${Math.round(mi * 5280)} ft`;
    return `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`;
  }
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

// Short relative time: "now", "5m", "3h", "2d" (same shape in both languages)
export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return { en: "now", es: "ahora", de: "jetzt", fr: "maintenant", it: "ora", pt: "agora" }[lang];
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

// Launch market default when location is unavailable
export const DEFAULT_COORDS =
  lang === "es" && primary?.regionCode === "MX"
    ? { latitude: 23.2494, longitude: -106.4111 } // Mazatlán
    : { latitude: 32.7767, longitude: -96.797 }; // Dallas

// Phone country for onboarding + contact matching
export const PHONE_COUNTRIES = [
  { code: "+1", flag: "🇺🇸" },
  { code: "+52", flag: "🇲🇽" },
] as const;
export const DEFAULT_PHONE_COUNTRY =
  primary?.regionCode === "MX" ? "+52" : "+1";
