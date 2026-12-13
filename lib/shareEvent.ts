import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, Share } from "react-native";
import { lang } from "./i18n";
import { shareLink } from "./shareCard";

// 1.0.33 "Share events without nagging" (CEO request, James Dec 13 2026).
// The app asks once, at the right moment, then stays quiet:
// - the creator sees one "Your event is live" card, once per event;
// - someone who joins sees one "Who are you going with?" line, once per event,
//   and after ignoring it twice in a row it stays away for 30 days.
// Never: reminders, contacts, automatic messages, rewards, other people's names.

const PROMPT = (id: string) => `danzo.share_prompt.${id}`;
const WHO = (id: string) => `danzo.who_going.${id}`;
const WHO_IGNORED = "danzo.who_going_ignored";
const WHO_SNOOZE = "danzo.who_going_snooze";
const PENDING = "danzo.pending_event";
const DAY = 24 * 3600_000;

async function once(key: string): Promise<boolean> {
  try {
    if (await AsyncStorage.getItem(key)) return false;
    await AsyncStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

// The creator's card: true only the first time for this event
export function sharePromptDue(pedaId: string) {
  return once(PROMPT(pedaId));
}

// "Who are you going with?": once per event, unless snoozed
export async function whoGoingDue(pedaId: string): Promise<boolean> {
  try {
    const until = Number((await AsyncStorage.getItem(WHO_SNOOZE)) ?? 0);
    if (Date.now() < until) return false;
    return await once(WHO(pedaId));
  } catch {
    return false;
  }
}
export async function whoGoingIgnored() {
  try {
    const n = Number((await AsyncStorage.getItem(WHO_IGNORED)) ?? 0) + 1;
    if (n >= 2) {
      await AsyncStorage.setItem(WHO_SNOOZE, String(Date.now() + 30 * DAY));
      await AsyncStorage.setItem(WHO_IGNORED, "0");
    } else {
      await AsyncStorage.setItem(WHO_IGNORED, String(n));
    }
  } catch {}
}
export async function whoGoingTapped() {
  await AsyncStorage.setItem(WHO_IGNORED, "0").catch(() => {});
}

// From the event page (blackout://e?id=...): keep the event until the map is
// on screen (signed in and set up), then open it. fresh = no account yet.
export async function savePendingEvent(id: string, fresh: boolean) {
  await AsyncStorage.setItem(PENDING, JSON.stringify({ id, fresh, at: Date.now() })).catch(() => {});
}
export async function takePendingEvent(): Promise<{ id: string; fresh: boolean } | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING);
    if (!raw) return null;
    await AsyncStorage.removeItem(PENDING);
    const p = JSON.parse(raw);
    if (!p?.id || Date.now() - (p.at ?? 0) > 7 * DAY) return null;
    return { id: String(p.id), fresh: !!p.fresh };
  } catch {
    return null;
  }
}

type Plan = { id: string; name: string; starts_at?: string | null };

const LOCALE: Record<string, string> = { en: "en-US", es: "es-MX", de: "de-DE", fr: "fr-FR", it: "it-IT", pt: "pt-PT" };

// "Voy a {evento} hoy a las 9:00 p.m. ¿Vienes? {link}" in the phone's language.
// The person can change it before sending; the app never sends anything.
export function planMessage(p: Plan): string {
  const link = shareLink(p.id);
  const loc = LOCALE[lang] ?? "en-US";
  const start = p.starts_at ? new Date(p.starts_at) : null;
  const now = new Date();
  const started = !start || start.getTime() <= now.getTime();
  const time = start ? start.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }) : "";
  const sameDay = !!start && start.toDateString() === now.toDateString();
  const soon = !!start && start.getTime() - now.getTime() < 6 * DAY;
  const weekday = start ? start.toLocaleDateString(loc, { weekday: "long" }) : "";
  const date = start ? start.toLocaleDateString(loc, { month: "long", day: "numeric" }) : "";
  const evening = !!start && start.getHours() >= 17;
  const n = p.name.trim();

  switch (lang) {
    case "es": {
      const when = started ? "ahora, ya empezó" : sameDay ? `hoy a las ${time}` : soon ? `el ${weekday} a las ${time}` : `el ${date} a las ${time}`;
      return `Voy a ${n} ${when}. ¿Vienes? ${link}`;
    }
    case "de": {
      const when = started ? "jetzt, es läuft schon" : sameDay ? `heute um ${time}` : soon ? `am ${weekday} um ${time}` : `am ${date} um ${time}`;
      return `Ich gehe ${when} zu ${n}. Kommst du mit? ${link}`;
    }
    case "fr": {
      const when = started ? "maintenant, ça a commencé" : sameDay ? `aujourd'hui à ${time}` : soon ? `${weekday} à ${time}` : `le ${date} à ${time}`;
      return `Je vais à ${n} ${when}. Tu viens ? ${link}`;
    }
    case "it": {
      const when = started ? "adesso, è già iniziato" : sameDay ? `oggi alle ${time}` : soon ? `${weekday} alle ${time}` : `il ${date} alle ${time}`;
      return `Vado a ${n} ${when}. Vieni? ${link}`;
    }
    case "pt": {
      const when = started ? "agora, já começou" : sameDay ? `hoje às ${time}` : soon ? `${weekday} às ${time}` : `a ${date} às ${time}`;
      return `Vou a ${n} ${when}. Vens? ${link}`;
    }
    default: {
      const when = started ? "right now, it's on" : sameDay ? `${evening ? "tonight" : "today"} at ${time}` : soon ? `on ${weekday} at ${time}` : `on ${date} at ${time}`;
      return `I'm going to ${n} ${when}. Coming? ${link}`;
    }
  }
}

// WhatsApp with the text ready; no WhatsApp = the system share sheet
export async function sendPlan(p: Plan): Promise<boolean> {
  const text = planMessage(p);
  try {
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(text)}`);
    return true;
  } catch {
    try {
      const res = await Share.share({ message: text });
      return res.action === Share.sharedAction;
    } catch {
      return false;
    }
  }
}
