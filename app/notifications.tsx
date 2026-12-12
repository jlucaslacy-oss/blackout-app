import { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Text } from "../components/ui/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter, useFocusEffect } from "expo-router";
import { supabase } from "../lib/supabase";
import { myBlockedUsers } from "../lib/profilePrivacy";
import { Profile } from "../lib/types";
import Avatar from "../components/Avatar";
import { colors, spacing, fonts, radii } from "../components/theme";
import { defineStrings, timeAgo } from "../lib/i18n";
import { startConversation } from "../lib/messages";
import { IncomingSpark, incomingSparks, timeLeftShort } from "../lib/sparks";
import SparkIcon from "../components/SparkIcon";

import { a11y } from "../lib/a11y";
import { goBack } from "../lib/nav";
const t = defineStrings({
  en: {
    activity: "Activity",
    someone: "Someone",
    followRequest: "wants to follow you",
    followAccepted: "accepted your request",
    like: "liked your post",
    commentWithText: 'commented: "{text}"',
    comment: "commented on your post",
    spark: "sent you a spark",
    sparkOnPhoto: "On your photo",
    sparkLeft: "{left} left to answer",
    sparkView: "View",
    sparkMatch: "and you sparked each other",
    sparkMatchSub: "Say hi tonight",
    sparkSayHi: "Say hi",
    requests: "Follow requests",
    requestsSub: "{n} waiting",
    findPeople: "Find people",
    findPeopleSub: "Search and follow people",
    emptyTitle: "No activity yet",
    emptySubtext: "When someone interacts with you, you'll see it here",
  },
  es: {
    activity: "Actividad",
    someone: "Alguien",
    followRequest: "quiere seguirte",
    followAccepted: "aceptó tu solicitud",
    like: "le dio like a tu post",
    commentWithText: 'comentó: "{text}"',
    comment: "comentó tu post",
    spark: "te mandó un spark",
    sparkOnPhoto: "En tu foto",
    sparkLeft: "Quedan {left} para responder",
    sparkView: "Ver",
    sparkMatch: "y tú hicieron match",
    sparkMatchSub: "Salúdale esta noche",
    sparkSayHi: "Saludar",
    requests: "Solicitudes de seguimiento",
    requestsSub: "{n} pendientes",
    findPeople: "Buscar gente",
    findPeopleSub: "Busca y sigue a gente",
    emptyTitle: "Aún no hay notificaciones",
    emptySubtext: "Cuando alguien interactúe contigo, lo verás aquí",
  },
  de: {
    activity: "Aktivität",
    someone: "Jemand",
    followRequest: "möchte dir folgen",
    followAccepted: "hat deine Anfrage angenommen",
    like: "gefällt dein Beitrag",
    commentWithText: 'hat kommentiert: "{text}"',
    comment: "hat deinen Beitrag kommentiert",
    spark: "hat dir einen Spark geschickt",
    sparkOnPhoto: "Auf deinem Foto",
    sparkLeft: "Noch {left} zum Antworten",
    sparkView: "Ansehen",
    sparkMatch: "und du habt ein Match",
    sparkMatchSub: "Sag heute Abend Hallo",
    sparkSayHi: "Hallo sagen",
    requests: "Folgeanfragen",
    requestsSub: "{n} warten",
    findPeople: "Leute finden",
    findPeopleSub: "Leute suchen und folgen",
    emptyTitle: "Noch keine Aktivität",
    emptySubtext: "Wenn jemand mit dir interagiert, siehst du es hier",
  },
  fr: {
    activity: "Activité",
    someone: "Quelqu'un",
    followRequest: "veut te suivre",
    followAccepted: "a accepté ta demande",
    like: "a aimé ta publication",
    commentWithText: "a commenté : « {text} »",
    comment: "a commenté ta publication",
    spark: "t'a envoyé un spark",
    sparkOnPhoto: "Sur ta photo",
    sparkLeft: "Encore {left} pour répondre",
    sparkView: "Voir",
    sparkMatch: "et toi, vous avez matché",
    sparkMatchSub: "Dis bonjour ce soir",
    sparkSayHi: "Dire bonjour",
    requests: "Demandes d'abonnement",
    requestsSub: "{n} en attente",
    findPeople: "Trouver des personnes",
    findPeopleSub: "Recherche et suis des personnes",
    emptyTitle: "Aucune activité pour l'instant",
    emptySubtext: "Quand quelqu'un interagit avec toi, tu le verras ici",
  },
  it: {
    activity: "Attività",
    someone: "Qualcuno",
    followRequest: "vuole seguirti",
    followAccepted: "ha accettato la tua richiesta",
    like: "ha messo mi piace al tuo post",
    commentWithText: 'ha commentato: "{text}"',
    comment: "ha commentato il tuo post",
    spark: "ti ha mandato uno spark",
    sparkOnPhoto: "Sulla tua foto",
    sparkLeft: "Ancora {left} per rispondere",
    sparkView: "Vedi",
    sparkMatch: "e tu avete fatto match",
    sparkMatchSub: "Saluta stasera",
    sparkSayHi: "Saluta",
    requests: "Richieste di follow",
    requestsSub: "{n} in attesa",
    findPeople: "Trova persone",
    findPeopleSub: "Cerca e segui persone",
    emptyTitle: "Ancora nessuna attività",
    emptySubtext: "Quando qualcuno interagisce con te, lo vedrai qui",
  },
  pt: {
    activity: "Atividade",
    someone: "Alguém",
    followRequest: "quer seguir-te",
    followAccepted: "aceitou o teu pedido",
    like: "gostou da tua publicação",
    commentWithText: 'comentou: "{text}"',
    comment: "comentou a tua publicação",
    spark: "enviou-te um spark",
    sparkOnPhoto: "Na tua foto",
    sparkLeft: "Faltam {left} para responder",
    sparkView: "Ver",
    sparkMatch: "e tu fizeram match",
    sparkMatchSub: "Diz olá esta noite",
    sparkSayHi: "Dizer olá",
    requests: "Pedidos para seguir",
    requestsSub: "{n} à espera",
    findPeople: "Encontrar pessoas",
    findPeopleSub: "Procura e segue pessoas",
    emptyTitle: "Ainda não há atividade",
    emptySubtext: "Quando alguém interagir contigo, vais ver aqui",
  },
});

