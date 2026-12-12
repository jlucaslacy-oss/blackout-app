import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./ui/Text";
import { colors, fonts, radii, spacing, type } from "./theme";
import { defineStrings } from "../lib/i18n";
import { logFunnel } from "../lib/funnel";
import { useBothGetWeek } from "../lib/referral";
import AsyncStorage from "@react-native-async-storage/async-storage";

// After someone closes Apple's payment sheet (1.0.20): bring a friend instead,
// and one optional question. Once per cancellation, easy to close.
const t = defineStrings({
  en: {
    head: "No worries. Bring someone with you.",
    both: "No limit. Every new friend is another week, for both of you.",
    one: "No limit. Every new friend is another week on us.",
    invite: "Invite a friend",
    text: "Text my best friend",
    notNow: "Not now",
    ask: "What stopped you? (optional)",
    expensive: "Too expensive",
    first: "I want to see who's going first",
    later: "Maybe later",
    payment: "Payment problem",
    thanks: "Thanks.",
    paymentHelp: "If you already paid, restore it here.",
    restore: "Restore purchase",
    retry: "Try again",
  },
  es: {
    head: "Todo bien. Trae a alguien contigo.",
    both: "Sin límite. Cada amigo nuevo es otra semana, para los dos.",
    one: "Sin límite. Cada amigo nuevo es otra semana de nuestra parte.",
    invite: "Invitar a un amigo",
    text: "Escribirle a mi mejor amigo",
    notNow: "Ahora no",
    ask: "¿Qué te detuvo? (opcional)",
    expensive: "Muy caro",
    first: "Quiero ver quién va primero",
    later: "Tal vez después",
    payment: "Problema con el pago",
    thanks: "Gracias.",
    paymentHelp: "Si ya pagaste, restáuralo aquí.",
    restore: "Restaurar compra",
    retry: "Intentar de nuevo",
  },
  de: {
    head: "Kein Problem. Bring jemanden mit.",
    both: "Kein Limit. Jeder neue Freund ist eine weitere Woche, für euch beide.",
    one: "Kein Limit. Jeder neue Freund ist eine weitere Woche geschenkt.",
    invite: "Freund einladen",
    text: "Meinem besten Freund schreiben",
    notNow: "Nicht jetzt",
    ask: "Was hat dich abgehalten? (optional)",
    expensive: "Zu teuer",
    first: "Ich will erst sehen, wer hingeht",
    later: "Vielleicht später",
    payment: "Problem mit der Zahlung",
    thanks: "Danke.",
    paymentHelp: "Wenn du schon bezahlt hast, stell es hier wieder her.",
    restore: "Kauf wiederherstellen",
    retry: "Nochmal versuchen",
  },
  fr: {
    head: "Pas de souci. Viens avec quelqu'un.",
    both: "Sans limite. Chaque nouvel ami, c'est une semaine de plus, pour vous deux.",
    one: "Sans limite. Chaque nouvel ami, c'est une semaine offerte.",
    invite: "Inviter un ami",
    text: "Écrire à mon meilleur ami",
    notNow: "Pas maintenant",
    ask: "Qu'est-ce qui t'a retenu ? (facultatif)",
    expensive: "Trop cher",
    first: "Je veux d'abord voir qui y va",
    later: "Peut-être plus tard",
    payment: "Problème de paiement",
    thanks: "Merci.",
    paymentHelp: "Si tu as déjà payé, restaure-le ici.",
    restore: "Restaurer l'achat",
    retry: "Réessayer",
  },
  it: {
    head: "Nessun problema. Porta qualcuno con te.",
    both: "Senza limiti. Ogni nuovo amico è un'altra settimana, per tutti e due.",
    one: "Senza limiti. Ogni nuovo amico è un'altra settimana offerta da noi.",
    invite: "Invita un amico",
    text: "Scrivi al mio migliore amico",
    notNow: "Non ora",
    ask: "Cosa ti ha fermato? (facoltativo)",
    expensive: "Troppo caro",
    first: "Prima voglio vedere chi ci va",
    later: "Forse più tardi",
    payment: "Problema con il pagamento",
    thanks: "Grazie.",
    paymentHelp: "Se hai già pagato, ripristinalo qui.",
    restore: "Ripristina acquisto",
    retry: "Riprova",
  },
  pt: {
    head: "Não faz mal. Traz alguém contigo.",
    both: "Sem limite. Cada amigo novo é mais uma semana, para os dois.",
    one: "Sem limite. Cada amigo novo é mais uma semana oferecida por nós.",
    invite: "Convidar um amigo",
    text: "Mandar mensagem ao meu melhor amigo",
    notNow: "Agora não",
    ask: "O que te fez parar? (opcional)",
    expensive: "Demasiado caro",
    first: "Quero ver primeiro quem vai",
    later: "Talvez mais tarde",
    payment: "Problema com o pagamento",
    thanks: "Obrigado.",
    paymentHelp: "Se já pagaste, restaura aqui.",
    restore: "Restaurar compra",
    retry: "Tentar outra vez",
  },
});

