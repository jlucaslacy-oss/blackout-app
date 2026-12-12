import CancelSheet from "../components/CancelSheet";
import { shareInvite } from "../lib/inviteShare";
import { logFunnel } from "../lib/funnel";
import { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
} from "react-native";
import { Text } from "../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { colors, spacing, fonts, radii, layout, type } from "../components/theme";
import SparkIcon from "../components/SparkIcon";
import { defineStrings, lang, locale } from "../lib/i18n";
import { usePlus, FREE_SPARKS_PER_NIGHT, lastPlusError, MONTHLY_SKU } from "../lib/plus";
import { useFreeUntil } from "../lib/freeUntil";
import { useWebPay } from "../lib/webPay";

const t = defineStrings({
  en: {
    webPay: "Pay on the web · {price}/month",
    webFine: "Web payments are processed by Stripe and renew monthly until you cancel. Cancel anytime in Danzo+ > Manage subscription.",
    webError: "Couldn't open the web payment. Try again.",
    webChecking: "Checking your payment…",
    headDefault: "More sparks.\nMore time to meet.",
    headLimit: "You used your {n} sparks tonight.",
    headNote: "Say something with your spark.",
    headBoost: "Be the first face they see.",
    unlimited: "Unlimited sparks",
    unlimitedSub: "Send as many as you want.",
    longer: "Matches last 48 hours",
    longerSub: "Instead of 24. More time to make plans.",
    note: "Add a note to your spark",
    noteSub: "\"Love your jacket.\" Only they see it.",
    boost: "1 boost a week",
    boostSub: "Show first in an event's list for 30 minutes.",
    subscribe: "Subscribe · {price}/week",
    subscribeNoPrice: "Subscribe weekly",
    freeUntil: "Danzo is free for you until {date}.",
    subscribeMonth: "Subscribe · {price}/month",
    subscribeMonthNoPrice: "Subscribe monthly",
    fineMonth:
      "Auto-renews every month until canceled. Cancel anytime in your Apple ID settings at least 24 hours before the end of the period. Payment is charged to your Apple ID.",
    restore: "Restore purchase",
    fine:
      "Auto-renews every week until canceled. Cancel anytime in your Apple ID settings at least 24 hours before the end of the period. Payment is charged to your Apple ID.",
    terms: "Terms of Use",
    privacy: "Privacy",
    activeTitle: "You have Danzo+",
    activeUntil: "Renews or ends on {date}.",
    manage: "Manage subscription",
    done: "Done",
    welcome: "Welcome to Danzo+",
    welcomeSub: "Unlimited sparks are on. Go meet someone.",
    pending: "Your purchase is waiting for approval. Danzo+ turns on as soon as it goes through.",
    failed: "Couldn't complete the purchase. Try again.",
    restored: "Danzo+ restored.",
    nothing: "No Danzo+ subscription found for this Apple ID.",
  },
  es: {
    webPay: "Pagar en la web · {price}/mes",
    webFine: "El pago web lo procesa Stripe y se renueva cada mes hasta que lo canceles. Cancela cuando quieras en Danzo+ > Administrar suscripción.",
    webError: "No se pudo abrir el pago web. Intenta de nuevo.",
    webChecking: "Revisando tu pago…",
    headDefault: "Más sparks.\nMás tiempo para conocerse.",
    headLimit: "Ya usaste tus {n} sparks de hoy.",
    headNote: "Di algo con tu spark.",
    headBoost: "Sé la primera cara que vean.",
    unlimited: "Sparks ilimitados",
    unlimitedSub: "Manda todos los que quieras.",
    longer: "Los matches duran 48 horas",
    longerSub: "En vez de 24. Más tiempo para hacer planes.",
    note: "Agrega una nota a tu spark",
    noteSub: "\"Me encanta tu chamarra.\" Solo esa persona la ve.",
    boost: "1 boost a la semana",
    boostSub: "Sal primero en la lista del evento por 30 minutos.",
    subscribe: "Suscribirme · {price}/semana",
    subscribeNoPrice: "Suscribirme por semana",
    freeUntil: "Danzo es gratis para ti hasta el {date}.",
    subscribeMonth: "Suscribirme · {price}/mes",
    subscribeMonthNoPrice: "Suscribirme por mes",
    fineMonth:
      "Se renueva cada mes hasta que la canceles. Cancela cuando quieras en los ajustes de tu Apple ID al menos 24 horas antes de que termine el periodo. El cobro se hace a tu Apple ID.",
    restore: "Restaurar compra",
    fine:
      "Se renueva cada semana hasta que la canceles. Cancela cuando quieras en los ajustes de tu Apple ID al menos 24 horas antes de que termine el periodo. El cobro se hace a tu Apple ID.",
    terms: "Términos de uso",
    privacy: "Privacidad",
    activeTitle: "Tienes Danzo+",
    activeUntil: "Se renueva o termina el {date}.",
    manage: "Administrar suscripción",
    done: "Listo",
    welcome: "Bienvenido a Danzo+",
    welcomeSub: "Ya tienes sparks ilimitados. Ve a conocer a alguien.",
    pending: "Tu compra está esperando aprobación. Danzo+ se activa en cuanto pase.",
    failed: "No se pudo completar la compra. Inténtalo de nuevo.",
    restored: "Danzo+ restaurado.",
    nothing: "No encontramos una suscripción de Danzo+ en este Apple ID.",
  },
  de: {
    webPay: "Im Web bezahlen · {price}/Monat",
    webFine: "Webzahlungen wickelt Stripe ab; sie verlängern sich monatlich, bis du kündigst. Kündigen jederzeit unter Danzo+ > Abo verwalten.",
    webError: "Die Webzahlung ließ sich nicht öffnen. Versuch es nochmal.",
    webChecking: "Zahlung wird geprüft…",
    headDefault: "Mehr Sparks.\nMehr Zeit zum Kennenlernen.",
    headLimit: "Du hast deine {n} Sparks für heute Abend verbraucht.",
    headNote: "Sag etwas mit deinem Spark.",
    headBoost: "Sei das erste Gesicht, das sie sehen.",
    unlimited: "Unbegrenzte Sparks",
    unlimitedSub: "Schick so viele, wie du willst.",
    longer: "Matches halten 48 Stunden",
    longerSub: "Statt 24. Mehr Zeit, um Pläne zu machen.",
    note: "Füg deinem Spark eine Notiz hinzu",
    noteSub: "\"Coole Jacke.\" Nur diese Person sieht sie.",
    boost: "1 Boost pro Woche",
    boostSub: "Erscheine 30 Minuten lang ganz oben in der Liste eines Events.",
    subscribe: "Abonnieren · {price}/Woche",
    subscribeNoPrice: "Wöchentlich abonnieren",
    freeUntil: "Danzo ist für dich bis zum {date} kostenlos.",
    subscribeMonth: "Abonnieren · {price}/Monat",
    subscribeMonthNoPrice: "Monatlich abonnieren",
    fineMonth:
      "Verlängert sich automatisch jeden Monat, bis du kündigst. Du kannst jederzeit in deinen Apple-ID-Einstellungen kündigen, mindestens 24 Stunden vor Ende des Zeitraums. Die Zahlung wird über deine Apple-ID abgerechnet.",
    restore: "Kauf wiederherstellen",
    fine:
      "Verlängert sich automatisch jede Woche, bis du kündigst. Du kannst jederzeit in deinen Apple-ID-Einstellungen kündigen, mindestens 24 Stunden vor Ende des Zeitraums. Die Zahlung wird über deine Apple-ID abgerechnet.",
    terms: "Nutzungsbedingungen",
    privacy: "Datenschutz",
    activeTitle: "Du hast Danzo+",
    activeUntil: "Verlängert sich oder endet am {date}.",
    manage: "Abo verwalten",
    done: "Fertig",
    welcome: "Willkommen bei Danzo+",
    welcomeSub: "Unbegrenzte Sparks sind aktiv. Geh und lern jemanden kennen.",
    pending: "Dein Kauf wartet auf Freigabe. Danzo+ wird aktiviert, sobald er durch ist.",
    failed: "Der Kauf konnte nicht abgeschlossen werden. Versuch es noch mal.",
    restored: "Danzo+ wiederhergestellt.",
    nothing: "Für diese Apple-ID wurde kein Danzo+ Abo gefunden.",
  },
  fr: {
    webPay: "Payer sur le web · {price}/mois",
    webFine: "Les paiements web sont traités par Stripe et se renouvellent chaque mois jusqu'à résiliation. Résilie à tout moment dans Danzo+ > Gérer l'abonnement.",
    webError: "Impossible d'ouvrir le paiement web. Réessaie.",
    webChecking: "Vérification du paiement…",
    headDefault: "Plus de sparks.\nPlus de temps pour se rencontrer.",
    headLimit: "Tu as utilisé tes {n} sparks de ce soir.",
    headNote: "Dis quelque chose avec ton spark.",
    headBoost: "Sois le premier visage qu'on voit.",
    unlimited: "Sparks illimités",
    unlimitedSub: "Envoies-en autant que tu veux.",
    longer: "Les matchs durent 48 heures",
    longerSub: "Au lieu de 24. Plus de temps pour faire des plans.",
    note: "Ajoute un mot à ton spark",
    noteSub: "« J'adore ta veste. » Seule cette personne le voit.",
    boost: "1 boost par semaine",
    boostSub: "Apparais en premier dans la liste d'un événement pendant 30 minutes.",
    subscribe: "S'abonner · {price}/semaine",
    subscribeNoPrice: "S'abonner à la semaine",
    freeUntil: "Danzo est gratuit pour toi jusqu'au {date}.",
    subscribeMonth: "S'abonner · {price}/mois",
    subscribeMonthNoPrice: "S'abonner au mois",
    fineMonth:
      "Renouvellement automatique chaque mois jusqu'à résiliation. Annule à tout moment dans les réglages de ton identifiant Apple, au moins 24 heures avant la fin de la période. Le paiement est débité sur ton identifiant Apple.",
    restore: "Restaurer l'achat",
    fine:
      "Renouvellement automatique chaque semaine jusqu'à résiliation. Annule à tout moment dans les réglages de ton identifiant Apple, au moins 24 heures avant la fin de la période. Le paiement est débité sur ton identifiant Apple.",
    terms: "Conditions d'utilisation",
    privacy: "Confidentialité",
    activeTitle: "Tu as Danzo+",
    activeUntil: "Se renouvelle ou se termine le {date}.",
    manage: "Gérer l'abonnement",
    done: "OK",
    welcome: "Bienvenue dans Danzo+",
    welcomeSub: "Les sparks illimités sont activés. Va rencontrer quelqu'un.",
    pending: "Ton achat attend une approbation. Danzo+ s'active dès qu'il est validé.",
    failed: "Impossible de finaliser l'achat. Réessaie.",
    restored: "Danzo+ restauré.",
    nothing: "Aucun abonnement Danzo+ trouvé pour cet identifiant Apple.",
  },
  it: {
    webPay: "Paga sul web · {price}/mese",
    webFine: "I pagamenti web sono gestiti da Stripe e si rinnovano ogni mese finché non disdici. Disdici quando vuoi da Danzo+ > Gestisci abbonamento.",
    webError: "Impossibile aprire il pagamento web. Riprova.",
    webChecking: "Verifica del pagamento…",
    headDefault: "Più spark.\nPiù tempo per conoscersi.",
    headLimit: "Hai usato i tuoi {n} spark di stasera.",
    headNote: "Di' qualcosa con il tuo spark.",
    headBoost: "Sii il primo volto che vedono.",
    unlimited: "Spark illimitati",
    unlimitedSub: "Mandane quanti ne vuoi.",
    longer: "I match durano 48 ore",
    longerSub: "Invece di 24. Più tempo per fare piani.",
    note: "Aggiungi una nota al tuo spark",
    noteSub: "\"Adoro la tua giacca.\" La vede solo quella persona.",
    boost: "1 boost a settimana",
    boostSub: "Appari per primo nella lista di un evento per 30 minuti.",
    subscribe: "Abbonati · {price}/settimana",
    subscribeNoPrice: "Abbonamento settimanale",
    freeUntil: (p) =>
      `Danzo è gratis per te fino ${/^(8|11)\b/.test(String(p.date)) ? "all'" : "al "}${p.date}.`,
    subscribeMonth: "Abbonati · {price}/mese",
    subscribeMonthNoPrice: "Abbonamento mensile",
    fineMonth:
      "Si rinnova automaticamente ogni mese fino alla disdetta. Puoi disdire quando vuoi nelle impostazioni del tuo ID Apple, almeno 24 ore prima della fine del periodo. Il pagamento viene addebitato sul tuo ID Apple.",
    restore: "Ripristina acquisto",
    fine:
      "Si rinnova automaticamente ogni settimana fino alla disdetta. Puoi disdire quando vuoi nelle impostazioni del tuo ID Apple, almeno 24 ore prima della fine del periodo. Il pagamento viene addebitato sul tuo ID Apple.",
    terms: "Condizioni d'uso",
    privacy: "Privacy",
    activeTitle: "Hai Danzo+",
    activeUntil: (p) =>
      `Si rinnova o termina ${/^(8|11)\b/.test(String(p.date)) ? "l'" : "il "}${p.date}.`,
    manage: "Gestisci abbonamento",
    done: "Fatto",
    welcome: "Benvenuto in Danzo+",
    welcomeSub: "Gli spark illimitati sono attivi. Vai a conoscere qualcuno.",
    pending: "Il tuo acquisto è in attesa di approvazione. Danzo+ si attiva appena viene confermato.",
    failed: "Impossibile completare l'acquisto. Riprova.",
    restored: "Danzo+ ripristinato.",
    nothing: "Nessun abbonamento Danzo+ trovato per questo ID Apple.",
  },
  pt: {
    webPay: "Pagar na web · {price}/mês",
    webFine: "Os pagamentos web são processados pela Stripe e renovam-se todos os meses até cancelares. Cancela quando quiseres em Danzo+ > Gerir subscrição.",
    webError: "Não foi possível abrir o pagamento web. Tenta outra vez.",
    webChecking: "A verificar o pagamento…",
    headDefault: "Mais sparks.\nMais tempo para se conhecerem.",
    headLimit: "Já usaste os teus {n} sparks desta noite.",
    headNote: "Diz algo com o teu spark.",
    headBoost: "Sê a primeira cara que veem.",
    unlimited: "Sparks ilimitados",
    unlimitedSub: "Envia quantos quiseres.",
    longer: "Os matches duram 48 horas",
    longerSub: "Em vez de 24. Mais tempo para fazer planos.",
    note: "Junta uma nota ao teu spark",
    noteSub: "\"Adoro o teu casaco.\" Só essa pessoa a vê.",
    boost: "1 boost por semana",
    boostSub: "Aparece primeiro na lista de um evento durante 30 minutos.",
    subscribe: "Subscrever · {price}/semana",
    subscribeNoPrice: "Subscrever por semana",
    freeUntil: "O Danzo é grátis para ti até {date}.",
    subscribeMonth: "Subscrever · {price}/mês",
    subscribeMonthNoPrice: "Subscrever por mês",
    fineMonth:
      "Renova-se automaticamente todos os meses até cancelares. Cancela quando quiseres nas definições do teu ID Apple, pelo menos 24 horas antes do fim do período. O pagamento é cobrado no teu ID Apple.",
    restore: "Restaurar compra",
    fine:
      "Renova-se automaticamente todas as semanas até cancelares. Cancela quando quiseres nas definições do teu ID Apple, pelo menos 24 horas antes do fim do período. O pagamento é cobrado no teu ID Apple.",
    terms: "Termos de utilização",
    privacy: "Privacidade",
    activeTitle: "Tens o Danzo+",
    activeUntil: "Renova-se ou termina a {date}.",
    manage: "Gerir subscrição",
    done: "Feito",
    welcome: "Bem-vindo ao Danzo+",
    welcomeSub: "Os sparks ilimitados estão ativos. Vai conhecer alguém.",
    pending: "A tua compra está a aguardar aprovação. O Danzo+ ativa-se assim que for aprovada.",
    failed: "Não foi possível concluir a compra. Tenta de novo.",
    restored: "Danzo+ restaurado.",
    nothing: "Não encontrámos nenhuma subscrição do Danzo+ neste ID Apple.",
  },
});

