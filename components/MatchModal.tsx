import { useEffect } from "react";
import { Modal, View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Avatar from "./Avatar";
import { colors, spacing, fonts } from "./theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: {
    title: "It's a spark",
    subtitleAt: "You and {name} sparked each other at {party}.",
    subtitle: "You and {name} sparked each other.",
    message: "Send a message",
    later: "Maybe later",
  },
  es: {
    title: "Hubo chispa",
    subtitleAt: "Tú y {name} hicieron match en {party}.",
    subtitle: "Tú y {name} hicieron match.",
    message: "Mandar mensaje",
    later: "Ahorita no",
  },
});

type Person = { username: string; avatar_url: string | null };

export default function MatchModal({
  visible,
  me,
  other,
  party,
  onMessage,
  onClose,
}: {
  visible: boolean;
  me: Person | null;
  other: Person | null;
  party?: string | null;
  onMessage: () => void;
  onClose: () => void;
}) {
  const bolt = useSharedValue(0);
  const content = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    bolt.value = 0;
    content.value = 0;
    bolt.value = withSpring(1, { damping: 9, stiffness: 160 });
    content.value = withDelay(150, withTiming(1, { duration: 350 }));
  }, [visible, bolt, content]);

  const boltStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bolt.value }],
    opacity: bolt.value,
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: content.value,
    transform: [{ translateY: (1 - content.value) * 16 }],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.pair}>
          <View style={[styles.avatarRing, styles.left]}>
            <Avatar username={me?.username ?? "?"} avatarUrl={me?.avatar_url} size="lg" />
          </View>
          <View style={[styles.avatarRing, styles.right]}>
            <Avatar username={other?.username ?? "?"} avatarUrl={other?.avatar_url} size="lg" />
          </View>
          <Animated.View style={[styles.bolt, boltStyle]}>
            <Ionicons name="flash" size={26} color={colors.background} />
          </Animated.View>
        </View>

        <Animated.View style={[styles.textBlock, contentStyle]}>
          <Text style={styles.title}>{t("title")}</Text>
          <Text style={styles.subtitle}>
            {party
              ? t("subtitleAt", { name: other?.username ?? "", party })
              : t("subtitle", { name: other?.username ?? "" })}
          </Text>

          <TouchableOpacity style={styles.primary} onPress={onMessage} activeOpacity={0.85}>
            <Text style={styles.primaryText}>{t("message")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} hitSlop={12} style={styles.secondary}>
            <Text style={styles.secondaryText}>{t("later")}</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.94)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxxl,
  },
  pair: { width: 200, height: 96, marginBottom: spacing.xxxl },
  avatarRing: {
    position: "absolute",
    top: 0,
    padding: 4,
    borderRadius: 999,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  left: { left: 12 },
  right: { right: 12 },
  bolt: {
    position: "absolute",
    left: 100 - 24,
    top: 48 - 24,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#fff",
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  textBlock: { alignItems: "center", width: "100%", maxWidth: 360 },
  title: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: fonts.body,
    textAlign: "center",
    lineHeight: 22,
    marginTop: spacing.sm,
    marginBottom: spacing.xxxl,
  },
  primary: {
    width: "100%",
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.background, fontSize: fonts.body, fontWeight: "800" },
  secondary: { marginTop: spacing.lg, padding: spacing.sm },
  secondaryText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
});
