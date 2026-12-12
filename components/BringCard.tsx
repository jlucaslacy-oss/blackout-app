import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./ui/Text";
import { colors, fonts, radii, spacing, type } from "./theme";
import { a11y } from "../lib/a11y";

// A small card to bring someone along. Always easy to close.
export default function BringCard({ title, body, cta, onInvite, onClose }: { title: string; body: string; cta: string; onInvite: () => void; onClose: () => void }) {
  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
        <TouchableOpacity onPress={onInvite} style={styles.cta} activeOpacity={0.85} accessibilityRole="button">
          <Text style={styles.ctaText}>{cta}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={a11y("close")}>
        <Ionicons name="close" size={20} color={colors.textMuted} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", gap: spacing.md, backgroundColor: colors.surface, borderRadius: radii.sm, padding: spacing.lg },
  title: { color: colors.text, fontFamily: type.serif, fontSize: 23, lineHeight: 26 },
  body: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20, marginTop: 4 },
  cta: { alignSelf: "flex-start", minHeight: 40, paddingHorizontal: spacing.lg, borderRadius: radii.sm, backgroundColor: colors.accent, justifyContent: "center", marginTop: spacing.md },
  ctaText: { color: colors.background, fontFamily: type.sansSemi, fontSize: fonts.small },
});
