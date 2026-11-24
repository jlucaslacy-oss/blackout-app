import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import Input from "../components/Input";
import Button from "../components/Button";
import { colors, spacing, fonts, radii, layout } from "../components/theme";
import { defineStrings, lang } from "../lib/i18n";
import {
  HOST_CATEGORIES,
  HOST_CONTACT_URL,
  HostCategory,
  HostEvent,
  MyHost,
  applyHost,
  categoryIcon,
  categoryLabel,
  featureMyEvent,
  fetchHostEvents,
  fetchMyHost,
  formatStart,
  stopSeries,
} from "../lib/hosts";

import { a11y } from "../lib/a11y";
import { goBack } from "../lib/nav";
const t = defineStrings({
  en: {
    title: "Host tools",
    pitchTitle: "Bring your crowd to Danzo",
    pitchSub: "For bars, run clubs, cafés, venues, gyms and promoters.",
    perk1: "A verified ✓ on your profile and events",
    perk2: "Schedule events up to 2 weeks ahead",
    perk3: "Weekly events that post themselves",
    perk4: "See who showed up: people, photos, sparks, new followers",
    name: "Name of the place or crew",
    namePh: "e.g. Katy Trail Run Club",
    category: "What are you?",
    address: "Address (optional)",
    addressPh: "e.g. 3699 McKinney Ave",
    instagram: "Instagram (optional)",
    instagramPh: "@yourplace",
    apply: "Apply",
    nameNeeded: "Add the name of your place or crew.",
    applyFailed: "Couldn't send your application. Try again.",
    pendingTitle: "We're reviewing your application",
    pendingSub: "Usually within 24 hours. We'll reach out on Instagram if we need anything.",
    rejectedTitle: "Your application wasn't approved",
    rejectedSub: "Write to us on Instagram if you think this is a mistake.",
    edit: "Edit application",
    verified: "Verified host",
    pro: "Host Pro",
    proUntil: "Host Pro until {date}",
    free: "Free plan",
    featuresLeft: (p) => (p.n === 1 ? "1 featured event left this month" : `${p.n} featured events left this month`),
    newEvent: "New event",
    getFeatured: "Get featured on the map",
    getFeaturedSub: "Featured nights and Host Pro. Message us.",
    upcoming: "Upcoming",
    live: "Live now",
    past: "Past 30 days",
    none: "No events yet. Create your first one.",
    people: "people",
    photos: "photos",
    sparks: "sparks",
    followers: "new followers",
    feature: "Feature",
    featured: "Featured",
    weekly: "Weekly",
    stopWeekly: "Stop weekly",
    stopConfirm: "Stop creating this event every week? Events already on the map stay.",
    stop: "Stop",
    cancel: "Cancel",
    featuredOk: "Your event is featured on the map until it ends.",
    quota: "You've used your 4 featured events for this month.",
    notPro: "Featuring is part of Host Pro. Message us to get it.",
    featureFailed: "Couldn't feature this event. Try again.",
  },
  es: {
    title: "Herramientas de host",
    pitchTitle: "Trae a tu gente a Danzo",
    pitchSub: "Para bares, run clubs, cafés, venues, gyms y promotores.",
    perk1: "Un ✓ verificado en tu perfil y tus eventos",
    perk2: "Programa eventos hasta 2 semanas antes",
    perk3: "Eventos semanales que se publican solos",
    perk4: "Mira quién llegó: personas, fotos, sparks, nuevos seguidores",
    name: "Nombre del lugar o crew",
    namePh: "Ej: Katy Trail Run Club",
    category: "¿Qué eres?",
    address: "Dirección (opcional)",
    addressPh: "Ej: 3699 McKinney Ave",
    instagram: "Instagram (opcional)",
    instagramPh: "@tulugar",
    apply: "Aplicar",
    nameNeeded: "Agrega el nombre de tu lugar o crew.",
    applyFailed: "No se pudo enviar tu solicitud. Inténtalo de nuevo.",
    pendingTitle: "Estamos revisando tu solicitud",
    pendingSub: "Normalmente en menos de 24 horas. Te escribimos por Instagram si necesitamos algo.",
    rejectedTitle: "Tu solicitud no fue aprobada",
    rejectedSub: "Escríbenos por Instagram si crees que es un error.",
    edit: "Editar solicitud",
    verified: "Host verificado",
    pro: "Host Pro",
    proUntil: "Host Pro hasta el {date}",
    free: "Plan gratis",
    featuresLeft: (p) => (p.n === 1 ? "Te queda 1 evento destacado este mes" : `Te quedan ${p.n} eventos destacados este mes`),
    newEvent: "Nuevo evento",
    getFeatured: "Destaca tu evento en el mapa",
    getFeaturedSub: "Noches destacadas y Host Pro. Escríbenos.",
    upcoming: "Próximos",
    live: "En vivo",
    past: "Últimos 30 días",
    none: "Aún no hay eventos. Crea el primero.",
    people: "personas",
    photos: "fotos",
    sparks: "sparks",
    followers: "nuevos seguidores",
    feature: "Destacar",
    featured: "Destacado",
    weekly: "Semanal",
    stopWeekly: "Ya no repetir",
    stopConfirm: "¿Dejar de crear este evento cada semana? Los que ya están en el mapa se quedan.",
    stop: "Detener",
    cancel: "Cancelar",
    featuredOk: "Tu evento está destacado en el mapa hasta que termine.",
    quota: "Ya usaste tus 4 eventos destacados de este mes.",
    notPro: "Destacar es parte de Host Pro. Escríbenos para tenerlo.",
    featureFailed: "No se pudo destacar el evento. Inténtalo de nuevo.",
  },
});

