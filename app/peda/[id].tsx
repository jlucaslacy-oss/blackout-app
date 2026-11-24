import { useEffect, useState, useCallback, useRef, memo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Pressable,
  RefreshControl,
  Dimensions,
  Alert,
  ActivityIndicator,
  Modal,
  Share,
  Switch,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { VideoView, useVideoPlayer } from "expo-video";
import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library/legacy";
import { GestureDetector, Gesture, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withDelay,
  runOnJS,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { supabase } from "../../lib/supabase";
import { PROFILE_COLUMNS } from "../../lib/profilePrivacy";
import { Peda, Post, Profile } from "../../lib/types";
import { notify } from "../../lib/notifications";
import TimeLeft from "../../components/TimeLeft";
import PinchZoom from "../../components/PinchZoom";
import Avatar from "../../components/Avatar";
import Button from "../../components/Button";
import { colors, spacing, fonts, radii, layout } from "../../components/theme";
import { defineStrings, formatDistance } from "../../lib/i18n";
import { useHere } from "../../lib/here";
import { parsePoint } from "../../lib/geo";
import { announceParty } from "../../lib/partyAlerts";
import { sendSpark, sparkedPostIds } from "../../lib/sparks";
import { startConversation } from "../../lib/messages";
import { useProfile } from "../../lib/ProfileContext";
import MatchModal from "../../components/MatchModal";
import { goToTab, goBack } from "../../lib/nav";
import SparkIcon from "../../components/SparkIcon";
import { usePlus } from "../../lib/plus";
import { JoinNudge, decideJoinNudge } from "../../lib/joinNudge";
import { OFFICIAL_ACCOUNT_ID, PublicHost, categoryLabel, formatStart, hostFor, isUpcoming } from "../../lib/hosts";

import { a11y } from "../../lib/a11y";
import { VerifiedBadge } from "../../components/VerifiedBadge";
const t = defineStrings({
  en: {
    viewComments: (p) => (p.n === 1 ? "View 1 comment" : `View all ${p.n} comments`),
    deleteTitle: "Delete post",
    deleteConfirm: "Are you sure? This can't be undone.",
    cancel: "Cancel",
    delete: "Delete",
    error: "Oops",
    deleteFailed: "Couldn't delete the post. Try again.",
    reportTitle: "Report content",
    reportWhy: "Why are you reporting this?",
    inappropriate: "Inappropriate",
    spam: "Spam",
    harassment: "Harassment",
    reportFailed: "Couldn't send the report. Try again.",
    thanks: "Thanks",
    reportSent: "Your report was sent",
    sharePrivate: "{emoji} {name}: you're invited! Code: {code}\n{url}",
    sharePublic: "{emoji} {name}: you're invited!\n{url}",
    permissionTitle: "Permission needed",
    permissionMsg: "We need access to your photos to save this",
    downloadFailed: (p) =>
      p.video
        ? "Couldn't download the video. Try again."
        : "Couldn't download the photo. Try again.",
    done: "Done",
    saved: (p) => (p.video ? "Video saved to your photos" : "Photo saved to your photos"),
    saveFailed: (p) => (p.video ? "Couldn't save the video" : "Couldn't save the photo"),
    mediaCount: (p) => `${p.n} ${p.n === 1 ? "photo/video" : "photos/videos"}`,
    ended: "This event has ended",
    codeLabel: "Code:",
    emptyTitle: "Nothing here yet",
    emptySub: "Be the first to post something",
    joinToSee: "Join to see what's happening",
    joinToSeeSub: "Photos from this event are for people who joined.",
    joinEvent: "Join event",
    imGoing: "I'm going",
    joinFailed: "Couldn't join the event. Try again.",
    comment: "Comment",
    attendeesTitle: "Who's going ({n})",
    attendeesEmpty: "No one's here yet",
    attendeesLocked: "Join the event to see who's here.",
    attendeesFar: "Only people at the event can see who's here.",
    watching: "Watching from {d} away · join in when you're here",
    sparkSent: "Sent. Only they can see it.",
    sparkAlready: "You already sent them a spark today",
    sparkLimit: "You've used your sparks for today",
    sparkLeft: (p) => (p.n === 1 ? "Sent. 1 spark left tonight." : `Sent. ${p.n} sparks left tonight.`),
    noteTitle: "Add a note",
    noteMsg: "Goes with your spark. Only they see it.",
    noteSend: "Send spark",
    addNote: "Add a note",
    boostMe: "Boost me",
    boosted: "You're first on the list for 30 minutes.",
    boostOn: "Boosted",
    boostWait: "Your next boost is ready on {date}.",
    boostFar: "Join the event to boost.",
    hostedBy: "Hosted by {name}",
    listedBy: "Listed by Danzo · Not the organizer",
    starts: "Starts {when}",
    notStarted: "Posting and sparks open when it starts.",
    nudgeHereTitle: "You're here.",
    nudgeHereBody: "Post a photo so people here can spark you.",
    nudgeAdd: "Add a photo",
    nudgeNotNow: "Not now",
    nudgeAway: "You're in. Photos and sparks open when you get here.",
    nudgeAwayPlus: "You're in. With Danzo+ you can post and spark from anywhere.",
    sparkFar: "Sparks are for people at the event",
    sparkFailed: "Couldn't send the spark. Try again.",
    sendSpark: "Send a spark",
    sparkedPill: "Spark sent",
    showMe: "Show me in this list",
    showMeHint: "Only people at this event can see the list.",
  },
  es: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentario" : `Ver los ${p.n} comentarios`),
    deleteTitle: "Borrar publicación",
    deleteConfirm: "¿Estás seguro? Esto no se puede deshacer.",
    cancel: "Cancelar",
    delete: "Borrar",
    error: "Ups",
    deleteFailed: "No se pudo borrar la publicación. Inténtalo de nuevo.",
    reportTitle: "Reportar contenido",
    reportWhy: "¿Por qué quieres reportarlo?",
    inappropriate: "Inapropiado",
    spam: "Spam",
    harassment: "Acoso",
    reportFailed: "No se pudo enviar el reporte. Inténtalo de nuevo.",
    thanks: "Gracias",
    reportSent: "Tu reporte fue enviado",
    sharePrivate: "{emoji} {name}: ¡estás invitado! Código: {code}\n{url}",
    sharePublic: "{emoji} {name}: ¡estás invitado!\n{url}",
    permissionTitle: "Permiso necesario",
    permissionMsg: "Necesitamos acceso a tu galería para guardar",
    downloadFailed: (p) =>
      p.video
        ? "No se pudo descargar el video. Inténtalo de nuevo."
        : "No se pudo descargar la foto. Inténtalo de nuevo.",
    done: "Listo",
    saved: (p) => (p.video ? "Video guardado en tu galería" : "Foto guardada en tu galería"),
    saveFailed: (p) => (p.video ? "No se pudo guardar el video" : "No se pudo guardar la foto"),
    mediaCount: (p) => `${p.n} fotos/videos`,
    ended: "El evento terminó",
    codeLabel: "Código:",
    emptyTitle: "Aún no hay contenido",
    emptySub: "Sé el primero en subir algo",
    joinToSee: "Únete para ver qué está pasando",
    joinToSeeSub: "Las fotos de este evento son para quienes se unieron.",
    joinEvent: "Unirme al evento",
    imGoing: "Voy a ir",
    joinFailed: "No se pudo unir al evento. Intenta de nuevo.",
    comment: "Comentar",
    attendeesTitle: "Asistentes ({n})",
    attendeesEmpty: "Aún no hay asistentes",
    attendeesLocked: "Únete al evento para ver quién está.",
    attendeesFar: "Solo la gente que está en el evento puede ver quién está.",
    watching: "Lo ves a {d} · participa cuando estés aquí",
    sparkSent: "Enviado. Solo esa persona lo ve.",
    sparkAlready: "Ya le mandaste un spark hoy",
    sparkLimit: "Ya usaste tus sparks de hoy",
    sparkLeft: (p) => (p.n === 1 ? "Enviado. Te queda 1 spark hoy." : `Enviado. Te quedan ${p.n} sparks hoy.`),
    noteTitle: "Agrega una nota",
    noteMsg: "Va con tu spark. Solo esa persona la ve.",
    noteSend: "Mandar spark",
    addNote: "Agregar nota",
    boostMe: "Boost",
    boosted: "Sales primero en la lista por 30 minutos.",
    boostOn: "Con boost",
    boostWait: "Tu próximo boost estará listo el {date}.",
    boostFar: "Únete al evento para usar boost.",
    hostedBy: "Organiza {name}",
    listedBy: "Publicado por Danzo · No somos quien lo organiza",
    starts: "Empieza {when}",
    notStarted: "Las fotos y los sparks se abren cuando empiece.",
    nudgeHereTitle: "Ya estás aquí.",
    nudgeHereBody: "Sube una foto para que la gente de aquí te pueda mandar un spark.",
    nudgeAdd: "Subir foto",
    nudgeNotNow: "Ahora no",
    nudgeAway: "Ya te uniste. Las fotos y los sparks se abren cuando llegues.",
    nudgeAwayPlus: "Ya te uniste. Con Danzo+ puedes subir fotos y mandar sparks desde cualquier lugar.",
    sparkFar: "Los sparks son para la gente que está en el evento",
    sparkFailed: "No se pudo mandar el spark. Intenta de nuevo.",
    sendSpark: "Mandar un spark",
    sparkedPill: "Spark enviado",
    showMe: "Aparecer en esta lista",
    showMeHint: "Solo la gente de este evento puede ver la lista.",
  },
});

const ICON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

function VideoPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });
  return (
    <VideoView
      style={styles.fullMedia}
      player={player}
      nativeControls
    />
  );
}

