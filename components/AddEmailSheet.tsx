import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, TextInput } from "./ui/Text";
import { colors, fonts, radii, spacing, type } from "./theme";
import { defineStrings } from "../lib/i18n";
import { logFunnel } from "../lib/funnel";
import { confirmEmailCode, markAskedEmail, sendEmailCode, type EmailStep } from "../lib/email";

// Optional: add a real email to an account made with Apple's hidden email
const t = defineStrings({
  en: {
    head: "Add your email",
    sub: "So you can sign in with a code, on any phone, or if Apple sign-in fails. Your profile stays the same.",
    email: "Email",
    send: "Send code",
    codeHead: "Enter the code",
    codeSub: "We sent a 6-digit code to {email}. Check spam too.",
    code: "6-digit code",
    confirm: "Confirm",
    notNow: "Not now",
    back: "Use a different email",
    done: "Email added.",
    doneSub: "Next time you can sign in with {email}.",
    close: "Done",
    badEmail: "Enter a valid email.",
    taken: "That email already has a Danzo account. To use it, log out and continue with email.",
    rate: "Too many tries. Wait a few minutes.",
    bad_code: "That code didn't work. Check it or go back and send a new one.",
    error: "Couldn't do it right now. Try again.",
  },
  es: {
    head: "Agrega tu correo",
    sub: "Para entrar con un código, desde cualquier teléfono o si Apple falla. Tu perfil se queda igual.",
    email: "Correo",
    send: "Mandar código",
    codeHead: "Escribe el código",
    codeSub: "Mandamos un código de 6 dígitos a {email}. Revisa también spam.",
    code: "Código de 6 dígitos",
    confirm: "Confirmar",
    notNow: "Ahora no",
    back: "Usar otro correo",
    done: "Correo agregado.",
    doneSub: "La próxima vez puedes entrar con {email}.",
    close: "Listo",
    badEmail: "Escribe un correo válido.",
    taken: "Ese correo ya tiene una cuenta de Danzo. Para usarlo, cierra sesión y continúa con correo.",
    rate: "Demasiados intentos. Espera unos minutos.",
    bad_code: "Ese código no funcionó. Revísalo o regresa y pide otro.",
    error: "No se pudo ahora. Inténtalo de nuevo.",
  },
  de: {
    head: "Füg deine E-Mail hinzu",
    sub: "So kannst du dich mit einem Code anmelden, auf jedem Handy oder wenn die Apple-Anmeldung nicht klappt. Dein Profil bleibt gleich.",
    email: "E-Mail",
    send: "Code senden",
    codeHead: "Gib den Code ein",
    codeSub: "Wir haben einen 6-stelligen Code an {email} geschickt. Schau auch im Spam nach.",
    code: "6-stelliger Code",
    confirm: "Bestätigen",
    notNow: "Nicht jetzt",
    back: "Andere E-Mail verwenden",
    done: "E-Mail hinzugefügt.",
    doneSub: "Nächstes Mal kannst du dich mit {email} anmelden.",
    close: "Fertig",
    badEmail: "Gib eine gültige E-Mail ein.",
    taken: "Diese E-Mail hat schon ein Danzo-Konto. Um sie zu nutzen, melde dich ab und mach mit E-Mail weiter.",
    rate: "Zu viele Versuche. Warte ein paar Minuten.",
    bad_code: "Der Code hat nicht funktioniert. Prüf ihn oder geh zurück und fordere einen neuen an.",
    error: "Das hat gerade nicht geklappt. Versuch es noch mal.",
  },
  fr: {
    head: "Ajoute ton e-mail",
    sub: "Pour te connecter avec un code, sur n'importe quel téléphone, ou si la connexion Apple échoue. Ton profil reste le même.",
    email: "E-mail",
    send: "Envoyer le code",
    codeHead: "Saisis le code",
    codeSub: "Nous avons envoyé un code à 6 chiffres à {email}. Vérifie aussi les spams.",
    code: "Code à 6 chiffres",
    confirm: "Confirmer",
    notNow: "Pas maintenant",
    back: "Utiliser un autre e-mail",
    done: "E-mail ajouté.",
    doneSub: "La prochaine fois, tu pourras te connecter avec {email}.",
    close: "OK",
    badEmail: "Saisis un e-mail valide.",
    taken: "Cet e-mail a déjà un compte Danzo. Pour l'utiliser, déconnecte-toi et continue avec l'e-mail.",
    rate: "Trop de tentatives. Attends quelques minutes.",
    bad_code: "Ce code n'a pas marché. Vérifie-le ou reviens en arrière pour en demander un nouveau.",
    error: "Impossible pour le moment. Réessaie.",
  },
  it: {
    head: "Aggiungi la tua email",
    sub: "Così puoi accedere con un codice, da qualsiasi telefono o se l'accesso con Apple non funziona. Il tuo profilo resta lo stesso.",
    email: "Email",
    send: "Invia codice",
    codeHead: "Inserisci il codice",
    codeSub: "Abbiamo inviato un codice di 6 cifre a {email}. Controlla anche lo spam.",
    code: "Codice di 6 cifre",
    confirm: "Conferma",
    notNow: "Non ora",
    back: "Usa un'altra email",
    done: "Email aggiunta.",
    doneSub: "La prossima volta puoi accedere con {email}.",
    close: "Fatto",
    badEmail: "Inserisci un'email valida.",
    taken: "Questa email ha già un account Danzo. Per usarla, esci e continua con l'email.",
    rate: "Troppi tentativi. Aspetta qualche minuto.",
    bad_code: "Quel codice non ha funzionato. Controllalo o torna indietro e chiedine uno nuovo.",
    error: "Non è stato possibile ora. Riprova.",
  },
  pt: {
    head: "Adiciona o teu email",
    sub: "Para entrares com um código, em qualquer telemóvel, ou se o início de sessão da Apple falhar. O teu perfil fica igual.",
    email: "Email",
    send: "Enviar código",
    codeHead: "Introduz o código",
    codeSub: "Enviámos um código de 6 dígitos para {email}. Vê também o spam.",
    code: "Código de 6 dígitos",
    confirm: "Confirmar",
    notNow: "Agora não",
    back: "Usar outro email",
    done: "Email adicionado.",
    doneSub: "Da próxima vez podes entrar com {email}.",
    close: "Feito",
    badEmail: "Introduz um email válido.",
    taken: "Esse email já tem uma conta Danzo. Para o usares, termina sessão e continua com email.",
    rate: "Demasiadas tentativas. Espera alguns minutos.",
    bad_code: "Esse código não funcionou. Verifica-o ou volta atrás e pede um novo.",
    error: "Não foi possível agora. Tenta de novo.",
  },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function AddEmailSheet({ visible, onClose, origin }: { visible: boolean; onClose: (added: boolean) => void; origin: "prompt" | "settings" }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setStep("email");
    setCode("");
    setMsg(null);
    logFunnel("email_add_view", null, origin);
    if (origin === "prompt") markAskedEmail();
  }, [visible, origin]);

  async function send() {
    if (busy) return;
    if (!EMAIL_RE.test(email.trim())) return setMsg(t("badEmail"));
    setBusy(true);
    const r = await sendEmailCode(email);
    setBusy(false);
    if (r !== "ok") {
      logFunnel("email_add_error", null, `send:${r}`);
      return setMsg(t(r as Exclude<EmailStep, "ok">));
    }
    logFunnel("email_add_sent", null, origin);
    setMsg(null);
    setStep("code");
  }

  async function confirm(value = code) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    const r = await confirmEmailCode(email, value);
    setBusy(false);
    if (r !== "ok") {
      logFunnel("email_add_error", null, `code:${r}`);
      setCode("");
      return setMsg(t(r as Exclude<EmailStep, "ok">));
    }
    logFunnel("email_add_done", null, origin);
    setMsg(null);
    setStep("done");
  }

  function skip() {
    if (step !== "done") logFunnel("email_add_skip", null, `${origin}:${step}`);
    onClose(step === "done");
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={skip}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityLabel={t("notNow")} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <View style={styles.handle} />
          {step === "done" ? (
            <>
              <Text style={styles.head} accessibilityRole="header">{t("done")}</Text>
              <Text style={styles.sub}>{t("doneSub", { email: email.trim().toLowerCase() })}</Text>
              <TouchableOpacity style={styles.cta} onPress={() => onClose(true)} accessibilityRole="button">
                <Text style={styles.ctaText}>{t("close")}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.head} accessibilityRole="header">{step === "email" ? t("head") : t("codeHead")}</Text>
              <Text style={styles.sub}>{step === "email" ? t("sub") : t("codeSub", { email: email.trim().toLowerCase() })}</Text>
              {step === "email" ? (
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    setMsg(null);
                  }}
                  placeholder={t("email")}
                  placeholderTextColor={colors.inkSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  autoComplete="email"
                  returnKeyType="send"
                  onSubmitEditing={send}
                />
              ) : (
                <TextInput
                  style={[styles.input, code ? styles.code : styles.codeEmpty]}
                  value={code}
                  onChangeText={(v) => {
                    const d = v.replace(/\D/g, "").slice(0, 6);
                    setCode(d);
                    setMsg(null);
                    if (d.length === 6) confirm(d);
                  }}
                  placeholder={t("code")}
                  placeholderTextColor={colors.inkSecondary}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  accessibilityLabel={t("code")}
                />
              )}
              {msg ? <Text style={styles.msg} accessibilityLiveRegion="polite">{msg}</Text> : null}
              <TouchableOpacity style={styles.cta} onPress={() => (step === "email" ? send() : confirm())} disabled={busy} accessibilityRole="button">
                {busy ? <ActivityIndicator color={colors.paper} /> : <Text style={styles.ctaText}>{step === "email" ? t("send") : t("confirm")}</Text>}
              </TouchableOpacity>
              {step === "code" ? (
                <TouchableOpacity onPress={() => setStep("email")} style={styles.link} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.linkText}>{t("back")}</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={skip} style={styles.link} hitSlop={8} accessibilityRole="button">
                <Text style={styles.linkText}>{t("notNow")}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(15,15,13,0.45)" },
  sheet: { backgroundColor: colors.paper, paddingHorizontal: spacing.xxl, paddingTop: spacing.md, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: colors.inkSecondary, opacity: 0.5, marginBottom: spacing.md },
  head: { color: colors.ink, fontFamily: type.serif, fontSize: 30, lineHeight: 33, letterSpacing: -0.3 },
  sub: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.body, lineHeight: 22, marginTop: spacing.sm },
  input: { height: 50, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.ink, paddingHorizontal: spacing.lg, color: colors.ink, fontSize: fonts.body, marginTop: spacing.lg, fontFamily: type.sans },
  code: { fontSize: 24, letterSpacing: 8, textAlign: "center" },
  codeEmpty: { textAlign: "center" },
  msg: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small, lineHeight: 19, marginTop: spacing.sm },
  cta: { backgroundColor: colors.ink, minHeight: 52, borderRadius: radii.sm, alignItems: "center", justifyContent: "center", marginTop: spacing.lg },
  ctaText: { color: colors.paper, fontFamily: type.sansSemi, fontSize: fonts.body },
  link: { alignItems: "center", minHeight: 40, justifyContent: "center", marginTop: spacing.xs },
  linkText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small, textDecorationLine: "underline" },
});
