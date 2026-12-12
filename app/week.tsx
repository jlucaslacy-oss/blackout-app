import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Text } from "../components/ui/Text";
import Button from "../components/Button";
import { colors, fonts, layout, radii, spacing, type } from "../components/theme";
import { defineStrings, formatDistance } from "../lib/i18n";
import { kindLabel } from "../lib/eventTypes";
import { formatStart } from "../lib/eventTime";
import { supabase } from "../lib/supabase";
import { logFunnel } from "../lib/funnel";
import { label } from "../lib/answers";
import { saveBring, savedBring, type Bring } from "../lib/inviteShare";

// The result of the questions (1.0.20), before the paywall: how many people
// share their interests (only a total, 5 or more), their best real event, and
// who they'd bring. No names, faces or ids ever reach the app.
const t = defineStrings({
  en: {
    context: "This week",
    title: "This week near you.",
    result: "{n} people on Danzo are into what you're into.",
    growing: "We're a growing community. More nights are on the way.",
    bring: "Who would you bring?",
    best_friend: "Best friend",
    coworker: "Coworker",
    someone_new: "Someone new",
    skip: "Skip",
    now: "Happening now",
    cta: "Continue",
  },
  es: {
    context: "Esta semana",
    title: "Esta semana cerca de ti.",
    result: "A {n} personas en Danzo les gusta lo mismo que a ti.",
    growing: "Somos una comunidad en crecimiento. Vienen más noches.",
    bring: "¿A quién llevarías?",
    best_friend: "Mejor amigo",
    coworker: "Del trabajo",
    someone_new: "Alguien nuevo",
    skip: "Saltar",
    now: "Pasando ahora",
    cta: "Continuar",
  },
  de: {
    context: "Diese Woche",
    title: "Diese Woche in deiner Nähe.",
    result: "{n} Leute auf Danzo mögen, was du magst.",
    growing: "Wir sind eine wachsende Community. Weitere Abende kommen.",
    bring: "Wen würdest du mitbringen?",
    best_friend: "Beste Freunde",
    coworker: "Kollegen",
    someone_new: "Jemand Neues",
    skip: "Überspringen",
    now: "Läuft gerade",
    cta: "Weiter",
  },
  fr: {
    context: "Cette semaine",
    title: "Cette semaine près de toi.",
    result: "{n} personnes sur Danzo aiment les mêmes choses que toi.",
    growing: "On est une communauté qui grandit. D'autres soirées arrivent.",
    bring: "Qui amènerais-tu ?",
    best_friend: "Meilleur ami",
    coworker: "Un collègue",
    someone_new: "Quelqu'un de nouveau",
    skip: "Passer",
    now: "En ce moment",
    cta: "Continuer",
  },
  it: {
    context: "Questa settimana",
    title: "Questa settimana vicino a te.",
    result: "A {n} persone su Danzo piace quello che piace a te.",
    growing: "Siamo una community in crescita. Arrivano altre serate.",
    bring: "Chi porteresti?",
    best_friend: "Migliore amico",
    coworker: "Un collega",
    someone_new: "Qualcuno di nuovo",
    skip: "Salta",
    now: "In corso ora",
    cta: "Continua",
  },
  pt: {
    context: "Esta semana",
    title: "Esta semana perto de ti.",
    result: "{n} pessoas no Danzo gostam do mesmo que tu.",
    growing: "Somos uma comunidade a crescer. Vêm aí mais noites.",
    bring: "Quem levavas?",
    best_friend: "Melhor amigo",
    coworker: "Do trabalho",
    someone_new: "Alguém novo",
    skip: "Saltar",
    now: "A acontecer agora",
    cta: "Continuar",
  },
});

const DALLAS = { lat: 32.7767, lng: -96.797 };
const WEEK_MS = 7 * 24 * 3600 * 1000;

// Which event kinds go with which interests
const KIND_FOR: Record<string, string[]> = {
  live_music: ["concert", "party"],
  dancing: ["party"],
  cocktails: ["bar"],
  brunch: ["coffee"],
  coffee: ["coffee"],
  food: ["coffee", "bar"],
  sports: ["sports"],
  running: ["run"],
  gym: ["run"],
  outdoors: ["run"],
  comedy: ["concert"],
};

type Event = {
  id: string;
  name: string;
  kind: string | null;
  address: string | null;
  starts_at: string | null;
  expires_at: string;
  is_private: boolean;
  distance_km: number;
};

