import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "./Button";
import { colors, fonts, radii, spacing } from "./theme";
import { defineStrings } from "../lib/i18n";
import { redeemInviteCode } from "../lib/inviteCode";
import { SignupSource } from "../lib/signupSource";

const t = defineStrings({
  en: {
    title: "How did you find Danzo?",
    instagram: "Instagram",
    tiktok: "TikTok",
    friend: "A friend",
    app_store: "App Store search",
    ad: "An ad",
    other: "Other",
    skip: "Skip",
    codeTitle: "Got an invite code?",
    codeBody: "Enter the code from the person who invited you.",
    codePlaceholder: "CODE",
    apply: "Apply",
    invalid: "That code doesn't work.",
    limit: "Too many tries. You can skip this.",
    error: "Couldn't check it. Try again.",
  },
  es: {
    title: "¿Cómo encontraste Danzo?",
    instagram: "Instagram",
    tiktok: "TikTok",
    friend: "Un amigo o amiga",
    app_store: "Búsqueda en App Store",
    ad: "Un anuncio",
    other: "Otro",
    skip: "Omitir",
    codeTitle: "¿Tienes un código de invitación?",
    codeBody: "Escribe el código de quien te invitó.",
    codePlaceholder: "CÓDIGO",
    apply: "Aplicar",
    invalid: "Ese código no funciona.",
    limit: "Demasiados intentos. Puedes omitir esto.",
    error: "No pudimos revisarlo. Inténtalo de nuevo.",
  },
});

const SHUFFLED: SignupSource[] = ["instagram", "tiktok", "friend", "app_store", "ad"];

// The first five in random order so position doesn't bias the answer
function optionOrder(): SignupSource[] {
  const list = [...SHUFFLED];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return [...list, "other"];
}

type Props = {
  onAnswer: (source: SignupSource) => void;
  // Closed, whether or not they answered
  onDone: () => void;
};

export default function SourcePrompt({ onAnswer, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [options] = useState(optionOrder);
  const [step, setStep] = useState<"source" | "code">("source");
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<"invalid" | "limit" | "error" | null>(null);

  function choose(source: SignupSource) {
    onAnswer(source);
    if (source === "friend") setStep("code");
    else onDone();
  }

  async function applyCode() {
    if (checking) return;
    setChecking(true);
    setMessage(null);
    const result = await redeemInviteCode(code);
    setChecking(false);
    if (result === "invalid" || result === "limit" || result === "error") {
      setMessage(result);
      return;
    }
    onDone();
  }

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onDone}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onDone}
          accessibilityRole="button"
          accessibilityLabel={t("skip")}
        />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.handle} />

          {step === "source" ? (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {t("title")}
              </Text>
              <View style={styles.options}>
                {options.map((source) => (
                  <TouchableOpacity
                    key={source}
                    style={styles.option}
                    onPress={() => choose(source)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                  >
                    <Text style={styles.optionText}>{t(source)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.footer}>
                <TouchableOpacity
                  style={styles.footerBtn}
                  onPress={() => setStep("code")}
                  accessibilityRole="button"
                >
                  <Text style={styles.codeLink}>{t("codeTitle")}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.footerBtn} onPress={onDone} accessibilityRole="button">
                  <Text style={styles.skipText}>{t("skip")}</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {t("codeTitle")}
              </Text>
              <Text style={styles.body}>{t("codeBody")}</Text>
              <TextInput
                style={styles.input}
                value={code}
                onChangeText={(value) => {
                  setCode(value.toUpperCase());
                  setMessage(null);
                }}
                placeholder={t("codePlaceholder")}
                placeholderTextColor={colors.textDim}
                autoFocus
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={6}
                returnKeyType="go"
                onSubmitEditing={() => code.trim().length === 6 && applyCode()}
                textAlign="center"
                accessibilityLabel={t("codeTitle")}
              />
              {!!message && (
                <Text style={styles.error} accessibilityRole="alert">
                  {t(message)}
                </Text>
              )}
              <Button
                title={t("apply")}
                onPress={applyCode}
                loading={checking}
                disabled={code.trim().length !== 6}
                style={styles.apply}
              />
              <TouchableOpacity style={styles.skip} onPress={onDone} accessibilityRole="button">
                <Text style={styles.skipText}>{t("skip")}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.xl,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  title: { color: colors.text, fontSize: fonts.title, fontWeight: "800" },
  body: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20, marginTop: spacing.xs },
  options: { gap: spacing.sm, marginTop: spacing.xl },
  option: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
  },
  optionText: { color: colors.text, fontSize: fonts.body, fontWeight: "600" },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  footerBtn: { minHeight: 48, justifyContent: "center", flexShrink: 1 },
  codeLink: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: 6,
    padding: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.lg,
  },
  error: { color: colors.error, fontSize: fonts.small, marginTop: spacing.sm },
  apply: { marginTop: spacing.md },
  skip: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: spacing.xs },
  skipText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
});