export default function HostScreen() {
  const router = useRouter();
  const [host, setHost] = useState<MyHost | null>(null);
  const [events, setEvents] = useState<HostEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    const h = await fetchMyHost();
    setHost(h);
    setEvents(h?.status === "approved" ? await fetchHostEvents() : []);
    setLoaded(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const showForm = loaded && (!host || editing);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("title")}</Text>
        <View style={{ width: 28 }} />
      </View>

      {!loaded ? (
        <ActivityIndicator color={colors.textMuted} style={{ marginTop: 60 }} />
      ) : showForm ? (
        <ApplyForm
          initial={host}
          onDone={() => {
            setEditing(false);
            load();
          }}
        />
      ) : host?.status === "pending" || host?.status === "rejected" ? (
        <View style={styles.content}>
          <View style={styles.statusIcon}>
            <Ionicons name={host.status === "pending" ? "time" : "close"} size={26} color={colors.background} />
          </View>
          <Text style={styles.bigTitle}>{t(host.status === "pending" ? "pendingTitle" : "rejectedTitle")}</Text>
          <Text style={styles.sub}>{t(host.status === "pending" ? "pendingSub" : "rejectedSub")}</Text>
          <View style={{ height: spacing.xxl }} />
          <Button title={t("edit")} variant="outline" onPress={() => setEditing(true)} />
        </View>
      ) : host ? (
        <Dashboard host={host} events={events} refreshing={refreshing} onRefresh={onRefresh} reload={load} />
      ) : null}
    </SafeAreaView>
  );
}

