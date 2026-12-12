import { View, StyleSheet } from "react-native";
import { Text } from "./ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, radii, spacing, type } from "./theme";
import { kindIcon } from "../lib/eventTypes";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: { now: "Now" },
  es: { now: "Ahora" },
  de: { now: "Jetzt" },
  fr: { now: "Live" },
  it: { now: "Ora" },
  pt: { now: "Agora" },
});

// Only real paying members count (event_member_counts), and only from 5 up:
// under that the pin says "Now"
const MIN_SHOWN = 5;

interface Props {
  attendeeCount: number;
  kind?: string;
  // The event's emoji. Without one (or with the bolt, which is reserved for
  // sparks) the pin falls back to the event type's icon.
  emoji?: string | null;
  // Scheduled and not started yet: shows the start time instead of the count
  startsLabel?: string | null;
  // Hosted by Danzo (pedas.danzo_night): ivory with a black border and the "D."
  danzoNight?: boolean;
}

// Map marker: the event's emoji and how many people are there.
// Brighter and bigger as more people join (black and white, no color).
export default function HeatBadge({ attendeeCount, kind, emoji, startsLabel, danzoNight }: Props) {
  if (danzoNight) {
    return (
      <View style={styles.nightRing}>
        <View style={styles.night}>
          <Text style={styles.nightD}>D.</Text>
          <Text style={styles.nightText}>
            {startsLabel ?? (attendeeCount < MIN_SHOWN ? t("now") : attendeeCount)}
          </Text>
        </View>
      </View>
    );
  }
  const hot = attendeeCount >= 10;
  const pinEmoji = emoji?.trim() && !emoji.includes("\u26A1") ? emoji.trim() : null;
  return (
    <View style={[styles.badge, hot && styles.hot, !!startsLabel && styles.upcoming]}>
      {pinEmoji ? (
        <Text style={hot ? styles.emojiHot : styles.emoji}>{pinEmoji}</Text>
      ) : (
        <Ionicons name={kindIcon(kind)} size={hot ? 15 : 13} color={hot ? colors.background : colors.text} />
      )}
      <Text style={[styles.count, hot && styles.countHot]}>
        {startsLabel ?? (attendeeCount < MIN_SHOWN ? t("now") : attendeeCount)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: "rgba(0,0,0,0.78)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
  },
  hot: { backgroundColor: colors.text, borderColor: colors.text },
  upcoming: { borderStyle: "dashed" },
  count: { color: colors.text, fontSize: fonts.caption, fontWeight: "800" },
  countHot: { color: colors.background },
  nightRing: { padding: 2, borderRadius: radii.sm + 3, backgroundColor: colors.text },
  night: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.text,
    borderWidth: 2,
    borderColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  nightD: { color: colors.background, fontFamily: type.serifItalic, fontSize: 20, lineHeight: 22 },
  nightText: { color: colors.background, fontSize: fonts.caption, fontWeight: "800" },
  emoji: { fontSize: 15 },
  emojiHot: { fontSize: 17 },
});
