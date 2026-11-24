import { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  TextInput,
  Alert,
  FlatList,
  Dimensions,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Switch,
  useWindowDimensions,
  Share,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { VideoView, useVideoPlayer } from "expo-video";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import { decode } from "base64-arraybuffer";
import { GestureDetector, Gesture, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, withRepeat, runOnJS } from "react-native-reanimated";
import { supabase } from "../../lib/supabase";
import { PROFILE_COLUMNS } from "../../lib/profilePrivacy";
import { Profile, Post, FollowStatus } from "../../lib/types";
import Avatar from "../../components/Avatar";
import CommentSheet from "../../components/CommentSheet";
import PinchZoom from "../../components/PinchZoom";
import Button from "../../components/Button";
import { colors, spacing, fonts, radii } from "../../components/theme";
import { getWeekendPref, setWeekendReminders } from "../../lib/weekendReminders";
import { defineStrings } from "../../lib/i18n";
import SparkIcon from "../../components/SparkIcon";
import { usePlus } from "../../lib/plus";

import { a11y } from "../../lib/a11y";
import { VerifiedBadge } from "../../components/VerifiedBadge";
const t = defineStrings({
  en: {
    viewComments: (p) => (p.n === 1 ? "View 1 comment" : `View all ${p.n} comments`),
    error: "Oops",
    usernameEmpty: "Username can't be empty",
    usernameMin: "At least {min} characters",
    usernameMax: "{max} characters max",
    usernameChars: "Only lowercase letters, numbers, periods and underscores",
    usernameTaken: "That username is taken",
    saveFailed: "Couldn't save. Try again.",
    account: "Account",
    cancel: "Cancel",
    delete: "Delete",
    options: "Options",
    deletePost: "Delete post",
    deletePostConfirm: "Are you sure? This can't be undone.",
    deletePostFailed: "Couldn't delete the post. Try again.",
    posts: "Posts",
    followers: "Followers",
    following: "Following",
    usernamePlaceholder: "Username",
    bioPlaceholder: "Bio (optional)",
    save: "Save",
    editProfile: "Edit profile",
    changePhoto: "Change photo",
    allYourPhotos: "All your posts",
    comment: "Comment",
    noOneYet: "No one here yet",
    settings: "Settings",
    logOut: "Log out",
    weekendReminders: "Weekend reminders",
    weekendRemindersSub: "Thursday–Saturday heads-ups",
    notifDisabled: "Notifications are off for Danzo. Turn them on in your iPhone Settings.",
    privacy: "Privacy",
    terms: "Terms of Use",
    plusSub: "Unlimited sparks, 48h matches",
    hostTools: "Host tools",
    hostToolsSub: "For bars, run clubs, cafés and venues",
    plusActive: "Active",
    shareProfile: "Share profile",
    shareMsg: "I'm on Danzo as @{username}. See who's out and come say hi: {url}",
    emptyTitle: "Share your first photo",
    emptySub: "Post where you are tonight. Event photos disappear when the event ends.",
    emptyCta: "Post a photo",
  },
  es: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentario" : `Ver los ${p.n} comentarios`),
    error: "Ups",
    usernameEmpty: "El nombre de usuario no puede estar vacío",
    usernameMin: "Mínimo {min} caracteres",
    usernameMax: "Máximo {max} caracteres",
    usernameChars: "Solo minúsculas, números, puntos y guiones bajos",
    usernameTaken: "Ese nombre de usuario ya está ocupado",
    saveFailed: "No se pudo guardar. Intenta de nuevo.",
    account: "Cuenta",
    cancel: "Cancelar",
    delete: "Eliminar",
    options: "Opciones",
    deletePost: "Eliminar post",
    deletePostConfirm: "¿Seguro? Esto no se puede deshacer.",
    deletePostFailed: "No se pudo eliminar el post. Intenta de nuevo.",
    posts: "Posts",
    followers: "Seguidores",
    following: "Siguiendo",
    usernamePlaceholder: "Nombre de usuario",
    bioPlaceholder: "Bio (opcional)",
    save: "Guardar",
    editProfile: "Editar perfil",
    changePhoto: "Cambiar foto",
    allYourPhotos: "Todas tus fotos",
    comment: "Comentar",
    noOneYet: "Aún no hay nadie",
    settings: "Configuración",
    logOut: "Cerrar sesión",
    weekendReminders: "Avisos de fin de semana",
    weekendRemindersSub: "Recordatorios de jueves a sábado",
    notifDisabled: "Las notificaciones de Danzo están apagadas. Actívalas en Ajustes de tu iPhone.",
    privacy: "Privacidad",
    terms: "Términos de uso",
    plusSub: "Sparks ilimitados, matches de 48h",
    hostTools: "Herramientas de host",
    hostToolsSub: "Para bares, run clubs, cafés y venues",
    plusActive: "Activo",
    shareProfile: "Compartir perfil",
    shareMsg: "Estoy en Danzo como @{username}. Mira quién salió y ven a saludar: {url}",
    emptyTitle: "Comparte tu primera foto",
    emptySub: "Sube una foto de donde estás. Las fotos de eventos se borran cuando termina el evento.",
    emptyCta: "Subir foto",
  },
});

