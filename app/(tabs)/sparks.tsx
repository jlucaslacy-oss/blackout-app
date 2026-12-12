import { useState, useCallback, useEffect } from "react";
import {
  View,
  StyleSheet,
  SectionList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Text } from "../../components/ui/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import Avatar from "../../components/Avatar";
import SparkIcon from "../../components/SparkIcon";
import MatchModal from "../../components/MatchModal";
import { colors, spacing, fonts, type } from "../../components/theme";
import SparksEmpty from "../../components/SparksEmpty";
import { defineStrings } from "../../lib/i18n";
import { useProfile } from "../../lib/ProfileContext";
import { goToTab } from "../../lib/nav";
import Button from "../../components/Button";
import { startConversation } from "../../lib/messages";
import {
  IncomingSpark,
  LiveMatchRow,
  incomingSparks,
  liveMatchList,
  markSparksSeen,
  respondSpark,
  timeLeftShort,
} from "../../lib/sparks";

const t = defineStrings({
  en: {
    title: "Sparks",
    newTitle: "New",
    matchesTitle: "Matches",
    onPhotoAt: "On your photo from {party}",
    onPhoto: "On your photo",
    left: "{left} left",
    accept: "Accept",
    hint: "They stay here until they expire. Nobody knows if you don't answer.",
    matchedAt: "Matched at {party}",
    matched: "Matched tonight",
    emptyTitle: "No sparks yet",
    emptyCta: "See who's out",
    emptyText: "Go out, join an event and send a spark to someone's photo. When someone sparks you, it shows up here.",
  },
  es: {
    title: "Sparks",
    newTitle: "Nuevos",
    matchesTitle: "Matches",
    onPhotoAt: "En tu foto de {party}",
    onPhoto: "En tu foto",
    left: "Quedan {left}",
    accept: "Aceptar",
    hint: "Se quedan aquí hasta que expiren. Nadie sabe si no respondes.",
    matchedAt: "Match en {party}",
    matched: "Match de hoy",
    emptyTitle: "Aún no hay sparks",
    emptyCta: "Ver quién salió",
    emptyText: "Sal, únete a un evento y mándale un spark a la foto de alguien. Cuando alguien te mande uno, aparece aquí.",
  },
  de: {
    title: "Sparks",
    newTitle: "Neu",
    matchesTitle: "Matches",
    onPhotoAt: "Auf deinem Foto von {party}",
    onPhoto: "Auf deinem Foto",
    left: "Noch {left}",
    accept: "Annehmen",
    hint: "Sie bleiben hier, bis sie ablaufen. Niemand erfährt, wenn du nicht antwortest.",
    matchedAt: "Match bei {party}",
    matched: "Match von heute",
    emptyTitle: "Noch keine Sparks",
    emptyCta: "Sieh, wer unterwegs ist",
    emptyText: "Geh raus, tritt einem Event bei und schick einen Spark auf ein Foto. Wenn dir jemand einen schickt, erscheint er hier.",
  },
  fr: {
    title: "Sparks",
    newTitle: "Nouveaux",
    matchesTitle: "Matchs",
    onPhotoAt: "Sur ta photo de {party}",
    onPhoto: "Sur ta photo",
    left: "Encore {left}",
    accept: "Accepter",
    hint: "Ils restent ici jusqu'à expiration. Personne ne sait si tu ne réponds pas.",
    matchedAt: "Match à {party}",
    matched: "Match du jour",
    emptyTitle: "Pas encore de sparks",
    emptyCta: "Voir qui est sorti",
    emptyText: "Sors, rejoins un événement et envoie un spark sur la photo de quelqu'un. Quand quelqu'un t'en envoie un, il apparaît ici.",
  },
  it: {
    title: "Spark",
    newTitle: "Nuovi",
    matchesTitle: "Match",
    onPhotoAt: "Sulla tua foto di {party}",
    onPhoto: "Sulla tua foto",
    left: "Ancora {left}",
    accept: "Accetta",
    hint: "Restano qui finché non scadono. Nessuno sa se non rispondi.",
    matchedAt: "Match a {party}",
    matched: "Match di oggi",
    emptyTitle: "Ancora nessuno spark",
    emptyCta: "Guarda chi è fuori",
    emptyText: "Esci, unisciti a un evento e manda uno spark sulla foto di qualcuno. Quando qualcuno te ne manda uno, compare qui.",
  },
  pt: {
    title: "Sparks",
    newTitle: "Novos",
    matchesTitle: "Matches",
    onPhotoAt: "Na tua foto de {party}",
    onPhoto: "Na tua foto",
    left: "Faltam {left}",
    accept: "Aceitar",
    hint: "Ficam aqui até expirarem. Ninguém sabe se não respondes.",
    matchedAt: "Match em {party}",
    matched: "Match de hoje",
    emptyTitle: "Ainda não há sparks",
    emptyCta: "Vê quem saiu",
    emptyText: "Sai, junta-te a um evento e manda um spark na foto de alguém. Quando alguém te mandar um, aparece aqui.",
  },
});

type Item = { kind: "spark"; spark: IncomingSpark } | { kind: "match"; match: LiveMatchRow };
type MatchInfo = { username: string; avatar_url: string | null; from_id: string; party: string | null };

