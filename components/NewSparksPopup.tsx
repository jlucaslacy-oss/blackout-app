import { useEffect } from "react";
import { Modal, View, Text, StyleSheet, TouchableOpacity, Pressable } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import SparkIcon from "./SparkIcon";
import { colors, spacing, fonts } from "./theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: {
    title: "You have new sparks",
    one: "Someone sent you a spark tonight.",
    many: "{n} people sent you a spark tonight.",
    see: "See sparks",
    later: "Later",
  },
  es: {
    title: "Tienes nuevos sparks",
    one: "Alguien te mandó un spark hoy.",
    many: "{n} personas te mandaron un spark hoy.",
    see: "Ver sparks",
    later: "Luego",
  },
});

// Small, general heads-up (never says who): the Sparks tab does.
export default function NewSparksPopup({
  count,
  onSee,
  onClose,
}: {
  count: number;
  onSee: () => void;
  onClose: () => void;
}) {
  const visible = count > 0;
  const bolt = useSharedValue(0);
  const content = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    bolt.value = 0;
    content.value = 0;
    bolt.value = withSpring(1, { damping: 9, stiffness: 160 });
    content.value = withDelay(120, withTiming(1, { duration: 300 }));
  }, [visible, bolt, content]);

  const boltStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bolt.value }],
    opacity: bolt.value,
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: content.value,
    transform: [{ translateY: (1 - content.value) * 10 }],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <Animated.View style={[styles.boltGlow, boltStyle]}>
            <SparkIcon size={56} />
          </Animated.View>
          <Animated.View style={[styles.textBlock, contentStyle]}>
            <Text style={styles.title}>{t("title")}</Text>
            <Text style={styles.subtitle}>
              {count === 1 ? t("one") : t("many", { n: String(count) })}
            </Text>
            <TouchableOpacity style={styles.primary} onPress={onSee} activeOpacity={0.85}>
              <Text style={styles.primaryText}>{t("see")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} hitSlop={12} style={styles.secondary}>
              <Text style={styles.secondaryText}>{t("later")}</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxxl,
  },
  card: {
    width: "100%",
    maxWidth: 300,
    alignItems: "center",
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: 28,
    backgroundColor: "#111",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
  },
  boltGlow: {
    borderRadius: 999,
    shadowColor: "#fff",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    marginBottom: spacing.lg,
  },
  textBlock: { alignItems: "center", width: "100%" },
  title: { color: colors.text, fontSize: 22, fontWeight: "900", letterSpacing: -0.3, textAlign: "center" },
  subtitle: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    textAlign: "center",
    lineHeight: 20,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  primary: {
    width: "100%",
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.background, fontSize: fonts.body, fontWeight: "800" },
  secondary: { marginTop: spacing.md, padding: spacing.sm },
  secondaryText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
});