type Reason = "limit" | "note" | "boost" | undefined;

export default function PlusScreen() {
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { info, price, mainSku, buy, restore, manage, refresh } = usePlus();
  const web = useWebPay(async () => (await refresh()).active, t("webError"), "plus");
  const monthlyOnly = mainSku === MONTHLY_SKU;
  const freeUntil = useFreeUntil();
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);
  const [justBought, setJustBought] = useState(false);
  const [cancelSheet, setCancelSheet] = useState(false);

  const head =
    (reason as Reason) === "limit" ? t("headLimit", { n: FREE_SPARKS_PER_NIGHT })
    : reason === "note" ? t("headNote")
    : reason === "boost" ? t("headBoost")
    : t("headDefault");

  useEffect(() => {
    logFunnel("paywall_view", null, `plus:${reason ?? "default"}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    if (!info.active) logFunnel("paywall_close", null, "plus");
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/map");
  };

  async function onBuy() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBusy("buy");
    logFunnel("purchase_start", null, "plus");
    const r = await buy();
    logFunnel(r === "ok" ? "purchase_ok" : r === "cancelled" ? "purchase_cancel" : r === "pending" ? "purchase_pending" : "purchase_error", null, r === "error" ? (lastPlusError() ?? undefined) : "plus");
    setBusy(null);
    if (r === "ok") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setJustBought(true);
    } else if (r === "cancelled") setCancelSheet(true);
    else if (r === "pending") Alert.alert("Danzo+", t("pending"));
    else if (r === "error") {
      const why = lastPlusError();
      Alert.alert("Danzo+", t("failed") + (why ? `\n\n(${why})` : ""));
    }
  }

  async function onRestore() {
    setBusy("restore");
    const ok = await restore();
    setBusy(null);
    Alert.alert("Danzo+", ok ? t("restored") : t("nothing"));
  }

  const until = info.plusUntil
    ? new Date(info.plusUntil).toLocaleDateString(locale, { month: "long", day: "numeric" })
    : "";

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.top}>
        <TouchableOpacity onPress={close} hitSlop={12} accessibilityLabel={t("done")}>
          <Ionicons name="close" size={28} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.brand}>
          <Text style={styles.wordmarkText}>Danzo+</Text>
        </View>

        {info.active || justBought ? (
          <>
            <Text style={styles.head}>{justBought ? t("welcome") : t("activeTitle")}</Text>
            <Text style={styles.sub}>{justBought ? t("welcomeSub") : t("activeUntil", { date: until })}</Text>
          </>
        ) : (
          <>
            <Text style={styles.head}>{head}</Text>
            {freeUntil ? <Text style={styles.sub}>{t("freeUntil", { date: freeUntil })}</Text> : null}
          </>
        )}

        <View style={styles.list}>
          <Feature icon={<SparkIcon size={30} />} title={t("unlimited")} sub={t("unlimitedSub")} />
          <Feature icon={<Round name="time" />} title={t("longer")} sub={t("longerSub")} />
          <Feature icon={<Round name="chatbubble" />} title={t("note")} sub={t("noteSub")} />
          <Feature icon={<Round name="trending-up" />} title={t("boost")} sub={t("boostSub")} />
        </View>
      </ScrollView>

      <View style={styles.bottom}>
        {info.active || justBought ? (
          <>
            <TouchableOpacity style={styles.cta} onPress={close} activeOpacity={0.85}>
              <Text style={styles.ctaText}>{t("done")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => {
              // Paid on the web: the Stripe portal; otherwise Apple's page
              if (web.plan.hasWeb) web.portal();
              else {
                logFunnel("manage_subscription_tap");
                manage();
              }
            }} style={styles.linkBtn}>
              <Text style={styles.link}>{t("manage")}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity style={styles.cta} onPress={onBuy} disabled={!!busy} activeOpacity={0.85}>
              {busy === "buy" ? (
                <ActivityIndicator color={colors.background} />
              ) : (
                <Text style={styles.ctaText}>
                  {monthlyOnly
                    ? price ? t("subscribeMonth", { price }) : t("subscribeMonthNoPrice")
                    : price ? t("subscribe", { price }) : t("subscribeNoPrice")}
                </Text>
              )}
            </TouchableOpacity>
            {web.plan.on && web.plan.price ? (
              <TouchableOpacity style={styles.webBtn} onPress={web.pay} disabled={!!busy || web.busy || web.waiting} activeOpacity={0.85} accessibilityRole="button">
                {web.busy || web.waiting ? (
                  <ActivityIndicator color={colors.text} accessibilityLabel={t("webChecking")} />
                ) : (
                  <Text style={styles.webText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t("webPay", { price: web.plan.price })}</Text>
                )}
              </TouchableOpacity>
            ) : null}
            <Text style={styles.fine}>{t(monthlyOnly ? "fineMonth" : "fine")}</Text>
            {web.plan.on && web.plan.price ? <Text style={styles.fine}>{t("webFine")}</Text> : null}
            <View style={styles.links}>
              <TouchableOpacity onPress={onRestore} disabled={!!busy}>
                {busy === "restore" ? <ActivityIndicator color={colors.textMuted} /> : <Text style={styles.link}>{t("restore")}</Text>}
              </TouchableOpacity>
              <Text style={styles.dot}>·</Text>
              <TouchableOpacity onPress={() => router.push("/terms")}>
                <Text style={styles.link}>{t("terms")}</Text>
              </TouchableOpacity>
              <Text style={styles.dot}>·</Text>
              <TouchableOpacity onPress={() => router.push("/privacy")}>
                <Text style={styles.link}>{t("privacy")}</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
      <CancelSheet
        visible={cancelSheet}
        bestFriend={false}
        onInvite={async () => {
          if (await shareInvite("cancel")) setCancelSheet(false);
        }}
        onClose={() => setCancelSheet(false)}
        onRestore={() => {
          setCancelSheet(false);
          onRestore();
        }}
        onRetry={() => {
          setCancelSheet(false);
          setTimeout(onBuy, 400);
        }}
      />
    </SafeAreaView>
  );
}

function Round({ name }: { name: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.round}>
      <Ionicons name={name} size={17} color={colors.background} />
    </View>
  );
}

function Feature({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <View style={styles.feature}>
      {icon}
      <View style={{ flex: 1 }}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureSub}>{sub}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmarkText: { color: colors.text, fontFamily: type.serif, fontSize: 34, lineHeight: 37 },
  container: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  scroll: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  brand: { flexDirection: "row", alignItems: "center", marginTop: spacing.lg },
  wordmark: { width: 150, height: 28 },
  plus: { color: colors.text, fontSize: 38, fontWeight: "900", marginLeft: 6, marginTop: -6 },
  head: {
    color: colors.text,
    fontSize: 39, fontFamily: type.serif,
    lineHeight: 38,
    marginTop: spacing.xxxl,
  },
  sub: { color: colors.textSecondary, fontSize: fonts.body, marginTop: spacing.md, lineHeight: 22 },
  list: { marginTop: spacing.xxxl, gap: spacing.xxl },
  feature: { flexDirection: "row", gap: spacing.lg, alignItems: "flex-start" },
  round: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "800" },
  featureSub: { color: colors.textMuted, fontSize: fonts.small, marginTop: 3, lineHeight: 19 },
  bottom: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  cta: {
    backgroundColor: colors.text,
    minHeight: 54,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: colors.background, fontSize: fonts.body, fontWeight: "800" },
  webBtn: {
    minHeight: 50,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  webText: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  fine: { color: colors.textDim, fontSize: 11, lineHeight: 15, textAlign: "center", marginTop: spacing.md },
  links: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  linkBtn: { alignItems: "center", marginTop: spacing.lg },
  link: { color: colors.textSecondary, fontSize: fonts.caption, fontWeight: "600" },
  dot: { color: colors.textDim, fontSize: fonts.caption },
});
