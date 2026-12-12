import { Ionicons } from "@expo/vector-icons";
import { defineStrings } from "./i18n";

// The six kinds of events (1.0.7). Stored in pedas.kind; old events are "party".
export type EventKind = "party" | "bar" | "run" | "sports" | "coffee" | "concert";

export const EVENT_KINDS: EventKind[] = ["party", "bar", "run", "sports", "coffee", "concert"];

const ICONS: Record<EventKind, keyof typeof Ionicons.glyphMap> = {
  party: "musical-notes",
  bar: "moon",
  run: "footsteps",
  sports: "tennisball",
  coffee: "cafe",
  concert: "mic",
};

const t = defineStrings({
  en: {
    party: "Party",
    bar: "Bar / Rooftop",
    run: "Run club",
    sports: "Sports",
    coffee: "Coffee / Day party",
    concert: "Concert / Show",
  },
  es: {
    party: "Fiesta",
    bar: "Bar / Rooftop",
    run: "Run club",
    sports: "Deportes",
    coffee: "Café / Day party",
    concert: "Concierto / Show",
  },
  de: {
    party: "Party",
    bar: "Bar / Rooftop",
    run: "Run Club",
    sports: "Sport",
    coffee: "Kaffee / Day Party",
    concert: "Konzert / Show",
  },
  fr: {
    party: "Soirée",
    bar: "Bar / Rooftop",
    run: "Run club",
    sports: "Sport",
    coffee: "Café / Day party",
    concert: "Concert / Spectacle",
  },
  it: {
    party: "Festa",
    bar: "Bar / Rooftop",
    run: "Run club",
    sports: "Sport",
    coffee: "Caffè / Day party",
    concert: "Concerto / Show",
  },
  pt: {
    party: "Festa",
    bar: "Bar / Rooftop",
    run: "Run club",
    sports: "Desporto",
    coffee: "Café / Day party",
    concert: "Concerto / Espetáculo",
  },
});

export function kindOf(value: unknown): EventKind {
  return EVENT_KINDS.includes(value as EventKind) ? (value as EventKind) : "party";
}

export function kindIcon(kind: unknown) {
  return ICONS[kindOf(kind)];
}

export function kindLabel(kind: unknown) {
  return t(kindOf(kind));
}
