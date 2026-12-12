import { useState, useCallback, useEffect } from "react";
import {
  AppState,
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Text } from "../../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import { supabase } from "../../lib/supabase";
import { Profile } from "../../lib/types";
import Avatar from "../../components/Avatar";
import { colors, spacing, fonts, radii } from "../../components/theme";
import { defineStrings, timeAgo } from "../../lib/i18n";
import {
  Conversation,
  isUnread,
  otherUserId,
  startConversation,
} from "../../lib/messages";
import { LiveMatch, liveMatches, timeLeftShort } from "../../lib/sparks";

import { a11y } from "../../lib/a11y";
import { goBack } from "../../lib/nav";
const t = defineStrings({
  en: {
    title: "Messages",
    you: "You: ",
    emptyTitle: "No messages yet",
    emptyText: "Send a spark at an event, or message people who follow you back.",
    newMatch: "New match · Say hi",
    newMessage: "New message",
    noMutuals: "Nobody yet. When someone you follow follows you back, you can message them here.",
    loadFailed: "Couldn't load your messages. Pull to retry.",
  },
  es: {
    title: "Mensajes",
    you: "Tú: ",
    emptyTitle: "Aún no hay mensajes",
    emptyText: "Manda un spark en un evento, o escríbele a la gente que te sigue de vuelta.",
    newMatch: "Nuevo match · Saluda",
    newMessage: "Nuevo mensaje",
    noMutuals: "Todavía nadie. Cuando alguien que sigues te siga de vuelta, le puedes escribir aquí.",
    loadFailed: "No se pudieron cargar tus mensajes. Desliza para reintentar.",
  },
  de: {
    title: "Nachrichten",
    you: "Du: ",
    emptyTitle: "Noch keine Nachrichten",
    emptyText: "Schick bei einem Event einen Spark oder schreib Leuten, die dir zurückfolgen.",
    newMatch: "Neues Match · Sag hallo",
    newMessage: "Neue Nachricht",
    noMutuals: "Noch niemand. Wenn dir jemand zurückfolgt, dem du folgst, kannst du ihm hier schreiben.",
    loadFailed: "Deine Nachrichten konnten nicht geladen werden. Zum Aktualisieren ziehen.",
  },
  fr: {
    title: "Messages",
    you: "Toi : ",
    emptyTitle: "Pas encore de messages",
    emptyText: "Envoie un spark à un événement, ou écris aux gens qui te suivent en retour.",
    newMatch: "Nouveau match · Dis salut",
    newMessage: "Nouveau message",
    noMutuals: "Personne pour l'instant. Quand quelqu'un que tu suis te suit en retour, tu peux lui écrire ici.",
    loadFailed: "Impossible de charger tes messages. Tire pour réessayer.",
  },
  it: {
    title: "Messaggi",
    you: "Tu: ",
    emptyTitle: "Ancora nessun messaggio",
    emptyText: "Manda uno spark a un evento, o scrivi a chi ti segue a sua volta.",
    newMatch: "Nuovo match · Saluta",
    newMessage: "Nuovo messaggio",
    noMutuals: "Ancora nessuno. Quando qualcuno che segui ti segue a sua volta, puoi scrivergli qui.",
    loadFailed: "Impossibile caricare i tuoi messaggi. Trascina per riprovare.",
  },
  pt: {
    title: "Mensagens",
    you: "Tu: ",
    emptyTitle: "Ainda não há mensagens",
    emptyText: "Manda um spark num evento, ou escreve a quem te segue de volta.",
    newMatch: "Novo match · Diz olá",
    newMessage: "Nova mensagem",
    noMutuals: "Ainda ninguém. Quando alguém que segues te seguir de volta, podes escrever-lhe aqui.",
    loadFailed: "Não foi possível carregar as tuas mensagens. Desliza para tentar outra vez.",
  },
});

const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

type Row = { convo: Conversation; other: Pick<Profile, "id" | "username" | "avatar_url"> | null };
type Mini = Pick<Profile, "id" | "username" | "avatar_url">;

