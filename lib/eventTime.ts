import { lang, locale } from "./i18n";

// The official account that lists public events it does not organize
export const OFFICIAL_ACCOUNT_ID = "d4a2f0e0-0000-4000-8000-000000000001";

// "Tonight 9:00 PM" / "Tue 7:00 PM" / "Nov 20, 7:00 PM"
export function formatStart(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const loc = locale;
  const time = d.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" });
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `${{ en: "Today", es: "Hoy", de: "Heute", fr: "Aujourd'hui", it: "Oggi", pt: "Hoje" }[lang]} ${time}`;
  const days = (d.getTime() - now.getTime()) / 86_400_000;
  if (days < 6) return `${d.toLocaleDateString(loc, { weekday: "short" })} ${time}`;
  return `${d.toLocaleDateString(loc, { month: "short", day: "numeric" })}, ${time}`;
}

export const isUpcoming = (startsAt?: string | null) => !!startsAt && new Date(startsAt).getTime() > Date.now() + 60_000;
