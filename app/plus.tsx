import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { colors, spacing, fonts, radii, layout } from "../components/theme";
import SparkIcon from "../components/SparkIcon";
import { defineStrings, lang } from "../lib/i18n";
import { usePlus, FREE_SPARKS_PER_NIGHT, lastPlusError } from "../lib/plus";

const t = defineStrings({
  en: {
    headDefault: "More sparks.\nMore time to meet.",
    headLimit: "You used your {n} sparks tonight.",
    headNote: "Say something with your spark.",
    headBoost: "Be the first face they see.",
    headAnywhere: "Spark anyone, anywhere.",
    headPost: "Post from anywhere.",
    anywhere: "Spark and post at any event",
    anywhereSub: "Even when you're not there. Anywhere in the world.",
    unlimited: "Unlimited sparks",
    unlimitedSub: "Free has {n} a night.",
    longer: "Matches last 48 hours",
    longerSub: "Instead of 24. More time to make plans.",
    note: "Add a note to your spark",
    noteSub: "\"Love your jacket.\" Only they see it.",
    boost: "1 boost a week",
    boostSub: "Show first in an event's list for 30 minutes.",
    subscribe: "Subscribe · {price}/week",
    subscribeNoPrice: "Subscribe · $9.99/week",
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
    headDefault: "Más sparks.\nMás tiempo para conocerse.",
    headLimit: "Ya usaste tus {n} sparks de hoy.",
    headNote: "Di algo con tu spark.",
    headBoost: "Sé la primera cara que vean.",
    headAnywhere: "Manda sparks a quien sea, donde sea.",
    headPost: "Sube fotos desde donde sea.",
    anywhere: "Sparks y fotos en cualquier evento",
    anywhereSub: "Aunque no estés ahí. En cualquier parte del mundo.",
    unlimited: "Sparks ilimitados",
    unlimitedSub: "Gratis tienes {n} por noche.",
    longer: "Los matches duran 48 horas",
    longerSub: "En vez de 24. Más tiempo para hacer planes.",
    note: "Agrega una nota a tu spark",
    noteSub: "\"Me encanta tu chamarra.\" Solo esa persona la ve.",
    boost: "1 boost a la semana",
    boostSub: "Sal primero en la lista del evento por 30 minutos.",
    subscribe: "Suscribirme · {price}/semana",
    subscribeNoPrice: "Suscribirme · $9.99/semana",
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
});

type Reason = "limit" | "note" | "boost" | "anywhere" | "post" | undefined;

export default function PlusScreen() {
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { info, price, buy, restore, manage } = usePlus();
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);
  const [justBought, setJustBought] = useState(false);

  const head =
    (reason as Reason) === "limit" ? t("headLimit", { n: FREE_SPARKS_PER_NIGHT })
    : reason === "note" ? t("headNote")
    : reason === "boost" ? t("headBoost")
    : reason === "anywhere" ? t("headAnywhere")
    : reason === "post" ? t("headPost")
    : t("headDefault");

  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/map"));

  async function onBuy() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBusy("buy");
    const r = await buy();
    setBusy(null);
    if (r === "ok") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setJustBought(true);
    } else if (r === "pending") Alert.alert("Danzo+", t("pending"));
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
    ? new Date(info.plusUntil).toLocaleDateString(lang === "es" ? "es-MX" : "en-US", { month: "long", day: "numeric" })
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
          <Image source={require("../assets/wordmark.png")} style={styles.wordmark} resizeMode="contain" />
          <Text style={styles.plus}>+</Text>
        </View>

        {info.active || justBought ? (
          <>
            <Text style={styles.head}>{justBought ? t("welcome") : t("activeTitle")}</Text>
            <Text style={styles.sub}>{justBought ? t("welcomeSub") : t("activeUntil", { date: until })}</Text>
          </>
        ) : (
          <Text style={styles.head}>{head}</Text>
        )}

        <View style={styles.list}>
          <Feature icon={<SparkIcon size={30} />} title={t("unlimited")} sub={t("unlimitedSub", { n: FREE_SPARKS_PER_NIGHT })} />
          <Feature icon={<Round name="globe-outline" />} title={t("anywhere")} sub={t("anywhereSub")} />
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
            <TouchableOpacity onPress={manage} style={styles.linkBtn}>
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
                  {price ? t("subscribe", { price }) : t("subscribeNoPrice")}
                </Text>
              )}
            </TouchableOpacity>
            <Text style={styles.fine}>{t("fine")}</Text>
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
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "900",
    letterSpacing: -0.8,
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
    borderRadius: radii.full,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: colors.background, fontSize: fonts.body, fontWeight: "800" },
  fine: { color: colors.textDim, fontSize: 11, lineHeight: 15, textAlign: "center", marginTop: spacing.md },
  links: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  linkBtn: { alignItems: "center", marginTop: spacing.lg },
  link: { color: colors.textSecondary, fontSize: fonts.caption, fontWeight: "600" },
  dot: { color: colors.textDim, fontSize: fonts.caption },
});
