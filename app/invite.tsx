import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "../components/ui/Text";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { colors, fonts, layout, radii, spacing, type } from "../components/theme";
import { defineStrings, lang, locale } from "../lib/i18n";
import { useMembership } from "../lib/membership";
import { usePlus } from "../lib/plus";
import { goBack } from "../lib/nav";
import { logFunnel } from "../lib/funnel";
import { copyText } from "../modules/ig-stories";
import { supabase } from "../lib/supabase";
import { shareInvite } from "../lib/inviteShare";
import {
  applyCode,
  cleanCode,
  myReferral,
  myReferrals,
  noteShared,
  referralLink,
  useBothGetWeek,
  type ApplyResult,
  type ReferralInfo,
  type Referred,
} from "../lib/referral";

// Refer a friend (1.0.19): one friend who signs up and finishes their profile
// = one week of Danzo+ on us. No limit. Weeks add up; weeks earned while
// paying Apple start when the subscription ends. The server decides.
const t = defineStrings({
  en: {
    title: "Refer a friend",
    head: "Bring a friend.\nGet a week on us.",
    sub: "When a friend you invite signs up and finishes their profile, you get a week of Danzo+ on us. No limit: one friend, one week.",
    yourCode: "Your invite code",
    share: "Share",
    copy: "Copy link",
    copied: "Link copied. Paste it anywhere.",
    headBoth: "Bring a friend.\nYou both get a week.",
    subBoth: "When a friend you invite signs up and finishes their profile, you both get a week of Danzo+ on us. No limit: every new friend is another week, for both of you.",
    tally: (p) => `${p.n} ${p.n === 1 ? "friend" : "friends"} · ${p.w} ${p.w === 1 ? "week" : "weeks"}`,
    inviteAnother: "Invite another",
    gift: "A week on us until",
    weeksTitle: "Your weeks",
    earned: "Weeks earned",
    thisWeek: "This week on us",
    range: "{from} to {to}",
    until: "Danzo+ until",
    allWeeks: "With all your weeks together.",
    apple: "Paid through Apple until",
    after: "Then your weeks on us",
    afterVal: "{n} days, until {date}",
    waiting: "Waiting for your friend. As soon as they finish their profile, your week starts on its own.",
    friendsTitle: "Friends",
    friendsSub: "{sent} invites sent · {joined} joined",
    friendsSent: "{sent} invites sent",
    someone: "A friend",
    st_counted: "Counted · {date}",
    st_pending: "Finishing their profile",
    st_review: "Being checked",
    st_rejected: "Didn't count",
    usedOn: "Signed up {date}",
    goMap: "Open Danzo",
    haveCode: "Got an invite code?",
    codePh: "Code",
    apply: "Use code",
    r_ok: "Done. Your friend gets their week as soon as your profile is finished.",
    r_counted: "Done. Thanks for joining.",
    r_flagged: "Done. It counts after a quick check.",
    r_rejected: "This code can't be used from this phone.",
    r_invalid: "That code doesn't exist.",
    r_self: "That's your own code.",
    r_already: "You already used a code.",
    r_too_old: "Codes are for new accounts.",
    r_error: "Couldn't check the code. Try again.",
    loadFailed: "Couldn't load your link.",
    retry: "Try again",
    close: "Close",
  },
  es: {
    title: "Invita a un amigo",
    head: "Trae a un amigo.\nTe damos una semana.",
    sub: "Cuando un amigo que invitas se registra y termina su perfil, te damos una semana de Danzo+. Sin límite: un amigo, una semana.",
    yourCode: "Tu código de invitación",
    share: "Compartir",
    copy: "Copiar link",
    copied: "Link copiado. Pégalo donde quieras.",
    headBoth: "Trae a un amigo.\nLos dos reciben una semana.",
    subBoth: "Cuando un amigo que invitas se registra y termina su perfil, los dos reciben una semana de Danzo+. Sin límite: cada amigo nuevo es otra semana, para los dos.",
    tally: (p) => `${p.n} ${p.n === 1 ? "amigo" : "amigos"} · ${p.w} ${p.w === 1 ? "semana" : "semanas"}`,
    inviteAnother: "Invitar a otro",
    gift: "Una semana de nuestra parte hasta",
    weeksTitle: "Tus semanas",
    earned: "Semanas ganadas",
    thisWeek: "Esta semana va por nuestra cuenta",
    range: "{from} al {to}",
    until: "Danzo+ hasta",
    allWeeks: "Con todas tus semanas juntas.",
    apple: "Pagado con Apple hasta",
    after: "Después, tus semanas de regalo",
    afterVal: "{n} días, hasta el {date}",
    waiting: "Esperando a tu amigo. En cuanto termine su perfil, tu semana empieza sola.",
    friendsTitle: "Amigos",
    friendsSub: "{sent} invitaciones enviadas · {joined} se unieron",
    friendsSent: "{sent} invitaciones enviadas",
    someone: "Un amigo",
    st_counted: "Contó · {date}",
    st_pending: "Terminando su perfil",
    st_review: "En revisión",
    st_rejected: "No contó",
    usedOn: "Se registró el {date}",
    goMap: "Abrir Danzo",
    haveCode: "¿Tienes un código de invitación?",
    codePh: "Código",
    apply: "Usar código",
    r_ok: "Listo. Tu amigo recibe su semana en cuanto termines tu perfil.",
    r_counted: "Listo. Gracias por unirte.",
    r_flagged: "Listo. Cuenta después de una revisión rápida.",
    r_rejected: "Este código no se puede usar desde este teléfono.",
    r_invalid: "Ese código no existe.",
    r_self: "Ese es tu propio código.",
    r_already: "Ya usaste un código.",
    r_too_old: "Los códigos son para cuentas nuevas.",
    r_error: "No pudimos revisar el código. Inténtalo de nuevo.",
    loadFailed: "No pudimos cargar tu link.",
    retry: "Reintentar",
    close: "Cerrar",
  },
  de: {
    title: "Freund einladen",
    head: "Bring einen Freund mit.\nEine Woche geht auf uns.",
    sub: "Wenn sich ein Freund, den du einlädst, registriert und sein Profil fertigstellt, bekommst du eine Woche Danzo+ von uns. Ohne Limit: ein Freund, eine Woche.",
    yourCode: "Dein Einladungscode",
    share: "Teilen",
    copy: "Link kopieren",
    copied: "Link kopiert. Füg ihn ein, wo du willst.",
    headBoth: "Bring einen Freund mit.\nIhr bekommt beide eine Woche.",
    subBoth: "Wenn sich ein Freund, den du einlädst, registriert und sein Profil fertigstellt, bekommt ihr beide eine Woche Danzo+ von uns. Ohne Limit: Jeder neue Freund ist eine weitere Woche, für euch beide.",
    tally: (p) => `${p.n} ${p.n === 1 ? "Freund" : "Freunde"} · ${p.w} ${p.w === 1 ? "Woche" : "Wochen"}`,
    inviteAnother: "Noch jemanden einladen",
    gift: "Eine Woche geschenkt bis",
    weeksTitle: "Deine Wochen",
    earned: "Verdiente Wochen",
    thisWeek: "Diese Woche geht auf uns",
    range: "{from} bis {to}",
    until: "Danzo+ bis",
    allWeeks: "Mit all deinen Wochen zusammen.",
    apple: "Über Apple bezahlt bis",
    after: "Danach deine geschenkten Wochen",
    afterVal: "{n} Tage, bis {date}",
    waiting: "Wir warten auf deinen Freund. Sobald das Profil fertig ist, startet deine Woche von selbst.",
    friendsTitle: "Freunde",
    friendsSub: "{sent} Einladungen gesendet · {joined} dabei",
    friendsSent: "{sent} Einladungen gesendet",
    someone: "Ein Freund",
    st_counted: "Gezählt · {date}",
    st_pending: "Stellt das Profil fertig",
    st_review: "Wird geprüft",
    st_rejected: "Nicht gezählt",
    usedOn: "Registriert am {date}",
    goMap: "Danzo öffnen",
    haveCode: "Hast du einen Einladungscode?",
    codePh: "Code",
    apply: "Code einlösen",
    r_ok: "Fertig. Dein Freund bekommt seine Woche, sobald dein Profil fertig ist.",
    r_counted: "Fertig. Schön, dass du dabei bist.",
    r_flagged: "Fertig. Zählt nach einer kurzen Prüfung.",
    r_rejected: "Dieser Code kann auf diesem Handy nicht verwendet werden.",
    r_invalid: "Diesen Code gibt es nicht.",
    r_self: "Das ist dein eigener Code.",
    r_already: "Du hast schon einen Code verwendet.",
    r_too_old: "Codes sind nur für neue Konten.",
    r_error: "Code konnte nicht geprüft werden. Versuch es nochmal.",
    loadFailed: "Dein Link konnte nicht geladen werden.",
    retry: "Nochmal versuchen",
    close: "Schließen",
  },
  fr: {
    title: "Inviter un ami",
    head: "Invite un ami.\nOn t'offre une semaine.",
    sub: "Quand un ami que tu invites s'inscrit et termine son profil, on t'offre une semaine de Danzo+. Sans limite : un ami, une semaine.",
    yourCode: "Ton code d'invitation",
    share: "Partager",
    copy: "Copier le lien",
    copied: "Lien copié. Colle-le où tu veux.",
    headBoth: "Invite un ami.\nUne semaine offerte à chacun.",
    subBoth: "Quand un ami que tu invites s'inscrit et termine son profil, vous recevez chacun une semaine de Danzo+ offerte. Sans limite : chaque nouvel ami, c'est une semaine de plus pour vous deux.",
    tally: (p) => `${p.n} ${p.n <= 1 ? "ami" : "amis"} · ${p.w} ${p.w <= 1 ? "semaine" : "semaines"}`,
    inviteAnother: "Inviter quelqu'un d'autre",
    gift: "Une semaine offerte jusqu'au",
    weeksTitle: "Tes semaines",
    earned: "Semaines gagnées",
    thisWeek: "Cette semaine, c'est offert",
    range: "Du {from} au {to}",
    until: "Danzo+ jusqu'au",
    allWeeks: "Avec toutes tes semaines cumulées.",
    apple: "Payé via Apple jusqu'au",
    after: "Ensuite, tes semaines offertes",
    afterVal: "{n} jours, jusqu'au {date}",
    waiting: "En attente de ton ami. Dès qu'il termine son profil, ta semaine démarre toute seule.",
    friendsTitle: "Amis",
    friendsSub: "{sent} invitations envoyées · {joined} inscrits",
    friendsSent: "{sent} invitations envoyées",
    someone: "Un ami",
    st_counted: "Compté · {date}",
    st_pending: "Termine son profil",
    st_review: "En vérification",
    st_rejected: "Non compté",
    usedOn: "Inscrit le {date}",
    goMap: "Ouvrir Danzo",
    haveCode: "Tu as un code d'invitation ?",
    codePh: "Code",
    apply: "Utiliser le code",
    r_ok: "C'est fait. Ton ami reçoit sa semaine dès que ton profil est terminé.",
    r_counted: "C'est fait. Merci de nous rejoindre.",
    r_flagged: "C'est fait. Ça compte après une vérification rapide.",
    r_rejected: "Ce code ne peut pas être utilisé depuis ce téléphone.",
    r_invalid: "Ce code n'existe pas.",
    r_self: "C'est ton propre code.",
    r_already: "Tu as déjà utilisé un code.",
    r_too_old: "Les codes sont réservés aux nouveaux comptes.",
    r_error: "Impossible de vérifier le code. Réessaie.",
    loadFailed: "Impossible de charger ton lien.",
    retry: "Réessayer",
    close: "Fermer",
  },
  it: {
    title: "Invita un amico",
    head: "Porta un amico.\nUna settimana te la offriamo noi.",
    sub: "Quando un amico che inviti si iscrive e completa il profilo, ti regaliamo una settimana di Danzo+. Senza limiti: un amico, una settimana.",
    yourCode: "Il tuo codice invito",
    share: "Condividi",
    copy: "Copia link",
    copied: "Link copiato. Incollalo dove vuoi.",
    headBoth: "Porta un amico.\nUna settimana a testa.",
    subBoth: "Quando un amico che inviti si iscrive e completa il profilo, ricevete entrambi una settimana di Danzo+ offerta da noi. Senza limiti: ogni nuovo amico è un'altra settimana, per tutti e due.",
    tally: (p) => `${p.n} ${p.n === 1 ? "amico" : "amici"} · ${p.w} ${p.w === 1 ? "settimana" : "settimane"}`,
    inviteAnother: "Invita un altro",
    gift: "Una settimana offerta fino al",
    weeksTitle: "Le tue settimane",
    earned: "Settimane guadagnate",
    thisWeek: "Questa settimana la offriamo noi",
    range: "Dal {from} al {to}",
    until: "Danzo+ fino al",
    allWeeks: "Con tutte le tue settimane insieme.",
    apple: "Pagato con Apple fino al",
    after: "Poi, le tue settimane in regalo",
    afterVal: "{n} giorni, fino al {date}",
    waiting: "In attesa del tuo amico. Appena completa il profilo, la tua settimana parte da sola.",
    friendsTitle: "Amici",
    friendsSub: "{sent} inviti inviati · {joined} iscritti",
    friendsSent: "{sent} inviti inviati",
    someone: "Un amico",
    st_counted: "Conteggiato · {date}",
    st_pending: "Sta completando il profilo",
    st_review: "In verifica",
    st_rejected: "Non conteggiato",
    usedOn: "Iscritto il {date}",
    goMap: "Apri Danzo",
    haveCode: "Hai un codice invito?",
    codePh: "Codice",
    apply: "Usa codice",
    r_ok: "Fatto. Il tuo amico riceve la sua settimana appena completi il tuo profilo.",
    r_counted: "Fatto. Grazie di essere qui.",
    r_flagged: "Fatto. Vale dopo un rapido controllo.",
    r_rejected: "Questo codice non si può usare da questo telefono.",
    r_invalid: "Questo codice non esiste.",
    r_self: "È il tuo codice.",
    r_already: "Hai già usato un codice.",
    r_too_old: "I codici sono per i nuovi account.",
    r_error: "Impossibile verificare il codice. Riprova.",
    loadFailed: "Impossibile caricare il tuo link.",
    retry: "Riprova",
    close: "Chiudi",
  },
  pt: {
    title: "Convida um amigo",
    head: "Traz um amigo.\nOferecemos-te uma semana.",
    sub: "Quando um amigo que convidas se regista e termina o perfil, oferecemos-te uma semana de Danzo+. Sem limite: um amigo, uma semana.",
    yourCode: "O teu código de convite",
    share: "Partilhar",
    copy: "Copiar link",
    copied: "Link copiado. Cola-o onde quiseres.",
    headBoth: "Traz um amigo.\nOs dois ganham uma semana.",
    subBoth: "Quando um amigo que convidas se regista e termina o perfil, os dois recebem uma semana de Danzo+ oferecida por nós. Sem limite: cada amigo novo é mais uma semana, para os dois.",
    tally: (p) => `${p.n} ${p.n === 1 ? "amigo" : "amigos"} · ${p.w} ${p.w === 1 ? "semana" : "semanas"}`,
    inviteAnother: "Convidar outro",
    gift: "Uma semana oferecida até",
    weeksTitle: "As tuas semanas",
    earned: "Semanas ganhas",
    thisWeek: "Esta semana é por nossa conta",
    range: "{from} a {to}",
    until: "Danzo+ até",
    allWeeks: "Com todas as tuas semanas juntas.",
    apple: "Pago pela Apple até",
    after: "Depois, as tuas semanas oferecidas",
    afterVal: "{n} dias, até {date}",
    waiting: "À espera do teu amigo. Assim que ele terminar o perfil, a tua semana começa sozinha.",
    friendsTitle: "Amigos",
    friendsSub: "{sent} convites enviados · {joined} aderiram",
    friendsSent: "{sent} convites enviados",
    someone: "Um amigo",
    st_counted: "Contou · {date}",
    st_pending: "A terminar o perfil",
    st_review: "Em verificação",
    st_rejected: "Não contou",
    usedOn: "Registou-se a {date}",
    goMap: "Abrir Danzo",
    haveCode: "Tens um código de convite?",
    codePh: "Código",
    apply: "Usar código",
    r_ok: "Feito. O teu amigo recebe a semana dele assim que terminares o teu perfil.",
    r_counted: "Feito. Obrigado por te juntares.",
    r_flagged: "Feito. Conta depois de uma verificação rápida.",
    r_rejected: "Este código não pode ser usado neste telemóvel.",
    r_invalid: "Esse código não existe.",
    r_self: "Esse é o teu próprio código.",
    r_already: "Já usaste um código.",
    r_too_old: "Os códigos são para contas novas.",
    r_error: "Não conseguimos verificar o código. Tenta outra vez.",
    loadFailed: "Não conseguimos carregar o teu link.",
    retry: "Tentar de novo",
    close: "Fechar",
  },
});

