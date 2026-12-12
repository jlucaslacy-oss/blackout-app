import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { lang } from "./i18n";

// Weekend reminders, scheduled on the device (local notifications): they fire
// at the user's local time and need no server. Users turn them on or off from
// Settings.

const PREF_KEY = "weekendReminders:pref"; // "on" | "off" (unset = not decided yet)
// Set when the person said yes. Older installs could be "on" without being asked.
const CONSENT_KEY = "weekendReminders:consent";
const ID_PREFIX = "weekend-";

type Slot = {
  weekday: number; // 1 = Sunday … 7 = Saturday (expo-notifications)
  hour: number;
  screen: "map";
  en: string[];
  es: string[];
  de?: string[];
  fr?: string[];
  it?: string[];
  pt?: string[];
};

const SLOTS: Slot[] = [
  {
    weekday: 5, hour: 20, screen: "map",
    en: ["Weekend starts tonight. See what's happening", "Thursday's the new Friday. Who's out tonight?"],
    es: ["El fin empieza hoy. Mira qué está pasando", "El jueves es el nuevo viernes. ¿Quién sale hoy?"],
    de: ["Das Wochenende fängt heute an. Schau, was los ist", "Donnerstag ist der neue Freitag. Wer ist heute unterwegs?"],
    fr: ["Le week-end commence ce soir. Regarde ce qui se passe", "Le jeudi, c'est le nouveau vendredi. Qui sort ce soir ?"],
    it: ["Il weekend inizia stasera. Guarda cosa succede", "Il giovedì è il nuovo venerdì. Chi esce stasera?"],
    pt: ["O fim de semana começa hoje. Vê o que se passa", "Quinta é a nova sexta. Quem sai hoje?"],
  },
  {
    weekday: 6, hour: 21, screen: "map",
    en: ["Going out tonight? Check who's out near you", "It's Friday. Find the party"],
    es: ["¿Sales hoy? Mira quién anda cerca", "Es viernes. Mira qué hay cerca"],
    de: ["Heute unterwegs? Schau, wer in deiner Nähe ist", "Es ist Freitag. Schau, was in der Nähe los ist"],
    fr: ["Tu sors ce soir ? Regarde qui est dans le coin", "C'est vendredi. Regarde ce qui se passe près de toi"],
    it: ["Esci stasera? Guarda chi c'è vicino a te", "È venerdì. Guarda cosa c'è vicino"],
    pt: ["Vais sair hoje? Vê quem anda por perto", "É sexta. Vê o que há perto de ti"],
  },
  {
    weekday: 7, hour: 21, screen: "map",
    en: ["Saturday night. Find the party", "Big night? See what's happening near you"],
    es: ["Sábado en la noche. Mira quién salió", "¿Noche grande? Mira qué pasa cerca de ti"],
    de: ["Samstagabend. Schau, wer unterwegs ist", "Große Nacht? Schau, was in deiner Nähe passiert"],
    fr: ["Samedi soir. Regarde qui est sorti", "Grosse soirée ? Regarde ce qui se passe près de toi"],
    it: ["Sabato sera. Guarda chi è uscito", "Serata importante? Guarda cosa succede vicino a te"],
    pt: ["Sábado à noite. Vê quem saiu", "Noite grande? Vê o que se passa perto de ti"],
  },
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export async function getWeekendPref(): Promise<"on" | "off" | null> {
  try {
    const v = await AsyncStorage.getItem(PREF_KEY);
    return v === "on" || v === "off" ? v : null;
  } catch {
    return null;
  }
}

async function cancelAll() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(ID_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
}

async function scheduleAll() {
  await cancelAll();
  for (const slot of SLOTS) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${ID_PREFIX}${slot.weekday}`,
      content: {
        title: "Danzo",
        body: pick(slot[lang] ?? slot.en),
        // kind: lets the app count opens from reminders (funnel reminder_open)
        data: { screen: slot.screen, kind: "weekend" },
        sound: "default",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: slot.weekday,
        hour: slot.hour,
        minute: 0,
      },
    });
  }
}

export async function setWeekendReminders(on: boolean): Promise<boolean> {
  try {
    if (on) {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") {
        const req = await Notifications.requestPermissionsAsync();
        if (req.status !== "granted") return false;
      }
      await AsyncStorage.multiSet([[PREF_KEY, "on"], [CONSENT_KEY, "1"]]);
      await scheduleAll();
    } else {
      await AsyncStorage.setItem(PREF_KEY, "off");
      await cancelAll();
    }
    return true;
  } catch {
    return false;
  }
}

// Accounts created before this date were switched on without being asked, so
// their "on" doesn't count as a yes. Newer accounts only got "on" by accepting.
const ASKED_SINCE = "2026-10-06T00:00:00Z";

// Call on app start. Re-picks the message variants so they don't repeat and
// re-creates the schedule if iOS dropped it (e.g. after a restore).
// Returns "ask" when the caller should show the opt-in question.
export async function initWeekendReminders(
  accountCreatedAt: string | null | undefined
): Promise<"ask" | "done"> {
  try {
    // The Sunday reminder is gone, but older installs may still have it scheduled
    await Notifications.cancelScheduledNotificationAsync(`${ID_PREFIX}1`).catch(() => {});
    let pref = await getWeekendPref();
    if (pref === "on" && !(await AsyncStorage.getItem(CONSENT_KEY))) {
      if (!accountCreatedAt || accountCreatedAt < ASKED_SINCE) {
        // Nothing is sent until they answer
        await cancelAll();
        await AsyncStorage.removeItem(PREF_KEY);
        pref = null;
      } else {
        await AsyncStorage.setItem(CONSENT_KEY, "1");
      }
    }
    if (pref === null) return "ask";
    if (pref !== "on") return "done";
    const { status } = await Notifications.getPermissionsAsync();
    if (status === "granted") await scheduleAll();
  } catch {}
  return "done";
}
