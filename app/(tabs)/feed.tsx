import { logFunnel } from "../../lib/funnel";
import BringCard from "../../components/BringCard";
import { closeFeedCard, feedCardDue } from "../../lib/bringCards";
import { shareInvite } from "../../lib/inviteShare";
import { useEffect, useState, useCallback, useRef, memo } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Pressable,
  RefreshControl,
  Dimensions,
  Alert,
  Modal,
  useWindowDimensions,
} from "react-native";
import { Text } from "../../components/ui/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect, useNavigation } from "expo-router";
import { Image } from "expo-image";
import { usePhotoRatio } from "../../lib/photoRatio";
import { VideoView, useVideoPlayer } from "expo-video";
import { GestureDetector, Gesture, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withDelay,
  withRepeat,
  runOnJS,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { supabase } from "../../lib/supabase";
import { askForReviewSoon } from "../../lib/review";
import { PROFILE_COLUMNS, myHiddenPeople } from "../../lib/profilePrivacy";
import { Post, Profile, NearbyPeda } from "../../lib/types";
import { notify } from "../../lib/notifications";
import Avatar from "../../components/Avatar";
import CommentSheet from "../../components/CommentSheet";
import PinchZoom from "../../components/PinchZoom";
import { colors, spacing, fonts, radii, layout, type } from "../../components/theme";
import { defineStrings, formatDistance, timeAgo } from "../../lib/i18n";
import { fetchUnreadConversations } from "../../lib/messages";
import { announceParty } from "../../lib/partyAlerts";
import { FEATURES } from "../../lib/features";

import { a11y } from "../../lib/a11y";
import { VerifiedBadge } from "../../components/VerifiedBadge";
import { memberCounts } from "../../lib/shareCard";
const t = defineStrings({
  en: {
    messages: "Messages",
    activity: "Activity",
    viewComments: (p) => (p.n === 1 ? "View 1 comment" : `View all ${p.n} comments`),
    ending: "ending",
    endsInHours: "ends in {n}h",
    endsInMins: "ends in {n} min",
    oops: "Oops",
    joinFailed: "Couldn't get you in. Try again.",
    emptyTitle: "It's quiet… for now",
    emptySub: "In the meantime, see what's happening",
    nearbyLabel: "EVENTS NEAR YOU",
    distance: "{d}",
    people: (p) => `${p.n} members going`,
    join: "Join",
    whoToFollow: "WHO TO FOLLOW",
    newToDanzo: "New to Danzo",
    requested: "Requested",
    follow: "Follow",
    postSomething: "Post something",
    reportTitle: "Report post",
    reportWhy: "Why are you reporting this post?",
    inappropriate: "Inappropriate",
    spam: "Spam",
    harassment: "Harassment",
    cancel: "Cancel",
    deleteTitle: "Delete post",
    deleteConfirm: "Are you sure? This can't be undone.",
    delete: "Delete",
    error: "Oops",
    deleteFailed: "Couldn't delete the post. Try again.",
    reportFailed: "Couldn't send the report. Try again.",
    thanks: "Thanks",
    reportSent: "Your report was sent",
    bringTitle: "Danzo is better with your people",
    bringBody: "Bring someone who wants to go out too.",
    bringCta: "Invite a friend",
    loadFailed: "Couldn't load",
    tapRetry: "Tap to retry",
    comment: "Comment",
  },
  es: {
    messages: "Mensajes",
    activity: "Actividad",
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentario" : `Ver los ${p.n} comentarios`),
    ending: "terminando",
    endsInHours: "termina en {n}h",
    endsInMins: "termina en {n}min",
    oops: "Ups",
    joinFailed: "No pudimos unirte al evento. Inténtalo de nuevo.",
    emptyTitle: "La noche está tranquila… todavía",
    emptySub: "Mientras tanto, mira lo que está pasando",
    nearbyLabel: "EVENTOS ACTIVOS CERCA DE TI",
    distance: "a {d}",
    people: (p) => `${p.n} miembros van`,
    join: "Únete",
    whoToFollow: "A QUIÉN SEGUIR",
    newToDanzo: "Nuevo en Danzo",
    requested: "Solicitado",
    follow: "Seguir",
    postSomething: "Sube algo",
    reportTitle: "Reportar publicación",
    reportWhy: "¿Por qué quieres reportar esta publicación?",
    inappropriate: "Inapropiado",
    spam: "Spam",
    harassment: "Acoso",
    cancel: "Cancelar",
    deleteTitle: "Borrar publicación",
    deleteConfirm: "¿Estás seguro? Esto no se puede deshacer.",
    delete: "Borrar",
    error: "Ups",
    deleteFailed: "No se pudo borrar la publicación. Inténtalo de nuevo.",
    reportFailed: "No se pudo enviar el reporte. Inténtalo de nuevo.",
    thanks: "Gracias",
    reportSent: "Tu reporte fue enviado",
    bringTitle: "Danzo es mejor con tu gente",
    bringBody: "Trae a alguien que también quiera salir.",
    bringCta: "Invitar a un amigo",
    loadFailed: "No se pudo cargar",
    tapRetry: "Toca para reintentar",
    comment: "Comentar",
  },
  de: {
    messages: "Nachrichten",
    activity: "Aktivität",
    viewComments: (p) => (p.n === 1 ? "1 Kommentar ansehen" : `Alle ${p.n} Kommentare ansehen`),
    ending: "endet gleich",
    endsInHours: "endet in {n} Std.",
    endsInMins: "endet in {n} Min.",
    oops: "Hoppla",
    joinFailed: "Beitreten hat nicht geklappt. Versuch es nochmal.",
    emptyTitle: "Noch ist es ruhig…",
    emptySub: "Schau dir in der Zwischenzeit an, was los ist",
    nearbyLabel: "EVENTS IN DEINER NÄHE",
    distance: "{d}",
    people: (p) => `${p.n} ${p.n === 1 ? "Mitglied geht" : "Mitglieder gehen"} hin`,
    join: "Beitreten",
    whoToFollow: "WEM DU FOLGEN KANNST",
    newToDanzo: "Neu bei Danzo",
    requested: "Angefragt",
    follow: "Folgen",
    postSomething: "Poste etwas",
    reportTitle: "Post melden",
    reportWhy: "Warum meldest du diesen Post?",
    inappropriate: "Unangemessen",
    spam: "Spam",
    harassment: "Belästigung",
    cancel: "Abbrechen",
    deleteTitle: "Post löschen",
    deleteConfirm: "Bist du sicher? Das kann nicht rückgängig gemacht werden.",
    delete: "Löschen",
    error: "Hoppla",
    deleteFailed: "Post konnte nicht gelöscht werden. Versuch es nochmal.",
    reportFailed: "Meldung konnte nicht gesendet werden. Versuch es nochmal.",
    thanks: "Danke",
    reportSent: "Deine Meldung wurde gesendet",
    bringTitle: "Danzo ist besser mit deinen Leuten",
    bringBody: "Bring jemanden mit, der auch rausgehen will.",
    bringCta: "Freund einladen",
    loadFailed: "Laden fehlgeschlagen",
    tapRetry: "Tippen zum Wiederholen",
    comment: "Kommentieren",
  },
  fr: {
    messages: "Messages",
    activity: "Activité",
    viewComments: (p) => (p.n === 1 ? "Voir 1 commentaire" : `Voir les ${p.n} commentaires`),
    ending: "se termine",
    endsInHours: "fin dans {n} h",
    endsInMins: "fin dans {n} min",
    oops: "Oups",
    joinFailed: "Impossible de te faire entrer. Réessaie.",
    emptyTitle: "C'est calme… pour l'instant",
    emptySub: "En attendant, vois ce qui se passe",
    nearbyLabel: "ÉVÉNEMENTS PRÈS DE TOI",
    distance: "à {d}",
    people: (p) => `${p.n} ${p.n <= 1 ? "membre y va" : "membres y vont"}`,
    join: "Rejoindre",
    whoToFollow: "QUI SUIVRE",
    newToDanzo: "Nouveau sur Danzo",
    requested: "Demandé",
    follow: "Suivre",
    postSomething: "Poste quelque chose",
    reportTitle: "Signaler le post",
    reportWhy: "Pourquoi signales-tu ce post ?",
    inappropriate: "Inapproprié",
    spam: "Spam",
    harassment: "Harcèlement",
    cancel: "Annuler",
    deleteTitle: "Supprimer le post",
    deleteConfirm: "Tu es sûr ? C'est irréversible.",
    delete: "Supprimer",
    error: "Oups",
    deleteFailed: "Impossible de supprimer le post. Réessaie.",
    reportFailed: "Impossible d'envoyer le signalement. Réessaie.",
    thanks: "Merci",
    reportSent: "Ton signalement a été envoyé",
    bringTitle: "Danzo, c'est mieux avec tes potes",
    bringBody: "Invite quelqu'un qui a aussi envie de sortir.",
    bringCta: "Inviter un ami",
    loadFailed: "Chargement impossible",
    tapRetry: "Touche pour réessayer",
    comment: "Commenter",
  },
  it: {
    messages: "Messaggi",
    activity: "Attività",
    viewComments: (p) => (p.n === 1 ? "Vedi 1 commento" : `Vedi tutti i ${p.n} commenti`),
    ending: "sta finendo",
    endsInHours: "finisce tra {n}h",
    endsInMins: "finisce tra {n} min",
    oops: "Ops",
    joinFailed: "Non siamo riusciti a farti entrare. Riprova.",
    emptyTitle: "È tutto tranquillo… per ora",
    emptySub: "Nel frattempo, guarda cosa succede",
    nearbyLabel: "EVENTI VICINO A TE",
    distance: "a {d}",
    people: (p) => `${p.n} ${p.n === 1 ? "membro ci va" : "membri ci vanno"}`,
    join: "Unisciti",
    whoToFollow: "CHI SEGUIRE",
    newToDanzo: "Nuovo su Danzo",
    requested: "Richiesta inviata",
    follow: "Segui",
    postSomething: "Pubblica qualcosa",
    reportTitle: "Segnala post",
    reportWhy: "Perché vuoi segnalare questo post?",
    inappropriate: "Inappropriato",
    spam: "Spam",
    harassment: "Molestie",
    cancel: "Annulla",
    deleteTitle: "Elimina post",
    deleteConfirm: "Sei sicuro? Non si può annullare.",
    delete: "Elimina",
    error: "Ops",
    deleteFailed: "Impossibile eliminare il post. Riprova.",
    reportFailed: "Impossibile inviare la segnalazione. Riprova.",
    thanks: "Grazie",
    reportSent: "La tua segnalazione è stata inviata",
    bringTitle: "Danzo è meglio con la tua gente",
    bringBody: "Porta qualcuno che ha voglia di uscire anche lui.",
    bringCta: "Invita un amico",
    loadFailed: "Impossibile caricare",
    tapRetry: "Tocca per riprovare",
    comment: "Commenta",
  },
  pt: {
    messages: "Mensagens",
    activity: "Atividade",
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentário" : `Ver os ${p.n} comentários`),
    ending: "a terminar",
    endsInHours: "acaba em {n}h",
    endsInMins: "acaba em {n} min",
    oops: "Ups",
    joinFailed: "Não conseguimos pôr-te no evento. Tenta outra vez.",
    emptyTitle: "Está calmo… por agora",
    emptySub: "Entretanto, vê o que está a acontecer",
    nearbyLabel: "EVENTOS PERTO DE TI",
    distance: "a {d}",
    people: (p) => `${p.n} ${p.n === 1 ? "membro vai" : "membros vão"}`,
    join: "Entrar",
    whoToFollow: "QUEM SEGUIR",
    newToDanzo: "Novo no Danzo",
    requested: "Pedido enviado",
    follow: "Seguir",
    postSomething: "Publica algo",
    reportTitle: "Denunciar publicação",
    reportWhy: "Porque queres denunciar esta publicação?",
    inappropriate: "Impróprio",
    spam: "Spam",
    harassment: "Assédio",
    cancel: "Cancelar",
    deleteTitle: "Apagar publicação",
    deleteConfirm: "Tens a certeza? Isto não pode ser desfeito.",
    delete: "Apagar",
    error: "Ups",
    deleteFailed: "Não foi possível apagar a publicação. Tenta outra vez.",
    reportFailed: "Não foi possível enviar a denúncia. Tenta outra vez.",
    thanks: "Obrigado",
    reportSent: "A tua denúncia foi enviada",
    bringTitle: "O Danzo é melhor com a tua malta",
    bringBody: "Traz alguém que também queira sair.",
    bringCta: "Convidar um amigo",
    loadFailed: "Não foi possível carregar",
    tapRetry: "Toca para tentar de novo",
    comment: "Comentar",
  },
});

const ICON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

function FeedVideoPlayer({ uri, style, paused }: { uri: string; style: any; paused?: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    if (!paused) p.play();
  });
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);
  return <VideoView style={style} player={player} nativeControls />;
}