function day(iso: string) {
  return new Date(iso).toLocaleDateString(locale, {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export default function InviteScreen() {
  const router = useRouter();
  const member = useMembership();
  const plus = usePlus();
  const [info, setInfo] = useState<ReferralInfo | null>(null);
  const [friends, setFriends] = useState<Referred[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [code, setCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const both = useBothGetWeek();
  const [gift, setGift] = useState<string | null>(null);
  const hadAccess = useRef<boolean | null>(null);
  const lastCounted = useRef<number | null>(null);

  const load = useCallback(async () => {
    const [r, f, g] = await Promise.all([myReferral(), myReferrals(), supabase.rpc("my_gift")]);
    const until = !g.error && typeof g.data === "string" ? g.data : null;
    setGift(until);
    if (until && hadAccess.current === null) logFunnel("gift_seen");
    setInfo(r);
    setFriends(f);
    setFailed(!r);
    setLoading(false);
    // A friend just counted: the week is on, refresh access everywhere
    const has = !!r?.accessUntil;
    const counted = r?.counted ?? 0;
    if (lastCounted.current !== null && counted > lastCounted.current) logFunnel("referral_counted", null, "inviter_seen");
    lastCounted.current = counted;
    if (hadAccess.current === false && has) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      member.refresh();
      plus.refresh();
    }
    hadAccess.current = has;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
    logFunnel("invite_view");
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") load();
    });
    return () => sub.remove();
  }, [load]);

  // Waiting on a friend: check every 20 seconds while this screen is open
  const waiting = !!info && info.pending > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const link = info ? referralLink(info.code) : "";

  async function onShare() {
    if (!info) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (await shareInvite("invite", info)) {
      setInfo((cur) => (cur ? { ...cur, shares: cur.shares + 1 } : cur));
    }
  }

  function onCopy() {
    if (!info) return;
    copyText(link);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    logFunnel("invite_copy");
    noteShared();
    setInfo((cur) => (cur ? { ...cur, shares: cur.shares + 1 } : cur));
    setNote(t("copied"));
  }

  async function onApply() {
    const c = cleanCode(code);
    if (!c || applying) return;
    setApplying(true);
    const r: ApplyResult = await applyCode(c);
    setApplying(false);
    logFunnel("invite_code", null, r);
    if (r === "ok" || r === "counted" || r === "flagged" || r === "already" || r === "too_old") {
      setCode("");
      setInfo((cur) => (cur ? { ...cur, canUseCode: false } : cur));
    }
    setNote(t(`r_${r}` as any));
  }

  const paying = !!info?.paidUntil;
  // Got in thanks to a friend while on the paywall
  const canOpen = !!info?.accessUntil && !member.needsPaywall && !member.exempt;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.masthead}>
        <Text style={styles.mastName}>{t("title")}</Text>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("close")}>
          <Ionicons name="close" size={24} color={colors.ink} />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
        >
          <Text style={styles.head} accessibilityRole="header">{t(both ? "headBoth" : "head")}</Text>
          <Text style={styles.sub}>{t(both ? "subBoth" : "sub")}</Text>

          {loading ? (
            <ActivityIndicator color={colors.ink} style={{ marginTop: spacing.xxl }} />
          ) : failed || !info ? (
            <View style={{ marginTop: spacing.xxl }}>
              <Text style={styles.sub}>{t("loadFailed")}</Text>
              <TouchableOpacity style={[styles.secondary, { marginTop: spacing.md }]} onPress={load}>
                <Text style={styles.secondaryText}>{t("retry")}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.codeBox}>
                <Text style={styles.codeLabel}>{t("yourCode")}</Text>
                <Text style={styles.code} selectable accessibilityLabel={info.code.split("").join(" ")}>{info.code}</Text>
                <Text style={styles.link} numberOfLines={1}>{link.replace("https://", "")}</Text>
              </View>

              <TouchableOpacity style={styles.cta} onPress={onShare} activeOpacity={0.85} accessibilityRole="button">
                <Ionicons name="share-outline" size={20} color={colors.paper} />
                <Text style={styles.ctaText}>{t(info.counted > 0 ? "inviteAnother" : "share")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondary} onPress={onCopy} activeOpacity={0.85} accessibilityRole="button">
                <Ionicons name="link-outline" size={20} color={colors.ink} />
                <Text style={styles.secondaryText}>{t("copy")}</Text>
              </TouchableOpacity>
              {note ? <Text style={styles.note} accessibilityLiveRegion="polite">{note}</Text> : null}

              {info.counted >= 1 ? (
                <Text style={styles.tally}>{t("tally", { n: info.counted, w: info.weeksEarned })}</Text>
              ) : null}

              {/* Your weeks: what you earned, the week running now, and when it all ends */}
              {info.weeksEarned > 0 || gift || info.accessUntil || (paying && info.paidUntil) ? (
              <>
              <Text style={styles.section}>{t("weeksTitle")}</Text>
              <View style={styles.list}>
                {info.weeksEarned > 0 ? <Row label={t("earned")} value={String(info.weeksEarned)} big /> : null}
                {gift ? <Row label={t("gift")} value={day(gift)} /> : null}
                {info.weekStart && info.weekEnd ? (
                  <Row label={t("thisWeek")} value={t("range", { from: day(info.weekStart), to: day(info.weekEnd) })} />
                ) : null}
                {paying && info.paidUntil ? <Row label={t("apple")} value={day(info.paidUntil)} /> : null}
                {paying && info.savedDays > 0 && info.accessUntil ? (
                  <Row label={t("after")} value={t("afterVal", { n: info.savedDays, date: day(info.accessUntil) })} />
                ) : null}
                {!paying && info.accessUntil ? (
                  <Row label={t("until")} value={day(info.accessUntil)} hint={info.weeksEarned > 1 ? t("allWeeks") : undefined} />
                ) : null}
              </View>
              </>
              ) : null}
              {info.pending > 0 && !info.accessUntil ? <Text style={styles.waiting}>{t("waiting")}</Text> : null}
              {canOpen ? (
                <TouchableOpacity style={[styles.cta, { marginTop: spacing.lg }]} onPress={() => router.replace("/(tabs)/map")}>
                  <Text style={styles.ctaText}>{t("goMap")}</Text>
                </TouchableOpacity>
              ) : null}

              {/* Friends who used the link: nothing here until there's one */}
              {friends.length > 0 ? (
              <>
              <Text style={styles.section}>{t("friendsTitle")}</Text>
              <Text style={styles.sectionSub}>{t(info.counted > 0 ? "friendsSub" : "friendsSent", { sent: Math.max(info.shares, friends.length), joined: info.counted })}</Text>
              <View style={styles.list}>
                {friends.map((f, i) => (
                  <View key={i} style={styles.friend}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.friendName}>{f.username ? `@${f.username}` : t("someone")}</Text>
                      <Text style={styles.friendSub}>{t("usedOn", { date: day(f.joinedAt) })}</Text>
                    </View>
                    <Text style={[styles.friendStatus, f.status === "counted" && styles.friendCounted]}>
                      {t(`st_${f.status}` as "st_pending", { date: f.countedAt ? day(f.countedAt) : "" })}
                    </Text>
                  </View>
                ))}
              </View>
              </>
              ) : null}
            </>
          )}

          {/* Only new accounts that haven't used a code yet (older ones can't be referred) */}
          {info?.canUseCode && (
          <View style={styles.codeEntry}>
            <Text style={styles.entryLabel}>{t("haveCode")}</Text>
            <View style={styles.entryRow}>
              <TextInput
                style={styles.input}
                value={code}
                onChangeText={(v) => setCode(cleanCode(v))}
                placeholder={t("codePh")}
                placeholderTextColor={colors.inkSecondary}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={onApply}
                maxLength={12}
                accessibilityLabel={t("haveCode")}
              />
              <TouchableOpacity style={styles.applyBtn} onPress={onApply} disabled={!code || applying} activeOpacity={0.85}>
                {applying ? <ActivityIndicator color={colors.paper} /> : <Text style={styles.applyText}>{t("apply")}</Text>}
              </TouchableOpacity>
            </View>
          </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Row({ label, value, hint, big }: { label: string; value: string; hint?: string; big?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, marginRight: spacing.md }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Text style={big ? styles.rowBig : styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  masthead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: spacing.xxl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  mastName: { color: colors.ink, fontFamily: type.serif, fontSize: 26 },
  scroll: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  head: { color: colors.ink, fontFamily: type.serif, fontSize: 44, lineHeight: 46, letterSpacing: -0.5, marginTop: spacing.xxl },
  sub: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.body, marginTop: spacing.md, lineHeight: 23 },
  tally: { color: colors.ink, fontFamily: type.serif, fontSize: 28, lineHeight: 32, marginTop: spacing.xl },
  codeBox: {
    marginTop: spacing.xxl,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.rule,
    alignItems: "center",
  },
  codeLabel: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.caption },
  code: { color: colors.ink, fontFamily: type.serif, fontSize: 52, letterSpacing: 6, marginTop: spacing.xs },
  link: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.caption, marginTop: spacing.xs },
  cta: {
    backgroundColor: colors.ink,
    minHeight: 52,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  ctaText: { color: colors.paper, fontFamily: type.sansSemi, fontSize: fonts.body },
  secondary: {
    minHeight: 52,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  secondaryText: { color: colors.ink, fontFamily: type.sansSemi, fontSize: fonts.body },
  section: { color: colors.ink, fontFamily: type.serif, fontSize: 30, marginTop: spacing.xxl },
  sectionSub: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: 2 },
  list: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.rule },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  rowLabel: { color: colors.ink, fontFamily: type.sans, fontSize: fonts.body },
  rowHint: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.caption, marginTop: 2 },
  rowValue: { color: colors.ink, fontFamily: type.sansSemi, fontSize: fonts.small, textAlign: "right", flexShrink: 1 },
  rowBig: { color: colors.ink, fontFamily: type.serif, fontSize: 28 },
  hint: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: spacing.md, lineHeight: 20 },
  waiting: {
    color: colors.ink,
    fontFamily: type.sansMedium,
    fontSize: fonts.small,
    marginTop: spacing.md,
    lineHeight: 20,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: radii.sm,
  },
  friend: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  friendName: { color: colors.ink, fontFamily: type.sansSemi, fontSize: fonts.body },
  friendSub: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.caption, marginTop: 2 },
  friendStatus: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.small, marginLeft: spacing.md },
  friendCounted: { color: colors.ink },
  codeEntry: { marginTop: spacing.xxl },
  entryLabel: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small },
  entryRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
    fontFamily: type.sansMedium,
    fontSize: fonts.body,
    letterSpacing: 2,
  },
  applyBtn: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.sm,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: { color: colors.paper, fontFamily: type.sansSemi, fontSize: fonts.small },
  note: { color: colors.ink, fontFamily: type.sans, fontSize: fonts.small, marginTop: spacing.md, lineHeight: 20 },
});
