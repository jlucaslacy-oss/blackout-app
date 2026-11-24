import { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { Marker, Callout, Region } from "react-native-maps";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect, useLocalSearchParams } from "expo-router";
import { supabase } from "../../lib/supabase";
import { NearbyPeda } from "../../lib/types";
import { parsePoint, distanceKm } from "../../lib/geo";
import HeatBadge from "../../components/HeatBadge";
import { OFFICIAL_ACCOUNT_ID, formatStart, isUpcoming } from "../../lib/hosts";
import WorldList from "../../components/WorldList";
import TimeLeft from "../../components/TimeLeft";
import Button from "../../components/Button";
import { colors, spacing, fonts, radii } from "../../components/theme";
import { defineStrings, formatDistance, DEFAULT_COORDS } from "../../lib/i18n";
import { announceParty } from "../../lib/partyAlerts";
import { saveMyLocation } from "../../lib/location";
import { usePlus } from "../../lib/plus";
import MapPrompt from "../../components/MapPrompt";
import {
  canShowMapPrompt,
  dismissMapPrompt,
  markMapPromptShown,
  markWelcomeGuideSeen,
  shouldShowWelcomeGuide,
} from "../../lib/mapPrompt";
import WelcomeGuide from "../../components/WelcomeGuide";
import AboutPhotosSheet from "../../components/AboutPhotosSheet";
import { aboutPhotosToAsk, clearAboutPhotosAsk } from "../../lib/profilePhotos";
import SourcePrompt from "../../components/SourcePrompt";
import { markSignupSourceAsked, saveSignupSource, shouldAskSignupSource } from "../../lib/signupSource";
import { askForReviewSoon } from "../../lib/review";

// "Near you" shows every event within the metro area (plus your own events).
// Posting and sparking still need you within 5 km of the event (lib/here.ts).
// Everything farther lives in "Around the world".
const NEAR_RADIUS_KM = 50;
// Right after onboarding the map fits every event this close to the person
const WELCOME_AREA_KM = 25;

const t = defineStrings({
  en: {
    oops: "Oops",
    joinFailed: "Couldn't get you in. Try again.",
    invalidCode: "Invalid code, or the event is already over.",
    loadingMap: "Loading the map...",
    locationBanner: "Turn on location to see what's happening near you",
    openLocationSettings: "Open location settings",
    settings: "Settings",
    dismissLocationBanner: "Dismiss location notice",
    recenter: "Center the map on your location",
    joinWithCodeA11y: "Join an event with a code",
    createPartyA11y: "Create an event",
    closePartyCard: "Close event card",
    attendees: (p) => (p.count === 1 ? "1 person" : `${p.count} people`),
    enter: "Open",
    joinParty: "Join",
    emptyTitle: "Nothing near you yet",
    emptySubtitle: "Start something, or see what's happening around the world",
    emptyCta: "Start an event",
    joinWithCode: "Join with code",
    joinWithCodeDesc: "Ask whoever's hosting the private event for the invite code",
    codePlaceholder: "CODE",
    near: "Near you",
    world: "Around the world",
    hostedBy: "Hosted by {name}",
    listedBy: "Listed by Danzo · Not the organizer",
    starts: "Starts {when}",
    featured: "Featured",
    going: "I'm going",
  },
  es: {
    oops: "Ups",
    joinFailed: "No pudimos unirte al evento. Inténtalo de nuevo.",
    invalidCode: "Código inválido o el evento ya terminó.",
    loadingMap: "Cargando el mapa...",
    locationBanner: "Activa tu ubicación para ver eventos cerca",
    openLocationSettings: "Abrir ajustes de ubicación",
    settings: "Ajustes",
    dismissLocationBanner: "Cerrar aviso de ubicación",
    recenter: "Centrar el mapa en tu ubicación",
    joinWithCodeA11y: "Unirte a un evento con código",
    createPartyA11y: "Crear un evento",
    closePartyCard: "Cerrar tarjeta del evento",
    attendees: (p) =>
      p.count === 1 ? "1 persona" : `${p.count} personas`,
    enter: "Entrar",
    joinParty: "Unirme",
    emptyTitle: "Todavía no hay nada cerca",
    emptySubtitle: "Crea algo, o mira qué está pasando en el mundo",
    emptyCta: "Crear un evento",
    joinWithCode: "Únete con código",
    joinWithCodeDesc:
      "Pídele el código de invitación a quien creó el evento privado",
    codePlaceholder: "CÓDIGO",
    near: "Cerca de ti",
    world: "En el mundo",
    hostedBy: "Organiza {name}",
    listedBy: "Publicado por Danzo · No somos quien lo organiza",
    starts: "Empieza {when}",
    featured: "Destacado",
    going: "Voy a ir",
  },
});