interface PedaPostRowProps {
  item: Post;
  userId: string | null;
  onOpenModal: (post: Post) => void;
  onToggleLike: (postId: string) => void;
  onDoubleTapLike: (postId: string) => void;
  onPressUser: (post: Post) => void;
  onMenu: (post: Post) => void;
  // ⚡ only for photos of other people, only when you're at the party
  canSpark: boolean;
  sparked: boolean;
  onSpark: (post: Post) => void;
}

const PedaPostRow = memo(function PedaPostRow({
  item,
  userId,
  onOpenModal,
  onToggleLike,
  onDoubleTapLike,
  onPressUser,
  onMenu,
  canSpark,
  sparked,
  onSpark,
}: PedaPostRowProps) {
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
      <TouchableOpacity
        style={styles.postHeader}
        onPress={() => onPressUser(item)}
      >
        <Avatar
          username={item.profiles?.username ?? "?"}
          avatarUrl={item.profiles?.avatar_url}
          size="sm"
        />
        <Text style={styles.postUsername}>
          {item.profiles?.username}
          {item.profiles?.verified_at ? <>{" "}<VerifiedBadge size={13} /></> : null}
        </Text>
      </TouchableOpacity>
      <GestureDetector gesture={tapGesture}>
        <View>
          {item.media_type === "video" && !item.thumbnail_url ? (
            <View style={[styles.postImage, styles.videoPlaceholder]}>
              <Ionicons name="play-circle" size={48} color={colors.text} />
            </View>
          ) : (
            <Image
              source={{ uri: item.thumbnail_url || item.media_url }}
              style={styles.postImage}
              placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
              placeholderContentFit="cover"
              transition={200}
            />
          )}
          {item.media_type === "video" && item.thumbnail_url && (
            <View style={styles.videoOverlay}>
              <Ionicons name="play-circle" size={40} color={colors.text} />
            </View>
          )}
          <Animated.View pointerEvents="none" style={[styles.heartBurst, heartStyle]}>
            <Ionicons name="heart" size={96} color={colors.text} />
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={styles.postActions}>
        <TouchableOpacity
          style={styles.actionBtnInline}
          onPress={() => onToggleLike(item.id)}
          hitSlop={ICON_HIT_SLOP}
        >
          <Ionicons
            name={item.liked_by_me ? "heart" : "heart-outline"}
            size={22}
            color={item.liked_by_me ? colors.error : colors.text}
          />
          {item.like_count > 0 && (
            <Text style={styles.actionCountInline}>
              {item.like_count}
            </Text>
          )}
        </TouchableOpacity>
        {canSpark && item.user_id !== userId && (
          <TouchableOpacity
            style={styles.actionBtnInline}
            onPress={() => onSpark(item)}
            hitSlop={ICON_HIT_SLOP}
            accessibilityLabel={t("sendSpark")}
          >
            <Ionicons
              name={sparked ? "flash" : "flash-outline"}
              size={22}
              color={colors.text}
            />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.menuBtnInline}
          onPress={() => onMenu(item)}
          hitSlop={ICON_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={a11y("more")}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
      {item.caption ? (
        <Text style={styles.postCaption}>
          <Text style={styles.postCaptionUser}>
            {item.profiles?.username}{" "}
          </Text>
          {item.caption}
        </Text>
      ) : null}
    </View>
  );
});

export default function PedaViewScreen() {
  // Live window size: changes when an iPhone Duo is folded or unfolded
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { id, joined } = useLocalSearchParams<{ id: string; joined?: string }>();
  const router = useRouter();
  const [peda, setPeda] = useState<Peda | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAttendee, setIsAttendee] = useState(false);
  // Don't flash the Join button before we know if they already joined
  const [attendeeChecked, setAttendeeChecked] = useState(false);
  const [joining, setJoining] = useState(false);
  // ⚡ Spark
  const { profile: me } = useProfile();
  const [sparked, setSparked] = useState<Set<string>>(new Set());
  const [match, setMatch] = useState<{ id: string; username: string; avatar_url: string | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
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
  const [attendees, setAttendees] = useState<Profile[]>([]);
  const [attendeesVisible, setAttendeesVisible] = useState(false);
  const [myHidden, setMyHidden] = useState(false);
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

  const fetchPeda = useCallback(async () => {
    const { data } = await supabase
      .from("pedas")
      .select("*")
      .eq("id", id)
      .single();
    if (data) setPeda(data as Peda);
  }, [id]);

  const fetchPosts = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("posts")
        .select(`*, profiles(${PROFILE_COLUMNS})`)
        .eq("peda_id", id)
        .eq("moderation_status", "approved")
        .order("created_at", { ascending: false });

      if (error || !data) return;

      const postIds = data.map((p: any) => p.id);
      let likedSet = new Set<string>();
      if (postIds.length > 0) {
        const { data: likes } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", user.id)
          .in("post_id", postIds);
        if (likes) likedSet = new Set(likes.map((l: any) => l.post_id));
      }

      setPosts(
        data.map((p: any) => ({
          ...p,
          liked_by_me: likedSet.has(p.id),
        })) as Post[]
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchPeda(), fetchPosts()]);
    setRefreshing(false);
  }, [fetchPeda, fetchPosts]);

  // Only attendees can see who else is here (supabase-attendee-privacy.sql),
  // and each attendee can hide themselves from the list.
  async function fetchAttendees() {
    let { data, error }: { data: any[] | null; error: any } = await supabase
      .from("peda_attendees")
      .select("user_id, hidden, boosted_until, profiles:user_id(id, username, avatar_url, verified_at)")
      .eq("peda_id", id)
      .order("joined_at", { ascending: true });
    if (error) {
      // Backend without Danzo+ yet
      ({ data, error } = await supabase
        .from("peda_attendees")
        .select("user_id, hidden, profiles:user_id(id, username, avatar_url, verified_at)")
        .eq("peda_id", id)
        .order("joined_at", { ascending: true }));
    }
    if (error) {
      // Backend without the privacy migration yet
      ({ data } = await supabase
        .from("peda_attendees")
        .select("user_id, profiles:user_id(id, username, avatar_url, verified_at)")
        .eq("peda_id", id)
        .order("joined_at", { ascending: true }));
    }
    if (data) {
      // Danzo+ boost: boosted people first (30 min)
      const now = Date.now();
      const boosted = (r: any) => (r.boosted_until && new Date(r.boosted_until).getTime() > now ? 1 : 0);
      const rows = [...(data as any[])].sort((a, b) => boosted(b) - boosted(a));
      setMyHidden(!!rows.find((r) => r.user_id === userId)?.hidden);
      setAttendees(
        rows
          .filter((r) => !r.hidden || r.user_id === userId)
          .map((r) => r.profiles)
          .filter(Boolean) as Profile[]
      );
    }
  }

  async function toggleShowMe(show: boolean) {
    if (!userId) return;
    Haptics.selectionAsync();
    setMyHidden(!show);
    const { error } = await supabase
      .from("peda_attendees")
      .update({ hidden: !show })
      .eq("peda_id", id)
      .eq("user_id", userId);
    if (error) setMyHidden(show);
  }

  function showAttendees() {
    if (isAttendee && !here.here && !here.checking) {
      Alert.alert(peda?.name ?? "", t("attendeesFar"));
      return;
    }
    fetchAttendees();
    setAttendeesVisible(true);
  }

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data } = await supabase
          .from("peda_attendees")
          .select("user_id")
          .eq("peda_id", id)
          .eq("user_id", user.id)
          .maybeSingle();
        setIsAttendee(!!data);
        setAttendeeChecked(true);
      }
    })();
    fetchPeda();
    fetchPosts();
  }, [id, fetchPeda, fetchPosts]);

  useEffect(() => {
    const channel = supabase
      .channel(`peda-posts-${id}-${Date.now()}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "posts",
          filter: `peda_id=eq.${id}`,
        },
        () => fetchPosts()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, fetchPosts]);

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

  const handleRowMenu = useCallback(
    (post: Post) => handlePostMenu(post.id, post.user_id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId]
  );

  const handlePressUser = useCallback(
    (post: Post) => {
      if (post.user_id === userId) {
        goToTab(router, "/(tabs)/profile");
      } else {
        router.push(`/user/${post.user_id}`);
      }
    },
    [router, userId]
  );

  async function deletePost(postId: string) {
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
  }

  function handlePostMenu(postId: string, postOwnerId: string) {
    const isOwn = postOwnerId === userId;
    if (isOwn) {
      deletePost(postId);
    } else {
      handleReport(postId);
    }
  }

  async function handleReport(postId: string) {
    Alert.alert(t("reportTitle"), t("reportWhy"), [
      {
        text: t("inappropriate"),
        onPress: () => submitReport(postId, "inappropriate"),
      },
      { text: t("spam"), onPress: () => submitReport(postId, "spam") },
      { text: t("harassment"), onPress: () => submitReport(postId, "harassment") },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  async function submitReport(targetId: string, reason: string) {
    if (!userId) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: userId,
      target_type: "post",
      target_id: targetId,
      reason,
    });
    if (error) {
      Alert.alert(t("error"), t("reportFailed"));
      return;
    }
    Alert.alert(t("thanks"), t("reportSent"));
  }

  // Links to the invite page on our site: WhatsApp/iMessage show a branded
  // preview, and the page opens the party in the app (or the App Store).
  async function handleShare() {
    if (!peda) return;
    const emoji = peda.emoji || "🎉";
    const isPrivate = peda.is_private && peda.invite_code;
    // Built by hand: React Native's URLSearchParams is incomplete
    const query = [
      ["id", peda.id],
      ["n", peda.name],
      ["e", emoji],
      ...(isPrivate ? [["c", peda.invite_code as string]] : []),
    ]
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join("&");
    const url = `https://jlucaslacy-oss.github.io/blackout-app/p/?${query}`;
    const message = isPrivate
      ? t("sharePrivate", { emoji, name: peda.name, code: peda.invite_code, url })
      : t("sharePublic", { emoji, name: peda.name, url });
    await Share.share({ message });
  }

  async function saveToGallery() {
    if (!selectedPost) return;
    const isVideo = selectedPost.media_type === "video";
    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        t("permissionTitle"),
        t("permissionMsg")
      );
      return;
    }
    try {
      const url = selectedPost.media_url;
      const ext = isVideo ? "mp4" : "jpg";
      const localUri = FileSystem.cacheDirectory + `blackout_${Date.now()}.${ext}`;
      const result = await FileSystem.downloadAsync(url, localUri);
      if (result.status < 200 || result.status >= 300) {
        Alert.alert(
          t("error"),
          t("downloadFailed", { video: isVideo })
        );
        return;
      }
      await MediaLibrary.saveToLibraryAsync(result.uri);
      await FileSystem.deleteAsync(result.uri, { idempotent: true });
      Alert.alert(
        t("done"),
        t("saved", { video: isVideo })
      );
    } catch {
      Alert.alert(
        t("error"),
        t("saveFailed", { video: isVideo })
      );
    }
  }

  const isExpired = peda
    ? new Date(peda.expires_at).getTime() < Date.now()
    : false;

  // Here (joined + within 5 km) vs watching from afar
  const here = useHere((peda as any)?.location, isAttendee && !isExpired);
  const plus = usePlus();
  const upcoming = isUpcoming(peda?.starts_at);
  const canJoin = attendeeChecked && !isAttendee && !!peda && !peda.is_private && !isExpired;
  const [host, setHost] = useState<PublicHost | null>(null);
  useEffect(() => {
    if (peda?.created_by) hostFor(peda.created_by).then(setHost);
  }, [peda?.created_by]);

  // Right after joining, tell them what they can do from where they are
  const [justJoined, setJustJoined] = useState(joined === "1");
  const [joinNudge, setJoinNudge] = useState<JoinNudge | null>(null);
  useEffect(() => {
    if (!justJoined || !isAttendee || !peda || !userId || isExpired) return;
    setJustJoined(false);
    decideJoinNudge({
      userId,
      pedaId: peda.id,
      location: (peda as any).location,
      upcoming,
      plusActive: plus.info.active,
    }).then(setJoinNudge);
  }, [justJoined, isAttendee, peda, userId, isExpired, upcoming, plus.info.active]);
  useEffect(() => {
    if (!joinNudge || joinNudge === "here") return;
    const timer = setTimeout(() => setJoinNudge(null), 5000);
    return () => clearTimeout(timer);
  }, [joinNudge]);

  // The paywall is a router screen: close our own modals first so it isn't
  // hidden behind them.
  function openPlus(reason: "limit" | "note" | "boost" | "anywhere" | "post") {
    setAttendeesVisible(false);
    if (modalVisible) dismissModal();
    setTimeout(() => router.push(`/plus?reason=${reason}`), 350);
  }

  useEffect(() => {
    if (!posts.length) return;
    // Merge with what's on screen: a refresh must never un-mark a sent spark
    sparkedPostIds(posts.map((p) => p.id)).then((ids) => {
      if (ids) setSparked((prev) => new Set([...prev, ...ids]));
    });
  }, [posts]);

  // Opened from a link, a push or a host's profile: join right here
  async function joinEvent() {
    if (!peda || !userId || joining) return;
    setJoining(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { error } = await supabase
      .from("peda_attendees")
      .upsert({ peda_id: peda.id, user_id: userId });
    setJoining(false);
    if (error) {
      Alert.alert(t("error"), t("joinFailed"));
      return;
    }
    setIsAttendee(true);
    setJustJoined(true);
    fetchPeda();
    fetchPosts();
    const point = parsePoint((peda as any).location);
    if (point) {
      announceParty(
        { id: peda.id, name: peda.name, lat: point.lat, lng: point.lng, is_private: peda.is_private, starts_at: peda.starts_at, created_by: peda.created_by },
        "joined"
      );
    }
  }

  function showToast(text: string) {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }

  const handleSpark = useCallback(
    async (post: Post, note?: string) => {
      // Not at the event: sparking from anywhere is a Danzo+ feature
      const far = !here.coords || !here.here;
      if (far && !plus.info.active) {
        if (plus.info.enabled) openPlus("anywhere");
        else showToast(t("sparkFar"));
        return;
      }
      // Out of sparks tonight: straight to Danzo+
      if (plus.info.enabled && !plus.info.active && plus.info.sparksLimit != null
          && plus.info.sparksUsed >= plus.info.sparksLimit) {
        openPlus("limit");
        return;
      }
      if (sparked.has(post.id)) {
        showToast(t("sparkAlready"));
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setSparked((prev) => new Set(prev).add(post.id));
      const result = await sendSpark(post.id, post.user_id, here.coords ?? { latitude: 0, longitude: 0 }, note);
      if (result === "sent") {
        const limit = plus.info.enabled ? plus.info.sparksLimit : null;
        const left = limit != null ? limit - plus.info.sparksUsed - 1 : null;
        showToast(left != null && left >= 0 ? t("sparkLeft", { n: left }) : t("sparkSent"));
        plus.refresh();
      }
      else if (result === "matched") {
        setMatch({
          id: post.user_id,
          username: post.profiles?.username ?? "",
          avatar_url: post.profiles?.avatar_url ?? null,
        });
      } else {
        if (result !== "already") {
          setSparked((prev) => {
            const next = new Set(prev);
            next.delete(post.id);
            return next;
          });
        }
        if (result === "limit" && plus.info.enabled && !plus.info.active) {
          openPlus("limit");
          return;
        }
        if (result === "not_here" && plus.info.enabled && !plus.info.active) {
          openPlus("anywhere");
          return;
        }
        showToast(
          result === "already" ? t("sparkAlready")
          : result === "limit" ? t("sparkLimit")
          : result === "not_here" ? t("sparkFar")
          : t("sparkFailed")
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [here.coords, here.here, sparked, plus.info, modalVisible]
  );

  // Danzo+: a note with the spark (free users see what it is)
  function sparkWithNote(post: Post) {
    if (!plus.info.active) {
      openPlus("note");
      return;
    }
    if (sparked.has(post.id)) {
      showToast(t("sparkAlready"));
      return;
    }
    Alert.prompt(
      t("noteTitle"),
      t("noteMsg"),
      [
        { text: t("cancel"), style: "cancel" },
        { text: t("noteSend"), onPress: (text?: string) => handleSpark(post, text ?? "") },
      ],
      "plain-text"
    );
  }

  async function boostMe() {
    if (!plus.info.active) {
      openPlus("boost");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const { data } = await supabase.rpc("boost_at_party", { p_peda: id });
    if (data === "boosted") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMyHidden(false);
      Alert.alert(t("boostOn"), t("boosted"));
      plus.refresh();
      fetchAttendees();
    } else if (data === "wait" && plus.info.nextBoostAt) {
      const date = new Date(plus.info.nextBoostAt).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
      Alert.alert(t("boostOn"), t("boostWait", { date }));
    } else if (data === "not_here") {
      Alert.alert(t("boostOn"), t("boostFar"));
    }
  }

  async function openMatchChat() {
    if (!match) return;
    const other = match.id;
    setMatch(null);
    const conversationId = await startConversation(other);
    if (conversationId) router.push(`/messages/${conversationId}`);
  }

  const renderHeader = () => (
    <View style={styles.headerContent}>
      <View style={styles.pedaMeta}>
        <Text style={styles.pedaName}>{peda?.name ?? "..."}</Text>
        {peda && !upcoming && <TimeLeft expiresAt={peda.expires_at} />}
      </View>

      {peda?.created_by === OFFICIAL_ACCOUNT_ID && <Text style={styles.listedBy}>{t("listedBy")}</Text>}

      {host && peda && (
        <TouchableOpacity style={styles.hostRow} onPress={() => router.push(`/user/${peda.created_by}`)} activeOpacity={0.7}>
          <Ionicons name="checkmark-circle" size={15} color={colors.text} />
          <Text style={styles.hostText} numberOfLines={1}>
            {t("hostedBy", { name: host.name })} · {categoryLabel(host.category)}
          </Text>
        </TouchableOpacity>
      )}

      {peda && upcoming && (
        <View style={styles.upcomingBox}>
          <Ionicons name="time-outline" size={16} color={colors.text} />
          <View style={{ flex: 1 }}>
            <Text style={styles.upcomingTitle}>{t("starts", { when: formatStart(peda.starts_at) })}</Text>
            <Text style={styles.upcomingSub}>{t("notStarted")}</Text>
          </View>
        </View>
      )}

      <View style={styles.stats}>
        <TouchableOpacity
          style={styles.stat}
          onPress={showAttendees}
          hitSlop={ICON_HIT_SLOP}
        >
          <Ionicons name="people" size={18} color={colors.accent} />
          <Text style={[styles.statText, styles.statLink]}>
            {peda?.attendee_count ?? 0}
          </Text>
        </TouchableOpacity>
        {isAttendee && (
          <Text style={styles.statText}>{t("mediaCount", { n: posts.length })}</Text>
        )}
      </View>

      {isExpired && (
        <View style={styles.expiredBadge}>
          <Ionicons name="time-outline" size={14} color={colors.textMuted} />
          <Text style={styles.expiredText}>{t("ended")}</Text>
        </View>
      )}

      {peda?.is_private && peda.invite_code && (
        <View style={styles.codeRow}>
          <Text style={styles.codeLabel}>{t("codeLabel")}</Text>
          <Text style={styles.code}>{peda.invite_code}</Text>
        </View>
      )}
    </View>
  );

  const renderPost = useCallback(
    ({ item }: { item: Post }) => (
      <PedaPostRow
        item={item}
        userId={userId}
        onOpenModal={openModal}
        onToggleLike={handleToggleLike}
        onDoubleTapLike={handleDoubleTapLike}
        canSpark={!isExpired && !upcoming}
        sparked={sparked.has(item.id)}
        onSpark={handleSpark}
        onPressUser={handlePressUser}
        onMenu={handleRowMenu}
      />
    ),
    [
      userId,
      openModal,
      handleToggleLike,
      handleDoubleTapLike,
      isExpired,
      upcoming,
      sparked,
      handleSpark,
      handlePressUser,
      handleRowMenu,
    ]
  );

  const keyExtractor = useCallback((item: Post) => item.id, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => goBack(router)}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={a11y("back")}
          >
            <Ionicons name="chevron-back" size={28} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} hitSlop={ICON_HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("share")}>
            <Ionicons name="share-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={loading ? [] : posts}
          keyExtractor={keyExtractor}
          ListHeaderComponent={renderHeader}
          renderItem={renderPost}
          // Room for the floating camera button over the last post
          contentContainerStyle={{ paddingBottom: 120 }}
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
            loading ? null : (
              <View style={styles.emptyContainer}>
                <Ionicons
                  name="camera-outline"
                  size={48}
                  color={colors.textDimmer}
                />
                <Text style={styles.emptyText}>
                  {canJoin ? t("joinToSee") : t("emptyTitle")}
                </Text>
                <Text style={styles.emptySubtext}>
                  {canJoin ? t("joinToSeeSub") : t("emptySub")}
                </Text>
              </View>
            )
          }
        />

        {canJoin && (
          <TouchableOpacity
            style={[styles.joinBtn, { bottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}
            onPress={joinEvent}
            disabled={joining}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {joining ? (
              <ActivityIndicator color={colors.background} />
            ) : (
              <Text style={styles.joinBtnText}>{upcoming ? t("imGoing") : t("joinEvent")}</Text>
            )}
          </TouchableOpacity>
        )}

        {isAttendee && !isExpired && !upcoming && joinNudge !== "here" && (
          <TouchableOpacity
            style={styles.cameraFab}
            onPress={() => {
              // Far away: posting from anywhere is a Danzo+ feature
              if (!here.here && !here.checking && !plus.info.active && plus.info.enabled) {
                openPlus("post");
                return;
              }
              router.push(`/camera?pedaId=${id}`);
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={a11y("camera")}
          >
            <Ionicons name="camera" size={28} color={colors.background} />
          </TouchableOpacity>
        )}


        {joinNudge && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(220)}
            style={[styles.joinNudge, { bottom: insets.bottom + (joinNudge === "here" ? spacing.lg : 96) }]}
            accessibilityLiveRegion="polite"
          >
            {joinNudge === "here" ? (
              <>
                <Text style={styles.joinNudgeTitle}>{t("nudgeHereTitle")}</Text>
                <Text style={styles.joinNudgeBody}>{t("nudgeHereBody")}</Text>
                <View style={styles.joinNudgeActions}>
                  <Button
                    title={t("nudgeAdd")}
                    compact
                    style={styles.joinNudgeBtn}
                    onPress={() => {
                      setJoinNudge(null);
                      router.push(`/camera?pedaId=${id}`);
                    }}
                  />
                  <TouchableOpacity
                    style={styles.joinNudgeLater}
                    onPress={() => setJoinNudge(null)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.joinNudgeLaterText}>{t("nudgeNotNow")}</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <Text style={styles.joinNudgeBody}>
                {t(joinNudge === "upcoming" ? "notStarted" : joinNudge === "away_plus" ? "nudgeAwayPlus" : "nudgeAway")}
              </Text>
            )}
          </Animated.View>
        )}

        {toast && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(220)}
            style={[styles.toast, { bottom: insets.bottom + 96 }]}
            pointerEvents="none"
          >
            <View style={styles.toastRow}>
              <SparkIcon size={16} bare />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          </Animated.View>
        )}

        <MatchModal
          visible={!!match}
          me={me ? { username: me.username, avatar_url: me.avatar_url } : null}
          other={match}
          party={peda?.name}
          onMessage={openMatchChat}
          onClose={() => setMatch(null)}
        />

        <Modal visible={modalVisible} animationType="none" transparent onRequestClose={dismissModal}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <Animated.View style={[styles.modalOverlay, overlayStyle]}>
              <SafeAreaView style={styles.modalSafe}>
                {selectedPost && (
                  <View style={[styles.modalTopRight, { top: insets.top + spacing.sm }]}>
                    <TouchableOpacity
                      onPress={saveToGallery}
                      hitSlop={ICON_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={a11y("save")}
                    >
                      <Ionicons name="download-outline" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handlePostMenu(selectedPost.id, selectedPost.user_id)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      accessibilityRole="button"
                      accessibilityLabel={a11y("more")}
                    >
                      <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                )}
                <GestureDetector gesture={panGesture}>
                  <Animated.View style={[{ flex: 1 }, swipeStyle]}>
                {selectedPost?.media_type === "video" ? (
                  <VideoPlayer uri={selectedPost.media_url} />
                ) : (
                  <PinchZoom style={styles.fullMedia}>
                    <Image
                      source={{ uri: selectedPost?.media_url }}
                      style={styles.fullMedia}
                      contentFit="contain"
                      placeholder={selectedPost?.blur_data ? { uri: selectedPost.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                      placeholderContentFit="contain"
                      transition={300}
                    />
                  </PinchZoom>
                )}

                {selectedPost && (
                  <View style={styles.igBar}>
                    {!isExpired && !upcoming && selectedPost.user_id !== userId ? (
                      <>
                      <TouchableOpacity
                        style={styles.igCommentPill}
                        onPress={() => handleSpark(selectedPost)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.sparkPillRow}>
                          <SparkIcon size={18} />
                          <Text style={styles.igCommentPillText}>
                            {sparked.has(selectedPost.id) ? t("sparkedPill") : t("sendSpark")}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      {plus.info.enabled && !sparked.has(selectedPost.id) && (
                        <TouchableOpacity
                          style={styles.noteBtn}
                          onPress={() => sparkWithNote(selectedPost)}
                          hitSlop={ICON_HIT_SLOP}
                          accessibilityLabel={t("addNote")}
                        >
                          <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.text} />
                        </TouchableOpacity>
                      )}
                      </>
                    ) : (
                      <View style={{ flex: 1 }} />
                    )}
                    <TouchableOpacity
                      style={styles.igHeart}
                      onPress={() => toggleLike(selectedPost.id)}
                      hitSlop={ICON_HIT_SLOP}
                    >
                      <Ionicons
                        name={
                          selectedPost.liked_by_me
                            ? "heart"
                            : "heart-outline"
                        }
                        size={30}
                        color={
                          selectedPost.liked_by_me
                            ? colors.error
                            : colors.text
                        }
                      />
                      {selectedPost.like_count > 0 && (
                        <Text style={styles.actionCount}>
                          {selectedPost.like_count}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
                  </Animated.View>
                </GestureDetector>
              </SafeAreaView>

            </Animated.View>
          </GestureHandlerRootView>
        </Modal>

        {/* Attendees modal */}
        <Modal visible={attendeesVisible} animationType="slide" transparent onRequestClose={() => setAttendeesVisible(false)}>
          <View style={styles.attendeesOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setAttendeesVisible(false)}
            />
            <View style={styles.attendeesSheet}>
              <View style={styles.attendeesHandle} />
              <Text style={styles.attendeesTitle}>
                {t("attendeesTitle", { n: peda?.attendee_count ?? 0 })}
              </Text>
              {isAttendee && (
                <View style={styles.showMeRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.showMeText}>{t("showMe")}</Text>
                    <Text style={styles.showMeHint}>{t("showMeHint")}</Text>
                  </View>
                  <Switch
                    value={!myHidden}
                    onValueChange={toggleShowMe}
                    trackColor={{ true: colors.text, false: colors.border }}
                    thumbColor={colors.background}
                  />
                </View>
              )}
              {isAttendee && plus.info.enabled && !isExpired && (
                <TouchableOpacity style={styles.boostRow} onPress={boostMe} activeOpacity={0.8}>
                  <View style={styles.boostIcon}>
                    <Ionicons name="trending-up" size={16} color={colors.background} />
                  </View>
                  <Text style={styles.showMeText}>{t("boostMe")}</Text>
                  <Text style={styles.boostPlus}>Danzo+</Text>
                </TouchableOpacity>
              )}
              {!isAttendee ? (
                <Text style={styles.attendeesEmpty}>{t("attendeesLocked")}</Text>
              ) : (
              <FlatList
                data={attendees}
                keyExtractor={(item) => item.id}
                style={styles.attendeesList}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.attendeeRow}
                    onPress={() => {
                      setAttendeesVisible(false);
                      if (item.id === userId) {
                        goToTab(router, "/(tabs)/profile");
                      } else {
                        router.push(`/user/${item.id}`);
                      }
                    }}
                  >
                    <Avatar
                      username={item.username}
                      avatarUrl={item.avatar_url}
                      size="sm"
                    />
                    <Text style={styles.attendeeName}>
                      {item.username}
                      {item.verified_at ? <>{" "}<VerifiedBadge size={13} /></> : null}
                    </Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.attendeesEmpty}>{t("attendeesEmpty")}</Text>
                }
              />
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  headerContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  hostRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm },
  hostText: { color: colors.text, fontSize: fonts.small, fontWeight: "600", flexShrink: 1 },
  listedBy: { color: colors.textMuted, fontSize: fonts.caption, marginTop: spacing.sm },
  upcomingBox: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    marginTop: spacing.md,
  },
  upcomingTitle: { color: colors.text, fontSize: fonts.small, fontWeight: "700" },
  upcomingSub: { color: colors.textMuted, fontSize: fonts.caption, marginTop: 2 },
  pedaMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pedaName: {
    fontSize: fonts.title,
    fontWeight: "800",
    color: colors.text,
    flex: 1,
    marginRight: spacing.md,
  },
  stats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  statText: {
    color: colors.textSecondary,
    fontSize: fonts.small,
  },
  statLink: {
    color: colors.accent,
    fontWeight: "600",
  },
  expiredBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: radii.sm,
    alignSelf: "flex-start",
  },
  expiredText: {
    color: colors.textMuted,
    fontSize: fonts.caption,
  },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.sm,
  },
  codeLabel: { color: colors.textMuted, fontSize: fonts.small },
  code: {
    color: colors.accent,
    fontSize: fonts.body,
    fontWeight: "800",
    letterSpacing: 3,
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
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  postUsername: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  postImage: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: colors.surface,
  },
  watchingBar: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: "rgba(20,20,20,0.92)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    maxWidth: "90%",
  },
  watchingText: { color: colors.textSecondary, fontSize: fonts.caption, fontWeight: "600" },
  toast: {
    position: "absolute",
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: colors.text,
    maxWidth: "90%",
  },
  toastText: { color: colors.background, fontSize: fonts.small, fontWeight: "700" },
  toastRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  joinNudge: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  joinNudgeTitle: { color: colors.text, fontSize: 20, fontWeight: "800", marginBottom: spacing.xs },
  joinNudgeBody: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20 },
  joinNudgeActions: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
  joinNudgeBtn: { minHeight: 44, paddingHorizontal: spacing.lg },
  joinNudgeLater: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm },
  joinNudgeLaterText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
  sparkPillRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  noteBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  boostRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
  },
  boostIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  boostPlus: { marginLeft: "auto", color: colors.textMuted, fontSize: fonts.caption, fontWeight: "700" },
  menuBtnInline: {
    marginLeft: "auto",
    padding: spacing.xs,
  },
  postActions: {
    flexDirection: "row",
    gap: spacing.lg,
    padding: spacing.md,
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
  modalTopRight: {
    position: "absolute",
    top: spacing.md,
    right: spacing.lg,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.sm,
  },
  postCaption: {
    color: colors.text,
    fontSize: fonts.body,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    lineHeight: 20,
  },
  viewComments: {
    color: colors.textMuted,
    fontSize: fonts.small,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  postCaptionUser: {
    fontWeight: "700",
  },
  actionBtnInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  actionCountInline: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  videoPlaceholder: {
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
  emptyContainer: {
    alignItems: "center",
    paddingTop: 80,
    gap: spacing.sm,
  },
  emptyText: {
    color: colors.textDim,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  emptySubtext: {
    color: colors.textDimmer,
    fontSize: fonts.small,
  },
  joinBtn: {
    position: "absolute",
    left: spacing.xl,
    right: spacing.xl,
    minHeight: 54,
    borderRadius: radii.full,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  joinBtnText: { color: colors.background, fontSize: fonts.body, fontWeight: "800" },
  cameraFab: {
    position: "absolute",
    bottom: spacing.xxxl,
    alignSelf: "center",
    backgroundColor: colors.accent,
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
  },
  modalSafe: { flex: 1 },
  fullMedia: {
    flex: 1,
    width: "100%",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  modalActionsLeft: {
    flexDirection: "row",
    gap: spacing.xl,
  },
  modalActionsRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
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
  attendeesOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  attendeesSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
    paddingBottom: 40,
  },
  attendeesHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
  },
  showMeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
  },
  showMeText: { color: colors.text, fontSize: fonts.small, fontWeight: "600" },
  showMeHint: { color: colors.textMuted, fontSize: fonts.caption, marginTop: 2 },
  attendeesTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  attendeesList: {
    paddingHorizontal: spacing.xl,
  },
  attendeeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  attendeeName: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  attendeesEmpty: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
    paddingVertical: spacing.xxl,
  },
});