const REASONS = ["expensive", "first", "later", "payment"] as const;
type Reason = (typeof REASONS)[number];
const KEYS: Record<Reason, string> = { expensive: "too_expensive", first: "see_who_first", later: "maybe_later", payment: "payment_problem" };
const ASKED = "danzo.cancel_reason";

export default function CancelSheet({
  visible,
  bestFriend,
  onInvite,
  onClose,
  onRestore,
  onRetry,
}: {
  visible: boolean;
  bestFriend: boolean;
  onInvite: () => void;
  onClose: () => void;
  onRestore: () => void;
  onRetry: () => void;
}) {
  const insets = useSafeAreaInsets();
  const both = useBothGetWeek();
  const [answered, setAnswered] = useState<Reason | "before" | null>(null);

  useEffect(() => {
    if (!visible) return;
    logFunnel("cancel_sheet_view");
    setAnswered(null);
    AsyncStorage.getItem(ASKED).then((v) => v && setAnswered("before"), () => {});
  }, [visible]);

  function answer(r: Reason) {
    setAnswered(r);
    logFunnel("cancel_reason", null, KEYS[r]);
    AsyncStorage.setItem(ASKED, "1").catch(() => {});
  }
  function close() {
    logFunnel("cancel_sheet_dismiss");
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t("notNow")} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <View style={styles.handle} />
          <Text style={styles.head} accessibilityRole="header">{t("head")}</Text>
          <Text style={styles.sub}>{t(both ? "both" : "one")}</Text>
          <TouchableOpacity
            style={styles.cta}
            onPress={() => {
              logFunnel("cancel_sheet_invite");
              onInvite();
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.ctaText}>{t(bestFriend ? "text" : "invite")}</Text>
          </TouchableOpacity>

          {answered === null ? (
            <View style={styles.ask}>
              <Text style={styles.askTitle}>{t("ask")}</Text>
              {REASONS.map((r) => (
                <TouchableOpacity key={r} onPress={() => answer(r)} style={styles.reason} accessibilityRole="button">
                  <Text style={styles.reasonText}>{t(r)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : answered !== "before" ? (
            <View style={styles.ask} accessibilityLiveRegion="polite">
              <Text style={styles.askTitle}>{t("thanks")}</Text>
              {answered === "payment" && (
                <>
                  <Text style={styles.help}>{t("paymentHelp")}</Text>
                  <View style={styles.fix}>
                    <TouchableOpacity onPress={onRestore} hitSlop={8} accessibilityRole="button">
                      <Text style={styles.link}>{t("restore")}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={onRetry} hitSlop={8} accessibilityRole="button">
                      <Text style={styles.link}>{t("retry")}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          ) : null}

          <TouchableOpacity onPress={close} style={styles.notNow} accessibilityRole="button">
            <Text style={styles.notNowText}>{t("notNow")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(15,15,13,0.45)" },
  sheet: { backgroundColor: colors.paper, paddingHorizontal: spacing.xxl, paddingTop: spacing.md, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: colors.inkSecondary, opacity: 0.5, marginBottom: spacing.md },
  head: { color: colors.ink, fontFamily: type.serif, fontSize: 30, lineHeight: 33, letterSpacing: -0.3 },
  sub: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.body, lineHeight: 22, marginTop: spacing.sm },
  cta: { backgroundColor: colors.ink, minHeight: 52, borderRadius: radii.sm, alignItems: "center", justifyContent: "center", marginTop: spacing.lg },
  ctaText: { color: colors.paper, fontFamily: type.sansSemi, fontSize: fonts.body },
  ask: { marginTop: spacing.lg },
  askTitle: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.small, marginBottom: spacing.xs },
  reason: { minHeight: 40, justifyContent: "center", borderTopWidth: 1, borderTopColor: "rgba(15,15,13,0.18)" },
  reasonText: { color: colors.ink, fontFamily: type.sans, fontSize: fonts.small },
  help: { color: colors.ink, fontFamily: type.sans, fontSize: fonts.small },
  fix: { flexDirection: "row", gap: spacing.xl, marginTop: spacing.sm },
  link: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small, textDecorationLine: "underline" },
  notNow: { minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: spacing.sm },
  notNowText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small, textDecorationLine: "underline" },
});
