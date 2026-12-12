import { useState, useCallback, useEffect, useRef } from "react";
import {
  AppState,
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { supabase } from "../../lib/supabase";
import { askForReviewSoon } from "../../lib/review";
import { setBlocked } from "../../lib/profilePrivacy";
import { Profile } from "../../lib/types";
import Avatar from "../../components/Avatar";
import { colors, spacing, fonts, layout, type } from "../../components/theme";
import { defineStrings, lang, locale } from "../../lib/i18n";
import { notify, sendPushNotification } from "../../lib/notifications";
import {
  Conversation,
  Message,
  canMessage,
  markConversationRead,
  otherUserId,
} from "../../lib/messages";
import { sparkState, unmatch, timeLeftShort } from "../../lib/sparks";
import SparkIcon from "../../components/SparkIcon";

import { a11y } from "../../lib/a11y";
import { goBack } from "../../lib/nav";
const t = defineStrings({
  en: {
    placeholder: "Message",
    send: "Send",
    locked: "This chat is closed. Sparks last 24 hours: follow each other to keep talking.",
    loadFailed: "Couldn't load this chat.",
    notSent: "Not sent · Tap to retry",
    matchedAt: "{left} left · Matched at {party}",
    matched: "{left} left · Matched",
    mutual: "You follow each other",
    emptyMatchAt: "You matched at {party}.",
    emptyMatch: "You matched.",
    emptyHint: "Say hi while you're both out 👋",
    emptyMutual: "Say hi 👋",
    follow: "Follow",
    requested: "Requested",
    viewProfile: "View profile",
    unmatch: "Unmatch",
    unmatchConfirm: "Unmatch {name}? The chat closes and you won't see each other's photos anymore.",
    report: "Report",
    block: "Block",
    cancel: "Cancel",
    reportWhy: "Why are you reporting this person?",
    harassment: "Harassment",
    inappropriate: "Inappropriate",
    spam: "Spam",
    thanks: "Thanks",
    reportSent: "We'll review it within 24 hours.",
    reportFailed: "Couldn't send the report. Try again.",
    blockFailed: "Couldn't block them. Try again.",
    blockConfirm: "Block {name}? They won't be able to see your profile or message you.",
    error: "Error",
    today: "Today",
    yesterday: "Yesterday",
  },
  es: {
    placeholder: "Mensaje",
    send: "Enviar",
    locked: "Este chat está cerrado. Los sparks duran 24 horas: síganse para seguir platicando.",
    loadFailed: "No se pudo cargar este chat.",
    notSent: "No se envió · Toca para reintentar",
    matchedAt: "Quedan {left} · Match en {party}",
    matched: "Quedan {left} · Match",
    mutual: "Se siguen mutuamente",
    emptyMatchAt: "Hicieron match en {party}.",
    emptyMatch: "Hicieron match.",
    emptyHint: "Salúdale mientras los dos andan afuera 👋",
    emptyMutual: "Saluda 👋",
    follow: "Seguir",
    requested: "Solicitado",
    viewProfile: "Ver perfil",
    unmatch: "Deshacer match",
    unmatchConfirm: "¿Deshacer el match con {name}? El chat se cierra y ya no verán sus fotos.",
    report: "Reportar",
    block: "Bloquear",
    cancel: "Cancelar",
    reportWhy: "¿Por qué reportas a esta persona?",
    harassment: "Acoso",
    inappropriate: "Inapropiado",
    spam: "Spam",
    thanks: "Gracias",
    reportSent: "Lo revisaremos en menos de 24 horas.",
    reportFailed: "No se pudo enviar el reporte. Intenta de nuevo.",
    blockFailed: "No se pudo bloquear. Intenta de nuevo.",
    blockConfirm: "¿Bloquear a {name}? No podrá ver tu perfil ni escribirte.",
    error: "Error",
    today: "Hoy",
    yesterday: "Ayer",
  },
  de: {
    placeholder: "Nachricht",
    send: "Senden",
    locked: "Dieser Chat ist geschlossen. Sparks halten 24 Stunden: folgt euch gegenseitig, um weiterzuschreiben.",
    loadFailed: "Dieser Chat konnte nicht geladen werden.",
    notSent: "Nicht gesendet · Tippen zum Wiederholen",
    matchedAt: "Noch {left} · Match bei {party}",
    matched: "Noch {left} · Match",
    mutual: "Ihr folgt euch gegenseitig",
    emptyMatchAt: "Ihr habt ein Match bei {party}.",
    emptyMatch: "Ihr habt ein Match.",
    emptyHint: "Sag Hallo, solange ihr beide unterwegs seid 👋",
    emptyMutual: "Sag Hallo 👋",
    follow: "Folgen",
    requested: "Angefragt",
    viewProfile: "Profil ansehen",
    unmatch: "Match auflösen",
    unmatchConfirm: "Match mit {name} auflösen? Der Chat wird geschlossen und ihr seht eure Fotos nicht mehr.",
    report: "Melden",
    block: "Blockieren",
    cancel: "Abbrechen",
    reportWhy: "Warum meldest du diese Person?",
    harassment: "Belästigung",
    inappropriate: "Unangemessen",
    spam: "Spam",
    thanks: "Danke",
    reportSent: "Wir prüfen es innerhalb von 24 Stunden.",
    reportFailed: "Die Meldung konnte nicht gesendet werden. Versuch es noch mal.",
    blockFailed: "Blockieren hat nicht geklappt. Versuch es noch mal.",
    blockConfirm: "{name} blockieren? Die Person kann dann dein Profil nicht mehr sehen und dir nicht schreiben.",
    error: "Fehler",
    today: "Heute",
    yesterday: "Gestern",
  },
  fr: {
    placeholder: "Message",
    send: "Envoyer",
    locked: "Ce chat est fermé. Les sparks durent 24 heures : suivez-vous pour continuer à discuter.",
    loadFailed: "Impossible de charger ce chat.",
    notSent: "Non envoyé · Touche pour réessayer",
    matchedAt: "Encore {left} · Match à {party}",
    matched: "Encore {left} · Match",
    mutual: "Vous vous suivez",
    emptyMatchAt: "Vous avez matché à {party}.",
    emptyMatch: "Vous avez matché.",
    emptyHint: "Dis bonjour tant que vous êtes sortis tous les deux 👋",
    emptyMutual: "Dis bonjour 👋",
    follow: "Suivre",
    requested: "Demandé",
    viewProfile: "Voir le profil",
    unmatch: "Annuler le match",
    unmatchConfirm: "Annuler le match avec {name} ? Le chat se ferme et vous ne verrez plus vos photos.",
    report: "Signaler",
    block: "Bloquer",
    cancel: "Annuler",
    reportWhy: "Pourquoi signales-tu cette personne ?",
    harassment: "Harcèlement",
    inappropriate: "Inapproprié",
    spam: "Spam",
    thanks: "Merci",
    reportSent: "Nous l'examinerons sous 24 heures.",
    reportFailed: "Impossible d'envoyer le signalement. Réessaie.",
    blockFailed: "Impossible de bloquer. Réessaie.",
    blockConfirm: "Bloquer {name} ? Cette personne ne pourra plus voir ton profil ni t'écrire.",
    error: "Erreur",
    today: "Aujourd'hui",
    yesterday: "Hier",
  },
  it: {
    placeholder: "Messaggio",
    send: "Invia",
    locked: "Questa chat è chiusa. Gli spark durano 24 ore: seguitevi a vicenda per continuare a parlare.",
    loadFailed: "Impossibile caricare questa chat.",
    notSent: "Non inviato · Tocca per riprovare",
    matchedAt: "Ancora {left} · Match a {party}",
    matched: "Ancora {left} · Match",
    mutual: "Vi seguite a vicenda",
    emptyMatchAt: "Avete fatto match a {party}.",
    emptyMatch: "Avete fatto match.",
    emptyHint: "Saluta mentre siete entrambi fuori 👋",
    emptyMutual: "Saluta 👋",
    follow: "Segui",
    requested: "Richiesto",
    viewProfile: "Vedi profilo",
    unmatch: "Annulla match",
    unmatchConfirm: "Annullare il match con {name}? La chat si chiude e non vedrete più le vostre foto.",
    report: "Segnala",
    block: "Blocca",
    cancel: "Annulla",
    reportWhy: "Perché segnali questa persona?",
    harassment: "Molestie",
    inappropriate: "Inappropriato",
    spam: "Spam",
    thanks: "Grazie",
    reportSent: "Lo esamineremo entro 24 ore.",
    reportFailed: "Impossibile inviare la segnalazione. Riprova.",
    blockFailed: "Impossibile bloccare. Riprova.",
    blockConfirm: "Bloccare {name}? Non potrà più vedere il tuo profilo né scriverti.",
    error: "Errore",
    today: "Oggi",
    yesterday: "Ieri",
  },
  pt: {
    placeholder: "Mensagem",
    send: "Enviar",
    locked: "Este chat está fechado. Os sparks duram 24 horas: sigam-se um ao outro para continuar a falar.",
    loadFailed: "Não foi possível carregar este chat.",
    notSent: "Não enviada · Toca para tentar de novo",
    matchedAt: "Faltam {left} · Match em {party}",
    matched: "Faltam {left} · Match",
    mutual: "Seguem-se um ao outro",
    emptyMatchAt: "Fizeram match em {party}.",
    emptyMatch: "Fizeram match.",
    emptyHint: "Diz olá enquanto estão os dois fora 👋",
    emptyMutual: "Diz olá 👋",
    follow: "Seguir",
    requested: "Pedido",
    viewProfile: "Ver perfil",
    unmatch: "Desfazer match",
    unmatchConfirm: "Desfazer o match com {name}? O chat fecha e deixam de ver as fotos um do outro.",
    report: "Denunciar",
    block: "Bloquear",
    cancel: "Cancelar",
    reportWhy: "Porque estás a denunciar esta pessoa?",
    harassment: "Assédio",
    inappropriate: "Inapropriado",
    spam: "Spam",
    thanks: "Obrigado",
    reportSent: "Vamos analisar em menos de 24 horas.",
    reportFailed: "Não foi possível enviar a denúncia. Tenta de novo.",
    blockFailed: "Não foi possível bloquear. Tenta de novo.",
    blockConfirm: "Bloquear {name}? Não vai poder ver o teu perfil nem enviar-te mensagens.",
    error: "Erro",
    today: "Hoje",
    yesterday: "Ontem",
  },
});

const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };
const PAGE = 60;
const GAP_FOR_TIME = 30 * 60 * 1000; // a time label after 30 min of silence
const GROUP_WINDOW = 3 * 60 * 1000; // same sender within 3 min = one group