export default function MessagesScreen() {
  const router = useRouter();
  const [me, setMe] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [composeVisible, setComposeVisible] = useState(false);
  const [mutuals, setMutuals] = useState<Mini[]>([]);
  const [mutualsLoading, setMutualsLoading] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [matches, setMatches] = useState<Map<string, LiveMatch>>(new Map());
  // Re-render every minute so the hours-left badges stay current
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setMe(user.id);
    const [{ data, error }, live] = await Promise.all([
      supabase.from("conversations").select("*"),
      liveMatches(),
    ]);
    setMatches(live);
    if (error) {
      setLoadError(true);
      return;
    }
    setLoadError(false);
    // Newest activity first; new matches (no messages yet) by when they matched
    const convos = ((data ?? []) as Conversation[]).sort((a, b) =>
      (b.last_message_at ?? b.created_at).localeCompare(a.last_message_at ?? a.created_at)
    );
    const ids = [...new Set(convos.map((c) => otherUserId(c, user.id)))];
    let profiles: Mini[] = [];
    if (ids.length) {
      const { data: p } = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", ids);
      profiles = (p ?? []) as Mini[];
    }
    const byId = new Map(profiles.map((p) => [p.id, p]));
    setRows(convos.map((c) => ({ convo: c, other: byId.get(otherUserId(c, user.id)) ?? null })));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load])
  );

  // New messages move conversations to the top while the inbox is open
  useEffect(() => {
    const channel = supabase
      .channel(`inbox-${Date.now()}-${Math.random()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, () => load())
      .subscribe();
    // Back from the background: the live connection may have missed some
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") load();
    });
    return () => {
      supabase.removeChannel(channel);
      sub.remove();
    };
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function openCompose() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setComposeVisible(true);
    setMutualsLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setMutualsLoading(false);
      return;
    }
    const [{ data: following }, { data: followers }] = await Promise.all([
      supabase.from("follows").select("following_id").eq("follower_id", user.id).eq("status", "accepted"),
      supabase.from("follows").select("follower_id").eq("following_id", user.id).eq("status", "accepted"),
    ]);
    const followerIds = new Set((followers ?? []).map((f: any) => f.follower_id));
    const mutualIds = (following ?? []).map((f: any) => f.following_id).filter((id: string) => followerIds.has(id));
    let list: Mini[] = [];
    if (mutualIds.length) {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", mutualIds)
        .order("username");
      list = (data ?? []) as Mini[];
    }
    setMutuals(list);
    setMutualsLoading(false);
  }

  async function startWith(user: Mini) {
    if (opening) return;
    setOpening(user.id);
    const id = await startConversation(user.id);
    setOpening(null);
    if (!id) return;
    setComposeVisible(false);
    // Let the sheet finish closing before pushing the chat on top
    setTimeout(() => router.push(`/messages/${id}`), 300);
  }

  const renderRow = ({ item }: { item: Row }) => {
    const unread = me ? isUnread(item.convo, me) : false;
    const mine = item.convo.last_sender_id === me;
    const match = item.other ? matches.get(item.other.id) : undefined;
    return (
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() => router.push(`/messages/${item.convo.id}`)}
      >
        {match ? (
          <View>
            <View style={styles.matchRing}>
              <Avatar username={item.other?.username ?? "?"} avatarUrl={item.other?.avatar_url} size="md" />
            </View>
            <View style={styles.matchBolt}>
              <Ionicons name="flash" size={10} color={colors.background} />
            </View>
          </View>
        ) : (
          <Avatar username={item.other?.username ?? "?"} avatarUrl={item.other?.avatar_url} size="md" />
        )}
        <View style={styles.rowText}>
          <Text style={[styles.name, unread && styles.bold]} numberOfLines={1}>
            {item.other?.username ?? "…"}
          </Text>
          {item.convo.last_message_text ? (
            <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
              {mine ? t("you") : ""}
              {item.convo.last_message_text}
            </Text>
          ) : (
            <Text style={[styles.preview, styles.previewUnread]} numberOfLines={1}>
              {t("newMatch")}
            </Text>
          )}
        </View>
        <View style={styles.rowRight}>
          {item.convo.last_message_at && (
            <Text style={styles.time}>{timeAgo(item.convo.last_message_at)}</Text>
          )}
          {match ? (
            <View style={styles.leftPill}>
              <Ionicons name="flash" size={10} color={colors.background} />
              <Text style={styles.leftPillText}>{timeLeftShort(match.expires_at)}</Text>
            </View>
          ) : (
            unread && <View style={styles.unreadDot} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t("title")}</Text>
        <TouchableOpacity onPress={openCompose} hitSlop={HIT_SLOP} accessibilityLabel={t("newMessage")}>
          <Ionicons name="create-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.textMuted} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.convo.id}
          renderItem={renderRow}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          contentContainerStyle={rows.length === 0 ? { flex: 1 } : undefined}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="paper-plane-outline" size={40} color={colors.textDim} />
              <Text style={styles.emptyTitle}>{loadError ? t("loadFailed") : t("emptyTitle")}</Text>
              {!loadError && <Text style={styles.emptyText}>{t("emptyText")}</Text>}
            </View>
          }
        />
      )}

      <Modal
        visible={composeVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setComposeVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setComposeVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t("newMessage")}</Text>
            {mutualsLoading ? (
              <ActivityIndicator style={{ marginVertical: 24 }} color={colors.textMuted} />
            ) : (
              <FlatList
                data={mutuals}
                keyExtractor={(m) => m.id}
                style={{ maxHeight: 420 }}
                renderItem={({ item }) => (
                  <TouchableOpacity style={styles.row} onPress={() => startWith(item)} activeOpacity={0.7}>
                    <Avatar username={item.username} avatarUrl={item.avatar_url} size="sm" />
                    <Text style={[styles.name, { flex: 1 }]}>{item.username}</Text>
                    {opening === item.id && <ActivityIndicator color={colors.textMuted} />}
                  </TouchableOpacity>
                )}
                ListEmptyComponent={<Text style={styles.sheetEmpty}>{t("noMutuals")}</Text>}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  title: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowText: { flex: 1, minWidth: 0 },
  name: { color: colors.text, fontSize: fonts.body, fontWeight: "600" },
  bold: { fontWeight: "800" },
  preview: { color: colors.textMuted, fontSize: fonts.small, marginTop: 2 },
  previewUnread: { color: colors.text, fontWeight: "600" },
  rowRight: { alignItems: "flex-end", gap: 6 },
  time: { color: colors.textDim, fontSize: fonts.caption },
  unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.text },
  matchRing: { padding: 2, borderRadius: 999, borderWidth: 1.5, borderColor: colors.text },
  matchBolt: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.text,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  leftPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.text,
  },
  leftPillText: { color: colors.background, fontSize: 11, fontWeight: "800" },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxxl,
    gap: spacing.md,
  },
  emptyTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700", textAlign: "center" },
  emptyText: { color: colors.textMuted, fontSize: fonts.small, textAlign: "center", lineHeight: 20 },
  sheetOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
    borderTopWidth: 0.5,
    borderColor: colors.border,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.border,
    marginTop: spacing.sm,
  },
  sheetTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    textAlign: "center",
    marginVertical: spacing.md,
  },
  sheetEmpty: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xl,
    lineHeight: 20,
  },
});