export default function WeekScreen() {
  const router = useRouter();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const [events, setEvents] = useState<Event[] | null>(null);
  const [common, setCommon] = useState<{ n: number; shared: string[] } | null>(null);
  const [bring, setBring] = useState<Bring | null>(null);
  const compact = useWindowDimensions().height < 740;

  useEffect(() => {
    if (preview !== "1") logFunnel("week_view");
    savedBring().then(setBring);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      const [{ data }, me, like] = await Promise.all([
        supabase.rpc("nearby_pedas", { user_lat: DALLAS.lat, user_lng: DALLAS.lng, radius_km: 60 }),
        supabase.auth.getUser(),
        supabase.rpc("people_like_me"),
      ]);
      const row = (Array.isArray(like.data) ? like.data[0] : like.data) as { n?: number; shared?: string[] } | null;
      if (!like.error && row && (row.n ?? 0) >= 5) setCommon({ n: row.n!, shared: (row.shared ?? []).slice(0, 3) });
      let interests: string[] = [];
      if (me.data.user) {
        const { data: a } = await supabase
          .from("profile_answers")
          .select("interests")
          .eq("user_id", me.data.user.id)
          .maybeSingle();
        interests = a?.interests ?? [];
      }
      const liked = new Set(interests.flatMap((i) => KIND_FOR[i] ?? []));
      // A Danzo night coming up goes before anyone's event
      const ids = ((data as Event[]) ?? []).map((e) => e.id).slice(0, 200);
      const { data: nights } = ids.length
        ? await supabase.from("pedas").select("id").eq("danzo_night", true).in("id", ids)
        : { data: [] };
      const danzo = new Set(((nights ?? []) as { id: string }[]).map((r) => r.id));
      const now = Date.now();
      const list = ((data as Event[]) ?? [])
        .filter((e) => !e.is_private)
        .filter((e) => !e.starts_at || new Date(e.starts_at).getTime() < now + WEEK_MS)
        .sort((a, b) => {
          const da = danzo.has(a.id) ? 0 : 1;
          const db = danzo.has(b.id) ? 0 : 1;
          if (da !== db) return da - db;
          const la = liked.has(a.kind ?? "party") ? 0 : 1;
          const lb = liked.has(b.kind ?? "party") ? 0 : 1;
          if (la !== lb) return la - lb;
          const sa = a.starts_at ? new Date(a.starts_at).getTime() : now;
          const sb = b.starts_at ? new Date(b.starts_at).getTime() : now;
          return sa - sb;
        })
        .slice(0, 1);
      setEvents(list);
    })();
  }, []);

  // Nothing real to show: go straight to the paywall (no empty screens)
  useEffect(() => {
    if (events && events.length === 0 && !common) go();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, common]);

  function pick(b: Bring) {
    const v = bring === b ? null : b;
    setBring(v);
    saveBring(v);
    if (v && preview !== "1") logFunnel("bring_pick", null, v);
  }

  function skip() {
    setBring(null);
    saveBring(null);
    next();
  }

  function next() {
    if (preview !== "1") logFunnel("week_continue");
    go();
  }

  function go() {
    router.replace(preview === "1" ? "/join?preview=1" : "/join");
  }

  if (!events || (events.length === 0 && !common)) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.masthead}>
        <Text style={styles.mastName}>Danzo</Text>
        <Text style={styles.mastContext}>{t("context")}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, compact && styles.titleCompact]} accessibilityRole="header">
          {common ? t("result", { n: common.n }) : t("title")}
        </Text>
        {common && common.shared.length > 0 ? (
          <Text style={styles.shared}>{common.shared.map((id) => label(id)).join(" · ")}</Text>
        ) : null}
        {events.length > 0 ? (
        <View style={[styles.rows, compact && styles.rowsCompact]}>
          {events.map((e) => {
            const upcoming = !!e.starts_at && new Date(e.starts_at).getTime() > Date.now();
            return (
              <View key={e.id} style={styles.row}>
                <Text style={styles.kind}>{kindLabel(e.kind)}</Text>
                <Text style={styles.name} numberOfLines={2}>{e.name}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {upcoming ? formatStart(e.starts_at!) : t("now")}
                  {e.address ? ` · ${e.address}` : ` · ${formatDistance(e.distance_km)}`}
                </Text>
              </View>
            );
          })}
        </View>
        ) : null}
        <Text style={styles.note}>{t("growing")}</Text>
        <Text style={[styles.bringTitle, compact && styles.bringCompact]}>{t("bring")}</Text>
        <View style={styles.bringRow}>
          {(["best_friend", "coworker", "someone_new"] as const).map((b) => (
            <TouchableOpacity
              key={b}
              onPress={() => pick(b)}
              style={[styles.option, bring === b && styles.optionOn]}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: bring === b }}
            >
              <Text style={[styles.optionText, bring === b && styles.optionTextOn]}>{t(b)}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={skip} style={styles.skip} accessibilityRole="button" hitSlop={6}>
            <Text style={styles.skipText}>{t("skip")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      <View style={styles.bottom}>
        <Button title={t("cta")} onPress={next} onPaper />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  center: { alignItems: "center", justifyContent: "center" },
  masthead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  mastName: { color: colors.ink, fontFamily: type.serif, fontSize: 26 },
  mastContext: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.caption },
  body: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  title: { color: colors.ink, fontFamily: type.serif, fontSize: 44, lineHeight: 46, letterSpacing: -0.5 },
  rows: { marginTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.rule },
  row: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  kind: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.caption },
  name: { color: colors.ink, fontFamily: type.serif, fontSize: 26, lineHeight: 30, marginTop: 2 },
  meta: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: 4 },
  titleCompact: { fontSize: 34, lineHeight: 37 },
  shared: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.body, marginTop: spacing.md, lineHeight: 22 },
  rowsCompact: { marginTop: spacing.lg },
  note: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: spacing.md, lineHeight: 20 },
  bringTitle: { color: colors.ink, fontFamily: type.serif, fontSize: 26, lineHeight: 30, marginTop: spacing.xxl },
  bringCompact: { marginTop: spacing.lg },
  bringRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  option: { minHeight: 44, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.ink, borderRadius: radii.sm, justifyContent: "center" },
  optionOn: { backgroundColor: colors.ink },
  optionText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small },
  optionTextOn: { color: colors.paper },
  skip: { minHeight: 44, paddingHorizontal: spacing.sm, justifyContent: "center" },
  skipText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small, textDecorationLine: "underline" },
  bottom: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
});