type Mini = Pick<Profile, "id" | "username" | "avatar_url">;

function timeLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
  const days = Math.floor(
    (new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000
  );
  if (days === 0) return `${t("today")} ${time}`;
  if (days === 1) return `${t("yesterday")} ${time}`;
  const day = d.toLocaleDateString(locale, {
    weekday: days < 7 ? "long" : undefined,
    month: days < 7 ? undefined : "short",
    day: days < 7 ? undefined : "numeric",
  });
  return `${day} ${time}`;
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [me, setMe] = useState<string | null>(null);
  const [myName, setMyName] = useState("");
  const [other, setOther] = useState<Mini | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = messages;
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const [text, setText] = useState("");
  const [matched, setMatched] = useState(false);
  const [matchParty, setMatchParty] = useState<string | null>(null);
  const [matchUntil, setMatchUntil] = useState<string | null>(null);
  // Keep the countdown fresh; when the match runs out, re-check the chat
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);
  const [mutual, setMutual] = useState(false);
  // My follow toward them: null = not following
  const [myFollow, setMyFollow] = useState<"pending" | "accepted" | null>(null);
  const focused = useRef(false);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !id) {
      setLoadError(true);
      return;
    }
    setMe(user.id);
    const { data: convo, error } = await supabase
      .from("conversations")
      .select("*")
      .eq("id", id)
      .single();
    if (error || !convo) {
      setLoadError(messagesRef.current.length === 0);
      return;
    }
    const otherId = otherUserId(convo as Conversation, user.id);
    const [{ data: profiles }, { data: msgs }, ok, state, { data: follows }] = await Promise.all([
      supabase.from("profiles").select("id, username, avatar_url").in("id", [otherId, user.id]),
      supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", id)
        .order("created_at", { ascending: false })
        .limit(PAGE),
      canMessage(otherId),
      sparkState(otherId),
      supabase
        .from("follows")
        .select("follower_id, status")
        .or(
          `and(follower_id.eq.${user.id},following_id.eq.${otherId}),and(follower_id.eq.${otherId},following_id.eq.${user.id})`
        ),
    ]);
    const list = (profiles ?? []) as Mini[];
    setOther(list.find((p) => p.id === otherId) ?? { id: otherId, username: "", avatar_url: null });
    setMyName(list.find((p) => p.id === user.id)?.username ?? "");
    // Keep what's still sending or failed
    if (msgs) {
      setMessages((prev) => [...prev.filter((m) => m.pending || m.failed), ...(msgs as Message[])]);
    }
    setAllowed(ok);
    setMatched(!!state?.matched);
    setMatchParty(state?.matched_at_party ?? null);
    setMatchUntil(state?.matched_until ?? null);
    const rows = (follows ?? []) as { follower_id: string; status: string }[];
    const mine = rows.find((r) => r.follower_id === user.id);
    const theirs = rows.find((r) => r.follower_id === otherId);
    setMyFollow(mine ? (mine.status as "pending" | "accepted") : null);
    setMutual(mine?.status === "accepted" && theirs?.status === "accepted");
    setLoadError(false);
    markConversationRead(id);
  }, [id]);

  useEffect(() => {
    load().finally(() => setLoading(false));
    // Messages that arrived while the app was in the background
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") load();
    });
    return () => sub.remove();
  }, [load]);

  // The match ran out with the chat open: lock the box now, not after a failed send
  useEffect(() => {
    if (!matchUntil) return;
    const ms = new Date(matchUntil).getTime() - Date.now();
    if (ms <= 0 || ms > 3 * 86_400_000) return;
    const timer = setTimeout(load, ms + 1500);
    return () => clearTimeout(timer);
  }, [matchUntil, load]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      if (id) markConversationRead(id);
      return () => {
        focused.current = false;
      };
    }, [id])
  );

  // Live messages
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`chat-${id}-${Date.now()}-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            // Our own message echoed back: replace the optimistic copy
            const pendingIdx = prev.findIndex(
              (m) => m.pending && m.sender_id === msg.sender_id && m.body === msg.body
            );
            if (pendingIdx !== -1) {
              const next = [...prev];
              next[pendingIdx] = msg;
              return next;
            }
            return [msg, ...prev];
          });
          if (focused.current) markConversationRead(id);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id]);

  async function send(body: string, retryId?: string) {
    if (!me || !id || !other) return;
    const trimmed = body.trim();
    if (!trimmed) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const tempId = retryId ?? `temp-${Date.now()}`;
    const temp: Message = {
      id: tempId,
      conversation_id: id,
      sender_id: me,
      body: trimmed,
      created_at: new Date().toISOString(),
      pending: true,
    };
    setMessages((prev) =>
      retryId ? prev.map((m) => (m.id === retryId ? temp : m)) : [temp, ...prev]
    );
    if (!retryId) setText("");

    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: id, sender_id: me, body: trimmed })
      .select()
      .single();

    if (error || !data) {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
      // Most likely an unmatch, unfollow or block: re-check and lock the input
      canMessage(other.id).then(setAllowed);
      return;
    }
    setMessages((prev) => {
      const withoutTemp = prev.filter((m) => m.id !== tempId);
      return withoutTemp.some((m) => m.id === (data as Message).id)
        ? withoutTemp
        : [data as Message, ...withoutTemp];
    });
    sendPushNotification(other.id, myName || "Danzo", trimmed.slice(0, 120), {
      screen: "chat",
      conversationId: id,
    });
  }

  async function follow() {
    if (!me || !other || myFollow) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMyFollow("pending");
    const { error } = await supabase.from("follows").insert({ follower_id: me, following_id: other.id });
    if (error && error.code !== "23505") {
      setMyFollow(null);
      return;
    }
    if (!error) {
      notify(other.id, "follow_request");
      askForReviewSoon("chat");
    }
  }

  function showOptions() {
    if (!other) return;
    Alert.alert(other.username, "", [
      { text: t("viewProfile"), onPress: () => router.push(`/user/${other.id}`) },
      ...(matched ? [{ text: t("unmatch"), onPress: confirmUnmatch }] : []),
      { text: t("report"), onPress: reportUser },
      { text: t("block"), style: "destructive" as const, onPress: confirmBlock },
      { text: t("cancel"), style: "cancel" as const },
    ]);
  }

  function confirmUnmatch() {
    if (!other) return;
    Alert.alert(t("unmatch"), t("unmatchConfirm", { name: other.username }), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("unmatch"),
        style: "destructive",
        onPress: async () => {
          await unmatch(other.id);
          goBack(router);
        },
      },
    ]);
  }

  function reportUser() {
    Alert.alert(t("report"), t("reportWhy"), [
      { text: t("harassment"), onPress: () => submitReport("harassment") },
      { text: t("inappropriate"), onPress: () => submitReport("inappropriate") },
      { text: t("spam"), onPress: () => submitReport("spam") },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  async function submitReport(reason: string) {
    if (!me || !other) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: me,
      target_type: "user",
      target_id: other.id,
      reason,
      description: `Reported from direct messages (conversation ${id})`,
    });
    if (error) {
      Alert.alert(t("error"), t("reportFailed"));
      return;
    }
    Alert.alert(t("thanks"), t("reportSent"));
  }

  function confirmBlock() {
    if (!other) return;
    Alert.alert(t("block"), t("blockConfirm", { name: other.username }), [
      { text: t("cancel"), style: "cancel" },
      { text: t("block"), style: "destructive", onPress: blockUser },
    ]);
  }

  async function blockUser() {
    if (!me || !other) return;
    if (!(await setBlocked(me, other.id, true))) {
      Alert.alert(t("error"), t("blockFailed"));
      return;
    }
    await supabase.from("follows").delete().eq("follower_id", me).eq("following_id", other.id);
    await supabase.from("follows").delete().eq("follower_id", other.id).eq("following_id", me);
    if (matched) await unmatch(other.id);
    goBack(router);
  }

  const matchLive = matched && !!matchUntil && new Date(matchUntil).getTime() > Date.now();
  const subtitle = matchLive
    ? matchParty
      ? t("matchedAt", { party: matchParty, left: timeLeftShort(matchUntil!) })
      : t("matched", { left: timeLeftShort(matchUntil!) })
    : mutual
    ? t("mutual")
    : null;

  // The list is inverted: index + 1 is the OLDER message, index - 1 the newer
  const renderItem = ({ item, index }: { item: Message; index: number }) => {
    const mine = item.sender_id === me;
    const older = messages[index + 1];
    const newer = messages[index - 1];
    const ts = new Date(item.created_at).getTime();
    const showTime = !older || ts - new Date(older.created_at).getTime() > GAP_FOR_TIME;
    const joinsOlder =
      !showTime && !!older && older.sender_id === item.sender_id && ts - new Date(older.created_at).getTime() < GROUP_WINDOW;
    const joinsNewer =
      !!newer &&
      newer.sender_id === item.sender_id &&
      new Date(newer.created_at).getTime() - ts < GROUP_WINDOW &&
      new Date(newer.created_at).getTime() - ts <= GAP_FOR_TIME;

    return (
      <View>
        {showTime && <Text style={styles.timeLabel}>{timeLabel(item.created_at)}</Text>}
        <TouchableOpacity
          activeOpacity={item.failed ? 0.7 : 1}
          disabled={!item.failed}
          onPress={() => send(item.body, item.id)}
          style={[
            styles.bubbleRow,
            mine ? styles.rowMine : styles.rowTheirs,
            { marginTop: joinsOlder ? 2 : 10 },
          ]}
        >
          <View
            style={[
              styles.bubble,
              mine ? styles.bubbleMine : styles.bubbleTheirs,
              mine
                ? { borderTopRightRadius: joinsOlder ? 6 : 20, borderBottomRightRadius: joinsNewer ? 6 : 20 }
                : { borderTopLeftRadius: joinsOlder ? 6 : 20, borderBottomLeftRadius: joinsNewer ? 6 : 20 },
              item.pending && styles.bubblePending,
              item.failed && styles.bubbleFailed,
            ]}
          >
            <Text style={mine ? styles.textMine : styles.textTheirs}>{item.body}</Text>
          </View>
        </TouchableOpacity>
        {item.failed && <Text style={styles.failed}>{t("notSent")}</Text>}
      </View>
    );
  };

  const canSend = text.trim().length > 0;

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right", "bottom"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.who}
          onPress={() => other && router.push(`/user/${other.id}`)}
          activeOpacity={0.7}
        >
          <Avatar username={other?.username || "?"} avatarUrl={other?.avatar_url} size="sm" />
          <View style={styles.whoText}>
            <Text style={styles.whoName} numberOfLines={1}>
              {other?.username}
            </Text>
            {subtitle && (
              <View style={styles.subRow}>
                {matchLive && <SparkIcon size={13} />}
                <Text style={styles.whoSub} numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
        {other && !myFollow && allowed && (
          <TouchableOpacity style={styles.followPill} onPress={follow} activeOpacity={0.8}>
            <Text style={styles.followText}>{t("follow")}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={showOptions} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("more")}>
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {loading ? (
          <View style={{ flex: 1, alignItems: "center", paddingTop: 40 }}>
            <ActivityIndicator color={colors.textMuted} />
          </View>
        ) : loadError ? (
          <Text style={styles.center}>{t("loadFailed")}</Text>
        ) : messages.length === 0 ? (
          <Animated.View entering={FadeIn.duration(300)} style={styles.empty}>
            <Animated.View entering={ZoomIn.springify().damping(12)}>
              <Avatar username={other?.username || "?"} avatarUrl={other?.avatar_url} size="lg" />
              {matched && (
                <View style={styles.emptyBolt}>
                  <Ionicons name="flash" size={14} color={colors.background} />
                </View>
              )}
            </Animated.View>
            <Text style={styles.emptyName}>{other?.username}</Text>
            <Text style={styles.emptyLine}>
              {matched
                ? matchParty
                  ? t("emptyMatchAt", { party: matchParty })
                  : t("emptyMatch")
                : t("emptyMutual")}
            </Text>
            {matched && <Text style={styles.emptyHint}>{t("emptyHint")}</Text>}
          </Animated.View>
        ) : (
          <FlatList
            data={messages}
            inverted
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
        )}

        {allowed ? (
          <View style={styles.inputBar}>
            <View style={styles.inputWrap}>
              <TextInput
                style={styles.input}
                value={text}
                onChangeText={setText}
                placeholder={t("placeholder")}
                placeholderTextColor={colors.textDim}
                multiline
                maxLength={2000}
                selectionColor={colors.text}
              />
              {canSend && (
                <Animated.View entering={ZoomIn.duration(160)}>
                  <TouchableOpacity
                    style={styles.sendBtn}
                    onPress={() => send(text)}
                    accessibilityLabel={t("send")}
                  >
                    <Ionicons name="arrow-up" size={18} color={colors.background} />
                  </TouchableOpacity>
                </Animated.View>
              )}
            </View>
          </View>
        ) : (
          <Text style={styles.locked}>{t("locked")}</Text>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, minWidth: 0 },
  whoText: { flexShrink: 1 },
  whoName: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  whoSub: { color: colors.textMuted, fontSize: 12, flexShrink: 1 },
  subRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  followPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  followText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  list: { flex: 1 },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  center: { flex: 1, color: colors.textMuted, fontSize: fonts.small, textAlign: "center", marginTop: 40 },
  timeLabel: {
    color: colors.textDim,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  bubbleRow: { flexDirection: "row" },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "76%",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  bubbleMine: { backgroundColor: colors.text },
  bubbleTheirs: { backgroundColor: colors.surface },
  bubblePending: { opacity: 0.5 },
  bubbleFailed: { opacity: 0.6 },
  textMine: { color: colors.background, fontSize: fonts.body, lineHeight: 21 },
  textTheirs: { color: colors.text, fontSize: fonts.body, lineHeight: 21 },
  failed: {
    color: colors.error,
    fontSize: 11,
    textAlign: "right",
    marginTop: 4,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxxl,
    paddingBottom: 80,
  },
  emptyBolt: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.text,
    borderWidth: 3,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyName: { color: colors.text, fontSize: 25, fontFamily: type.serif, marginTop: spacing.lg },
  emptyLine: { color: colors.textSecondary, fontSize: fonts.small, marginTop: 6, textAlign: "center" },
  emptyHint: { color: colors.textDim, fontSize: fonts.small, marginTop: 4, textAlign: "center" },
  inputBar: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    minHeight: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#3A3A3C",
    backgroundColor: "#121212",
    paddingLeft: 16,
    paddingRight: 5,
    paddingVertical: 5,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    color: colors.text,
    fontSize: fonts.body,
    paddingTop: 7,
    paddingBottom: 7,
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.sm,
  },
  locked: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.lg,
  },
});