function SkeletonPost() {
  const pulse = useSharedValue(0.35);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.8, { duration: 750 }), -1, true);
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View style={[styles.skeletonCard, pulseStyle]}>
      <View style={styles.skeletonHeader}>
        <View style={styles.skeletonAvatar} />
        <View style={styles.skeletonLines}>
          <View style={styles.skeletonLine} />
          <View style={styles.skeletonLineShort} />
        </View>
      </View>
      <View style={styles.skeletonMedia} />
      <View style={styles.skeletonActions}>
        <View style={styles.skeletonDot} />
        <View style={styles.skeletonDot} />
      </View>
    </Animated.View>
  );
}

interface PostRowProps {
  item: Post;
  userId: string | null;
  onOpenModal: (post: Post) => void;
  onToggleLike: (postId: string) => void;
  onDoubleTapLike: (postId: string) => void;
  onComment: (postId: string) => void;
  onDelete: (postId: string) => void;
  onReport: (postId: string) => void;
  onPressUser: (post: Post) => void;
}

const PostRow = memo(function PostRow({
  item,
  userId,
  onOpenModal,
  onToggleLike,
  onDoubleTapLike,
  onComment,
  onDelete,
  onReport,
  onPressUser,
}: PostRowProps) {
  const photo = usePhotoRatio();
  const isOwn = item.user_id === userId;
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);

  const heartStyle = useAnimatedStyle(() => ({
    opacity: heartOpacity.value,
    transform: [{ scale: heartScale.value }],
  }));

  const handleDoubleTap = useCallback(() => {
    heartScale.value = 0;
    heartOpacity.value = 1;
    heartScale.value = withSequence(
      withSpring(1.2, { damping: 12, stiffness: 220 }),
      withDelay(150, withTiming(0, { duration: 200 }))
    );
    heartOpacity.value = withDelay(400, withTiming(0, { duration: 150 }));
    onDoubleTapLike(item.id);
  }, [item.id, onDoubleTapLike, heartScale, heartOpacity]);

  const handleSingleTap = useCallback(() => {
    onOpenModal(item);
  }, [item, onOpenModal]);

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(250)
    .onEnd((_e, success) => {
      if (success) runOnJS(handleDoubleTap)();
    });

  const singleTap = Gesture.Tap().onEnd((_e, success) => {
    if (success) runOnJS(handleSingleTap)();
  });

  const tapGesture = Gesture.Exclusive(doubleTap, singleTap);

  return (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <TouchableOpacity
          style={styles.postHeaderLeft}
          onPress={() => onPressUser(item)}
        >
          <Avatar
            username={item.profiles?.username ?? "?"}
            avatarUrl={item.profiles?.avatar_url}
            size="sm"
          />
          <View style={styles.postHeaderText}>
            <Text style={styles.postUsername}>
              {item.profiles?.username}
              {item.profiles?.verified_at ? <>{" "}<VerifiedBadge size={13} /></> : null}
            </Text>
            <Text style={styles.postTime}>{timeAgo(item.created_at)}</Text>
          </View>
        </TouchableOpacity>
      </View>

      <GestureDetector gesture={tapGesture}>
        <View>
          {item.media_type === "video" ? (
            <View>
              <Image
                source={{ uri: item.thumbnail_url || item.media_url }}
                style={[styles.postImage, { aspectRatio: photo.ratio }]}
                contentFit="cover"
                onLoad={photo.onLoad}
                placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                placeholderContentFit="cover"
                transition={200}
              />
              <View style={styles.playOverlay}>
                <Ionicons name="play-circle" size={56} color="rgba(255,255,255,0.85)" />
              </View>
            </View>
          ) : (
            <Image
              source={{ uri: item.media_url }}
              style={[styles.postImage, { aspectRatio: photo.ratio }]}
              contentFit="cover"
              onLoad={photo.onLoad}
              placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
              placeholderContentFit="cover"
              transition={200}
            />
          )}
          <Animated.View pointerEvents="none" style={[styles.heartBurst, heartStyle]}>
            <Ionicons name="heart" size={96} color={colors.text} />
          </Animated.View>
        </View>
      </GestureDetector>

      <View style={styles.postActions}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onToggleLike(item.id)}
          hitSlop={ICON_HIT_SLOP}
        >
          <Ionicons
            name={item.liked_by_me ? "heart" : "heart-outline"}
            size={24}
            color={item.liked_by_me ? colors.error : colors.text}
          />
          {item.like_count > 0 && (
            <Text style={styles.actionCount}>{item.like_count}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onComment(item.id)}
          hitSlop={ICON_HIT_SLOP}
        >
          <Ionicons
            name="chatbubble-outline"
            size={22}
            color={colors.text}
          />
          {item.comment_count > 0 && (
            <Text style={styles.actionCount}>{item.comment_count}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuBtn}
          onPress={() => (isOwn ? onDelete(item.id) : onReport(item.id))}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={a11y("more")}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {item.caption ? (
        <Text style={styles.caption}>
          <Text style={styles.captionUser}>
            {item.profiles?.username}{" "}
          </Text>
          {item.caption}
        </Text>
      ) : null}
      {item.comment_count > 0 && (
        <Text
          style={styles.viewComments}
          onPress={() => onComment(item.id)}
          suppressHighlighting
        >
          {t("viewComments", { n: item.comment_count })}
        </Text>
      )}
    </View>
  );
});