function ApplyForm({ initial, onDone }: { initial: MyHost | null; onDone: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<HostCategory>(initial?.category ?? "bar");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [instagram, setInstagram] = useState(initial?.instagram ? `@${initial.instagram}` : "");
  const [sending, setSending] = useState(false);

  async function submit() {
    if (name.trim().length < 2) {
      Alert.alert(t("title"), t("nameNeeded"));
      return;
    }
    setSending(true);
    const r = await applyHost({ name: name.trim(), category, address, instagram });
    setSending(false);
    if (r === "error" || r === "invalid") {
      Alert.alert(t("title"), t("applyFailed"));
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onDone();
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: 60 }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {!initial && (
        <>
          <Text style={styles.bigTitle}>{t("pitchTitle")}</Text>
          <Text style={styles.sub}>{t("pitchSub")}</Text>
          <View style={styles.perks}>
            {(["perk1", "perk2", "perk3", "perk4"] as const).map((k) => (
              <View key={k} style={styles.perk}>
                <Ionicons name="checkmark-circle" size={20} color={colors.text} />
                <Text style={styles.perkText}>{t(k)}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      <Input label={t("name")} placeholder={t("namePh")} value={name} onChangeText={(v) => setName(v.slice(0, 60))} />

      <Text style={styles.label}>{t("category")}</Text>
      <View style={styles.chips}>
        {HOST_CATEGORIES.map((c) => {
          const on = c === category;
          return (
            <TouchableOpacity
              key={c}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => setCategory(c)}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              <Ionicons name={categoryIcon(c)} size={16} color={on ? colors.background : colors.text} />
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{categoryLabel(c)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Input label={t("address")} placeholder={t("addressPh")} value={address} onChangeText={(v) => setAddress(v.slice(0, 160))} />
      <View style={{ height: spacing.md }} />
      <Input
        label={t("instagram")}
        placeholder={t("instagramPh")}
        value={instagram}
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(v) => setInstagram(v.slice(0, 41))}
      />
      <View style={{ height: spacing.xxl }} />
      <Button title={t("apply")} onPress={submit} loading={sending} />
    </ScrollView>
  );
}

function Dashboard({
  host,
  events,
  refreshing,
  onRefresh,
  reload,
}: {
  host: MyHost;
  events: HostEvent[];
  refreshing: boolean;
  onRefresh: () => void;
  reload: () => void;
}) {
  const router = useRouter();
  const now = Date.now();
  const upcoming = events.filter((e) => new Date(e.starts_at).getTime() > now).reverse();
  const live = events.filter((e) => new Date(e.starts_at).getTime() <= now && new Date(e.expires_at).getTime() > now);
  const past = events.filter((e) => new Date(e.expires_at).getTime() <= now);
  const isPro = host.plan === "pro";
  const proDate = host.pro_until
    ? new Date(host.pro_until).toLocaleDateString(lang === "es" ? "es-MX" : "en-US", { month: "short", day: "numeric" })
    : "";

  async function feature(e: HostEvent) {
    if (!isPro) {
      Alert.alert(t("feature"), t("notPro"), [
        { text: t("cancel"), style: "cancel" },
        { text: "Instagram", onPress: () => Linking.openURL(HOST_CONTACT_URL) },
      ]);
      return;
    }
    const r = await featureMyEvent(e.id);
    if (r === "featured") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(t("featured"), t("featuredOk"));
      reload();
    } else Alert.alert(t("feature"), r === "quota" ? t("quota") : r === "not_pro" ? t("notPro") : t("featureFailed"));
  }

  function stopWeekly(seriesId: string) {
    Alert.alert(t("stopWeekly"), t("stopConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("stop"),
        style: "destructive",
        onPress: async () => {
          await stopSeries(seriesId);
          reload();
        },
      },
    ]);
  }

  // One "Stop weekly" per series (on its next event)
  const seriesShown = new Set<string>();

  const section = (title: string, list: HostEvent[], canFeature: boolean) =>
    list.length > 0 && (
      <View style={{ marginTop: spacing.xxl }}>
        <Text style={styles.section}>{title}</Text>
        {list.map((e) => {
          const showStop = !!e.series_id && canFeature && !seriesShown.has(e.series_id);
          if (e.series_id && showStop) seriesShown.add(e.series_id);
          return (
            <TouchableOpacity key={e.id} style={styles.event} activeOpacity={0.8} onPress={() => router.push(`/peda/${e.id}`)}>
              <View style={styles.eventTop}>
                <Text style={styles.eventEmoji}>{e.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eventName} numberOfLines={1}>{e.name}</Text>
                  <Text style={styles.eventWhen}>
                    {formatStart(e.starts_at)}
                    {e.series_id ? ` · ${t("weekly")}` : ""}
                  </Text>
                </View>
                {e.featured ? (
                  <View style={styles.featuredTag}>
                    <Ionicons name="star" size={11} color={colors.background} />
                    <Text style={styles.featuredText}>{t("featured")}</Text>
                  </View>
                ) : canFeature ? (
                  <TouchableOpacity style={styles.featureBtn} onPress={() => feature(e)} hitSlop={8}>
                    <Ionicons name="star-outline" size={13} color={colors.text} />
                    <Text style={styles.featureBtnText}>{t("feature")}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={styles.stats}>
                <Stat n={e.joined} label={t("people")} />
                <Stat n={e.photos} label={t("photos")} />
                <Stat n={e.sparks} label={t("sparks")} />
                <Stat n={e.new_followers} label={t("followers")} />
              </View>
              {showStop && (
                <TouchableOpacity onPress={() => stopWeekly(e.series_id!)} style={styles.stopBtn}>
                  <Text style={styles.stopText}>{t("stopWeekly")}</Text>
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    );

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMuted} />}
    >
      <View style={styles.hostCard}>
        <View style={styles.hostIcon}>
          <Ionicons name={categoryIcon(host.category)} size={22} color={colors.background} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.hostName} numberOfLines={1}>{host.name}</Text>
            <Ionicons name="checkmark-circle" size={18} color={colors.text} />
          </View>
          <Text style={styles.hostMeta}>
            {categoryLabel(host.category)} · {isPro ? t("proUntil", { date: proDate }) : t("free")}
          </Text>
          {isPro && <Text style={styles.hostMeta}>{t("featuresLeft", { n: host.features_left })}</Text>}
        </View>
      </View>

      <Button title={t("newEvent")} onPress={() => router.push("/create-peda")} />

      <TouchableOpacity style={styles.promo} onPress={() => Linking.openURL(HOST_CONTACT_URL)} activeOpacity={0.8}>
        <Ionicons name="star" size={20} color={colors.text} />
        <View style={{ flex: 1 }}>
          <Text style={styles.promoTitle}>{t("getFeatured")}</Text>
          <Text style={styles.promoSub}>{t("getFeaturedSub")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
      </TouchableOpacity>

      {events.length === 0 && <Text style={styles.none}>{t("none")}</Text>}
      {section(t("live"), live, true)}
      {section(t("upcoming"), upcoming, true)}
      {section(t("past"), past, false)}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  headerTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  content: {
    padding: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  bigTitle: { color: colors.text, fontSize: 28, lineHeight: 32, fontWeight: "900", letterSpacing: -0.6 },
  sub: { color: colors.textSecondary, fontSize: fonts.small, marginTop: spacing.sm, lineHeight: 20 },
  perks: { marginTop: spacing.xl, marginBottom: spacing.xxl, gap: spacing.md },
  perk: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  perkText: { color: colors.text, fontSize: fonts.small, flex: 1, lineHeight: 20 },
  label: { color: colors.textSecondary, fontSize: fonts.small, fontWeight: "600", marginTop: spacing.lg, marginBottom: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { color: colors.text, fontSize: fonts.small, fontWeight: "600" },
  chipTextOn: { color: colors.background },
  statusIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xxl,
    marginBottom: spacing.xl,
  },
  hostCard: {
    flexDirection: "row",
    gap: spacing.lg,
    alignItems: "center",
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.lg,
  },
  hostIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  hostName: { color: colors.text, fontSize: fonts.body, fontWeight: "800", flexShrink: 1 },
  hostMeta: { color: colors.textMuted, fontSize: fonts.caption, marginTop: 3 },
  promo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.md,
  },
  promoTitle: { color: colors.text, fontSize: fonts.small, fontWeight: "700" },
  promoSub: { color: colors.textMuted, fontSize: fonts.caption, marginTop: 2 },
  none: { color: colors.textMuted, fontSize: fonts.small, textAlign: "center", marginTop: spacing.xxxl },
  section: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: spacing.sm,
  },
  event: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, marginBottom: spacing.sm },
  eventTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  eventEmoji: { fontSize: 24 },
  eventName: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  eventWhen: { color: colors.textMuted, fontSize: fonts.caption, marginTop: 2 },
  featuredTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.text,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  featuredText: { color: colors.background, fontSize: 11, fontWeight: "800" },
  featureBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  featureBtnText: { color: colors.text, fontSize: 11, fontWeight: "700" },
  stats: { flexDirection: "row", marginTop: spacing.md, gap: spacing.sm },
  stat: { flex: 1 },
  statN: { color: colors.text, fontSize: 20, fontWeight: "800" },
  statL: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  stopBtn: { marginTop: spacing.md, alignSelf: "flex-start" },
  stopText: { color: colors.textSecondary, fontSize: fonts.caption, fontWeight: "700", textDecorationLine: "underline" },
});