const GRID_GAP = 1;
// Landing page that sends people to the App Store; ?s= is counted in link_clicks
const SHARE_URL = "https://jlucaslacy-oss.github.io/blackout-app/get/?s=share_profile";
const USERNAME_MAX = 20;
const USERNAME_MIN = 3;
const USERNAME_REGEX = /^[a-z0-9._]+$/;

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

function VideoPlayer({ uri, active }: { uri: string; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    if (active) p.play();
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return (
    <VideoView
      style={styles.fullMedia}
      player={player}
      nativeControls
    />
  );
}

export default function ProfileScreen() {
  // Live window size: changes when an iPhone Duo is folded or unfolded.
  // Wide screens get a 4-column grid.
  const { width: winW, height: screenHeight } = useWindowDimensions();
  const gridCols = winW >= 600 ? 4 : 3;
  const gridSize = (winW - GRID_GAP * (gridCols - 1)) / gridCols;
  const pagerRef = useRef<FlatList<Post>>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedIndexRef = useRef(0);
  selectedIndexRef.current = selectedIndex;
  useEffect(() => {
    pagerRef.current?.scrollToOffset({ offset: selectedIndexRef.current * winW, animated: false });
  }, [winW]);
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
  const [pagerLocked, setPagerLocked] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const plus = usePlus();
  const [weekendOn, setWeekendOn] = useState(false);
  useEffect(() => {
    if (settingsVisible) getWeekendPref().then((v) => setWeekendOn(v === "on"));
  }, [settingsVisible]);
  async function toggleWeekend(next: boolean) {
    setWeekendOn(next);
    const ok = await setWeekendReminders(next);
    if (!ok) {
      setWeekendOn(false);
      if (next) Alert.alert(t("error"), t("notifDisabled"));
    }
  }
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [followListVisible, setFollowListVisible] = useState(false);
  const [followListTitle, setFollowListTitle] = useState("");
  const [followListUsers, setFollowListUsers] = useState<Profile[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);
  const swipeY = useSharedValue(0);
  const bgOpacity = useSharedValue(1);

  function openModal(post: Post, index: number) {
    setSelectedPost(post);
    setSelectedIndex(index);
    setModalVisible(true);
    swipeY.value = 0;
    bgOpacity.value = 1;
  }

  function dismissModal() {
    setModalVisible(false);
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

  const fetchProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", user.id)
      .single();

    if (data) {
      const p = data as Profile;
      setProfile(p);
      setUsername(p.username);
      setBio(p.bio ?? "");
    }
  }, []);

  const fetchPosts = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("posts")
      .select(`*, profiles(${PROFILE_COLUMNS}), pedas:peda_id(is_private, expires_at)`)
      .eq("user_id", user.id)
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
      const postIds = visible.map((p: any) => p.id);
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
        visible.map((p: any) => ({
          ...p,
          liked_by_me: likedSet.has(p.id),
        })) as Post[]
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      Promise.all([fetchProfile(), fetchPosts()]).finally(() =>
        setLoading(false)
      );
    }, [fetchProfile, fetchPosts])
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([fetchProfile(), fetchPosts()]);
    setRefreshing(false);
  }

  async function pickAndUploadAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets[0]) return;

    setUploadingAvatar(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setUploadingAvatar(false);
        return;
      }

      const uri = result.assets[0].uri;
      const fileName = `${user.id}/avatar.jpg`;

      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, decode(base64), {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) {
        Alert.alert(t("error"), uploadError.message);
        setUploadingAvatar(false);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName);

      const avatarUrl = `${publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("id", user.id);

      if (updateError) {
        Alert.alert(t("error"), updateError.message);
      } else {
        fetchProfile();
      }
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    }
    setUploadingAvatar(false);
  }

  function validateUsername(value: string): string | null {
    const trimmed = value.trim();
    // An untouched username always passes: accounts created before these
    // rules may have capitals or spaces and must still be able to edit a bio.
    if (trimmed === (profile?.username ?? "")) return null;
    if (!trimmed) return t("usernameEmpty");
    if (trimmed.length < USERNAME_MIN)
      return t("usernameMin", { min: USERNAME_MIN });
    if (trimmed.length > USERNAME_MAX)
      return t("usernameMax", { max: USERNAME_MAX });
    if (!USERNAME_REGEX.test(trimmed))
      return t("usernameChars");
    return null;
  }

  function onChangeUsername(raw: string) {
    // New usernames are lowercase (same rule as onboarding)
    const value = raw === profile?.username ? raw : raw.toLowerCase();
    setUsername(value);
    setUsernameError(value.trim() ? validateUsername(value) : null);
  }

  async function saveProfile() {
    const validationError = validateUsername(username);
    if (validationError) {
      setUsernameError(validationError);
      return;
    }
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ username: username.trim(), bio: bio.trim() || null })
      .eq("id", user.id);

    setSaving(false);
    if (error) {
      if (error.code === "23505") {
        setUsernameError(t("usernameTaken"));
      } else {
        Alert.alert(t("error"), t("saveFailed"));
      }
    } else {
      setEditing(false);
      setUsernameError(null);
      fetchProfile();
    }
  }

  function shareProfile() {
    if (!profile) return;
    Share.share({
      message: t("shareMsg", { username: profile.username, url: SHARE_URL }),
    }).catch(() => {});
  }

  async function signOut() {
    setSettingsVisible(false);
    await supabase.auth.signOut();
  }

  function showPostMenu(postId: string) {
    Alert.alert(t("options"), "", [
      {
        text: t("deletePost"),
        style: "destructive",
        onPress: () => deletePost(postId),
      },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  async function deletePost(postId: string) {
    Alert.alert(t("deletePost"), t("deletePostConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: async () => {
          // Optimistic removal with rollback if the delete fails
          const prevPosts = posts;
          setPosts((prev) => prev.filter((p) => p.id !== postId));
          setModalVisible(false);
          setSelectedPost(null);
          const { error } = await supabase
            .from("posts")
            .delete()
            .eq("id", postId);
          if (error) {
            setPosts(prevPosts);
            Alert.alert(t("error"), t("deletePostFailed"));
          }
        },
      },
    ]);
  }

  function applyLike(postId: string, liked: boolean, delta: number) {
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
  }

  const likeInFlight = useRef<Set<string>>(new Set());
  async function toggleLike(post: Post) {
    if (likeInFlight.current.has(post.id)) return;
    likeInFlight.current.add(post.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const wasLiked = !!post.liked_by_me;
    // Optimistic flip
    applyLike(post.id, !wasLiked, wasLiked ? -1 : 1);
    try {
      const { data, error } = await supabase.rpc("toggle_like", {
        target_post_id: post.id,
      });
      if (error) {
        // Roll back
        applyLike(post.id, wasLiked, wasLiked ? 1 : -1);
        return;
      }
      const liked = data as boolean;
      if (liked !== !wasLiked) {
        // Reconcile with the server result
        applyLike(post.id, liked, liked ? 1 : -1);
      }
    } finally {
      likeInFlight.current.delete(post.id);
    }
  }

  async function openFollowList(kind: "followers" | "following") {
    if (!profile) return;
    setFollowListTitle(kind === "followers" ? t("followers") : t("following"));
    setFollowListUsers([]);
    setFollowListLoading(true);
    setFollowListVisible(true);
    const { data } =
      kind === "followers"
        ? await supabase
            .from("follows")
            .select(`follower_id, profiles:follower_id(${PROFILE_COLUMNS})`)
            .eq("following_id", profile.id)
            .eq("status", "accepted")
        : await supabase
            .from("follows")
            .select(`following_id, profiles:following_id(${PROFILE_COLUMNS})`)
            .eq("follower_id", profile.id)
            .eq("status", "accepted");
    setFollowListUsers(
      ((data ?? []) as any[]).map((f: any) => f.profiles).filter(Boolean) as Profile[]
    );
    setFollowListLoading(false);
  }

  const renderHeader = () => (
    <View>
      <View style={styles.profileHeader}>
        {/* The photo can only be changed while editing the profile */}
        <TouchableOpacity
          onPress={pickAndUploadAvatar}
          activeOpacity={0.7}
          disabled={!editing || uploadingAvatar}
        >
          <Avatar
            username={profile?.username ?? "?"}
            avatarUrl={profile?.avatar_url}
            size="lg"
          />
          {(editing || uploadingAvatar) && (
            <View style={styles.avatarCameraBadge}>
              {uploadingAvatar ? (
                <ActivityIndicator size={12} color={colors.background} />
              ) : (
                <Ionicons name="camera" size={12} color={colors.background} />
              )}
            </View>
          )}
        </TouchableOpacity>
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

      {editing ? (
        <View style={styles.editSection}>
          <TouchableOpacity
            onPress={pickAndUploadAvatar}
            disabled={uploadingAvatar}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.changePhotoBtn}
          >
            <Text style={styles.changePhotoText}>{t("changePhoto")}</Text>
          </TouchableOpacity>
          <Text style={styles.fieldLabel}>{t("usernamePlaceholder")}</Text>
          <TextInput
            style={[styles.editInput, usernameError ? styles.editInputError : null]}
            value={username}
            onChangeText={onChangeUsername}
            placeholder={t("usernamePlaceholder")}
            placeholderTextColor={colors.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={USERNAME_MAX}
          />
          {usernameError ? (
            <Text style={styles.inputError}>{usernameError}</Text>
          ) : null}
          <View style={styles.fieldLabelRow}>
            <Text style={styles.fieldLabel}>Bio</Text>
            <Text style={styles.fieldCount}>{bio.length}/150</Text>
          </View>
          <TextInput
            style={[styles.editInput, styles.bioInput]}
            value={bio}
            onChangeText={setBio}
            placeholder={t("bioPlaceholder")}
            placeholderTextColor={colors.textDim}
            maxLength={150}
            multiline
          />
          <View style={styles.editButtons}>
            <Button
              title={t("save")}
              onPress={saveProfile}
              loading={saving}
              style={styles.editBtn}
            />
            <Button
              title={t("cancel")}
              variant="outline"
              onPress={() => {
                setEditing(false);
                setUsername(profile?.username ?? "");
                setBio(profile?.bio ?? "");
                setUsernameError(null);
              }}
              style={styles.editBtn}
            />
          </View>
        </View>
      ) : (
        <View style={styles.infoSection}>
          {profile?.bio ? (
            <Text style={styles.bio}>{profile.bio}</Text>
          ) : null}
          <View style={styles.editRow}>
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={() => setEditing(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Text style={styles.headerBtnText}>{t("editProfile")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={shareProfile}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Text style={styles.headerBtnText}>{t("shareProfile")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {posts.length > 0 && (
        <Text style={styles.gridTitle}>{t("allYourPhotos")}</Text>
      )}
    </View>
  );

  const topBar = (
    <View style={styles.topBar}>
      <Text style={styles.topBarTitle} numberOfLines={1}>
        {profile?.username ?? ""}
        {profile?.verified_at ? <>{" "}<VerifiedBadge size={18} /></> : null}
      </Text>
      <TouchableOpacity
        onPress={() => setSettingsVisible(true)}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel={a11y("settings")}
      >
        <Ionicons name="menu" size={28} color={colors.text} />
      </TouchableOpacity>
    </View>
  );

  if (loading && !profile) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
        <View style={styles.topBar}>
          <SkeletonPulse style={styles.skeletonUsername} />
        </View>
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
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {topBar}
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        numColumns={gridCols}
        key={`grid-${gridCols}`}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 88 }}
        columnWrapperStyle={styles.gridRow}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={
          editing ? null : (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <Ionicons name="camera-outline" size={30} color={colors.text} />
              </View>
              <Text style={styles.emptyTitle}>{t("emptyTitle")}</Text>
              <Text style={styles.emptySub}>{t("emptySub")}</Text>
              <TouchableOpacity
                style={styles.emptyCta}
                onPress={() => router.push("/camera")}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.emptyCtaText}>{t("emptyCta")}</Text>
              </TouchableOpacity>
            </View>
          )
        }
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={[styles.gridItem, { width: gridSize, height: gridSize }]}
            onPress={() => openModal(item, index)}
            activeOpacity={0.8}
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
            {item.peda_id && (
              <View style={styles.pedaBadge}>
                <Ionicons name="flame" size={10} color={colors.text} />
              </View>
            )}
          </TouchableOpacity>
        )}
      />

      {/* Photo fullscreen modal */}
      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={dismissModal}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Animated.View style={[styles.modalOverlay, overlayStyle]}>
            <SafeAreaView style={styles.modalSafe}>
              {selectedPost && (
                <TouchableOpacity
                  style={[styles.modalMenuTop, { top: insets.top + spacing.sm }]}
                  onPress={() => showPostMenu(selectedPost.id)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel={a11y("more")}
                >
                  <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
                </TouchableOpacity>
              )}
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
                initialScrollIndex={selectedIndex}
                getItemLayout={(_, index) => ({
                  length: winW,
                  offset: winW * index,
                  index,
                })}
                onMomentumScrollEnd={(e) => {
                  const newIndex = Math.round(e.nativeEvent.contentOffset.x / winW);
                  setSelectedIndex(newIndex);
                  setSelectedPost(posts[newIndex]);
                }}
                renderItem={({ item, index }) => (
                  <View style={{ width: winW, flex: 1 }}>
                    {item.media_type === "video" ? (
                      <VideoPlayer
                        uri={item.media_url}
                        active={modalVisible && index === selectedIndex}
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
                style={styles.mediaContainer}
              />

              {selectedPost && (
                <View style={styles.viewerFooter}>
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
                      onPress={() => toggleLike(selectedPost)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={selectedPost.liked_by_me ? "heart" : "heart-outline"}
                        size={30}
                        color={selectedPost.liked_by_me ? colors.error : colors.text}
                      />
                      {selectedPost.like_count > 0 && (
                        <Text style={styles.actionCount}>
                          {selectedPost.like_count}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  {posts.length > 1 && (
                    <Text style={styles.modalCounter}>
                      {selectedIndex + 1} / {posts.length}
                    </Text>
                  )}
                </View>
              )}
                </Animated.View>
              </GestureDetector>
            </SafeAreaView>

            <CommentSheet
              onCountChange={applyCommentCount}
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
              postId={commentPostId}
              postOwnerId={profile?.id}
              visible={!!commentPostId}
              onClose={() => setCommentPostId(null)}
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
                      : null
                  );
                }
              }}
            />
          </Animated.View>
        </GestureHandlerRootView>
      </Modal>

      {/* Followers/Following modal */}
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
                      if (item.id === profile?.id) return;
                      router.push(`/user/${item.id}`);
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

      {/* Settings modal */}
      <Modal visible={settingsVisible} animationType="slide" transparent onRequestClose={() => setSettingsVisible(false)}>
        <TouchableOpacity
          style={styles.settingsOverlay}
          activeOpacity={1}
          onPress={() => setSettingsVisible(false)}
        >
          <View
            style={[
              styles.settingsSheet,
              { paddingBottom: Math.max(insets.bottom, spacing.xl) },
            ]}
          >
            <View style={styles.settingsHandle} />
            <Text style={styles.settingsTitle}>{t("settings")}</Text>

            {plus.info.enabled && (
              <TouchableOpacity
                style={styles.settingsRow}
                onPress={() => {
                  setSettingsVisible(false);
                  router.push("/plus");
                }}
              >
                <SparkIcon size={22} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsRowTitle}>Danzo+</Text>
                  <Text style={styles.settingsSub}>{plus.info.active ? t("plusActive") : t("plusSub")}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/host");
              }}
            >
              <Ionicons name="storefront-outline" size={22} color={colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsRowTitle}>{t("hostTools")}</Text>
                <Text style={styles.settingsSub}>{t("hostToolsSub")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <View style={styles.settingsRow}>
              <Ionicons
                name="notifications-outline"
                size={22}
                color={colors.textSecondary}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsRowTitle}>{t("weekendReminders")}</Text>
                <Text style={styles.settingsSub}>{t("weekendRemindersSub")}</Text>
              </View>
              <Switch
                value={weekendOn}
                onValueChange={toggleWeekend}
                trackColor={{ false: colors.border, true: colors.accent }}
                thumbColor={weekendOn ? colors.background : colors.text}
                ios_backgroundColor={colors.border}
              />
            </View>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/privacy");
              }}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={22}
                color={colors.textSecondary}
              />
              <Text style={styles.settingsText}>{t("privacy")}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/terms");
              }}
            >
              <Ionicons
                name="document-text-outline"
                size={22}
                color={colors.textSecondary}
              />
              <Text style={styles.settingsText}>{t("terms")}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/account");
              }}
            >
              <Ionicons
                name="person-circle-outline"
                size={22}
                color={colors.textSecondary}
              />
              <Text style={styles.settingsText}>{t("account")}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.settingsRow, styles.logoutRow]} onPress={signOut}>
              <Ionicons
                name="log-out-outline"
                size={22}
                color={colors.accent}
              />
              <Text style={styles.settingsText}>{t("logOut")}</Text>
            </TouchableOpacity>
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
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    minHeight: 44,
  },
  topBarTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  headerBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  headerBtnText: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  emptyWrap: {
    alignItems: "center",
    paddingHorizontal: spacing.xxxl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: colors.text,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  emptySub: {
    color: colors.textMuted,
    fontSize: fonts.small,
    lineHeight: 20,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  emptyCta: {
    marginTop: spacing.xl,
    backgroundColor: colors.text,
    borderRadius: radii.full,
    paddingVertical: 12,
    paddingHorizontal: spacing.xxl,
  },
  emptyCtaText: {
    color: colors.background,
    fontSize: fonts.small,
    fontWeight: "800",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  avatarCameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: colors.accent,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.background,
  },
  statsRow: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  stat: { alignItems: "center" },
  statNumber: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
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
    fontSize: fonts.title,
    fontWeight: "700",
  },
  bio: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    marginTop: spacing.xs,
  },
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  editProfileBtn: {
    flex: 1,
    paddingVertical: 8,
    minHeight: 36,
  },
  gearBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  editSection: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  changePhotoBtn: {
    alignSelf: "flex-start",
    paddingVertical: spacing.xs,
  },
  changePhotoText: {
    color: colors.accent,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  editInput: {
    backgroundColor: colors.surface,
    color: colors.text,
    padding: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: fonts.body,
  },
  bioInput: { height: 80, textAlignVertical: "top" },
  fieldLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    marginTop: spacing.xs,
  },
  fieldCount: { color: colors.textDim, fontSize: fonts.caption },
  editInputError: {
    borderColor: colors.error,
  },
  inputError: {
    color: colors.error,
    fontSize: fonts.caption,
    marginTop: -2,
  },
  editButtons: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  editBtn: { flex: 1 },
  gridTitle: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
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
  pedaBadge: {
    position: "absolute",
    top: 4,
    left: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 8,
    padding: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
  },
  modalSafe: { flex: 1, paddingTop: 10 },
  viewerFooter: {
    position: "absolute",
    bottom: spacing.xl,
    left: 0,
    right: 0,
    alignItems: "center",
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
  modalMenuTop: {
    position: "absolute",
    top: spacing.md,
    right: spacing.lg,
    zIndex: 10,
    padding: spacing.sm,
  },
  modalCounter: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
    marginTop: spacing.sm,
  },
  menuBtn: {
    justifyContent: "center",
  },
  mediaContainer: {
    flex: 1,
  },
  fullMedia: {
    flex: 1,
    width: "100%",
  },
  modalActions: {
    flexDirection: "row",
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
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
  settingsOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  settingsSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.xl,
  },
  settingsHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  settingsTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  settingsText: {
    color: colors.text,
    fontSize: fonts.small,
    flex: 1,
  },
  // Title above a subtitle (inside a flex: 1 column, so no flex here)
  settingsRowTitle: {
    color: colors.text,
    fontSize: fonts.small,
  },
  logoutRow: { marginTop: spacing.lg },
  settingsSub: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginTop: 2,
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
});
