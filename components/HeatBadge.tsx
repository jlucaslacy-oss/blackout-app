import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, radii, spacing } from "./theme";
import { kindIcon } from "../lib/eventTypes";

interface Props {
  attendeeCount: number;
  kind?: string;
  // The event's emoji. Without one (or with the bolt, which is reserved for
  // sparks) the pin falls back to the event type's icon.
  emoji?: string | null;
  // Featured by a host (supabase-hosts.sql): white with a star
  featured?: boolean;
  // Scheduled and not started yet: shows the start time instead of the count
  startsLabel?: string | null;
}

// Map marker: the event's emoji and how many people are there.
// Brighter and bigger as more people join (black and white, no color).
export default function HeatBadge({ attendeeCount, kind, emoji, featured, startsLabel }: Props) {
  const hot = attendeeCount >= 10 || !!featured;
  const pinEmoji = emoji?.trim() && !emoji.includes("\u26A1") ? emoji.trim() : null;
  return (
    <View style={[styles.badge, hot && styles.hot, featured && styles.featured, !!startsLabel && styles.upcoming]}>
      {featured && <Ionicons name="star" size={12} color={colors.background} />}
      {pinEmoji ? (
        <Text style={hot ? styles.emojiHot : styles.emoji}>{pinEmoji}</Text>
      ) : (
        <Ionicons name={kindIcon(kind)} size={hot ? 15 : 13} color={hot ? colors.background : colors.text} />
      )}
      <Text style={[styles.count, hot && styles.countHot]}>{startsLabel ?? attendeeCount}</Text>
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
    borderRadius: radii.full,
  },
  hot: { backgroundColor: colors.text, borderColor: colors.text },
  featured: { paddingHorizontal: spacing.md, paddingVertical: 6, borderWidth: 2, borderColor: colors.background },
  upcoming: { borderStyle: "dashed" },
  count: { color: colors.text, fontSize: fonts.caption, fontWeight: "800" },
  countHot: { color: colors.background },
  emoji: { fontSize: 15 },
  emojiHot: { fontSize: 17 },
});
