import { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Dimensions,
  Alert,
  Modal,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { Text } from "../../components/ui/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { VideoView, useVideoPlayer } from "expo-video";
import * as Haptics from "expo-haptics";
import {
  GestureDetector,
  Gesture,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withRepeat,
  runOnJS,
} from "react-native-reanimated";
import { supabase } from "../../lib/supabase";
import { askForReviewSoon } from "../../lib/review";
import { PROFILE_COLUMNS, myBlockedUsers, setBlocked } from "../../lib/profilePrivacy";
import { Profile, Post, FollowStatus } from "../../lib/types";
import { notify } from "../../lib/notifications";
import { addRecentUser } from "../../lib/recents";
import Avatar from "../../components/Avatar";
import Button from "../../components/Button";
import CommentSheet from "../../components/CommentSheet";
import PinchZoom from "../../components/PinchZoom";
import { colors, spacing, fonts, radii, type } from "../../components/theme";
import { defineStrings } from "../../lib/i18n";
import { goToTab, goBack } from "../../lib/nav";
import { startConversation } from "../../lib/messages";
import { FEATURES } from "../../lib/features";
import { sparkState } from "../../lib/sparks";

import { a11y } from "../../lib/a11y";
import { VerifiedBadge } from "../../components/VerifiedBadge";
import AnswersCard from "../../components/AnswersCard";

const t = defineStrings({
  en: {
    viewComments: (p) => (p.n === 1 ? "View 1 comment" : `View all ${p.n} comments`),
    error: "Oops",
    requestFailed: "Couldn't send the request. Try again.",
    genericFailed: "Couldn't do that. Try again.",
    blocked: "Blocked",
    youBlocked: "You blocked {username}",
    unblocked: "Unblocked",
    youUnblocked: "You unblocked {username}",
    reportUser: "Report user",
    message: "Message",
    noPosts: "No posts yet",
    cantMessageTitle: "Can't message",
    cantMessage: "You can message each other while you both follow each other.",
    reportWhy: "Why are you reporting this person?",
    reasonInappropriate: "Inappropriate content",
    reasonSpam: "Spam",
    reasonHarassment: "Harassment",
    reasonUnderage: "Underage",
    cancel: "Cancel",
    thanks: "Thanks",
    reportReceived: "Your report was sent",
    user: "User",
    unblock: "Unblock",
    report: "Report",
    block: "Block",
    blockUser: "Block user",
    blockConfirm: "Block {username}? They won't be able to see your profile or contact you.",
    followers: "Followers",
    following: "Following",
    unblockConfirm: "Unblock {username}?",
    unfollow: "Unfollow",
    unfollowConfirm: "Unfollow {username}?",
    requested: "Requested",
    cancelRequest: "Cancel request",
    cancelRequestConfirm: "Cancel your follow request?",
    no: "No",
    yesCancel: "Yes, cancel",
    follow: "Follow",
    posts: "Posts",
    userBlocked: "User blocked",
    blockedSubtext: "You can't see this user's content",
    privateAccount: "Private account",
    privateSubtext: "Follow them to see their posts",
    comment: "Comment",
    noOneYet: "No one here yet",
  },
  es: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentario" : `Ver los ${p.n} comentarios`),
    error: "Ups",
    requestFailed: "No se pudo enviar la solicitud. Intenta de nuevo.",
    genericFailed: "No se pudo completar. Intenta de nuevo.",
    blocked: "Bloqueado",
    youBlocked: "Bloqueaste a {username}",
    unblocked: "Desbloqueado",
    youUnblocked: "Desbloqueaste a {username}",
    reportUser: "Reportar usuario",
    message: "Mensaje",
    noPosts: "Aún no hay fotos",
    cantMessageTitle: "No se puede enviar",
    cantMessage: "Se pueden escribir mientras los dos se sigan.",
    reportWhy: "¿Por qué quieres reportar a esta persona?",
    reasonInappropriate: "Contenido inapropiado",
    reasonSpam: "Spam",
    reasonHarassment: "Acoso",
    reasonUnderage: "Menor de edad",
    cancel: "Cancelar",
    thanks: "Gracias",
    reportReceived: "Recibimos tu reporte",
    user: "Usuario",
    unblock: "Desbloquear",
    report: "Reportar",
    block: "Bloquear",
    blockUser: "Bloquear usuario",
    blockConfirm: "¿Bloquear a {username}? No podrá ver tu perfil ni contactarte.",
    followers: "Seguidores",
    following: "Siguiendo",
    unblockConfirm: "¿Desbloquear a {username}?",
    unfollow: "Dejar de seguir",
    unfollowConfirm: "¿Dejar de seguir a {username}?",
    requested: "Solicitado",
    cancelRequest: "Cancelar solicitud",
    cancelRequestConfirm: "¿Cancelar la solicitud para seguir?",
    no: "No",
    yesCancel: "Sí, cancelar",
    follow: "Seguir",
    posts: "Posts",
    userBlocked: "Usuario bloqueado",
    blockedSubtext: "No puedes ver el contenido de este usuario",
    privateAccount: "Cuenta privada",
    privateSubtext: "Sigue a esta persona para ver sus fotos",
    comment: "Comentar",
    noOneYet: "Aún no hay nadie",
  },
  de: {
    viewComments: (p) => (p.n === 1 ? "1 Kommentar ansehen" : `Alle ${p.n} Kommentare ansehen`),
    error: "Hoppla",
    requestFailed: "Anfrage konnte nicht gesendet werden. Versuch es nochmal.",
    genericFailed: "Das hat nicht geklappt. Versuch es nochmal.",
    blocked: "Blockiert",
    youBlocked: "Du hast {username} blockiert",
    unblocked: "Entsperrt",
    youUnblocked: "Du hast {username} entsperrt",
    reportUser: "Nutzer melden",
    message: "Nachricht",
    noPosts: "Noch keine Posts",
    cantMessageTitle: "Nachricht nicht möglich",
    cantMessage: "Ihr könnt euch schreiben, solange ihr euch gegenseitig folgt.",
    reportWhy: "Warum meldest du diese Person?",
    reasonInappropriate: "Unangemessene Inhalte",
    reasonSpam: "Spam",
    reasonHarassment: "Belästigung",
    reasonUnderage: "Minderjährig",
    cancel: "Abbrechen",
    thanks: "Danke",
    reportReceived: "Deine Meldung wurde gesendet",
    user: "Nutzer",
    unblock: "Entsperren",
    report: "Melden",
    block: "Blockieren",
    blockUser: "Nutzer blockieren",
    blockConfirm: "{username} blockieren? Die Person kann dein Profil dann nicht mehr sehen und dich nicht kontaktieren.",
    followers: "Follower",
    following: "Folge ich",
    unblockConfirm: "{username} entsperren?",
    unfollow: "Nicht mehr folgen",
    unfollowConfirm: "{username} nicht mehr folgen?",
    requested: "Angefragt",
    cancelRequest: "Anfrage zurückziehen",
    cancelRequestConfirm: "Deine Follow-Anfrage zurückziehen?",
    no: "Nein",
    yesCancel: "Ja, zurückziehen",
    follow: "Folgen",
    posts: "Posts",
    userBlocked: "Nutzer blockiert",
    blockedSubtext: "Du kannst die Inhalte dieses Nutzers nicht sehen",
    privateAccount: "Privates Konto",
    privateSubtext: "Folge der Person, um ihre Posts zu sehen",
    comment: "Kommentieren",
    noOneYet: "Noch niemand hier",
  },
  fr: {
    viewComments: (p) => (p.n === 1 ? "Voir 1 commentaire" : `Voir les ${p.n} commentaires`),
    error: "Oups",
    requestFailed: "Impossible d'envoyer la demande. Réessaie.",
    genericFailed: "Impossible de faire ça. Réessaie.",
    blocked: "Bloqué",
    youBlocked: "Tu as bloqué {username}",
    unblocked: "Débloqué",
    youUnblocked: "Tu as débloqué {username}",
    reportUser: "Signaler l'utilisateur",
    message: "Message",
    noPosts: "Aucun post pour l'instant",
    cantMessageTitle: "Message impossible",
    cantMessage: "Vous pouvez vous écrire tant que vous vous suivez mutuellement.",
    reportWhy: "Pourquoi signales-tu cette personne ?",
    reasonInappropriate: "Contenu inapproprié",
    reasonSpam: "Spam",
    reasonHarassment: "Harcèlement",
    reasonUnderage: "Mineur",
    cancel: "Annuler",
    thanks: "Merci",
    reportReceived: "Ton signalement a été envoyé",
    user: "Utilisateur",
    unblock: "Débloquer",
    report: "Signaler",
    block: "Bloquer",
    blockUser: "Bloquer l'utilisateur",
    blockConfirm: "Bloquer {username} ? Cette personne ne pourra plus voir ton profil ni te contacter.",
    followers: "Abonnés",
    following: "Abonnements",
    unblockConfirm: "Débloquer {username} ?",
    unfollow: "Ne plus suivre",
    unfollowConfirm: "Ne plus suivre {username} ?",
    requested: "Demandé",
    cancelRequest: "Annuler la demande",
    cancelRequestConfirm: "Annuler ta demande d'abonnement ?",
    no: "Non",
    yesCancel: "Oui, annuler",
    follow: "Suivre",
    posts: "Posts",
    userBlocked: "Utilisateur bloqué",
    blockedSubtext: "Tu ne peux pas voir le contenu de cet utilisateur",
    privateAccount: "Compte privé",
    privateSubtext: "Suis cette personne pour voir ses posts",
    comment: "Commenter",
    noOneYet: "Personne pour l'instant",
  },
  it: {
    viewComments: (p) => (p.n === 1 ? "Vedi 1 commento" : `Vedi tutti i ${p.n} commenti`),
    error: "Ops",
    requestFailed: "Impossibile inviare la richiesta. Riprova.",
    genericFailed: "Non è stato possibile. Riprova.",
    blocked: "Bloccato",
    youBlocked: "Hai bloccato {username}",
    unblocked: "Sbloccato",
    youUnblocked: "Hai sbloccato {username}",
    reportUser: "Segnala utente",
    message: "Messaggio",
    noPosts: "Ancora nessun post",
    cantMessageTitle: "Impossibile scrivere",
    cantMessage: "Potete scrivervi finché vi seguite a vicenda.",
    reportWhy: "Perché vuoi segnalare questa persona?",
    reasonInappropriate: "Contenuto inappropriato",
    reasonSpam: "Spam",
    reasonHarassment: "Molestie",
    reasonUnderage: "Minorenne",
    cancel: "Annulla",
    thanks: "Grazie",
    reportReceived: "La tua segnalazione è stata inviata",
    user: "Utente",
    unblock: "Sblocca",
    report: "Segnala",
    block: "Blocca",
    blockUser: "Blocca utente",
    blockConfirm: "Bloccare {username}? Non potrà più vedere il tuo profilo né contattarti.",
    followers: "Follower",
    following: "Seguiti",
    unblockConfirm: "Sbloccare {username}?",
    unfollow: "Non seguire più",
    unfollowConfirm: "Non seguire più {username}?",
    requested: "Richiesta inviata",
    cancelRequest: "Annulla richiesta",
    cancelRequestConfirm: "Annullare la tua richiesta di follow?",
    no: "No",
    yesCancel: "Sì, annulla",
    follow: "Segui",
    posts: "Post",
    userBlocked: "Utente bloccato",
    blockedSubtext: "Non puoi vedere i contenuti di questo utente",
    privateAccount: "Account privato",
    privateSubtext: "Segui questa persona per vedere i suoi post",
    comment: "Commenta",
    noOneYet: "Ancora nessuno qui",
  },
  pt: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentário" : `Ver os ${p.n} comentários`),
    error: "Ups",
    requestFailed: "Não foi possível enviar o pedido. Tenta outra vez.",
    genericFailed: "Não foi possível. Tenta outra vez.",
    blocked: "Bloqueado",
    youBlocked: "Bloqueaste {username}",
    unblocked: "Desbloqueado",
    youUnblocked: "Desbloqueaste {username}",
    reportUser: "Denunciar utilizador",
    message: "Mensagem",
    noPosts: "Ainda não há posts",
    cantMessageTitle: "Não é possível enviar",
    cantMessage: "Podem escrever-se enquanto se seguirem um ao outro.",
    reportWhy: "Porque queres denunciar esta pessoa?",
    reasonInappropriate: "Conteúdo impróprio",
    reasonSpam: "Spam",
    reasonHarassment: "Assédio",
    reasonUnderage: "Menor de idade",
    cancel: "Cancelar",
    thanks: "Obrigado",
    reportReceived: "A tua denúncia foi enviada",
    user: "Utilizador",
    unblock: "Desbloquear",
    report: "Denunciar",
    block: "Bloquear",
    blockUser: "Bloquear utilizador",
    blockConfirm: "Bloquear {username}? Não vai poder ver o teu perfil nem contactar-te.",
    followers: "Seguidores",
    following: "A seguir",
    unblockConfirm: "Desbloquear {username}?",
    unfollow: "Deixar de seguir",
    unfollowConfirm: "Deixar de seguir {username}?",
    requested: "Pedido enviado",
    cancelRequest: "Cancelar pedido",
    cancelRequestConfirm: "Cancelar o teu pedido para seguir?",
    no: "Não",
    yesCancel: "Sim, cancelar",
    follow: "Seguir",
    posts: "Posts",
    userBlocked: "Utilizador bloqueado",
    blockedSubtext: "Não podes ver o conteúdo deste utilizador",
    privateAccount: "Conta privada",
    privateSubtext: "Segue esta pessoa para veres os posts dela",
    comment: "Comentar",
    noOneYet: "Ainda não há ninguém",
  },
});

