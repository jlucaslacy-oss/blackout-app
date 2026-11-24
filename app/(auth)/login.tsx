import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Platform,
  ActivityIndicator,
  Pressable,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import * as AppleAuthentication from "expo-apple-authentication";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { supabase } from "../../lib/supabase";
import { colors, spacing, fonts, radii, layout } from "../../components/theme";
import { defineStrings } from "../../lib/i18n";

const t = defineStrings({
  en: {
    oops: "Oops",
    appleFailed: "Couldn't sign in with Apple. Try again.",
    signInFailed: "Couldn't sign you in. Try again.",
    ageDisclaimer: "18+ only.",
    agreePrefix: "I agree to the ",
    terms: "Terms of Use (EULA)",
    and: " and ",
    privacy: "Privacy Policy",
    agreeSuffix: ". Danzo has zero tolerance for objectionable content or abusive users.",
    mustAgreeTitle: "Terms of Use",
    mustAgree: "Please accept the Terms of Use (EULA) to continue.",
    useEmail: "Sign in with email",
    email: "Email",
    password: "Password",
    signIn: "Sign in",
    back: "Back",
    wrongCredentials: "Wrong email or password.",
  },
  es: {
    oops: "Ups",
    appleFailed: "No se pudo iniciar sesión con Apple. Inténtalo de nuevo.",
    signInFailed: "No se pudo iniciar sesión. Inténtalo de nuevo.",
    ageDisclaimer: "Solo para mayores de 18 años.",
    agreePrefix: "Acepto los ",
    terms: "Términos de uso (EULA)",
    and: " y la ",
    privacy: "Política de privacidad",
    agreeSuffix: ". Danzo no tolera contenido inapropiado ni usuarios abusivos.",
    mustAgreeTitle: "Términos de uso",
    mustAgree: "Acepta los Términos de uso (EULA) para continuar.",
    useEmail: "Entrar con correo",
    email: "Correo",
    password: "Contraseña",
    signIn: "Entrar",
    back: "Regresar",
    wrongCredentials: "Correo o contraseña incorrectos.",
  },
});

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  // Email + password sign-in (accounts created by us, e.g. the App Review
  // demo account). Everyone else signs in with Apple.
  const [emailMode, setEmailMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function signInWithEmail() {
    if (loading) return;
    if (!agreed) {
      Alert.alert(t("mustAgreeTitle"), t("mustAgree"));
      return;
    }
    if (!email.trim() || !password) return;
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if (error) Alert.alert(t("oops"), t("wrongCredentials"));
  }
  const router = useRouter();

  function toggleAgreed() {
    Haptics.selectionAsync();
    setAgreed((v) => !v);
  }

  async function signInWithApple() {
    if (loading) return;
    if (!agreed) {
      Alert.alert(t("mustAgreeTitle"), t("mustAgree"));
      return;
    }
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        Alert.alert(t("oops"), t("appleFailed"));
        return;
      }
      setLoading(true);
      const { error } = await supabase.auth.signInWithIdToken({
        provider: "apple",
        token: credential.identityToken,
      });
      if (error) {
        Alert.alert(t("oops"), t("signInFailed"));
      }
    } catch (e: any) {
      if (e.code !== "ERR_REQUEST_CANCELED") {
        Alert.alert(t("oops"), t("signInFailed"));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.inner}>
        <View style={styles.logoContainer}>
          <Image
            source={require("../../assets/wordmark.png")}
            style={styles.wordmark}
            contentFit="contain"
            accessibilityLabel="Danzo"
          />
        </View>

        <Text style={styles.tagline}>MEET SOMEONE TODAY</Text>
        <Text style={styles.city}>DALLAS</Text>

        {/* App Store 1.2: the EULA must be accepted before signing in */}
        <Pressable
          style={styles.agreeRow}
          onPress={toggleAgreed}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          hitSlop={8}
        >
          <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
            {agreed && <Ionicons name="checkmark" size={16} color={colors.background} />}
          </View>
          <Text style={styles.agreeText}>
            {t("agreePrefix")}
            <Text style={styles.agreeLink} onPress={() => router.push("/terms")}>
              {t("terms")}
            </Text>
            {t("and")}
            <Text style={styles.agreeLink} onPress={() => router.push("/privacy")}>
              {t("privacy")}
            </Text>
            {t("agreeSuffix")}
          </Text>
        </Pressable>

        {emailMode ? (
          <View style={styles.emailForm}>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder={t("email")}
              placeholderTextColor={colors.textDim}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="username"
            />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder={t("password")}
              placeholderTextColor={colors.textDim}
              secureTextEntry
              textContentType="password"
              onSubmitEditing={signInWithEmail}
            />
            <TouchableOpacity
              style={[styles.emailButton, (!agreed || loading) && styles.appleButtonLoading]}
              onPress={signInWithEmail}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={colors.background} />
              ) : (
                <Text style={styles.emailButtonText}>{t("signIn")}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setEmailMode(false)} hitSlop={10}>
              <Text style={styles.switchLink}>{t("back")}</Text>
            </TouchableOpacity>
          </View>
        ) : Platform.OS === "ios" && (
          <View style={styles.appleButtonWrap} pointerEvents={loading ? "none" : "auto"}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={radii.sm}
              style={[styles.appleButton, (loading || !agreed) && styles.appleButtonLoading]}
              onPress={signInWithApple}
            />
            {!agreed && (
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={() => Alert.alert(t("mustAgreeTitle"), t("mustAgree"))}
              />
            )}
            {loading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator color={colors.background} />
              </View>
            )}
          </View>
        )}

        {!emailMode && (
          <TouchableOpacity onPress={() => setEmailMode(true)} hitSlop={10}>
            <Text style={styles.switchLink}>{t("useEmail")}</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.disclaimer}>
          {t("ageDisclaimer")}
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  inner: {
    flex: 1,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xxl,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  bolt: {
    marginBottom: spacing.md,
  },
  logoText: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  logoBlack: {
    fontSize: 52,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: 4,
  },
  logoOut: {
    fontSize: 52,
    fontWeight: "900",
    color: colors.textFade,
    letterSpacing: 4,
  },
  wordmark: { width: 260, height: 49 },
  tagline: {
    fontSize: fonts.small,
    color: colors.textMuted,
    letterSpacing: 6,
    fontWeight: "500",
  },
  city: {
    fontSize: fonts.caption,
    color: colors.textDim,
    letterSpacing: 8,
    fontWeight: "700",
    marginTop: spacing.sm,
    marginBottom: 72,
  },
  agreeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    width: "100%",
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxOn: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  agreeText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: fonts.caption,
    lineHeight: 18,
  },
  agreeLink: {
    color: colors.text,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  emailForm: {
    width: "100%",
    gap: spacing.md,
    alignItems: "center",
  },
  input: {
    width: "100%",
    height: 50,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    color: colors.text,
    fontSize: fonts.body,
  },
  emailButton: {
    width: "100%",
    height: 52,
    borderRadius: radii.sm,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  emailButtonText: {
    color: colors.background,
    fontSize: 19,
    fontWeight: "600",
  },
  switchLink: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textDecorationLine: "underline",
    marginTop: spacing.lg,
  },
  appleButtonWrap: {
    width: "100%",
  },
  appleButton: {
    height: 52,
    width: "100%",
  },
  appleButtonLoading: {
    opacity: 0.4,
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  disclaimer: {
    color: colors.textDim,
    textAlign: "center",
    fontSize: fonts.caption,
    marginTop: spacing.xxxl,
  },
});