function timeLeftLabel(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return t("ending");
  const hrs = Math.floor(ms / 3600000);
  if (hrs >= 1) return t("endsInHours", { n: hrs });
  return t("endsInMins", { n: Math.max(1, Math.floor(ms / 60000)) });
}

function DiscoverEmpty({ myId }: { myId: string | null }) {
  const router = useRouter();
  const [nearbyPedas, setNearbyPedas] = useState<NearbyPeda[]>([]);
  // Same count rule as the map: paying members only, from 5 up
  const [nearbyMembers, setNearbyMembers] = useState<Record<string, number>>({});
  useEffect(() => {
    if (nearbyPedas.length) memberCounts(nearbyPedas.map((p) => p.id)).then(setNearbyMembers);
  }, [nearbyPedas]);
  const [suggested, setSuggested] = useState<Profile[]>([]);
  const [requested, setRequested] = useState<Set<string>>(new Set());

  // Nearby public pedas — independent of auth; only if location was already
  // granted (never prompt from the feed). Runs once per mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted) return;
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const { data } = await supabase.rpc("nearby_pedas", {
          user_lat: loc.coords.latitude,
          user_lng: loc.coords.longitude,
          radius_km: 10,
        });
        if (!cancelled && data) {
          setNearbyPedas(
            (data as NearbyPeda[]).filter((pd) => !pd.is_private).slice(0, 3)
          );
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!myId) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: follows } = await supabase
          .from("follows")
          .select("following_id")
          .eq("follower_id", myId);
        const followedIds = new Set(
          (follows ?? []).map((f: any) => f.following_id)
        );
        const { data: profs } = await supabase
          .from("profiles")
          .select(PROFILE_COLUMNS)
          .neq("id", myId)
          .order("created_at", { ascending: false })
          .limit(25);
        if (!cancelled && profs) {
          setSuggested(
            (profs as Profile[]).filter((pr) => !followedIds.has(pr.id)).slice(0, 8)
          );
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [myId]);

  async function joinPeda(peda: NearbyPeda) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase
      .from("peda_attendees")
      .upsert({ peda_id: peda.id, user_id: user.id });
    if (error) {
      Alert.alert(t("oops"), t("joinFailed"));
      return;
    }
    announceParty(peda, "joined");
    router.push(`/peda/${peda.id}`);
  }

  async function requestFollow(targetId: string) {
    if (!myId || requested.has(targetId)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRequested((prev) => new Set(prev).add(targetId));
    const { error } = await supabase.from("follows").insert({
      follower_id: myId,
      following_id: targetId,
    });
    if (error) {
      setRequested((prev) => {
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
      return;
    }
    notify(targetId, "follow_request");
    askForReviewSoon("follow");
  }

  return (
    <View style={styles.discover}>
      <View style={[styles.empty, styles.emptyLeft]}>
        <Text style={styles.discoverTitle} accessibilityRole="header">{t("emptyTitle")}</Text>
        <Text style={[styles.emptySubtext, { textAlign: "left" }]}>
          {t("emptySub")}
        </Text>
      </View>

      {nearbyPedas.length > 0 && (
        <View style={styles.discoverSection}>
          <Text style={styles.discoverLabel}>{t("nearbyLabel")}</Text>
          {nearbyPedas.map((peda) => (
            <View key={peda.id} style={styles.pedaCard}>
              <View style={styles.pedaCardBody}>
                <Text style={styles.pedaCardName} numberOfLines={1}>
                  {peda.emoji ? `${peda.emoji} ` : ""}
                  {peda.name}
                </Text>
                <Text style={styles.pedaCardMeta} numberOfLines={1}>
                  {t("distance", { d: formatDistance(peda.distance_km) })}
                  {" · "}
                  {nearbyMembers[peda.id] != null ? `${t("people", { n: nearbyMembers[peda.id] })} · ` : ""}
                  {timeLeftLabel(peda.expires_at)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.discoverPill}
                onPress={() => joinPeda(peda)}
                activeOpacity={0.8}
              >
                <Text style={styles.discoverPillText}>{t("join")}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {suggested.length > 0 && (
        <View style={styles.discoverSection}>
          <Text style={styles.discoverLabel}>{t("whoToFollow")}</Text>
          {suggested.map((prof) => {
            const isRequested = requested.has(prof.id);
            return (
              <View key={prof.id} style={styles.suggestRow}>
                <TouchableOpacity
                  onPress={() => router.push(`/user/${prof.id}`)}
                  hitSlop={ICON_HIT_SLOP}
                >
                  <Avatar
                    username={prof.username}
                    avatarUrl={prof.avatar_url}
                    size="md"
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.suggestBody}
                  onPress={() => router.push(`/user/${prof.id}`)}
                >
                  <Text style={styles.suggestName} numberOfLines={1}>
                    {prof.username}
                  </Text>
                  <Text style={styles.suggestMeta} numberOfLines={1}>
                    {prof.bio || t("newToDanzo")}
                  </Text>
                </TouchableOpacity>
                {isRequested ? (
                  <View style={styles.discoverPillOutline}>
                    <Text style={styles.discoverPillOutlineText}>
                      {t("requested")}
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.discoverPill}
                    onPress={() => requestFollow(prof.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.discoverPillText}>{t("follow")}</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      )}

      <TouchableOpacity
        style={[styles.emptyCta, styles.discoverCta]}
        onPress={() => router.push("/camera")}
        activeOpacity={0.8}
      >
        <Text style={styles.emptyCtaText}>{t("postSomething")}</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function FeedScreen() {
  // Live window size: changes when an iPhone Duo is folded or unfolded
  const { height: screenHeight } = useWindowDimensions();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarClearance = Math.max(insets.bottom, 16) + 88;
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  // Keep every on-screen counter equal to the real number of comments
  const applyCommentCount = useCallback((postId: string, count: number) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId && p.comment_count !== count ? { ...p, comment_count: count } : p))
    );
    setSelectedPost((prev) =>
      prev && prev.id === postId && prev.comment_count !== count ? { ...prev, comment_count: count } : prev
    );
  }, []);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const swipeY = useSharedValue(0);
  const bgOpacity = useSharedValue(1);
  const likeInFlight = useRef<Set<string>>(new Set());
  const postsRef = useRef<Post[]>([]);
  postsRef.current = posts;

  const openModal = useCallback((post: Post) => {
    setSelectedPost(post);
    setModalVisible(true);
    swipeY.value = 0;
    bgOpacity.value = 1;
  }, [swipeY, bgOpacity]);

  function dismissModal() {
    setModalVisible(false);
    setTimeout(() => {
      setSelectedPost(null);
      swipeY.value = 0;
      bgOpacity.value = 1;
    }, 100);
  }

  const panGesture = Gesture.Pan()
    .maxPointers(1)
    .activeOffsetY([-15, 15])
    .failOffsetX([-10, 10])
    .onUpdate((e) => {
      swipeY.value = e.translationY;
      bgOpacity.value = 1 - Math.min(Math.abs(e.translationY) / 300, 1) * 0.6;
    })
    .onEnd((e) => {
      if (Math.abs(e.translationY) > 120 || Math.abs(e.velocityY) > 500) {
        const dir = e.translationY > 0 ? 1 : -1;
        swipeY.value = withTiming(dir * screenHeight, { duration: 200 });
        bgOpacity.value = withTiming(0, { duration: 200 }, () => {
          runOnJS(dismissModal)();
        });
      } else {
        swipeY.value = withSpring(0);
        bgOpacity.value = withTiming(1, { duration: 150 });
      }
    });

  const swipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: swipeY.value }],
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: bgOpacity.value,
  }));

  const reportPost = useCallback((postId: string) => {
    Alert.alert(t("reportTitle"), t("reportWhy"), [
      { text: t("inappropriate"), onPress: () => submitReport(postId, "inappropriate") },
      { text: t("spam"), onPress: () => submitReport(postId, "spam") },
      { text: t("harassment"), onPress: () => submitReport(postId, "harassment") },
      { text: t("cancel"), style: "cancel" },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const deletePost = useCallback((postId: string) => {
    Alert.alert(t("deleteTitle"), t("deleteConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase
            .from("posts")
            .delete()
            .eq("id", postId);
          if (error) {
            Alert.alert(t("error"), t("deleteFailed"));
            return;
          }
          setPosts((prev) => prev.filter((p) => p.id !== postId));
          dismissModal();
        },
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitReport(postId: string, reason: string) {
    if (!userId) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: userId,
      target_type: "post",
      target_id: postId,
      reason,
    });
    if (error) {
      Alert.alert(t("error"), t("reportFailed"));
      return;
    }
    Alert.alert(t("thanks"), t("reportSent"));
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setUserId(user.id);
    });
  }, []);

  const fetchFeed = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoadError(true);
        return;
      }

      const blocked = new Set<string>(await myHiddenPeople(user.id, false));

      const { data, error } = await supabase
        .from("posts")
        .select(`*, profiles(${PROFILE_COLUMNS})`)
        .is("peda_id", null)
        .eq("moderation_status", "approved")
        .order("created_at", { ascending: false })
        .limit(50);

      if (error || !data) {
        setLoadError(true);
        return;
      }

      const filtered = data.filter((p: any) => !blocked.has(p.user_id));
      const postIds = filtered.map((p: any) => p.id);
      let likedSet = new Set<string>();
      if (postIds.length > 0) {
        const { data: likes } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", user.id)
          .in("post_id", postIds);
        if (likes) likedSet = new Set(likes.map((l: any) => l.post_id));
      }

      setLoadError(false);
      setPosts(
        filtered.map((p: any) => ({ ...p, liked_by_me: likedSet.has(p.id) })) as Post[]
      );
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const [hasRequests, setHasRequests] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const fetchPendingRequests = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { count } = await supabase
      .from("follows")
      .select("follower_id", { count: "exact", head: true })
      .eq("following_id", user.id)
      .eq("status", "pending");
    const { count: unreadActivity } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("read", false);
    setHasRequests((count ?? 0) > 0 || (unreadActivity ?? 0) > 0);
    if (FEATURES.directMessages) {
      setUnreadMessages(await fetchUnreadConversations(user.id));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      fetchFeed();
      fetchPendingRequests();
      return () => setIsFocused(false);
    }, [fetchFeed, fetchPendingRequests])
  );

  async function onRefresh() {
    setRefreshing(true);
    await fetchFeed();
    setRefreshing(false);
  }

  // Tap the Feed tab while already on it -> scroll to top + refresh
  const listRef = useRef<FlatList<Post>>(null);
  const navigation = useNavigation();
  useEffect(() => {
    const unsub = (navigation as any).addListener("tabPress", () => {
      if ((navigation as any).isFocused()) {
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
        onRefreshRef.current();
      }
    });
    return unsub;
  }, [navigation]);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const applyLikeState = useCallback(
    (postId: string, liked: boolean, delta: number) => {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                liked_by_me: liked,
                like_count: Math.max(0, p.like_count + delta),
              }
            : p
        )
      );
      setSelectedPost((prev) =>
        prev && prev.id === postId
          ? {
              ...prev,
              liked_by_me: liked,
              like_count: Math.max(0, prev.like_count + delta),
            }
          : prev
      );
    },
    []
  );

  const toggleLike = useCallback(
    async (postId: string, likeOnly = false) => {
      const post = postsRef.current.find((p) => p.id === postId);
      if (!post) return;
      if (likeOnly && post.liked_by_me) return;
      if (likeInFlight.current.has(postId)) return;
      likeInFlight.current.add(postId);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const nextLiked = likeOnly ? true : !post.liked_by_me;
      const delta = nextLiked ? 1 : -1;
      applyLikeState(postId, nextLiked, delta);

      try {
        const { error } = await supabase.rpc("toggle_like", {
          target_post_id: postId,
        });
        if (error) throw error;
        if (nextLiked) notify(post.user_id, "like", { postId });
      } catch {
        applyLikeState(postId, !nextLiked, -delta);
      } finally {
        likeInFlight.current.delete(postId);
      }
    },
    [applyLikeState]
  );

  const handleToggleLike = useCallback(
    (postId: string) => {
      toggleLike(postId);
    },
    [toggleLike]
  );

  const handleDoubleTapLike = useCallback(
    (postId: string) => {
      toggleLike(postId, true);
    },
    [toggleLike]
  );

  const handleComment = useCallback((postId: string) => {
    setCommentPostId(postId);
  }, []);

  const handlePressUser = useCallback(
    (post: Post) => {
      if (post.user_id === userId) {
        router.push("/(tabs)/profile");
      } else {
        router.push(`/user/${post.user_id}`);
      }
    },
    [router, userId]
  );

  const renderPost = useCallback(
    ({ item }: { item: Post }) => (
      <PostRow
        item={item}
        userId={userId}
        onOpenModal={openModal}
        onToggleLike={handleToggleLike}
        onDoubleTapLike={handleDoubleTapLike}
        onComment={handleComment}
        onDelete={deletePost}
        onReport={reportPost}
        onPressUser={handlePressUser}
      />
    ),
    [
      userId,
      openModal,
      handleToggleLike,
      handleDoubleTapLike,
      handleComment,
      deletePost,
      reportPost,
      handlePressUser,
    ]
  );

  // Bring someone: at most once a week, never again once closed
  const [bringCard, setBringCard] = useState(false);
  useEffect(() => {
    feedCardDue().then((due) => {
      if (!due) return;
      setBringCard(true);
      logFunnel("feed_bring_view");
    });
  }, []);

  const keyExtractor = useCallback((item: Post) => item.id, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
        <View style={styles.topBar}>
          <View style={styles.logoRow}>
            <Text style={styles.wordmarkText} accessibilityRole="header">Danzo</Text>
          </View>
          <View style={styles.topBarRight}>
            <TouchableOpacity
              onPress={() => router.push("/notifications")}
              hitSlop={ICON_HIT_SLOP}
              accessibilityLabel={t("activity")}
            >
              <View>
                <Ionicons
                  name="notifications-outline"
                  size={24}
                  color={colors.text}
                />
                {hasRequests && <View style={styles.requestsDot} />}
              </View>
            </TouchableOpacity>
            {FEATURES.directMessages && (
            <TouchableOpacity
              onPress={() => router.push("/messages")}
              hitSlop={ICON_HIT_SLOP}
              accessibilityLabel={t("messages")}
            >
              <View>
                <Ionicons
                  name="paper-plane-outline"
                  size={23}
                  color={colors.text}
                />
                {unreadMessages > 0 && <View style={styles.requestsDot} />}
              </View>
            </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => router.push("/camera")}
              hitSlop={ICON_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={a11y("create")}
            >
              <Ionicons
                name="add-circle-outline"
                size={26}
                color={colors.text}
              />
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          ref={listRef}
          data={loading ? [] : posts}
          ListHeaderComponent={
            bringCard && !loading && posts.length > 0 ? (
              <View style={styles.bringCard}>
                <BringCard
                  title={t("bringTitle")}
                  body={t("bringBody")}
                  cta={t("bringCta")}
                  onInvite={async () => {
                    logFunnel("feed_bring_tap");
                    if (await shareInvite("feed")) setBringCard(false);
                  }}
                  onClose={() => {
                    setBringCard(false);
                    closeFeedCard();
                  }}
                />
              </View>
            ) : null
          }
          keyExtractor={keyExtractor}
          renderItem={renderPost}
          windowSize={5}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            loading ? (
              <View>
                <SkeletonPost />
                <SkeletonPost />
                <SkeletonPost />
              </View>
            ) : loadError ? (
              <Pressable
                style={styles.empty}
                onPress={() => {
                  setLoading(true);
                  fetchFeed();
                }}
              >
                <Ionicons
                  name="cloud-offline-outline"
                  size={48}
                  color={colors.textDimmer}
                />
                <Text style={styles.emptyTitle}>{t("loadFailed")}</Text>
                <Text style={styles.emptySubtext}>{t("tapRetry")}</Text>
              </Pressable>
            ) : (
              <DiscoverEmpty myId={userId} />
            )
          }
          contentContainerStyle={
            posts.length === 0 && !loading
              ? styles.emptyList
              : { paddingBottom: tabBarClearance }
          }
        />

        <Modal visible={modalVisible} animationType="none" transparent onRequestClose={dismissModal}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <Animated.View style={[styles.modalOverlay, overlayStyle]}>
              <SafeAreaView style={styles.modalSafe}>
                {selectedPost && (
                  <TouchableOpacity
                    style={[styles.modalMenuTop, { top: insets.top + spacing.sm }]}
                    onPress={() => {
                      const isOwn = selectedPost.user_id === userId;
                      if (isOwn) deletePost(selectedPost.id);
                      else reportPost(selectedPost.id);
                    }}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    accessibilityRole="button"
                    accessibilityLabel={a11y("more")}
                  >
                    <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
                  </TouchableOpacity>
                )}
                <GestureDetector gesture={panGesture}>
                  <Animated.View style={[styles.modalSwipeable, swipeStyle]}>
                <View style={styles.modalMediaContainer}>
                  {selectedPost?.media_type === "video" ? (
                    <FeedVideoPlayer uri={selectedPost.media_url} style={styles.modalMedia} paused={!modalVisible} />
                  ) : (
                    <PinchZoom style={styles.modalMedia}>
                      <Image
                        source={{ uri: selectedPost?.media_url }}
                        placeholder={selectedPost?.blur_data ? { uri: selectedPost.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                        placeholderContentFit="contain"
                        style={styles.modalMedia}
                        contentFit="contain"
                        transition={300}
                      />
                    </PinchZoom>
                  )}
                </View>

                {selectedPost && (
                  <View style={styles.igBar}>
                    <TouchableOpacity
                      style={styles.igCommentPill}
                      onPress={() => setCommentPostId(selectedPost.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.igCommentPillText}>{selectedPost.comment_count > 0 ? t("viewComments", { n: selectedPost.comment_count }) : t("comment")}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.igHeart}
                      onPress={() => toggleLike(selectedPost.id)}
                      hitSlop={ICON_HIT_SLOP}
                    >
                      <Ionicons
                        name={selectedPost.liked_by_me ? "heart" : "heart-outline"}
                        size={30}
                        color={selectedPost.liked_by_me ? colors.error : colors.text}
                      />
                      {selectedPost.like_count > 0 && (
                        <Text style={styles.actionCount}>{selectedPost.like_count}</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
                  </Animated.View>
                </GestureDetector>
              </SafeAreaView>

              <CommentSheet
                onCountChange={applyCommentCount}
                postId={commentPostId}
                postOwnerId={posts.find((p) => p.id === commentPostId)?.user_id}
                visible={!!commentPostId && modalVisible}
                onClose={() => setCommentPostId(null)}
                onNavigateAway={dismissModal}
                onCommentDeleted={() => {
                  setPosts((prev) =>
                    prev.map((p) =>
                      p.id === commentPostId
                        ? { ...p, comment_count: Math.max(0, p.comment_count - 1) }
                        : p
                    )
                  );
                  if (selectedPost?.id === commentPostId) {
                    setSelectedPost((prev) =>
                      prev
                        ? { ...prev, comment_count: Math.max(0, prev.comment_count - 1) }
                        : prev
                    );
                  }
                }}
                onCommentAdded={() => {
                  setPosts((prev) =>
                    prev.map((p) =>
                      p.id === commentPostId
                        ? { ...p, comment_count: p.comment_count + 1 }
                        : p
                    )
                  );
                  if (selectedPost?.id === commentPostId) {
                    setSelectedPost((prev) =>
                      prev
                        ? { ...prev, comment_count: prev.comment_count + 1 }
                        : prev
                    );
                  }
                }}
              />
            </Animated.View>
          </GestureHandlerRootView>
        </Modal>

        <CommentSheet
          onCountChange={applyCommentCount}
          postId={commentPostId}
          postOwnerId={posts.find((p) => p.id === commentPostId)?.user_id}
          visible={!!commentPostId && !modalVisible}
          onClose={() => setCommentPostId(null)}
          onCommentDeleted={() => {
            setPosts((prev) =>
              prev.map((p) =>
                p.id === commentPostId
                  ? { ...p, comment_count: Math.max(0, p.comment_count - 1) }
                  : p
              )
            );
          }}
          onCommentAdded={() => {
            setPosts((prev) =>
              prev.map((p) =>
                p.id === commentPostId
                  ? { ...p, comment_count: p.comment_count + 1 }
                  : p
              )
            );
            if (selectedPost?.id === commentPostId) {
              setSelectedPost((prev) =>
                prev ? { ...prev, comment_count: prev.comment_count + 1 } : null
              );
            }
          }}
        />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  wordmarkText: { color: colors.text, fontFamily: type.serif, fontSize: 32, lineHeight: 35 },
  container: { flex: 1, backgroundColor: colors.background },
  bringCard: { padding: spacing.lg },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  wordmark: { width: 96, height: 18 },
  logoBlack: {
    fontSize: fonts.body,
    fontWeight: "900",
    color: colors.text,
  },
  logoOut: {
    fontSize: fonts.body,
    fontWeight: "900",
    color: colors.textFade,
  },
  topBarRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  postCard: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
  },
  postHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  postHeaderText: {
    flex: 1,
  },
  postUsername: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  postTime: {
    color: colors.textDim,
    fontSize: fonts.caption,
  },
  postImage: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: colors.surface,
  },
  playOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  heartBurst: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  postActions: {
    flexDirection: "row",
    gap: spacing.lg,
    padding: spacing.md,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  actionCount: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  menuBtn: {
    marginLeft: "auto",
    justifyContent: "center",
  },
  caption: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  viewComments: {
    color: colors.textMuted,
    fontSize: fonts.small,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  captionUser: {
    fontWeight: "700",
    color: colors.text,
  },
  empty: {
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: 48,
    paddingHorizontal: spacing.xxl,
  },
  emptyTitle: {
    color: colors.textDim,
    fontSize: fonts.body,
    fontWeight: "600",
    textAlign: "center",
  },
  emptySubtext: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    textAlign: "center",
  },
  emptyCta: {
    marginTop: spacing.lg,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: 4,
    minHeight: 44,
    justifyContent: "center",
  },
  emptyCtaText: {
    color: colors.background,
    fontSize: fonts.small,
    fontWeight: "800",
  },
  discover: {
    paddingBottom: spacing.xxl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  discoverSection: {
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  discoverLabel: {
    color: colors.text,
    fontFamily: type.serif,
    fontSize: 24,
    marginBottom: spacing.sm,
  },
  discoverTitle: { color: colors.text, fontFamily: type.serif, fontSize: 34, lineHeight: 38 },
  emptyLeft: { alignItems: "flex-start", paddingHorizontal: spacing.lg },
  pedaCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: spacing.md,
  },
  pedaCardIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  pedaCardBody: {
    flex: 1,
    minWidth: 0,
  },
  pedaCardName: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  pedaCardMeta: {
    color: colors.textDim,
    fontSize: fonts.small,
    marginTop: 2,
  },
  suggestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestBody: {
    flex: 1,
    minWidth: 0,
  },
  suggestName: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  suggestMeta: {
    color: colors.textDimmer,
    fontSize: fonts.small,
    marginTop: 2,
  },
  discoverPill: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    borderRadius: 4,
    minHeight: 36,
    justifyContent: "center",
  },
  discoverPillText: {
    color: colors.background,
    fontSize: fonts.small,
    fontWeight: "800",
  },
  discoverPillOutline: {
    borderWidth: 1,
    borderColor: colors.surfaceLight,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: 4,
    minHeight: 36,
    justifyContent: "center",
  },
  discoverPillOutlineText: {
    color: colors.textDim,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  discoverCta: {
    alignSelf: "center",
    marginTop: spacing.xxl,
  },
  requestsDot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.error,
    borderWidth: 1.5,
    borderColor: colors.background,
  },
  igBar: {
    position: "absolute",
    bottom: spacing.xl,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  igCommentPill: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    borderRadius: radii.full,
    paddingHorizontal: spacing.lg,
    minHeight: 46,
    justifyContent: "center",
  },
  igCommentPillText: {
    color: "rgba(255,255,255,0.6)",
    fontSize: fonts.body,
  },
  igHeart: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 46,
    justifyContent: "center",
  },
  modalMenuTop: {
    position: "absolute",
    top: spacing.md,
    right: spacing.lg,
    zIndex: 10,
    padding: spacing.sm,
  },
  emptyList: {
    flexGrow: 1,
  },
  skeletonCard: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
    paddingBottom: spacing.md,
  },
  skeletonHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
  },
  skeletonAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  skeletonLines: {
    gap: spacing.xs,
  },
  skeletonLine: {
    width: 120,
    height: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  skeletonLineShort: {
    width: 60,
    height: 8,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  skeletonMedia: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: colors.surface,
  },
  skeletonActions: {
    flexDirection: "row",
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  skeletonDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
  },
  modalSafe: { flex: 1 },
  modalSwipeable: { flex: 1 },
  modalMediaContainer: {
    flex: 1,
  },
  modalMedia: {
    flex: 1,
    width: "100%",
  },
  modalActions: {
    flexDirection: "row",
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
});