const GRID_GAP = 1;
const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

function SkeletonPulse({ style }: { style?: object | object[] }) {
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [opacity]);
  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[{ backgroundColor: colors.surface }, style, animStyle]}
    />
  );
}

function ViewerVideoPlayer({ uri, active }: { uri: string; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    if (active) p.play();
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return <VideoView style={styles.fullMedia} player={player} nativeControls />;
}

export default function UserProfileScreen() {
  // Live window size: changes when an iPhone Duo is folded or unfolded.
  // Wide screens get a 4-column grid.
  const { width: winW, height: screenHeight } = useWindowDimensions();
  const gridCols = winW >= 600 ? 4 : 3;
  const gridSize = (winW - GRID_GAP * (gridCols - 1)) / gridCols;
  const pagerRef = useRef<FlatList<Post>>(null);
  const { id: targetUserId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [myId, setMyId] = useState<string | null>(null);
  const [followStatus, setFollowStatus] = useState<FollowStatus | null>(null);
  // Do they follow me back? Direct messages need both follows.
  const [followsMe, setFollowsMe] = useState(false);
  // A ⚡ from them (24h) or a match unlocks their photos without following
  const [sparkUnlocked, setSparkUnlocked] = useState(false);
  const [matched, setMatched] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [followListVisible, setFollowListVisible] = useState(false);
  const [followListTitle, setFollowListTitle] = useState("");
  const [followListUsers, setFollowListUsers] = useState<Profile[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const viewerIndexRef = useRef(0);
  viewerIndexRef.current = viewerIndex;
  useEffect(() => {
    pagerRef.current?.scrollToOffset({ offset: viewerIndexRef.current * winW, animated: false });
  }, [winW]);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  // Keep every on-screen counter equal to the real number of comments
  const applyCommentCount = useCallback((postId: string, count: number) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId && p.comment_count !== count ? { ...p, comment_count: count } : p))
    );
  }, []);
  const [pagerLocked, setPagerLocked] = useState(false);
  const likeInFlight = useRef<Set<string>>(new Set());
  const swipeY = useSharedValue(0);
  const bgOpacity = useSharedValue(1);

  const fetchProfile = useCallback(async () => {
    const { data } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", targetUserId)
      .single();
    if (data) {
      setProfile(data as Profile);
      const p = data as Profile;
      addRecentUser({ id: p.id, username: p.username, avatar_url: p.avatar_url });
    }
  }, [targetUserId]);

  const fetchFollowStatus = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setMyId(user.id);

    setIsBlocked((await myBlockedUsers(user.id)).includes(targetUserId));

    const { data } = await supabase
      .from("follows")
      .select("status")
      .eq("follower_id", user.id)
      .eq("following_id", targetUserId)
      .maybeSingle();

    setFollowStatus(data ? (data.status as FollowStatus) : null);

    const { data: back } = await supabase
      .from("follows")
      .select("status")
      .eq("follower_id", targetUserId)
      .eq("following_id", user.id)
      .maybeSingle();
    setFollowsMe(back?.status === "accepted");

    const state = await sparkState(targetUserId);
    setMatched(!!state?.matched);
    setSparkUnlocked(!!state?.matched || !!state?.incoming_spark);
  }, [targetUserId]);

  async function openChat() {
    if (openingChat) return;
    setOpeningChat(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const conversationId = await startConversation(targetUserId);
    setOpeningChat(false);
    if (conversationId) router.push(`/messages/${conversationId}`);
    else Alert.alert(t("cantMessageTitle"), t("cantMessage"));
  }

  const fetchPosts = useCallback(async () => {
    const { data } = await supabase
      .from("posts")
      .select(`*, profiles(${PROFILE_COLUMNS}), pedas:peda_id(is_private, expires_at)`)
      .eq("user_id", targetUserId)
      .eq("moderation_status", "approved")
      .order("created_at", { ascending: false });
    if (data) {
      const now = new Date().toISOString();
      const visible = data.filter((p: any) => {
        if (!p.peda_id) return true;
        if (p.pedas?.is_private) return false;
        if (p.pedas?.expires_at && p.pedas.expires_at < now) return false;
        return true;
      });
      let likedIds = new Set<string>();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user && visible.length > 0) {
        const { data: likes } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", user.id)
          .in("post_id", visible.map((p: any) => p.id));
        likedIds = new Set((likes ?? []).map((l: any) => l.post_id));
      }
      setPosts(
        visible.map((p: any) => ({ ...p, liked_by_me: likedIds.has(p.id) })) as Post[]
      );
    }
  }, [targetUserId]);

  useEffect(() => {
    Promise.all([fetchProfile(), fetchFollowStatus(), fetchPosts()]).finally(
      () => setInitialLoading(false)
    );
  }, [fetchProfile, fetchFollowStatus, fetchPosts]);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([fetchProfile(), fetchFollowStatus(), fetchPosts()]);
    setRefreshing(false);
  }

  const toggleLike = useCallback(
    async (postId: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post || likeInFlight.current.has(postId)) return;
      likeInFlight.current.add(postId);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const nextLiked = !post.liked_by_me;
      const delta = nextLiked ? 1 : -1;
      const apply = (liked: boolean, d: number) =>
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  liked_by_me: liked,
                  like_count: Math.max(0, p.like_count + d),
                }
              : p
          )
        );
      apply(nextLiked, delta);

      try {
        const { error } = await supabase.rpc("toggle_like", {
          target_post_id: postId,
        });
        if (error) throw error;
        if (nextLiked) notify(post.user_id, "like", { postId });
      } catch {
        apply(!nextLiked, -delta);
      } finally {
        likeInFlight.current.delete(postId);
      }
    },
    [posts]
  );

  async function requestFollow() {
    if (!myId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const prevStatus = followStatus;
    // Optimistic: accounts are request-based, so the follow lands as pending
    setFollowStatus("pending");
    let { error } = await supabase.from("follows").insert({
      follower_id: myId,
      following_id: targetUserId,
    });
    if (error?.code === "23505") {
      // A stale row (e.g. a previously declined request) blocks the unique
      // pair: remove our own row and ask again.
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", myId)
        .eq("following_id", targetUserId);
      ({ error } = await supabase.from("follows").insert({
        follower_id: myId,
        following_id: targetUserId,
      }));
    }
    if (error) {
      setFollowStatus(prevStatus);
      Alert.alert(t("error"), t("requestFailed"));
      return;
    }
    // If the DB auto-accepted (public account), reflect it and bump the count
    const { data: row } = await supabase
      .from("follows")
      .select("status")
      .eq("follower_id", myId)
      .eq("following_id", targetUserId)
      .maybeSingle();
    if (row?.status === "accepted") {
      setFollowStatus("accepted");
      setProfile((prev) =>
        prev ? { ...prev, follower_count: prev.follower_count + 1 } : null
      );
    }
    notify(targetUserId, "follow_request");
    askForReviewSoon("follow");
  }

  async function unfollow() {
    if (!myId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const prevStatus = followStatus;
    const wasAccepted = prevStatus === "accepted";
    setFollowStatus(null);
    if (wasAccepted) {
      setProfile((prev) =>
        prev
          ? { ...prev, follower_count: Math.max(0, prev.follower_count - 1) }
          : null
      );
    }
    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("follower_id", myId)
      .eq("following_id", targetUserId);
    if (error) {
      setFollowStatus(prevStatus);
      if (wasAccepted) {
        setProfile((prev) =>
          prev ? { ...prev, follower_count: prev.follower_count + 1 } : null
        );
      }
      Alert.alert(t("error"), t("genericFailed"));
    }
  }

  async function blockUser() {
    if (!myId) return;
    if ((await myBlockedUsers(myId)).includes(targetUserId)) return;
    if (!(await setBlocked(myId, targetUserId, true))) {
      Alert.alert(t("error"), t("genericFailed"));
      return;
    }

    if (followStatus === "accepted" || followStatus === "pending") {
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", myId)
        .eq("following_id", targetUserId);
    }
    await supabase
      .from("follows")
      .delete()
      .eq("follower_id", targetUserId)
      .eq("following_id", myId);

    setIsBlocked(true);
    setFollowStatus(null);
    Alert.alert(t("blocked"), t("youBlocked", { username: profile?.username }));
  }

  async function unblockUser() {
    if (!myId) return;
    if (!(await setBlocked(myId, targetUserId, false))) {
      Alert.alert(t("error"), t("genericFailed"));
      return;
    }

    setIsBlocked(false);
    Alert.alert(t("unblocked"), t("youUnblocked", { username: profile?.username }));
  }

  async function reportUser() {
    if (!myId) return;
    Alert.alert(t("reportUser"), t("reportWhy"), [
      {
        text: t("reasonInappropriate"),
        onPress: () => submitReport("inappropriate"),
      },
      { text: t("reasonSpam"), onPress: () => submitReport("spam") },
      { text: t("reasonHarassment"), onPress: () => submitReport("harassment") },
      {
        text: t("reasonUnderage"),
        onPress: () => submitReport("underage"),
      },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  async function submitReport(reason: string) {
    if (!myId) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: myId,
      target_type: "user",
      target_id: targetUserId,
      reason,
    });
    if (error) {
      Alert.alert(t("error"), t("genericFailed"));
      return;
    }
    Alert.alert(t("thanks"), t("reportReceived"));
  }

  function showOptions() {
    if (isBlocked) {
      Alert.alert(profile?.username ?? t("user"), "", [
        { text: t("unblock"), onPress: unblockUser },
        {
          text: t("report"),
          style: "destructive",
          onPress: reportUser,
        },
        { text: t("cancel"), style: "cancel" },
      ]);
    } else {
      Alert.alert(profile?.username ?? t("user"), "", [
        {
          text: t("block"),
          style: "destructive",
          onPress: () =>
            Alert.alert(
              t("blockUser"),
              t("blockConfirm", { username: profile?.username }),
              [
                { text: t("cancel"), style: "cancel" },
                {
                  text: t("block"),
                  style: "destructive",
                  onPress: blockUser,
                },
              ]
            ),
        },
        {
          text: t("report"),
          style: "destructive",
          onPress: reportUser,
        },
        { text: t("cancel"), style: "cancel" },
      ]);
    }
  }

  async function openFollowList(kind: "followers" | "following") {
    setFollowListTitle(kind === "followers" ? t("followers") : t("following"));
    setFollowListUsers([]);
    setFollowListLoading(true);
    setFollowListVisible(true);
    const { data } =
      kind === "followers"
        ? await supabase
            .from("follows")
            .select(`follower_id, profiles:follower_id(${PROFILE_COLUMNS})`)
            .eq("following_id", targetUserId)
            .eq("status", "accepted")
        : await supabase
            .from("follows")
            .select(`following_id, profiles:following_id(${PROFILE_COLUMNS})`)
            .eq("follower_id", targetUserId)
            .eq("status", "accepted");
    setFollowListUsers(
      ((data ?? []) as any[]).map((f: any) => f.profiles).filter(Boolean) as Profile[]
    );
    setFollowListLoading(false);
  }

  // --- Fullscreen viewer (pan-to-dismiss + horizontal paging) ---
  function openViewer(index: number) {
    setViewerIndex(index);
    setViewerVisible(true);
    swipeY.value = 0;
    bgOpacity.value = 1;
  }

  function dismissViewer() {
    setViewerVisible(false);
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
          runOnJS(dismissViewer)();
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

  function getFollowButton() {
    if (isBlocked) {
      return (
        <Button
          title={t("blocked")}
          variant="secondary"
          onPress={() =>
            Alert.alert(t("unblock"), t("unblockConfirm", { username: profile?.username }), [
              { text: t("cancel"), style: "cancel" },
              { text: t("unblock"), onPress: unblockUser },
            ])
          }
          compact
          style={styles.followBtn}
        />
      );
    }
    if (followStatus === "accepted") {
      return (
        <Button
          title={t("following")}
          variant="outline"
          onPress={() =>
            Alert.alert(
              t("unfollow"),
              t("unfollowConfirm", { username: profile?.username }),
              [
                { text: t("cancel"), style: "cancel" },
                {
                  text: t("unfollow"),
                  style: "destructive",
                  onPress: unfollow,
                },
              ]
            )
          }
          compact
          style={styles.followBtn}
        />
      );
    }
    if (followStatus === "pending") {
      return (
        <Button
          title={t("requested")}
          variant="secondary"
          onPress={() =>
            Alert.alert(t("cancelRequest"), t("cancelRequestConfirm"), [
              { text: t("no"), style: "cancel" },
              { text: t("yesCancel"), onPress: unfollow },
            ])
          }
          compact
          style={styles.followBtn}
        />
      );
    }
    return (
      <Button title={t("follow")} onPress={requestFollow} compact
          style={styles.followBtn} />
    );
  }

  // Direct messages: only when you follow each other (or matched tonight)
  const canMessage =
    FEATURES.directMessages &&
    !initialLoading &&
    myId !== targetUserId &&
    !isBlocked &&
    ((followStatus === "accepted" && followsMe) || matched);

  const canSeePosts =
    !isBlocked && (followStatus === "accepted" || myId === targetUserId || sparkUnlocked);

  const renderSkeleton = () => (
    <View>
      <View style={styles.profileHeader}>
        <SkeletonPulse style={styles.skeletonAvatar} />
        <View style={styles.statsRow}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.stat}>
              <SkeletonPulse style={styles.skeletonStatNumber} />
              <SkeletonPulse style={styles.skeletonStatLabel} />
            </View>
          ))}
        </View>
      </View>
      <View style={styles.infoSection}>
        <SkeletonPulse style={styles.skeletonUsername} />
        <SkeletonPulse style={styles.skeletonBio} />
      </View>
      <View style={styles.skeletonGrid}>
        {Array.from({ length: gridCols * 3 }).map((_, i) => (
          <SkeletonPulse key={i} style={[styles.skeletonGridCell, { width: gridSize, height: gridSize }]} />
        ))}
      </View>
    </View>
  );

  const renderHeader = () => (
    <View>
      <View style={styles.profileHeader}>
        <Avatar
          username={profile?.username ?? "?"}
          avatarUrl={profile?.avatar_url}
          size="lg"
        />
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{posts.length}</Text>
            <Text style={styles.statLabel}>{t("posts")}</Text>
          </View>
          <TouchableOpacity
            style={styles.stat}
            onPress={() => openFollowList("followers")}
          >
            <Text style={styles.statNumber}>
              {profile?.follower_count ?? 0}
            </Text>
            <Text style={styles.statLabel}>{t("followers")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.stat}
            onPress={() => openFollowList("following")}
          >
            <Text style={styles.statNumber}>
              {profile?.following_count ?? 0}
            </Text>
            <Text style={styles.statLabel}>{t("following")}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.infoSection}>
        {/* Answers replace the bio */}
        {!targetUserId ? (
          profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null
        ) : (
          <AnswersCard
            userId={targetUserId}
            myId={myId}
            fallback={profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          />
        )}
        {myId !== targetUserId && (
          <View style={styles.actionRow}>
            <View style={{ flex: 1 }}>{getFollowButton()}</View>
            {canMessage && (
              <TouchableOpacity
                style={styles.msgBtn}
                onPress={openChat}
                disabled={openingChat}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                {openingChat ? (
                  <ActivityIndicator size="small" color={colors.text} />
                ) : (
                  <Text style={styles.msgBtnText}>{t("message")}</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {isBlocked && (
        <View style={styles.privateBanner}>
          <Ionicons name="ban" size={32} color={colors.textDim} />
          <Text style={styles.privateText}>{t("userBlocked")}</Text>
          <Text style={styles.privateSubtext}>
            {t("blockedSubtext")}
          </Text>
        </View>
      )}

      {!isBlocked && !canSeePosts && myId !== targetUserId && (
        <View style={styles.privateBanner}>
          <Ionicons name="lock-closed" size={32} color={colors.textDim} />
          <Text style={styles.privateText}>{t("privateAccount")}</Text>
          <Text style={styles.privateSubtext}>
            {t("privateSubtext")}
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {profile?.username ?? ""}
          {profile?.verified_at ? <>{" "}<VerifiedBadge size={15} /></> : null}
        </Text>
        {!initialLoading && myId !== targetUserId ? (
          <TouchableOpacity onPress={showOptions} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("more")}>
            <Ionicons
              name="ellipsis-horizontal"
              size={24}
              color={colors.text}
            />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 28 }} />
        )}
      </View>

      {initialLoading ? (
        renderSkeleton()
      ) : (
        <FlatList
          data={canSeePosts ? posts : []}
          keyExtractor={(item) => item.id}
          numColumns={gridCols}
        key={`grid-${gridCols}`}
          columnWrapperStyle={styles.gridRow}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={
            canSeePosts ? (
              <View style={styles.noPosts}>
                <Ionicons name="images-outline" size={30} color={colors.textDim} />
                <Text style={styles.noPostsText}>{t("noPosts")}</Text>
              </View>
            ) : null
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          }
          renderItem={({ item, index }) => (
            <TouchableOpacity
              style={[styles.gridItem, { width: gridSize, height: gridSize }]}
              activeOpacity={0.8}
              onPress={() => openViewer(index)}
            >
              {item.media_type === "video" && !item.thumbnail_url ? (
                <View style={[styles.gridImage, styles.videoPlaceholder]}>
                  <Ionicons name="play-circle" size={32} color={colors.text} />
                </View>
              ) : (
                <Image
                  source={{ uri: item.thumbnail_url || item.media_url }}
                  style={styles.gridImage}
                  placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                  placeholderContentFit="cover"
                  transition={200}
                />
              )}
              {item.media_type === "video" && item.thumbnail_url && (
                <View style={styles.videoIcon}>
                  <Ionicons name="play-circle" size={16} color={colors.text} />
                </View>
              )}
            </TouchableOpacity>
          )}
        />
      )}

      {/* Fullscreen viewer: pan-down to dismiss, swipe horizontally between posts */}
      <Modal visible={viewerVisible} animationType="fade" transparent onRequestClose={dismissViewer}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Animated.View style={[styles.fullscreenOverlay, overlayStyle]}>
            <SafeAreaView style={styles.fullscreenSafe}>
              <TouchableOpacity
                style={[styles.fullscreenClose, { top: insets.top + spacing.sm }]}
                onPress={dismissViewer}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={a11y("close")}
              >
                <Ionicons name="close" size={28} color={colors.text} />
              </TouchableOpacity>
              <GestureDetector gesture={panGesture}>
                <Animated.View style={[{ flex: 1 }, swipeStyle]}>
                  <FlatList
                    ref={pagerRef}
                    data={posts}
                    keyExtractor={(item) => item.id}
                    horizontal
                    pagingEnabled
                    scrollEnabled={!pagerLocked}
                    showsHorizontalScrollIndicator={false}
                    initialScrollIndex={viewerIndex}
                    getItemLayout={(_, index) => ({
                      length: winW,
                      offset: winW * index,
                      index,
                    })}
                    onMomentumScrollEnd={(e) => {
                      const newIndex = Math.round(
                        e.nativeEvent.contentOffset.x / winW
                      );
                      setViewerIndex(newIndex);
                    }}
                    renderItem={({ item, index }) => (
                      <View style={{ width: winW, flex: 1 }}>
                        {item.media_type === "video" ? (
                          <ViewerVideoPlayer
                            uri={item.media_url}
                            active={viewerVisible && index === viewerIndex}
                          />
                        ) : (
                          <PinchZoom style={styles.fullMedia} onZoomChange={setPagerLocked}>
                            <Image
                              source={{ uri: item.media_url }}
                              placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                              placeholderContentFit="contain"
                              style={styles.fullMedia}
                              contentFit="contain"
                              transition={300}
                            />
                          </PinchZoom>
                        )}
                      </View>
                    )}
                  />
                  <View style={styles.viewerFooter}>
                    {posts[viewerIndex] && (
                      <View style={styles.igBar}>
                        <TouchableOpacity
                          style={styles.igCommentPill}
                          onPress={() =>
                            setCommentPostId(posts[viewerIndex].id)
                          }
                          activeOpacity={0.7}
                        >
                          <Text style={styles.igCommentPillText}>
                            {posts[viewerIndex].comment_count > 0 ? t("viewComments", { n: posts[viewerIndex].comment_count }) : t("comment")}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.igHeart}
                          onPress={() => toggleLike(posts[viewerIndex].id)}
                          hitSlop={HIT_SLOP}
                        >
                          <Ionicons
                            name={
                              posts[viewerIndex].liked_by_me
                                ? "heart"
                                : "heart-outline"
                            }
                            size={30}
                            color={
                              posts[viewerIndex].liked_by_me
                                ? colors.error
                                : colors.text
                            }
                          />
                          {posts[viewerIndex].like_count > 0 && (
                            <Text style={styles.viewerActionCount}>
                              {posts[viewerIndex].like_count}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}
                    {posts.length > 1 && (
                      <Text style={styles.viewerCounter}>
                        {viewerIndex + 1} / {posts.length}
                      </Text>
                    )}
                  </View>
                </Animated.View>
              </GestureDetector>
            </SafeAreaView>

            <CommentSheet
              onCountChange={applyCommentCount}
              postId={commentPostId}
              postOwnerId={targetUserId}
              visible={commentPostId !== null}
              onClose={() => setCommentPostId(null)}
              onNavigateAway={dismissViewer}
              onCommentDeleted={() =>
                setPosts((prev) =>
                  prev.map((p) =>
                    p.id === commentPostId
                      ? { ...p, comment_count: Math.max(0, p.comment_count - 1) }
                      : p
                  )
                )
              }
              onCommentAdded={() =>
                setPosts((prev) =>
                  prev.map((p) =>
                    p.id === commentPostId
                      ? { ...p, comment_count: p.comment_count + 1 }
                      : p
                  )
                )
              }
            />
          </Animated.View>
        </GestureHandlerRootView>
      </Modal>

      <Modal visible={followListVisible} animationType="slide" transparent onRequestClose={() => setFollowListVisible(false)}>
        <TouchableOpacity
          style={styles.followListOverlay}
          activeOpacity={1}
          onPress={() => setFollowListVisible(false)}
        >
          <View
            style={[
              styles.followListSheet,
              { paddingBottom: Math.max(insets.bottom, spacing.xl) },
            ]}
          >
            <View style={styles.followListHandle} />
            <Text style={styles.followListTitle}>{followListTitle}</Text>
            {followListLoading ? (
              <View style={styles.followListContent}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={styles.followListRow}>
                    <SkeletonPulse style={styles.skeletonRowAvatar} />
                    <SkeletonPulse style={styles.skeletonRowName} />
                  </View>
                ))}
              </View>
            ) : (
              <FlatList
                data={followListUsers}
                keyExtractor={(item) => item.id}
                style={styles.followListContent}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.followListRow}
                    onPress={() => {
                      setFollowListVisible(false);
                      if (item.id === myId) {
                        goToTab(router, "/(tabs)/profile");
                      } else if (item.id !== targetUserId) {
                        router.push(`/user/${item.id}`);
                      }
                    }}
                  >
                    <Avatar
                      username={item.username}
                      avatarUrl={item.avatar_url}
                      size="sm"
                    />
                    <Text style={styles.followListName}>{item.username}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.followListEmpty}>{t("noOneYet")}</Text>
                }
              />
            )}
          </View>
        </TouchableOpacity>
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
  topBarTitle: {
    color: colors.text,
    fontFamily: type.serif,
    fontSize: 26,
    flexShrink: 1,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  statsRow: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  stat: { alignItems: "center" },
  statNumber: {
    color: colors.text,
    fontSize: 23, fontFamily: type.serif,
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: 2,
  },
  infoSection: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
  },
  username: {
    color: colors.text,
    fontFamily: type.serif,
    fontSize: 30,
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  bio: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    marginTop: spacing.xs,
  },
  messageFab: {
    position: "absolute",
    right: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  followBtn: {
    paddingVertical: 0,
    minHeight: 38,
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  msgBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  msgBtnText: { color: colors.text, fontSize: fonts.small, fontWeight: "700" },
  noPosts: { alignItems: "center", gap: spacing.sm, paddingTop: 48 },
  noPostsText: { color: colors.textMuted, fontSize: fonts.small },
  privateBanner: {
    alignItems: "center",
    paddingTop: 60,
    gap: spacing.sm,
  },
  privateText: {
    color: colors.textDim,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  privateSubtext: {
    color: colors.textDimmer,
    fontSize: fonts.small,
  },
  gridRow: {
    gap: GRID_GAP,
  },
  gridItem: {
    marginBottom: GRID_GAP,
    position: "relative",
  },
  gridImage: {
    width: "100%",
    height: "100%",
    backgroundColor: colors.surface,
  },
  videoIcon: {
    position: "absolute",
    bottom: 4,
    right: 4,
  },
  videoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  // Skeleton
  skeletonAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  skeletonStatNumber: {
    width: 28,
    height: 20,
    borderRadius: radii.sm,
  },
  skeletonStatLabel: {
    width: 48,
    height: 10,
    borderRadius: radii.sm,
    marginTop: 6,
  },
  skeletonUsername: {
    width: 140,
    height: 22,
    borderRadius: radii.sm,
  },
  skeletonBio: {
    width: 200,
    height: 12,
    borderRadius: radii.sm,
    marginTop: spacing.sm,
  },
  skeletonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP,
    marginTop: spacing.lg,
  },
  skeletonGridCell: {
  },
  skeletonRowAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  skeletonRowName: {
    width: 120,
    height: 14,
    borderRadius: radii.sm,
  },
  followListOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  followListSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
  },
  followListHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
  },
  followListTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  followListContent: {
    paddingHorizontal: spacing.xl,
  },
  followListRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  followListName: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  followListEmpty: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
    paddingVertical: spacing.xxl,
  },
  fullscreenOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
  },
  fullscreenSafe: {
    flex: 1,
  },
  fullscreenClose: {
    position: "absolute",
    top: spacing.md,
    right: spacing.lg,
    zIndex: 10,
    padding: spacing.sm,
  },
  fullMedia: {
    flex: 1,
    width: "100%",
  },
  viewerFooter: {
    position: "absolute",
    bottom: spacing.xl,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  viewerCounter: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
    marginTop: spacing.sm,
  },
  igBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    alignSelf: "stretch",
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
  viewerActionCount: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "600",
  },
});