const isFeatured = (p: NearbyPeda) =>
  !!p.featured || (!!p.featured_until && new Date(p.featured_until).getTime() > Date.now());

// "9 PM" on the marker for events that haven't started
function shortStart(p: NearbyPeda) {
  if (!isUpcoming(p.starts_at)) return null;
  return new Date(p.starts_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }).replace(":00", "");
}

// Space reserved above the safe-area bottom inset for the tab bar.
const TAB_BAR_ALLOWANCE = 100;

export default function MapScreen() {
  const router = useRouter();
  const { welcome, askReview } = useLocalSearchParams<{ welcome?: string; askReview?: string }>();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const hasLoadedOnce = useRef(false);
  const [pedas, setPedas] = useState<NearbyPeda[]>([]);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeda, setSelectedPeda] = useState<NearbyPeda | null>(null);
  const [joining, setJoining] = useState(false);
  const [codeModalVisible, setCodeModalVisible] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [joiningByCode, setJoiningByCode] = useState(false);
  const [myPedaIds, setMyPedaIds] = useState<Set<string>>(new Set());
  const [locationDenied, setLocationDenied] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mode, setMode] = useState<"near" | "world">("near");
  const { info: plus } = usePlus();
  // Set to the user's id while they qualify for the "create an event" card
  const [promptUserId, setPromptUserId] = useState<string | null>(null);
  // Set to the new user's id while "How did you find Danzo?" is open
  const [sourceUserId, setSourceUserId] = useState<string | null>(null);
  // Set to the new user's id while "How Danzo works" is open
  const [welcomeGuideUserId, setWelcomeGuideUserId] = useState<string | null>(null);
  // How many "about you" photos to ask for, once they've joined an event
  const [aboutSlots, setAboutSlots] = useState(0);

  async function getUserLocation() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      setLocationDenied(true);
      setUserLocation(DEFAULT_COORDS);
      return DEFAULT_COORDS;
    }
    setLocationDenied(false);
    try {
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      };
      setUserLocation(coords);
      saveMyLocation(coords);
      return coords;
    } catch {
      // GPS unavailable or timed out: fall back to the last known fix, then
      // to the default city, instead of throwing.
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      const coords = last
        ? { latitude: last.coords.latitude, longitude: last.coords.longitude }
        : DEFAULT_COORDS;
      setUserLocation(coords);
      return coords;
    }
  }

  async function fetchPedas(lat: number, lng: number) {
    const [{ data, error }, mine] = await Promise.all([
      supabase.rpc("nearby_pedas", {
        user_lat: lat,
        user_lng: lng,
        radius_km: NEAR_RADIUS_KM,
      }),
      fetchOwnActivePedas(lat, lng),
    ]);
    if (error) {
      console.error("Error fetching pedas:", error);
      if (mine.length) setPedas(mine);
      return mine;
    }
    const nearby = (data as NearbyPeda[]) || [];
    const ids = new Set(nearby.map((p) => p.id));
    const all = [...nearby, ...mine.filter((p) => !ids.has(p.id))];
    setPedas(all);
    return all;
  }

  // Parties you created or joined always show while they're live, even when
  // you're outside the nearby radius (otherwise they look deleted).
  async function fetchOwnActivePedas(lat: number, lng: number): Promise<NearbyPeda[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data: joined } = await supabase
        .from("peda_attendees")
        .select("peda_id")
        .eq("user_id", user.id);
      const joinedIds = (joined ?? []).map((r) => r.peda_id).slice(-150);
      let query = supabase
        .from("pedas")
        .select("*")
        .gt("expires_at", new Date().toISOString());
      query = joinedIds.length
        ? query.or(`created_by.eq.${user.id},id.in.(${joinedIds.join(",")})`)
        : query.eq("created_by", user.id);
      const { data } = await query;
      return (data ?? []).flatMap((p: any) => {
        const pt = parsePoint(p.location);
        if (!pt) return [];
        const { location, ...rest } = p;
        return [{ ...rest, lat: pt.lat, lng: pt.lng, distance_km: distanceKm(lat, lng, pt.lat, pt.lng) } as NearbyPeda];
      });
    } catch {
      return [];
    }
  }

  async function fetchMyPedas() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("peda_attendees")
      .select("peda_id")
      .eq("user_id", user.id);
    if (data) setMyPedaIds(new Set(data.map((r) => r.peda_id)));
  }

  async function loadMap() {
    // Full-screen loader only on the very first load; on subsequent tab
    // focuses refresh silently so the map stays rendered.
    const isFirstLoad = !hasLoadedOnce.current;
    if (isFirstLoad) setLoading(true);
    try {
      const coords = await getUserLocation();
      const [list] = await Promise.all([
        fetchPedas(coords.latitude, coords.longitude),
        fetchMyPedas(),
      ]);
      // The map opens zoomed in on you. If nothing is on screen but there is
      // something within range, zoom out just enough to show the nearest one.
      if (isFirstLoad && list?.length) {
        const inRange = list.filter((p) => p.distance_km <= NEAR_RADIUS_KM);
        const onScreen = inRange.some((p) => p.distance_km <= 2);
        const nearest = [...inRange].sort((a, b) => a.distance_km - b.distance_km)[0];
        const area = welcome === "1" ? inRange.filter((p) => p.distance_km <= WELCOME_AREA_KM) : [];
        if (area.length) {
          setTimeout(() => {
            mapRef.current?.fitToCoordinates(
              [coords, ...area.map((p) => ({ latitude: p.lat, longitude: p.lng }))],
              { edgePadding: { top: 170, right: 70, bottom: 230, left: 70 }, animated: true }
            );
          }, 600);
        } else if (!onScreen && nearest) {
          setTimeout(() => {
            mapRef.current?.fitToCoordinates(
              [coords, { latitude: nearest.lat, longitude: nearest.lng }],
              { edgePadding: { top: 160, right: 80, bottom: 220, left: 80 }, animated: true }
            );
          }, 600);
        }
      }
    } catch (e) {
      console.error("Error loading map:", e);
    } finally {
      // Always leave the loader, even if location or the network failed
      hasLoadedOnce.current = true;
      if (isFirstLoad) setLoading(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      loadMap();
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      if (welcome === "1") return;
      let active = true;
      (async () => {
        const { data: { session } } = await supabase.auth.getSession();
        const id = session?.user?.id;
        if (id && (await canShowMapPrompt(id)) && active) setPromptUserId(id);
      })().catch(() => {});
      return () => {
        active = false;
        setPromptUserId(null);
      };
    }, [welcome])
  );

  // Back on the map after their first event: ask for the "about you" photos
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const timer = setTimeout(async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          const id = session?.user?.id;
          if (!id) return;
          const missing = await aboutPhotosToAsk(id);
          if (active && missing > 0) {
            await clearAboutPhotosAsk(id);
            setAboutSlots(missing);
          }
        } catch {}
      }, 800);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [])
  );

  // After signup, one at a time: how it works, where they found us, then rating
  async function askSignupSource(id: string) {
    if (await shouldAskSignupSource(id)) setSourceUserId(id);
    else if (askReview === "1") askForReviewSoon();
  }

  useEffect(() => {
    if (welcome !== "1" || loading) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const id = session?.user?.id;
        if (!id || !active) return;
        if (await shouldShowWelcomeGuide(id)) {
          if (active) setWelcomeGuideUserId(id);
        } else if (active) {
          await askSignupSource(id);
        }
      } catch {}
    }, 1500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [welcome, askReview, loading]);

  const showPrompt =
    !!promptUserId &&
    aboutSlots === 0 &&
    !loading &&
    mode === "near" &&
    !selectedPeda &&
    pedas.some((p) => p.distance_km <= NEAR_RADIUS_KM);

  useEffect(() => {
    if (showPrompt && promptUserId) markMapPromptShown(promptUserId);
  }, [showPrompt, promptUserId]);

  useEffect(() => {
    if (!userLocation) return;
    const interval = setInterval(() => {
      fetchPedas(userLocation.latitude, userLocation.longitude);
    }, 30_000);
    return () => clearInterval(interval);
  }, [userLocation]);

  async function joinPeda(peda: NearbyPeda) {
    setJoining(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setJoining(false);
      return;
    }
    const { error } = await supabase
      .from("peda_attendees")
      .upsert({ peda_id: peda.id, user_id: user.id });
    setJoining(false);
    if (error) {
      Alert.alert(t("oops"), t("joinFailed"));
      return;
    }
    setSelectedPeda(null);
    announceParty(peda, "joined");
    router.push(`/peda/${peda.id}?joined=1`);
  }

  async function joinByCode() {
    const code = inviteCode.trim().toUpperCase();
    if (!code) return;
    setJoiningByCode(true);
    const { data, error } = await supabase.rpc("join_peda_by_code", { code });
    setJoiningByCode(false);
    if (error || !data) {
      Alert.alert(t("oops"), t("invalidCode"));
      return;
    }
    setCodeModalVisible(false);
    setInviteCode("");
    router.push(`/peda/${data}`);
  }

  const initialRegion: Region = {
    latitude: userLocation?.latitude ?? DEFAULT_COORDS.latitude,
    longitude: userLocation?.longitude ?? DEFAULT_COORDS.longitude,
    latitudeDelta: 0.04,
    longitudeDelta: 0.04,
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>{t("loadingMap")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
        userInterfaceStyle="dark"
      >
        {pedas.map((peda) => (
          <Marker
            key={peda.id}
            coordinate={{ latitude: peda.lat, longitude: peda.lng }}
            onPress={() => setSelectedPeda(peda)}
          >
            <HeatBadge
              attendeeCount={peda.attendee_count}
              kind={peda.kind}
              emoji={peda.emoji}
              featured={isFeatured(peda)}
              startsLabel={shortStart(peda)}
            />
          </Marker>
        ))}
      </MapView>

      {mode === "world" && (
        <WorldList topInset={insets.top + spacing.md + 56} bottomInset={insets.bottom + TAB_BAR_ALLOWANCE} />
      )}

      {/* Near you / Around the world */}
      <View style={[styles.modeSwitch, { top: insets.top + spacing.md }]} accessibilityRole="tablist">
        {(["near", "world"] as const).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.modeBtn, mode === m && styles.modeBtnOn]}
            onPress={() => {
              setMode(m);
              setSelectedPeda(null);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
          >
            <Text style={[styles.modeText, mode === m && styles.modeTextOn]}>{t(m)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Location permission banner */}
      {mode === "near" && locationDenied && !bannerDismissed && (
        <View style={[styles.locationBanner, { top: insets.top + spacing.md + 52 }]}>
          <Ionicons name="location-outline" size={18} color={colors.text} />
          <Text style={styles.locationBannerText}>
            {t("locationBanner")}
          </Text>
          <TouchableOpacity
            onPress={() => Linking.openSettings()}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel={t("openLocationSettings")}
          >
            <Text style={styles.locationBannerAction}>{t("settings")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setBannerDismissed(true)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel={t("dismissLocationBanner")}
          >
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {mode === "near" && (
      <>
      {/* Recenter button */}
      <TouchableOpacity
        style={[styles.recenterBtn, { top: insets.top + spacing.md }]}
        accessibilityLabel={t("recenter")}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        onPress={() => {
          if (userLocation && mapRef.current) {
            mapRef.current.animateToRegion({
              ...userLocation,
              latitudeDelta: 0.04,
              longitudeDelta: 0.04,
            });
          }
        }}
      >
        <Ionicons name="locate" size={22} color={colors.text} />
      </TouchableOpacity>

      {/* Join by code button */}
      <TouchableOpacity
        style={[styles.codeBtn, { top: insets.top + spacing.md }]}
        accessibilityLabel={t("joinWithCodeA11y")}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        onPress={() => setCodeModalVisible(true)}
      >
        <Ionicons name="ticket-outline" size={22} color={colors.text} />
      </TouchableOpacity>

      {/* Create peda FAB (the prompt card has its own create button) */}
      {!showPrompt && (
        <TouchableOpacity
          style={[styles.fab, { bottom: insets.bottom + TAB_BAR_ALLOWANCE }]}
          accessibilityLabel={t("createPartyA11y")}
          onPress={() => router.push("/create-peda")}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={28} color={colors.background} />
        </TouchableOpacity>
      )}

      {/* Selected peda card */}
      </>
      )}

      {selectedPeda && (
        <View style={[styles.pedaCard, { bottom: insets.bottom + TAB_BAR_ALLOWANCE }]}>
          <TouchableOpacity
            style={styles.pedaCardClose}
            onPress={() => setSelectedPeda(null)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel={t("closePartyCard")}
          >
            <Ionicons name="close" size={20} color={colors.textMuted} />
          </TouchableOpacity>

          <Text style={styles.pedaName}>{selectedPeda.name}</Text>
          {selectedPeda.created_by === OFFICIAL_ACCOUNT_ID && (
            <Text style={styles.listedBy}>{t("listedBy")}</Text>
          )}
          {(!!selectedPeda.host_name || isFeatured(selectedPeda)) && (
            <View style={styles.hostRow}>
              {!!selectedPeda.host_name && (
                <>
                  <Ionicons name="checkmark-circle" size={15} color={colors.text} />
                  <Text style={styles.hostText} numberOfLines={1}>
                    {t("hostedBy", { name: selectedPeda.host_name })}
                  </Text>
                </>
              )}
              {isFeatured(selectedPeda) && (
                <View style={styles.featuredTag}>
                  <Ionicons name="star" size={11} color={colors.background} />
                  <Text style={styles.featuredText}>{t("featured")}</Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.pedaInfo}>
            <View style={styles.pedaInfoRow}>
              <Ionicons name="people" size={16} color={colors.textSecondary} />
              <Text style={styles.pedaInfoText}>
                {t("attendees", { count: selectedPeda.attendee_count })}
              </Text>
            </View>
            <View style={styles.pedaInfoRow}>
              <Ionicons name="time" size={16} color={colors.accent} />
              {isUpcoming(selectedPeda.starts_at) ? (
                <Text style={styles.pedaInfoText}>{t("starts", { when: formatStart(selectedPeda.starts_at) })}</Text>
              ) : (
                <TimeLeft expiresAt={selectedPeda.expires_at} />
              )}
            </View>
            {selectedPeda.address && (
              <View style={styles.pedaInfoRow}>
                <Ionicons name="location" size={16} color={colors.textSecondary} />
                <Text style={styles.pedaInfoText} numberOfLines={1}>
                  {selectedPeda.address}
                </Text>
              </View>
            )}
            <Text style={styles.pedaDistance}>
              {formatDistance(selectedPeda.distance_km)}
            </Text>
          </View>

          <Button
            title={
              myPedaIds.has(selectedPeda.id) ? t("enter")
              : isUpcoming(selectedPeda.starts_at) ? t("going")
              : t("joinParty")
            }
            onPress={() => {
              if (myPedaIds.has(selectedPeda.id)) {
                setSelectedPeda(null);
                router.push(`/peda/${selectedPeda.id}`);
              } else {
                joinPeda(selectedPeda);
              }
            }}
            loading={joining}
          />
        </View>
      )}

      {showPrompt && (
        <MapPrompt
          bottom={insets.bottom + TAB_BAR_ALLOWANCE}
          matchHours={plus.active ? 48 : 24}
          onCreate={() => router.push("/create-peda")}
          onClose={() => {
            if (promptUserId) dismissMapPrompt(promptUserId);
            setPromptUserId(null);
          }}
        />
      )}

      {aboutSlots > 0 && !welcomeGuideUserId && !sourceUserId && (
        <AboutPhotosSheet slots={aboutSlots} onDone={() => setAboutSlots(0)} />
      )}

      {!!welcomeGuideUserId && (
        <WelcomeGuide
          matchHours={plus.active ? 48 : 24}
          onDone={() => {
            const id = welcomeGuideUserId;
            markWelcomeGuideSeen(id);
            setWelcomeGuideUserId(null);
            // iOS can't open a sheet while another one is closing
            setTimeout(() => askSignupSource(id).catch(() => {}), 500);
          }}
        />
      )}

      {!!sourceUserId && (
        <SourcePrompt
          onAnswer={(source) => saveSignupSource(sourceUserId, source)}
          onDone={() => {
            markSignupSourceAsked(sourceUserId);
            setSourceUserId(null);
            // Apple's rating sheet waits until this question is closed
            if (askReview === "1") askForReviewSoon();
          }}
        />
      )}

      {/* Your own events far away still sit on the map, but if nothing is
          within range here, say so instead of showing an empty map */}
      {mode === "near" && !selectedPeda && !pedas.some((p) => p.distance_km <= NEAR_RADIUS_KM) && !loading && (
        <View style={styles.emptyOverlay} pointerEvents="box-none">
          <Text style={styles.emptyText}>{t("emptyTitle")}</Text>
          <Text style={styles.emptySubtext}>{t("emptySubtitle")}</Text>
          <Button
            title={t("emptyCta")}
            onPress={() => router.push("/create-peda")}
            style={styles.emptyBtn}
          />
        </View>
      )}

      {/* Invite code modal */}
      <Modal visible={codeModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.codeOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <TouchableOpacity
            style={styles.codeBackdrop}
            activeOpacity={1}
            onPress={() => {
              setCodeModalVisible(false);
              setInviteCode("");
            }}
          />
          <View style={styles.codeSheet}>
            <View style={styles.codeHandle} />
            <Text style={styles.codeTitle}>{t("joinWithCode")}</Text>
            <Text style={styles.codeDesc}>{t("joinWithCodeDesc")}</Text>
            <TextInput
              style={styles.codeInput}
              value={inviteCode}
              onChangeText={(value) => setInviteCode(value.toUpperCase())}
              placeholder={t("codePlaceholder")}
              placeholderTextColor={colors.textDim}
              autoFocus
              returnKeyType="go"
              onSubmitEditing={joinByCode}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              textAlign="center"
            />
            <Button
              title={t("enter")}
              onPress={joinByCode}
              loading={joiningByCode}
              disabled={inviteCode.trim().length < 4}
              style={styles.codeJoinBtn}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.lg,
  },
  loadingText: { color: colors.textSecondary, fontSize: fonts.body },
  modeSwitch: {
    position: "absolute",
    left: spacing.lg,
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 3,
    height: 44,
    alignItems: "center",
  },
  modeBtn: { height: 38, paddingHorizontal: 14, borderRadius: 19, justifyContent: "center" },
  modeBtnOn: { backgroundColor: colors.text },
  modeText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "700" },
  modeTextOn: { color: colors.background },
  locationBanner: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg + 44 + spacing.sm + 44 + spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  locationBannerText: {
    flex: 1,
    color: colors.text,
    fontSize: fonts.caption,
  },
  locationBannerAction: {
    color: colors.accent,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  recenterBtn: {
    position: "absolute",
    right: spacing.lg,
    backgroundColor: colors.surface,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  codeBtn: {
    position: "absolute",
    right: spacing.lg + 44 + spacing.sm,
    backgroundColor: colors.surface,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  fab: {
    position: "absolute",
    right: spacing.xl,
    backgroundColor: colors.accent,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  pedaCard: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.background,
    borderRadius: radii.lg,
    padding: spacing.xl,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  pedaCardClose: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    zIndex: 1,
  },
  hostRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: -spacing.sm, marginBottom: spacing.md },
  hostText: { color: colors.text, fontSize: fonts.small, fontWeight: "600", flexShrink: 1 },
  listedBy: { color: colors.textMuted, fontSize: fonts.caption, marginTop: -spacing.sm, marginBottom: spacing.md },
  featuredTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.text,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.sm,
    marginLeft: spacing.xs,
  },
  featuredText: { color: colors.background, fontSize: 11, fontWeight: "800" },
  pedaName: {
    fontSize: fonts.title,
    fontWeight: "800",
    color: colors.text,
    marginBottom: spacing.md,
  },
  pedaInfo: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  pedaInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  pedaInfoText: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    flex: 1,
  },
  pedaDistance: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: spacing.xs,
  },
  emptyOverlay: {
    position: "absolute",
    top: "40%",
    alignSelf: "center",
    alignItems: "center",
  },
  emptyText: {
    color: colors.text,
    fontSize: fonts.title,
    fontWeight: "700",
  },
  emptySubtext: {
    color: colors.textSecondary,
    fontSize: fonts.body,
    marginTop: spacing.sm,
  },
  emptyBtn: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.xxl,
  },
  codeOverlay: {
    flex: 1,
  },
  codeBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  codeSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.xl,
    paddingBottom: 50,
  },
  codeHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  codeTitle: {
    color: colors.text,
    fontSize: fonts.title,
    fontWeight: "800",
    textAlign: "center",
  },
  codeDesc: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  codeInput: {
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 8,
    padding: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: "center",
  },
  codeJoinBtn: {
    marginTop: spacing.lg,
  },
});
