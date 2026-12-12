import { logInstall } from "../../lib/funnel";
import { useEffect, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  Alert,
  Platform,
  ActivityIndicator,
  Pressable,
  TouchableOpacity,
  KeyboardAvoidingView,
} from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import * as AppleAuthentication from "expo-apple-authentication";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { supabase } from "../../lib/supabase";
import { googleAvailable, googleIdToken } from "../../lib/googleSignIn";
import { suggestEmail } from "../../lib/emailTypo";
import { colors, spacing, fonts, radii, layout, type } from "../../components/theme";
import { defineStrings } from "../../lib/i18n";

const t = defineStrings({
  en: {
    oops: "Oops",
    appleFailed: "Couldn't sign in with Apple. Try again.",
    appleTip: "Apple sign-in isn't working on this phone right now. Continue with email instead.",
    signInFailed: "Couldn't sign you in. Try again.",
    ageDisclaimer: "18+ only.",
    agreePrefix: "By continuing, you agree to the ",
    terms: "Terms of Use (EULA)",
    and: " and ",
    privacy: "Privacy Policy",
    agreeSuffix: ". Zero tolerance for objectionable content or abusive users.",
    mustAgreeTitle: "Terms of Use",
    mustAgree: "Please accept the Terms of Use (EULA) to continue.",
    withEmail: "Continue with email",
    withGoogle: "Continue with Google",
    googleFailed: "Couldn't sign in with Google. Try again or use your email.",
    emailTitle: "What's your email?",
    emailSub: "We'll send you a 6-digit code. No password needed.",
    email: "Email",
    sendCode: "Send code",
    badEmail: "Enter a valid email.",
    codeTitle: "Enter the code",
    codeSub: "We sent a 6-digit code to {email}. It can take a minute. Check spam too.",
    code: "6-digit code",
    verify: "Continue",
    resend: "Send a new code",
    resendIn: "New code in {s}s",
    changeEmail: "Use a different email",
    wrongCode: "That code didn't work. Check it or send a new one.",
    tooMany: "Too many tries. Wait a few minutes and try again.",
    sendFailed: "Couldn't send the code. Check your connection and try again.",
    usePassword: "Have a password? Sign in with password",
    password: "Password",
    signIn: "Sign in",
    back: "Back",
    wrongCredentials: "Wrong email or password.",
    or: "or",
    didYouMean: "Did you mean {email}?",
    yesFix: "Yes, fix it",
    noKeep: "No, it's right",
  },
  es: {
    oops: "Ups",
    appleFailed: "No se pudo iniciar sesión con Apple. Inténtalo de nuevo.",
    appleTip: "Apple no está funcionando en este teléfono ahora. Mejor continúa con tu correo.",
    signInFailed: "No se pudo iniciar sesión. Inténtalo de nuevo.",
    ageDisclaimer: "Solo para mayores de 18 años.",
    agreePrefix: "Al continuar, aceptas los ",
    terms: "Términos de uso (EULA)",
    and: " y la ",
    privacy: "Política de privacidad",
    agreeSuffix: ". Cero tolerancia al contenido inapropiado y a usuarios abusivos.",
    mustAgreeTitle: "Términos de uso",
    mustAgree: "Acepta los Términos de uso (EULA) para continuar.",
    withEmail: "Continuar con correo",
    withGoogle: "Continuar con Google",
    googleFailed: "No se pudo entrar con Google. Inténtalo de nuevo o usa tu correo.",
    emailTitle: "¿Cuál es tu correo?",
    emailSub: "Te mandamos un código de 6 dígitos. Sin contraseña.",
    email: "Correo",
    sendCode: "Mandar código",
    badEmail: "Escribe un correo válido.",
    codeTitle: "Escribe el código",
    codeSub: "Mandamos un código de 6 dígitos a {email}. Puede tardar un minuto. Revisa también spam.",
    code: "Código de 6 dígitos",
    verify: "Continuar",
    resend: "Mandar otro código",
    resendIn: "Otro código en {s}s",
    changeEmail: "Usar otro correo",
    wrongCode: "Ese código no funcionó. Revísalo o pide otro.",
    tooMany: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    sendFailed: "No se pudo mandar el código. Revisa tu conexión e inténtalo de nuevo.",
    usePassword: "¿Tienes contraseña? Entra con contraseña",
    password: "Contraseña",
    signIn: "Entrar",
    back: "Regresar",
    wrongCredentials: "Correo o contraseña incorrectos.",
    or: "o",
    didYouMean: "¿Quisiste decir {email}?",
    yesFix: "Sí, corregir",
    noKeep: "No, está bien",
  },
  de: {
    oops: "Hoppla",
    appleFailed: "Anmelden mit Apple hat nicht geklappt. Versuch es nochmal.",
    appleTip: "Die Anmeldung mit Apple funktioniert auf diesem Handy gerade nicht. Mach stattdessen mit deiner E-Mail weiter.",
    signInFailed: "Anmelden hat nicht geklappt. Versuch es nochmal.",
    ageDisclaimer: "Nur ab 18.",
    agreePrefix: "Wenn du fortfährst, stimmst du den ",
    terms: "Nutzungsbedingungen (EULA)",
    and: " und der ",
    privacy: "Datenschutzerklärung",
    agreeSuffix: " zu. Null Toleranz für anstößige Inhalte oder missbräuchliche Nutzer.",
    mustAgreeTitle: "Nutzungsbedingungen",
    mustAgree: "Bitte akzeptiere die Nutzungsbedingungen (EULA), um fortzufahren.",
    withEmail: "Weiter mit E-Mail",
    withGoogle: "Weiter mit Google",
    googleFailed: "Anmelden mit Google hat nicht geklappt. Versuch es nochmal oder nutze deine E-Mail.",
    emailTitle: "Wie lautet deine E-Mail?",
    emailSub: "Wir schicken dir einen 6-stelligen Code. Kein Passwort nötig.",
    email: "E-Mail",
    sendCode: "Code senden",
    badEmail: "Gib eine gültige E-Mail ein.",
    codeTitle: "Code eingeben",
    codeSub: "Wir haben einen 6-stelligen Code an {email} geschickt. Das kann eine Minute dauern. Schau auch im Spam nach.",
    code: "6-stelliger Code",
    verify: "Weiter",
    resend: "Neuen Code senden",
    resendIn: "Neuer Code in {s} s",
    changeEmail: "Andere E-Mail verwenden",
    wrongCode: "Der Code hat nicht funktioniert. Prüf ihn oder fordere einen neuen an.",
    tooMany: "Zu viele Versuche. Warte ein paar Minuten und versuch es nochmal.",
    sendFailed: "Code konnte nicht gesendet werden. Prüf deine Verbindung und versuch es nochmal.",
    usePassword: "Du hast ein Passwort? Mit Passwort anmelden",
    password: "Passwort",
    signIn: "Anmelden",
    back: "Zurück",
    wrongCredentials: "E-Mail oder Passwort falsch.",
    or: "oder",
    didYouMean: "Meintest du {email}?",
    yesFix: "Ja, korrigieren",
    noKeep: "Nein, passt so",
  },
  fr: {
    oops: "Oups",
    appleFailed: "Connexion avec Apple impossible. Réessaie.",
    appleTip: "La connexion avec Apple ne marche pas sur ce téléphone pour le moment. Continue plutôt avec ton e-mail.",
    signInFailed: "Connexion impossible. Réessaie.",
    ageDisclaimer: "Réservé aux 18 ans et plus.",
    agreePrefix: "En continuant, tu acceptes les ",
    terms: "Conditions d'utilisation (EULA)",
    and: " et la ",
    privacy: "Politique de confidentialité",
    agreeSuffix: ". Tolérance zéro pour les contenus choquants et les utilisateurs abusifs.",
    mustAgreeTitle: "Conditions d'utilisation",
    mustAgree: "Accepte les Conditions d'utilisation (EULA) pour continuer.",
    withEmail: "Continuer avec l'e-mail",
    withGoogle: "Continuer avec Google",
    googleFailed: "Connexion avec Google impossible. Réessaie ou utilise ton e-mail.",
    emailTitle: "Quel est ton e-mail ?",
    emailSub: "On t'envoie un code à 6 chiffres. Pas besoin de mot de passe.",
    email: "E-mail",
    sendCode: "Envoyer le code",
    badEmail: "Saisis un e-mail valide.",
    codeTitle: "Saisis le code",
    codeSub: "On a envoyé un code à 6 chiffres à {email}. Ça peut prendre une minute. Regarde aussi dans les spams.",
    code: "Code à 6 chiffres",
    verify: "Continuer",
    resend: "Envoyer un nouveau code",
    resendIn: "Nouveau code dans {s} s",
    changeEmail: "Utiliser un autre e-mail",
    wrongCode: "Ce code n'a pas marché. Vérifie-le ou demandes-en un nouveau.",
    tooMany: "Trop d'essais. Attends quelques minutes et réessaie.",
    sendFailed: "Impossible d'envoyer le code. Vérifie ta connexion et réessaie.",
    usePassword: "Tu as un mot de passe ? Connecte-toi avec",
    password: "Mot de passe",
    signIn: "Se connecter",
    back: "Retour",
    wrongCredentials: "E-mail ou mot de passe incorrect.",
    or: "ou",
    didYouMean: "Tu voulais dire {email} ?",
    yesFix: "Oui, corriger",
    noKeep: "Non, c'est bon",
  },
  it: {
    oops: "Ops",
    appleFailed: "Accesso con Apple non riuscito. Riprova.",
    appleTip: "L'accesso con Apple non funziona su questo telefono in questo momento. Continua con la tua email.",
    signInFailed: "Accesso non riuscito. Riprova.",
    ageDisclaimer: "Solo maggiorenni (18+).",
    agreePrefix: "Continuando, accetti i ",
    terms: "Termini di utilizzo (EULA)",
    and: " e l'",
    privacy: "Informativa sulla privacy",
    agreeSuffix: ". Tolleranza zero per contenuti inappropriati o utenti offensivi.",
    mustAgreeTitle: "Termini di utilizzo",
    mustAgree: "Accetta i Termini di utilizzo (EULA) per continuare.",
    withEmail: "Continua con l'email",
    withGoogle: "Continua con Google",
    googleFailed: "Accesso con Google non riuscito. Riprova o usa la tua email.",
    emailTitle: "Qual è la tua email?",
    emailSub: "Ti mandiamo un codice di 6 cifre. Nessuna password.",
    email: "Email",
    sendCode: "Invia codice",
    badEmail: "Inserisci un'email valida.",
    codeTitle: "Inserisci il codice",
    codeSub: "Abbiamo inviato un codice di 6 cifre a {email}. Può volerci un minuto. Controlla anche lo spam.",
    code: "Codice di 6 cifre",
    verify: "Continua",
    resend: "Invia un nuovo codice",
    resendIn: "Nuovo codice tra {s}s",
    changeEmail: "Usa un'altra email",
    wrongCode: "Il codice non ha funzionato. Controllalo o richiedine uno nuovo.",
    tooMany: "Troppi tentativi. Aspetta qualche minuto e riprova.",
    sendFailed: "Impossibile inviare il codice. Controlla la connessione e riprova.",
    usePassword: "Hai una password? Accedi con la password",
    password: "Password",
    signIn: "Accedi",
    back: "Indietro",
    wrongCredentials: "Email o password errate.",
    or: "oppure",
    didYouMean: "Intendevi {email}?",
    yesFix: "Sì, correggi",
    noKeep: "No, è giusta",
  },
  pt: {
    oops: "Ups",
    appleFailed: "Não foi possível iniciar sessão com a Apple. Tenta outra vez.",
    appleTip: "O início de sessão com a Apple não está a funcionar neste telemóvel. Continua com o teu email.",
    signInFailed: "Não foi possível iniciar sessão. Tenta outra vez.",
    ageDisclaimer: "Só para maiores de 18.",
    agreePrefix: "Ao continuar, aceitas os ",
    terms: "Termos de Utilização (EULA)",
    and: " e a ",
    privacy: "Política de Privacidade",
    agreeSuffix: ". Tolerância zero para conteúdo impróprio ou utilizadores abusivos.",
    mustAgreeTitle: "Termos de Utilização",
    mustAgree: "Aceita os Termos de Utilização (EULA) para continuar.",
    withEmail: "Continuar com email",
    withGoogle: "Continuar com o Google",
    googleFailed: "Não foi possível entrar com o Google. Tenta outra vez ou usa o teu email.",
    emailTitle: "Qual é o teu email?",
    emailSub: "Enviamos-te um código de 6 dígitos. Sem palavra-passe.",
    email: "Email",
    sendCode: "Enviar código",
    badEmail: "Escreve um email válido.",
    codeTitle: "Escreve o código",
    codeSub: "Enviámos um código de 6 dígitos para {email}. Pode demorar um minuto. Vê também o spam.",
    code: "Código de 6 dígitos",
    verify: "Continuar",
    resend: "Enviar novo código",
    resendIn: "Novo código em {s}s",
    changeEmail: "Usar outro email",
    wrongCode: "Esse código não funcionou. Verifica-o ou pede um novo.",
    tooMany: "Demasiadas tentativas. Espera uns minutos e tenta outra vez.",
    sendFailed: "Não foi possível enviar o código. Verifica a ligação e tenta outra vez.",
    usePassword: "Tens palavra-passe? Entra com palavra-passe",
    password: "Palavra-passe",
    signIn: "Entrar",
    back: "Voltar",
    wrongCredentials: "Email ou palavra-passe incorretos.",
    or: "ou",
    didYouMean: "Querias dizer {email}?",
    yesFix: "Sim, corrigir",
    noKeep: "Não, está certo",
  },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_S = 60;
type Mode = "start" | "email" | "code" | "password";

// A short key for the error, never the email (install events are anonymous)
function errKey(e: any) {
  const s = `${e?.code ?? ""} ${e?.status ?? ""} ${e?.message ?? ""}`.toLowerCase();
  if (/cancel/.test(s)) return "canceled";
  if (/rate|too many|429|seconds/.test(s)) return "rate";
  if (/expired|invalid|otp|token|403/.test(s)) return "bad_code";
  if (/network|fetch|connection|offline/.test(s)) return "network";
  return (String(e?.status ?? e?.code ?? "") + ":" + String(e?.message ?? "").slice(0, 40)).replace(/^:/, "") || "unknown";
}

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  // 1.0.27: no checkbox. The terms line under the buttons says that continuing
  // means agreeing (Apple 1.2: terms accepted before sign-in, zero tolerance).
  const agreed = true;
  const [mode, setMode] = useState<Mode>("start");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [wait, setWait] = useState(0);
  const appleFails = useRef(0);
  const router = useRouter();

  useEffect(() => {
    logInstall("login_view");
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const k = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(k);
  }, [wait]);

  function mustAgree() {
    if (agreed) return false;
    Alert.alert(t("mustAgreeTitle"), t("mustAgree"));
    return true;
  }

  const cleanEmail = () => email.trim().toLowerCase();

  // Email + 6-digit code (1.0.23): creates the account the first time
  // checked = the typo question was already answered for this address
  async function sendCode(checked?: string) {
    if (loading) return;
    const addr = checked ?? cleanEmail();
    if (!EMAIL_RE.test(addr)) {
      Alert.alert(t("oops"), t("badEmail"));
      return;
    }
    // "gmailc.om", "gmail.co"...: the code would never arrive
    const fix = checked ? null : suggestEmail(addr);
    if (fix) {
      logInstall("signin_tap", "email_typo");
      Alert.alert(t("didYouMean", { email: fix }), undefined, [
        { text: t("noKeep"), style: "cancel", onPress: () => sendCode(addr) },
        {
          text: t("yesFix"),
          onPress: () => {
            setEmail(fix);
            sendCode(fix);
          },
        },
      ]);
      return;
    }
    logInstall("signin_tap", "otp_send");
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ email: addr, options: { shouldCreateUser: true } });
    setLoading(false);
    if (error) {
      const k = errKey(error);
      logInstall("signin_error", `otp_send:${k}`);
      Alert.alert(t("oops"), t(k === "rate" ? "tooMany" : "sendFailed"));
      return;
    }
    setCode("");
    setWait(RESEND_S);
    setMode("code");
  }

  async function verifyCode(value = code) {
    if (loading || value.length !== 6) return;
    logInstall("signin_tap", "otp");
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ email: cleanEmail(), token: value, type: "email" });
    setLoading(false);
    if (error) {
      const k = errKey(error);
      logInstall("signin_error", `otp:${k}`);
      Alert.alert(t("oops"), t(k === "rate" ? "tooMany" : "wrongCode"));
      setCode("");
      return;
    }
    logInstall("signin_ok", "otp");
  }

  // Accounts we create (the App Review demo)
  async function signInWithPassword() {
    if (loading || !cleanEmail() || !password) return;
    logInstall("signin_tap", "email");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail(), password });
    setLoading(false);
    logInstall(error ? "signin_error" : "signin_ok", error ? `email:${error.status ?? "x"}` : "email");
    if (error) Alert.alert(t("oops"), t("wrongCredentials"));
  }

  async function signInWithApple() {
    if (loading || mustAgree()) return;
    logInstall("signin_tap", "apple");
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        logInstall("signin_error", "apple:no_token");
        Alert.alert(t("oops"), t("appleFailed"));
        return;
      }
      setLoading(true);
      const { error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credential.identityToken });
      logInstall(error ? "signin_error" : "signin_ok", error ? `apple:server:${errKey(error)}` : "apple");
      if (error) Alert.alert(t("oops"), t("signInFailed"));
    } catch (e: any) {
      // The error code doesn't always survive to JS: the message says what happened
      const k = errKey(e);
      if (k === "canceled") {
        logInstall("signin_cancel", "apple");
        return;
      }
      logInstall("signin_error", `apple:${k}`);
      appleFails.current += 1;
      Alert.alert(t("oops"), appleFails.current >= 2 ? t("appleTip") : t("appleFailed"));
    } finally {
      setLoading(false);
    }
  }

  async function signInWithGoogle() {
    if (loading || mustAgree()) return;
    logInstall("signin_tap", "google");
    setLoading(true);
    try {
      const token = await googleIdToken();
      if (!token) {
        logInstall("signin_cancel", "google");
        return;
      }
      const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token });
      logInstall(error ? "signin_error" : "signin_ok", error ? `google:server:${errKey(error)}` : "google");
      if (error) Alert.alert(t("oops"), t("googleFailed"));
    } catch (e: any) {
      const k = errKey(e);
      if (k === "canceled" || String(e?.code) === "SIGN_IN_CANCELLED") {
        logInstall("signin_cancel", "google");
        return;
      }
      logInstall("signin_error", `google:${k}`);
      Alert.alert(t("oops"), t("googleFailed"));
    } finally {
      setLoading(false);
    }
  }

  function startEmail() {
    if (mustAgree()) return;
    Haptics.selectionAsync();
    setMode("email");
  }

  const terms = (
    <Text style={styles.agreeText}>
      {t("ageDisclaimer")} {t("agreePrefix")}
      <Text style={styles.agreeLink} onPress={() => router.push("/terms")} accessibilityRole="link">
        {t("terms")}
      </Text>
      {t("and")}
      <Text style={styles.agreeLink} onPress={() => router.push("/privacy")} accessibilityRole="link">
        {t("privacy")}
      </Text>
      {t("agreeSuffix")}
    </Text>
  );

  const busy = loading ? <ActivityIndicator color={colors.background} /> : null;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.inner}>
        <View style={styles.logoContainer}>
          <Text style={styles.wordmarkText} accessibilityRole="header">Danzo</Text>
        </View>
        <Text style={styles.tagline}>Meet someone today.</Text>
        <View style={mode !== "start" ? styles.cityTight : styles.citySpace} />

        {mode === "start" ? (
          <>
            {/* 1.0.29 (James, Dec 8): big buttons first (Apple on iPhone, then
                Google), and email smaller underneath, with its code by email.
                iPhone: Apple + Google + email. Android: Google + email. */}
            {Platform.OS === "ios" && (
              <View style={styles.appleButtonWrap} pointerEvents={loading ? "none" : "auto"}>
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                  cornerRadius={radii.sm}
                  style={[styles.appleButton, (loading || !agreed) && styles.appleButtonLoading]}
                  onPress={signInWithApple}
                />
                {!agreed && <Pressable style={StyleSheet.absoluteFill} onPress={mustAgree} />}
                {loading && <View style={styles.loadingOverlay}>{busy}</View>}
              </View>
            )}
            {googleAvailable && (
              <TouchableOpacity
                style={[styles.googleButton, Platform.OS === "ios" && styles.secondBig, (loading || !agreed) && styles.appleButtonLoading]}
                onPress={agreed ? signInWithGoogle : mustAgree}
                disabled={loading}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {loading && Platform.OS !== "ios" ? (
                  <ActivityIndicator color={colors.text} />
                ) : (
                  <>
                    <Ionicons name="logo-google" size={20} color={colors.text} />
                    <Text style={styles.googleButtonText}>{t("withGoogle")}</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
            <Text style={styles.or}>{t("or")}</Text>
            <TouchableOpacity
              style={[styles.smallEmailButton, (loading || !agreed) && styles.appleButtonLoading]}
              onPress={startEmail}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Ionicons name="mail-outline" size={17} color={colors.textSecondary} />
              <Text style={styles.smallEmailText}>{t("withEmail")}</Text>
            </TouchableOpacity>
          </>
        ) : mode === "email" ? (
          <View style={styles.emailForm}>
            <Text style={styles.stepTitle} accessibilityRole="header">{t("emailTitle")}</Text>
            <Text style={styles.stepSub}>{t("emailSub")}</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder={t("email")}
              placeholderTextColor={colors.textDim}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              returnKeyType="send"
              onSubmitEditing={() => sendCode()}
            />
            <TouchableOpacity style={styles.emailButton} onPress={() => sendCode()} disabled={loading} activeOpacity={0.85} accessibilityRole="button">
              {busy ?? <Text style={styles.emailButtonText}>{t("sendCode")}</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode("start")} hitSlop={10}>
              <Text style={styles.switchLink}>{t("back")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode("password")} hitSlop={10}>
              <Text style={styles.smallLink}>{t("usePassword")}</Text>
            </TouchableOpacity>
          </View>
        ) : mode === "code" ? (
          <View style={styles.emailForm}>
            <Text style={styles.stepTitle} accessibilityRole="header">{t("codeTitle")}</Text>
            <Text style={styles.stepSub}>{t("codeSub", { email: cleanEmail() })}</Text>
            <TextInput
              style={[styles.input, code ? styles.codeInput : styles.codeEmpty]}
              value={code}
              onChangeText={(v) => {
                const d = v.replace(/\D/g, "").slice(0, 6);
                setCode(d);
                if (d.length === 6) verifyCode(d);
              }}
              placeholder={t("code")}
              placeholderTextColor={colors.textDim}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              accessibilityLabel={t("code")}
            />
            <TouchableOpacity
              style={[styles.emailButton, code.length !== 6 && styles.appleButtonLoading]}
              onPress={() => verifyCode()}
              disabled={loading || code.length !== 6}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {busy ?? <Text style={styles.emailButtonText}>{t("verify")}</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => sendCode(cleanEmail())} disabled={wait > 0 || loading} hitSlop={10}>
              <Text style={[styles.switchLink, wait > 0 && styles.dim]}>{wait > 0 ? t("resendIn", { s: wait }) : t("resend")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode("email")} hitSlop={10}>
              <Text style={styles.smallLink}>{t("changeEmail")}</Text>
            </TouchableOpacity>
          </View>
        ) : (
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
              onSubmitEditing={signInWithPassword}
            />
            <TouchableOpacity style={styles.emailButton} onPress={signInWithPassword} disabled={loading} activeOpacity={0.85} accessibilityRole="button">
              {busy ?? <Text style={styles.emailButtonText}>{t("signIn")}</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode("email")} hitSlop={10}>
              <Text style={styles.switchLink}>{t("back")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {mode === "start" && terms}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wordmarkText: { color: colors.text, fontFamily: type.serif, fontSize: 72, lineHeight: 79 },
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
  },
  logoOut: {
    fontSize: 52,
    fontWeight: "900",
    color: colors.textFade,
  },
  wordmark: { width: 260, height: 49 },
  tagline: {
    fontSize: fonts.small,
    color: colors.textMuted,
    fontWeight: "500",
  },
  city: {
    fontSize: fonts.caption,
    color: colors.textDim,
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
    color: colors.textDim,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginTop: spacing.xxxl,
    paddingHorizontal: spacing.md,
  },
  agreeLink: {
    color: colors.textMuted,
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
  googleButton: {
    width: "100%",
    height: 52,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.text,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  googleButtonText: { color: colors.text, fontSize: 19, fontWeight: "600" },
  secondBig: { marginTop: spacing.md },
  smallEmailButton: {
    width: "100%",
    height: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  smallEmailText: { color: colors.textSecondary, fontSize: 16, fontWeight: "500" },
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
  cityTight: { marginBottom: spacing.xxl },
  citySpace: { height: 18, marginTop: spacing.sm, marginBottom: 72 },
  or: { color: colors.textDim, fontSize: fonts.caption, marginVertical: spacing.md },
  stepTitle: { color: colors.text, fontFamily: type.serif, fontSize: 32, lineHeight: 36, alignSelf: "flex-start" },
  stepSub: { color: colors.textMuted, fontSize: fonts.small, lineHeight: 20, alignSelf: "flex-start", marginBottom: spacing.sm },
  codeInput: { fontSize: 24, letterSpacing: 8, textAlign: "center" },
  codeEmpty: { textAlign: "center" },
  smallLink: { color: colors.textDim, fontSize: fonts.caption, textDecorationLine: "underline", marginTop: spacing.sm },
  dim: { opacity: 0.5 },
  disclaimer: {
    color: colors.textDim,
    textAlign: "center",
    fontSize: fonts.caption,
    marginTop: spacing.xxxl,
  },
});
