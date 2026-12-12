import { useEffect } from "react";
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Text } from "./ui/Text";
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
import { colors, spacing, fonts, type } from "./theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: {
    title: "It's a match.",
    subtitleAt: "You and {name} sparked each other at {party}.",
    subtitle: "You and {name} sparked each other.",
    message: "Send a message",
    later: "Maybe later",
  },
  es: {
    title: "Hicieron match.",
    subtitleAt: "Tú y {name} hicieron match en {party}.",
    subtitle: "Tú y {name} hicieron match.",
    message: "Mandar mensaje",
    later: "Ahorita no",
  },
  de: {
    title: "Es ist ein Match.",
    subtitleAt: "Du und {name} habt euch bei {party} gegenseitig einen Spark geschickt.",
    subtitle: "Du und {name} habt euch gegenseitig einen Spark geschickt.",
    message: "Nachricht senden",
    later: "Vielleicht später",
  },
  fr: {
    title: "C'est un match.",
    subtitleAt: "Toi et {name}, vous vous êtes envoyé un spark à {party}.",
    subtitle: "Toi et {name}, vous vous êtes envoyé un spark.",
    message: "Envoyer un message",
    later: "Plus tard",
  },
  it: {
    title: "È un match.",
    subtitleAt: "Tu e {name} vi siete mandati uno spark a {party}.",
    subtitle: "Tu e {name} vi siete mandati uno spark.",
    message: "Manda un messaggio",
    later: "Magari dopo",
  },
  pt: {
    title: "Deu match.",
    subtitleAt: "Tu e {name} trocaram sparks em {party}.",
    subtitle: "Tu e {name} trocaram sparks.",
    message: "Mandar mensagem",
    later: "Agora não",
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
            <Ionicons name="flash" size={26} color={colors.paper} />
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
    backgroundColor: colors.paper,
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
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.rule,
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
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  textBlock: { alignItems: "center", width: "100%", maxWidth: 360 },
  title: {
    color: colors.ink,
    fontSize: 44, fontFamily: type.serif,
    lineHeight: 48,
    textAlign: "center",
  },
  subtitle: {
    color: colors.inkSecondary,
    fontSize: fonts.body,
    textAlign: "center",
    lineHeight: 22,
    marginTop: spacing.sm,
    marginBottom: spacing.xxxl,
  },
  primary: {
    width: "100%",
    height: 54,
    borderRadius: 4,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.paper, fontSize: fonts.body, fontWeight: "600" },
  secondary: { marginTop: spacing.lg, padding: spacing.sm },
  secondaryText: { color: colors.ink, fontSize: fonts.small, fontWeight: "500", textDecorationLine: "underline" },
});