export default function SparksScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarClearance = Math.max(insets.bottom, 16) + 88;
  const { profile: me } = useProfile();
  const [sparks, setSparks] = useState<IncomingSpark[]>([]);
  const [matches, setMatches] = useState<LiveMatchRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [match, setMatch] = useState<MatchInfo | null>(null);
  // Re-render every minute so the time-left labels stay current
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    const [pending, live] = await Promise.all([incomingSparks(), liveMatchList()]);
    setSparks(pending);
    setMatches(live);
    // Seeing this tab counts as being told about them
    markSparksSeen(pending.map((s) => s.spark_id));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoaded(true));
    }, [load])
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function accept(sp: IncomingSpark) {
    if (busy) return;
    setBusy(sp.spark_id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const result = await respondSpark(sp.spark_id, "accept", sp.from_id);
    setBusy(null);
    if (result !== "matched") {
      load();
      return;
    }
    setMatch({ username: sp.username, avatar_url: sp.avatar_url, from_id: sp.from_id, party: sp.peda_name });
    load();
  }

  async function openChat(otherId: string) {
    if (opening) return;
    setOpening(otherId);
    const id = await startConversation(otherId);
    setOpening(null);
    router.push(id ? `/messages/${id}` : `/user/${otherId}`);
  }

  const sections = [
    ...(sparks.length
      ? [{ key: "new", title: t("newTitle"), data: sparks.map((s): Item => ({ kind: "spark", spark: s })) }]
      : []),
    ...(matches.length
      ? [{ key: "matches", title: t("matchesTitle"), data: matches.map((m): Item => ({ kind: "match", match: m })) }]
      : []),
  ];

  function renderItem({ item }: { item: Item }) {
    if (item.kind === "spark") {
      const sp = item.spark;
      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => router.push(`/spark/${sp.spark_id}`)}
        >
          <View style={styles.ring}>
            <Avatar username={sp.username} avatarUrl={sp.avatar_url} size="md" />
            <View style={styles.badge}>
              <SparkIcon size={20} />
            </View>
          </View>
          <View style={styles.rowText}>
            <Text style={styles.name} numberOfLines={1}>
              {sp.username}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {sp.note ? `“${sp.note}”` : sp.peda_name ? t("onPhotoAt", { party: sp.peda_name }) : t("onPhoto")}
            </Text>
            <Text style={styles.left}>{t("left", { left: timeLeftShort(sp.expires_at) })}</Text>
          </View>
          <TouchableOpacity
            style={styles.acceptBtn}
            onPress={() => accept(sp)}
            activeOpacity={0.85}
            disabled={!!busy}
            hitSlop={8}
          >
            {busy === sp.spark_id ? (
              <ActivityIndicator size="small" color={colors.background} />
            ) : (
              <>
                <SparkIcon size={16} bare />
                <Text style={styles.acceptText}>{t("accept")}</Text>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      );
    }
    const m = item.match;
    return (
      <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => openChat(m.other_id)}>
        <View style={styles.ring}>
          <Avatar username={m.username} avatarUrl={m.avatar_url} size="md" />
          <View style={styles.badge}>
            <SparkIcon size={20} />
          </View>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.name} numberOfLines={1}>
            {m.username}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {m.peda_name ? t("matchedAt", { party: m.peda_name }) : t("matched")}
          </Text>
        </View>
        {opening === m.other_id ? (
          <ActivityIndicator color={colors.textMuted} />
        ) : (
          <View style={styles.leftPill}>
            <SparkIcon size={12} bare />
            <Text style={styles.leftPillText}>{timeLeftShort(m.expires_at)}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>{t("title")}</Text>
      </View>

      {!loaded ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => (item.kind === "spark" ? item.spark.spark_id : item.match.other_id)}
          renderItem={renderItem}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              {section.key === "new" && <Text style={styles.hint}>{t("hint")}</Text>}
            </View>
          )}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          contentContainerStyle={sections.length ? { paddingBottom: tabBarClearance } : styles.emptyList}
          ListEmptyComponent={<SparksEmpty />}
        />
      )}

      <MatchModal
        visible={!!match}
        me={me ? { username: me.username, avatar_url: me.avatar_url } : null}
        other={match ? { username: match.username, avatar_url: match.avatar_url } : null}
        party={match?.party}
        onMessage={() => {
          const id = match?.from_id;
          setMatch(null);
          if (id) openChat(id);
        }}
        onClose={() => setMatch(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  topBarTitle: { color: colors.text, fontSize: 28, fontFamily: type.serif, },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  sectionHeader: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  hint: { color: colors.textDim, fontSize: fonts.caption, marginTop: 4, lineHeight: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  ring: { padding: 2, borderRadius: 999, borderWidth: 2, borderColor: colors.text },
  badge: {
    position: "absolute",
    bottom: -4,
    right: -4,
    padding: 2,
    borderRadius: 999,
    backgroundColor: colors.background,
  },
  rowText: { flex: 1, minWidth: 0 },
  name: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  sub: { color: colors.textSecondary, fontSize: fonts.small, marginTop: 2 },
  left: { color: colors.textDim, fontSize: fonts.caption, marginTop: 2 },
  acceptBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minWidth: 96,
    justifyContent: "center",
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colors.text,
  },
  acceptText: { color: colors.background, fontSize: fonts.small, fontWeight: "800" },
  leftPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.text,
  },
  leftPillText: { color: colors.background, fontSize: 12, fontWeight: "800" },
  emptyList: { flex: 1 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxxl,
    gap: spacing.md,
  },
  emptyTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700", marginTop: spacing.sm },
  emptyText: { color: colors.textMuted, fontSize: fonts.small, textAlign: "center", lineHeight: 20 },
});
