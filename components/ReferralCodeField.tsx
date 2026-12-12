import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "./ui/Text";
import { colors, fonts, radii, spacing, type } from "./theme";
import { defineStrings } from "../lib/i18n";
import { logFunnel } from "../lib/funnel";
import {
  applyCode,
  cleanCode,
  clearPendingCode,
  isCodeAccepted,
  lastAppliedCode,
  onCodeResult,
  pendingCode,
  rememberResult,
  savePendingCode,
  useBothGetWeek,
  type ApplyResult,
} from "../lib/referral";

// "Invite code (optional)" (1.0.20): in sign-up and on the paywall. Filled in
// when the person came through an invite link. Says clearly if it worked.
const t = defineStrings({
  en: {
    label: "Invite code (optional)",
    hint: "Did a friend invite you? Add their code.",
    placeholder: "Code",
    use: "Use code",
    accepted: "Code {code} added. It counts for your friend when you finish your profile with a photo.",
    acceptedBoth: "Code {code} added. You both get a week when you finish your profile with a photo.",
    r_invalid: "That code doesn't exist. Check it or leave it empty.",
    r_self: "That's your own code.",
    r_already: "This account already used a code.",
    r_too_old: "Codes are only for new accounts.",
    r_rejected: "This code can't be used from this phone.",
    r_error: "No connection. We saved the code and will try again.",
  },
  es: {
    label: "Código de invitación (opcional)",
    hint: "¿Te invitó un amigo? Pon su código.",
    placeholder: "Código",
    use: "Usar código",
    accepted: "Código {code} agregado. Le cuenta a tu amigo cuando termines tu perfil con foto.",
    acceptedBoth: "Código {code} agregado. Los dos reciben una semana cuando termines tu perfil con foto.",
    r_invalid: "Ese código no existe. Revísalo o déjalo vacío.",
    r_self: "Ese es tu propio código.",
    r_already: "Esta cuenta ya usó un código.",
    r_too_old: "Los códigos son solo para cuentas nuevas.",
    r_rejected: "Este código no se puede usar desde este teléfono.",
    r_error: "Sin conexión. Guardamos el código y lo intentamos otra vez.",
  },
  de: {
    label: "Einladungscode (optional)",
    hint: "Hat dich ein Freund eingeladen? Gib seinen Code ein.",
    placeholder: "Code",
    use: "Code verwenden",
    accepted: "Code {code} hinzugefügt. Er zählt für deinen Freund, sobald du dein Profil mit Foto fertig hast.",
    acceptedBoth: "Code {code} hinzugefügt. Ihr bekommt beide eine Woche, sobald du dein Profil mit Foto fertig hast.",
    r_invalid: "Diesen Code gibt es nicht. Prüf ihn oder lass das Feld leer.",
    r_self: "Das ist dein eigener Code.",
    r_already: "Dieses Konto hat schon einen Code verwendet.",
    r_too_old: "Codes gibt es nur für neue Konten.",
    r_rejected: "Dieser Code kann auf diesem Handy nicht verwendet werden.",
    r_error: "Keine Verbindung. Wir haben den Code gespeichert und versuchen es nochmal.",
  },
  fr: {
    label: "Code d'invitation (facultatif)",
    hint: "Un ami t'a invité ? Ajoute son code.",
    placeholder: "Code",
    use: "Utiliser le code",
    accepted: "Code {code} ajouté. Il compte pour ton ami quand tu termines ton profil avec une photo.",
    acceptedBoth: "Code {code} ajouté. Vous recevez tous les deux une semaine quand tu termines ton profil avec une photo.",
    r_invalid: "Ce code n'existe pas. Vérifie-le ou laisse vide.",
    r_self: "C'est ton propre code.",
    r_already: "Ce compte a déjà utilisé un code.",
    r_too_old: "Les codes sont réservés aux nouveaux comptes.",
    r_rejected: "Ce code ne peut pas être utilisé depuis ce téléphone.",
    r_error: "Pas de connexion. On a gardé le code et on réessaie.",
  },
  it: {
    label: "Codice invito (facoltativo)",
    hint: "Ti ha invitato un amico? Inserisci il suo codice.",
    placeholder: "Codice",
    use: "Usa codice",
    accepted: "Codice {code} aggiunto. Vale per il tuo amico quando completi il profilo con una foto.",
    acceptedBoth: "Codice {code} aggiunto. Ricevete entrambi una settimana quando completi il profilo con una foto.",
    r_invalid: "Questo codice non esiste. Controllalo o lascia vuoto.",
    r_self: "È il tuo codice.",
    r_already: "Questo account ha già usato un codice.",
    r_too_old: "I codici sono solo per i nuovi account.",
    r_rejected: "Questo codice non si può usare da questo telefono.",
    r_error: "Nessuna connessione. Abbiamo salvato il codice e riproveremo.",
  },
  pt: {
    label: "Código de convite (opcional)",
    hint: "Um amigo convidou-te? Põe o código dele.",
    placeholder: "Código",
    use: "Usar código",
    accepted: "Código {code} adicionado. Conta para o teu amigo quando terminares o perfil com foto.",
    acceptedBoth: "Código {code} adicionado. Os dois recebem uma semana quando terminares o perfil com foto.",
    r_invalid: "Esse código não existe. Confirma-o ou deixa em branco.",
    r_self: "Esse é o teu próprio código.",
    r_already: "Esta conta já usou um código.",
    r_too_old: "Os códigos são só para contas novas.",
    r_rejected: "Este código não pode ser usado neste telemóvel.",
    r_error: "Sem ligação. Guardámos o código e vamos tentar outra vez.",
  },
});