interface Notification {
  id: string;
  user_id: string;
  actor_id: string;
  type: "follow_request" | "follow_accepted" | "like" | "comment" | "spark" | "spark_match";
  post_id: string | null;
  comment_text: string | null;
  read: boolean;
  created_at: string;
  actor?: Profile;
  post?: { media_url: string; thumbnail_url: string | null; media_type: string } | null;
}

function postThumb(n: Notification): string | null {
  if (!n.post) return null;
  return n.post.media_type === "video" ? n.post.thumbnail_url : n.post.media_url;
}

function notificationText(n: Notification): string {
  switch (n.type) {
    case "follow_request":
      return t("followRequest");
    case "follow_accepted":
      return t("followAccepted");
    case "like":
      return t("like");
    case "spark":
      return t("spark");
    case "spark_match":
      return t("sparkMatch");
    case "comment":
      return n.comment_text
        ? t("commentWithText", {
            text:
              n.comment_text.length > 40
                ? n.comment_text.slice(0, 40) + "…"
                : n.comment_text,
          })
        : t("comment");
  }
}

function notificationIcon(type: string): {
  name: keyof typeof Ionicons.glyphMap;
  bg: string;
  fg: string;
} {
  switch (type) {
    case "follow_request":
      return { name: "person-add", bg: colors.accent, fg: colors.background };
    case "follow_accepted":
      return {
        name: "checkmark-circle",
        bg: colors.accent,
        fg: colors.background,
      };
    case "like":
      return { name: "heart", bg: colors.error, fg: colors.text };
    case "comment":
      return { name: "chatbubble", bg: colors.accent, fg: colors.background };
    case "spark":
    case "spark_match":
      return { name: "flash", bg: colors.accent, fg: colors.background };
    default:
      return { name: "notifications", bg: colors.textMuted, fg: colors.text };
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomPad = insets.bottom + spacing.xl;
  const [requests, setRequests] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  // Pending sparks by sender, so a spark row can open its card directly
  const [pending, setPending] = useState<Map<string, IncomingSpark>>(new Map());
  // Ids that were unread at some point this session: they keep their
  // highlight until the user leaves the screen (markAllRead runs on blur).
  const unreadIdsRef = useRef<Set<string>>(new Set());

  const fetchNotifications = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const query = (cols: string) =>
      supabase
        .from("notifications")
        .select(cols)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
    const [res, sparks] = await Promise.all([
      query("*, actor:actor_id(*), post:post_id(media_url, thumbnail_url, media_type)"),
      incomingSparks(),
    ]);
    let data = res.data as unknown[] | null;
    if (res.error) data = (await query("*, actor:actor_id(*)")).data as unknown[] | null;
    setPending(new Map(sparks.map((sp) => [sp.from_id, sp])));
    const { count: reqCount } = await supabase
      .from("follows")
      .select("follower_id", { count: "exact", head: true })
      .eq("following_id", user.id)
      .eq("status", "pending");
    setRequests(reqCount ?? 0);

    if (data) {
      const blocked = new Set<string>(await myBlockedUsers(user.id));
      const items = (data as Notification[]).filter((n) => !blocked.has(n.actor_id));
      for (const n of items) {
        if (!n.read) unreadIdsRef.current.add(n.id);
      }
      setNotifications(items);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications().finally(() => setLoaded(true));
      return () => {
        // Mark read on blur so highlights survive the session
        markAllRead();
        unreadIdsRef.current = new Set();
      };
    }, [fetchNotifications])
  );

  useEffect(() => {
    const channel = supabase
      .channel(`notifications-realtime-${Date.now()}-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        (payload) => {
          if (payload.new && (payload.new as any).user_id === userId) {
            fetchNotifications();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchNotifications]);

  async function markAllRead() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", user.id)
      .eq("read", false);
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  }

  function handlePress(n: Notification) {
    if (n.type === "spark") {
      const sp = pending.get(n.actor_id);
      if (sp) router.push(`/spark/${sp.spark_id}`);
      else router.push(`/user/${n.actor_id}`);
    } else if (n.type === "spark_match") {
      startConversation(n.actor_id).then((cid) => {
        // Match over: their profile instead of nothing
        router.push(cid ? `/messages/${cid}` : `/user/${n.actor_id}`);
      });
    } else if (n.type === "follow_request") {
      router.push("/follow-requests");
    } else if (n.type === "follow_accepted") {
      router.push(`/user/${n.actor_id}`);
    } else if ((n.type === "like" || n.type === "comment") && n.post_id) {
      router.push(`/post/${n.post_id}`);
    } else {
      router.push(`/user/${n.actor_id}`);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{t("activity")}</Text>
        <View style={styles.back} />
      </View>

      {!loaded ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          }
          renderItem={({ item }) => {
            const isSpark = item.type === "spark" || item.type === "spark_match";
            if (isSpark) {
              const highlighted = !item.read || unreadIdsRef.current.has(item.id);
              const sp = item.type === "spark" ? pending.get(item.actor_id) : undefined;
              const thumb = postThumb(item) ?? sp?.post_media ?? null;
              const sub =
                item.type === "spark_match"
                  ? t("sparkMatchSub")
                  : sp
                  ? t("sparkLeft", { left: timeLeftShort(sp.expires_at) })
                  : t("sparkOnPhoto");
              return (
                <TouchableOpacity
                  style={[styles.sparkRow, highlighted && styles.rowUnread]}
                  onPress={() => handlePress(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.sparkAvatar}>
                    <Avatar
                      username={item.actor?.username ?? "?"}
                      avatarUrl={item.actor?.avatar_url}
                      size="md"
                    />
                    <View style={styles.sparkBadge}>
                      <SparkIcon size={20} />
                    </View>
                  </View>
                  <View style={styles.textWrap}>
                    <Text style={styles.sparkText} numberOfLines={2}>
                      <Text style={styles.rowUsername}>
                        {item.actor?.username ?? t("someone")}{" "}
                      </Text>
                      {notificationText(item)}
                    </Text>
                    <Text style={styles.sparkSub} numberOfLines={1}>
                      {sub} · {timeAgo(item.created_at)}
                    </Text>
                  </View>
                  {item.type === "spark_match" ? (
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{t("sparkSayHi")}</Text>
                    </View>
                  ) : sp ? (
                    thumb ? (
                      <View>
                        <Image source={{ uri: thumb }} style={styles.thumb} contentFit="cover" />
                        <View style={styles.thumbBolt}>
                          <SparkIcon size={18} />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.pill}>
                        <Text style={styles.pillText}>{t("sparkView")}</Text>
                      </View>
                    )
                  ) : thumb ? (
                    <Image source={{ uri: thumb }} style={[styles.thumb, styles.thumbDone]} contentFit="cover" />
                  ) : null}
                </TouchableOpacity>
              );
            }
            const icon = notificationIcon(item.type);
            const highlighted =
              !item.read || unreadIdsRef.current.has(item.id);
            return (
              <TouchableOpacity
                style={[styles.row, highlighted && styles.rowUnread]}
                onPress={() => handlePress(item)}
                activeOpacity={0.7}
              >
                <View style={styles.avatarWrap}>
                  <Avatar
                    username={item.actor?.username ?? "?"}
                    avatarUrl={item.actor?.avatar_url}
                    size="sm"
                  />
                  <View style={[styles.iconBadge, { backgroundColor: icon.bg }]}>
                    <Ionicons name={icon.name} size={10} color={icon.fg} />
                  </View>
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.rowText}>
                    <Text style={styles.rowUsername}>
                      {item.actor?.username ?? t("someone")}{" "}
                    </Text>
                    {notificationText(item)}
                  </Text>
                  <Text style={styles.rowTime}>{timeAgo(item.created_at)}</Text>
                </View>
              </TouchableOpacity>
            );
          }}
          ListHeaderComponent={
            (
              <TouchableOpacity
                style={styles.requestsRow}
                onPress={() => router.push("/follow-requests")}
                activeOpacity={0.7}
              >
                <View style={styles.requestsIcon}>
                  <Ionicons name="person-add" size={20} color={colors.background} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.requestsTitle}>{requests > 0 ? t("requests") : t("findPeople")}</Text>
                  <Text style={styles.rowTime}>{requests > 0 ? t("requestsSub", { n: String(requests) }) : t("findPeopleSub")}</Text>
                </View>
                {requests > 0 && <View style={styles.requestsDot} />}
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </TouchableOpacity>
            )
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons
                name="notifications-off-outline"
                size={48}
                color={colors.textDimmer}
              />
              <Text style={styles.emptyTitle}>{t("emptyTitle")}</Text>
              <Text style={styles.emptySubtext}>
                {t("emptySubtext")}
              </Text>
            </View>
          }
          contentContainerStyle={
            notifications.length === 0 && requests === 0
              ? styles.emptyList
              : { paddingBottom: bottomPad }
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  topBarTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  back: { width: 28 },
  requestsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  requestsIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  requestsTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  requestsDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  sparkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    minHeight: 76,
  },
  sparkAvatar: {
    padding: 2,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.text,
  },
  sparkBadge: {
    position: "absolute",
    bottom: -4,
    right: -4,
    padding: 2,
    borderRadius: 999,
    backgroundColor: colors.background,
  },
  sparkText: {
    color: colors.textSecondary,
    fontSize: fonts.body,
    lineHeight: 20,
  },
  sparkSub: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginTop: 3,
  },
  thumb: {
    width: 46,
    height: 58,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  thumbDone: { opacity: 0.5 },
  thumbBolt: {
    position: "absolute",
    top: -6,
    right: -6,
    padding: 2,
    borderRadius: 999,
    backgroundColor: colors.background,
  },
  pill: {
    paddingHorizontal: 16,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: { color: colors.background, fontSize: fonts.small, fontWeight: "800" },
  rowUnread: {
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  avatarWrap: {
    position: "relative",
  },
  iconBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.background,
  },
  textWrap: {
    flex: 1,
  },
  rowText: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    lineHeight: 18,
  },
  rowUsername: {
    color: colors.text,
    fontWeight: "700",
  },
  rowTime: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginTop: 2,
  },
  empty: {
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: 100,
  },
  emptyTitle: {
    color: colors.textDim,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  emptySubtext: {
    color: colors.textDimmer,
    fontSize: fonts.small,
    textAlign: "center",
    paddingHorizontal: spacing.xxl,
  },
  emptyList: {
    flex: 1,
  },
});