export type ReferralCodeHandle = {
  // Send whatever is typed. false: show the message and stay on the screen
  // (only the first time for the same code, so it never blocks signing up).
  submit: () => Promise<boolean>;
};

export default forwardRef<ReferralCodeHandle, { light?: boolean; onFocus?: () => void }>(function ReferralCodeField(
  { light = false, onFocus },
  handle
) {
  const both = useBothGetWeek();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [accepted, setAccepted] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const warned = useRef<string | null>(null);
  const sending = useRef<Promise<ApplyResult> | null>(null);

  // What came through a link, and what happened with it
  const read = useCallback(async () => {
    const last = await lastAppliedCode();
    if (last && isCodeAccepted(last.result)) {
      setAccepted(last.code);
      setReady(true);
      return;
    }
    const waiting = await pendingCode();
    const c = waiting ?? last?.code ?? null;
    if (c) setCode((cur) => cur || c);
    if (last && last.code === c) setResult(last.result);
    setReady(true);
  }, []);
  useEffect(() => {
    read();
    return onCodeResult(read);
  }, [read]);

  function send(): Promise<ApplyResult> {
    if (sending.current) return sending.current;
    const c = cleanCode(code);
    const run = (async () => {
      setBusy(true);
      const r = await applyCode(c);
      logFunnel("invite_code", null, r);
      if (r === "error") await savePendingCode(c);
      else if ((await pendingCode()) === c) await clearPendingCode();
      await rememberResult(c, r);
      setResult(r);
      setBusy(false);
      return r;
    })();
    sending.current = run;
    run.finally(() => {
      sending.current = null;
    });
    return run;
  }

  useImperativeHandle(handle, () => ({
    async submit() {
      const c = cleanCode(code);
      if (accepted || !c || warned.current === c) return true;
      const r = await send();
      if (isCodeAccepted(r) || r === "error") return true;
      warned.current = c;
      return false;
    },
  }));

  if (!ready) return null;
  const ink = light ? colors.ink : colors.text;
  const soft = light ? colors.inkSecondary : colors.textSecondary;

  if (accepted) {
    return (
      <View style={[styles.box, { borderColor: ink }]} accessibilityLiveRegion="polite">
        <Text style={[styles.done, { color: ink }]}>{t(both ? "acceptedBoth" : "accepted", { code: accepted })}</Text>
      </View>
    );
  }
  const message = result && !isCodeAccepted(result) ? t(`r_${result}` as "r_invalid") : null;
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: ink }]}>{t("label")}</Text>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { borderColor: ink, color: ink }]}
          value={code}
          onChangeText={(v) => {
            setCode(cleanCode(v));
            setResult(null);
          }}
          placeholder={t("placeholder")}
          placeholderTextColor={soft}
          onFocus={onFocus}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => code && send()}
          maxLength={12}
          accessibilityLabel={t("label")}
        />
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: ink, opacity: code ? 1 : 0.4 }]}
          onPress={() => send()}
          disabled={!code || busy}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {busy ? (
            <ActivityIndicator color={light ? colors.paper : colors.background} />
          ) : (
            <Text style={[styles.btnText, { color: light ? colors.paper : colors.background }]}>{t("use")}</Text>
          )}
        </TouchableOpacity>
      </View>
      <Text style={[styles.note, { color: message ? ink : soft }]} accessibilityLiveRegion="polite">
        {message ?? t("hint")}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md, marginBottom: spacing.md },
  label: { fontFamily: type.sansSemi, fontSize: fonts.small },
  row: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    fontFamily: type.sansMedium,
    fontSize: fonts.body,
    letterSpacing: 2,
  },
  btn: { minHeight: 48, paddingHorizontal: spacing.lg, borderRadius: radii.sm, alignItems: "center", justifyContent: "center" },
  btnText: { fontFamily: type.sansSemi, fontSize: fonts.small },
  note: { fontFamily: type.sans, fontSize: fonts.small, lineHeight: 20, marginTop: spacing.sm },
  box: { marginTop: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderRadius: radii.sm, padding: spacing.md },
  done: { fontFamily: type.sansMedium, fontSize: fonts.small, lineHeight: 20 },
});
