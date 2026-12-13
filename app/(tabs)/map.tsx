import { logFunnel } from "../../lib/funnel";
import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
  AppState,
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { Marker, Callout, Region } from "react-native-maps";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect, useLocalSearchParams } from "expo-router";
import { supabase } from "../../lib/supabase";
import { NearbyPeda } from "../../lib/types";
import { parsePoint, distanceKm } from "../../lib/geo";
import HeatBadge from "../../components/HeatBadge";
import ClusterPin from "../../components/ClusterPin";
import { clusterPins, samePlace, type MapCluster } from "../../lib/mapClusters";
import { OFFICIAL_ACCOUNT_ID, formatStart, isUpcoming } from "../../lib/eventTime";
import WorldList from "../../components/WorldList";
import { takePendingEvent } from "../../lib/shareEvent";
import TimeLeft from "../../components/TimeLeft";
import Button from "../../components/Button";
import { colors, spacing, fonts, radii, type } from "../../components/theme";
import { defineStrings, formatDistance, DEFAULT_COORDS, lang, locale } from "../../lib/i18n";
import { announceParty } from "../../lib/partyAlerts";
import { saveMyLocation } from "../../lib/location";
import { usePlus } from "../../lib/plus";
import MapPrompt from "../../components/MapPrompt";
import {
  canShowMapPrompt,
  dismissMapPrompt,
  markMapPromptShown,
  isWelcomePending,
  markWelcomeGuideSeen,
  shouldShowWelcomeGuide,
} from "../../lib/mapPrompt";
import WelcomeGuide from "../../components/WelcomeGuide";
import MemberBanner from "../../components/MemberBanner";
import { useMembership } from "../../lib/membership";
import AboutPhotosSheet from "../../components/AboutPhotosSheet";
import { aboutPhotosToAsk, clearAboutPhotosAsk } from "../../lib/profilePhotos";
import SourcePrompt from "../../components/SourcePrompt";
import { markSignupSourceAsked, saveSignupSource, shouldAskSignupSource } from "../../lib/signupSource";
import { askForReviewSoon } from "../../lib/review";
import { memberCount, memberCounts as memberCounts_ } from "../../lib/shareCard";

// "Near you" = every event within the metro area (plus your own events).
// Posting and sparking still need you within 5 km of the event (lib/here.ts).
const NEAR_RADIUS_KM = 50;
// The map also shows public events in other cities, so people here can see
// Danzo is used elsewhere and join one if they want (James, Dec 6). The map
// opens on you; those only show when you zoom out.
const MAP_RADIUS_KM = 20040;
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
    membersGoing: (p) => `${p.n} members going`,
    enter: "Open",
    joinParty: "Join",
    afterApproval: "Join after approval",
    emptyTitle: "Nothing near you yet",
    emptySubtitle: "Start something, or see what's happening around the world",
    emptyHereTitle: "Nothing here yet",
    emptyHereSubtitle: "Move the map, or see what's happening around the world",
    emptyCta: "Start an event",
    joinWithCode: "Join with code",
    joinWithCodeDesc: "Ask whoever's hosting the private event for the invite code",
    codePlaceholder: "CODE",
    near: "Near you",
    world: "Around the world",
    listedBy: "Listed by Danzo · Not the organizer",
    danzoNight: "A Danzo night · Hosted by Danzo",
    starts: "Starts {when}",
    hereN: "{n} events here",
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
    membersGoing: (p) => `${p.n} miembros van`,
    enter: "Entrar",
    joinParty: "Unirme",
    afterApproval: "Únete cuando te aprueben",
    emptyTitle: "Todavía no hay nada cerca",
    emptySubtitle: "Crea algo, o mira qué está pasando en el mundo",
    emptyHereTitle: "Todavía no hay nada aquí",
    emptyHereSubtitle: "Mueve el mapa, o mira qué está pasando en el mundo",
    emptyCta: "Crear un evento",
    joinWithCode: "Únete con código",
    joinWithCodeDesc:
      "Pídele el código de invitación a quien creó el evento privado",
    codePlaceholder: "CÓDIGO",
    near: "Cerca de ti",
    world: "En el mundo",
    listedBy: "Publicado por Danzo · No somos quien lo organiza",
    danzoNight: "Una noche de Danzo · La organiza Danzo",
    starts: "Empieza {when}",
    hereN: "{n} eventos aquí",
    going: "Voy a ir",
  },
  de: {
    oops: "Hoppla",
    joinFailed: "Beitreten hat nicht geklappt. Versuch es noch mal.",
    invalidCode: "Ungültiger Code, oder das Event ist schon vorbei.",
    loadingMap: "Karte wird geladen...",
    locationBanner: "Aktiviere deinen Standort, um zu sehen, was in deiner Nähe los ist",
    openLocationSettings: "Standorteinstellungen öffnen",
    settings: "Einstellungen",
    dismissLocationBanner: "Standorthinweis schließen",
    recenter: "Karte auf deinen Standort zentrieren",
    joinWithCodeA11y: "Einem Event mit Code beitreten",
    createPartyA11y: "Ein Event erstellen",
    closePartyCard: "Eventkarte schließen",
    membersGoing: (p) => `${p.n} ${p.n === 1 ? "Mitglied geht" : "Mitglieder gehen"} hin`,
    enter: "Öffnen",
    joinParty: "Beitreten",
    afterApproval: "Beitreten nach Freigabe",
    emptyTitle: "Noch nichts in deiner Nähe",
    emptySubtitle: "Starte etwas, oder schau, was auf der Welt los ist",
    emptyHereTitle: "Hier ist noch nichts",
    emptyHereSubtitle: "Verschieb die Karte, oder schau, was auf der Welt los ist",
    emptyCta: "Event starten",
    joinWithCode: "Mit Code beitreten",
    joinWithCodeDesc: "Frag die Person, die das private Event veranstaltet, nach dem Einladungscode",
    codePlaceholder: "CODE",
    near: "In deiner Nähe",
    world: "Auf der ganzen Welt",
    listedBy: "Eingetragen von Danzo · Nicht der Veranstalter",
    danzoNight: "Ein Danzo-Abend · Veranstaltet von Danzo",
    starts: "Beginn: {when}",
    hereN: "{n} Events hier",
    going: "Ich gehe hin",
  },
  fr: {
    oops: "Oups",
    joinFailed: "Impossible de te faire entrer. Réessaie.",
    invalidCode: "Code invalide, ou l'événement est déjà terminé.",
    loadingMap: "Chargement de la carte...",
    locationBanner: "Active ta localisation pour voir ce qui se passe près de toi",
    openLocationSettings: "Ouvrir les réglages de localisation",
    settings: "Réglages",
    dismissLocationBanner: "Fermer l'avis de localisation",
    recenter: "Centrer la carte sur ta position",
    joinWithCodeA11y: "Rejoindre un événement avec un code",
    createPartyA11y: "Créer un événement",
    closePartyCard: "Fermer la fiche de l'événement",
    membersGoing: (p) => `${p.n} ${p.n === 1 ? "membre y va" : "membres y vont"}`,
    enter: "Ouvrir",
    joinParty: "Rejoindre",
    afterApproval: "Rejoindre après validation",
    emptyTitle: "Rien près de toi pour l'instant",
    emptySubtitle: "Lance quelque chose, ou vois ce qui se passe dans le monde",
    emptyHereTitle: "Rien ici pour l'instant",
    emptyHereSubtitle: "Déplace la carte, ou vois ce qui se passe dans le monde",
    emptyCta: "Créer un événement",
    joinWithCode: "Rejoindre avec un code",
    joinWithCodeDesc: "Demande le code d'invitation à la personne qui organise l'événement privé",
    codePlaceholder: "CODE",
    near: "Près de toi",
    world: "Dans le monde",
    listedBy: "Ajouté par Danzo · Pas l'organisateur",
    danzoNight: "Une soirée Danzo · Organisée par Danzo",
    starts: "Début : {when}",
    hereN: "{n} événements ici",
    going: "J'y vais",
  },
  it: {
    oops: "Ops",
    joinFailed: "Non siamo riusciti a farti entrare. Riprova.",
    invalidCode: "Codice non valido, o l'evento è già finito.",
    loadingMap: "Caricamento della mappa...",
    locationBanner: "Attiva la posizione per vedere cosa succede vicino a te",
    openLocationSettings: "Apri impostazioni di posizione",
    settings: "Impostazioni",
    dismissLocationBanner: "Chiudi avviso sulla posizione",
    recenter: "Centra la mappa sulla tua posizione",
    joinWithCodeA11y: "Unisciti a un evento con un codice",
    createPartyA11y: "Crea un evento",
    closePartyCard: "Chiudi scheda evento",
    membersGoing: (p) => `${p.n} ${p.n === 1 ? "membro ci va" : "membri ci vanno"}`,
    enter: "Apri",
    joinParty: "Unisciti",
    afterApproval: "Unisciti dopo l'approvazione",
    emptyTitle: "Ancora niente vicino a te",
    emptySubtitle: "Inizia qualcosa, o guarda cosa succede nel mondo",
    emptyHereTitle: "Ancora niente qui",
    emptyHereSubtitle: "Sposta la mappa, o guarda cosa succede nel mondo",
    emptyCta: "Crea un evento",
    joinWithCode: "Entra con un codice",
    joinWithCodeDesc: "Chiedi il codice d'invito a chi organizza l'evento privato",
    codePlaceholder: "CODICE",
    near: "Vicino a te",
    world: "Nel mondo",
    listedBy: "Inserito da Danzo · Non è l'organizzatore",
    danzoNight: "Una serata Danzo · Organizzata da Danzo",
    starts: "Inizio: {when}",
    hereN: "{n} eventi qui",
    going: "Ci vado",
  },
  pt: {
    oops: "Ups",
    joinFailed: "Não conseguimos pôr-te no evento. Tenta de novo.",
    invalidCode: "Código inválido, ou o evento já terminou.",
    loadingMap: "A carregar o mapa...",
    locationBanner: "Ativa a localização para veres o que se passa perto de ti",
    openLocationSettings: "Abrir definições de localização",
    settings: "Definições",
    dismissLocationBanner: "Fechar aviso de localização",
    recenter: "Centrar o mapa na tua localização",
    joinWithCodeA11y: "Entrar num evento com código",
    createPartyA11y: "Criar um evento",
    closePartyCard: "Fechar cartão do evento",
    membersGoing: (p) => `${p.n} ${p.n === 1 ? "membro vai" : "membros vão"}`,
    enter: "Abrir",
    joinParty: "Entrar",
    afterApproval: "Entra após aprovação",
    emptyTitle: "Ainda não há nada perto de ti",
    emptySubtitle: "Começa algo, ou vê o que se passa no mundo",
    emptyHereTitle: "Ainda não há nada aqui",
    emptyHereSubtitle: "Move o mapa, ou vê o que se passa no mundo",
    emptyCta: "Criar um evento",
    joinWithCode: "Entrar com código",
    joinWithCodeDesc: "Pede o código de convite a quem organiza o evento privado",
    codePlaceholder: "CÓDIGO",
    near: "Perto de ti",
    world: "No mundo",
    listedBy: "Publicado pelo Danzo · Não é o organizador",
    danzoNight: "Uma noite Danzo · Organizada pelo Danzo",
    starts: "Começa: {when}",
    hereN: "{n} eventos aqui",
    going: "Vou",
  },
});


// "9 PM" on the marker for events that haven't started
function shortStart(p: NearbyPeda) {
  if (!isUpcoming(p.starts_at)) return null;
  const d = new Date(p.starts_at);
  const loc = locale;
  const time = d.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }).replace(":00", "");
  // Another day: say which one, or it reads as tonight
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(loc, { weekday: "short" })} ${time}`;
}

// A pin with its own drawing. On Android the map turns it into a picture, and
// with tracksViewChanges on (the default) it redraws every pin on every frame:
// on cheap phones the whole app lags and the blue "you are here" dot blinks
// (James, Dec 7, on the BLU). Redraw only for a moment when the pin changes.
function PinMarker({ redrawKey, children, ...props }: React.ComponentProps<typeof Marker> & { redrawKey: string }) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const k = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(k);
  }, [redrawKey]);
  return (
    <Marker {...props} tracksViewChanges={tracks}>
      {children}
    </Marker>
  );
}

// Space reserved above the safe-area bottom inset for the tab bar.
const TAB_BAR_ALLOWANCE = 72;

export default function MapScreen() {
  const router = useRouter();
  const { welcome, askReview } = useLocalSearchParams<{ welcome?: string; askReview?: string }>();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  // What the map is showing and how big it is: pins that would touch become one
  const [region, setRegion] = useState<Region | null>(null);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  // Events at the same spot: tapping their group pin lists them
  const [placeGroup, setPlaceGroup] = useState<NearbyPeda[] | null>(null);
  const hasLoadedOnce = useRef(false);
  const [pedas, setPedas] = useState<NearbyPeda[]>([]);
  // Paying members per event, only events with 5+ (event_member_counts)
  const [memberCounts, setMemberCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!pedas.length) return;
    let cancelled = false;
    memberCounts_(pedas.map((p) => p.id)).then((m) => {
      if (!cancelled) setMemberCounts(m);
    });
    return () => {
      cancelled = true;
    };
  }, [pedas]);
  // Events hosted by Danzo itself (pedas.danzo_night); nearby_pedas doesn't return the flag
  const [danzoNights, setDanzoNights] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!pedas.length) return;
    let cancelled = false;
    supabase
      .from("pedas")
      .select("id")
      .eq("danzo_night", true)
      .in("id", pedas.map((p) => p.id).slice(0, 200))
      .then(({ data }) => {
        if (!cancelled && data) setDanzoNights(new Set(data.map((r: { id: string }) => r.id)));
      });
    return () => {
      cancelled = true;
    };
  }, [pedas]);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeda, setSelectedPeda] = useState<NearbyPeda | null>(null);
  // Real count on the card: paying members only, shown from 5 up
  const [members, setMembers] = useState<{ id: string; n: number | null } | null>(null);
  useEffect(() => {
    if (!selectedPeda) return;
    let cancelled = false;
    memberCount(selectedPeda.id).then((n) => {
      if (!cancelled) setMembers({ id: selectedPeda.id, n });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedPeda?.id]);
  const [joining, setJoining] = useState(false);
  const [codeModalVisible, setCodeModalVisible] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [joiningByCode, setJoiningByCode] = useState(false);
  const [myPedaIds, setMyPedaIds] = useState<Set<string>>(new Set());
  const [locationDenied, setLocationDenied] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mode, setMode] = useState<"near" | "world">("near");
  const { info: plus } = usePlus();
  const member = useMembership();
  // Set to the user's id while they qualify for the "create an event" card
  const [promptUserId, setPromptUserId] = useState<string | null>(null);
  // Set to the new user's id while "How did you find Danzo?" is open
  const [sourceUserId, setSourceUserId] = useState<string | null>(null);
  // Set to the new user's id while "How Danzo works" is open
  const [welcomeGuideUserId, setWelcomeGuideUserId] = useState<string | null>(null);
  // How many "about you" photos to ask for, once they've joined an event
  const [aboutSlots, setAboutSlots] = useState(0);

  // Ask for location once per app session; after that only check it. On
  // Android every request opens the system permission screen for an instant,
  // even when location is already allowed, and coming back from it counts as
  // "app active" (listener below) -> loadMap -> request again: an endless loop
  // that froze the app and made the blue dot blink (James, Dec 7, on the BLU)
  const askedLocation = useRef(false);
  async function locationStatus() {
    const now = await Location.getForegroundPermissionsAsync();
    if (now.status === "granted" || askedLocation.current || !now.canAskAgain) return now.status;
    askedLocation.current = true;
    return (await Location.requestForegroundPermissionsAsync()).status;
  }

  async function getUserLocation() {
    const status = await locationStatus();
    if (status !== "granted") {
      setLocationDenied(true);
      setUserLocation(DEFAULT_COORDS);
      return DEFAULT_COORDS;
    }
    setLocationDenied(false);
    try {
      // A slow GPS (indoors) can't keep the map on its loader
      const loc = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("slow_gps")), 8000)),
      ]);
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
        radius_km: MAP_RADIUS_KM,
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
    // The 30 s refresh usually brings the same events: don't redraw the map for nothing
    setPedas((prev) => (JSON.stringify(prev) === JSON.stringify(all) ? prev : all));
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
      logFunnel("map_view");
      // Back from Settings (location just allowed) or from the background
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active") loadMap();
      });
      return () => sub.remove();
    }, [])
  );

  // A shared event opened from its page (blackout://e?id=...): open it as soon
  // as the map is on screen, so someone who just signed up lands on it (1.0.33)
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(async () => {
        const p = await takePendingEvent();
        if (p) router.push(`/peda/${p.id}?src=share${p.fresh ? "&n=1" : ""}`);
      }, 400);
      return () => clearTimeout(timer);
    }, [router])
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
    else if (askReview === "1") askForReviewSoon("onboarding");
  }

  useEffect(() => {
    if (loading || !member.loaded || !member.canParticipate) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const id = session?.user?.id;
        if (!id || !active) return;
        if (welcome !== "1" && !(await isWelcomePending(id))) return;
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
  }, [welcome, askReview, loading, member.loaded, member.canParticipate]);

  const showPrompt =
    member.canParticipate &&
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
    if (joining) return;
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
      logFunnel("event_join_error", peda.id, error.code || "fail");
      Alert.alert(t("oops"), t("joinFailed"));
      return;
    }
    logFunnel("event_join", peda.id, "map");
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

  // Same object between renders: on Android a new initialRegion on every render
  // reaches the native map, which settles again and reports the region again:
  // an endless loop that froze the app and made the blue dot blink (Dec 7, BLU)
  const initialRegion: Region = useMemo(
    () => ({
      latitude: userLocation?.latitude ?? DEFAULT_COORDS.latitude,
      longitude: userLocation?.longitude ?? DEFAULT_COORDS.longitude,
      latitudeDelta: 0.04,
      longitudeDelta: 0.04,
    }),
    [userLocation?.latitude, userLocation?.longitude]
  );
  // Only a real move or zoom changes the grouping
  const onRegionDone = useCallback((r: Region) => {
    setRegion((prev) =>
      prev &&
      Math.abs(prev.latitude - r.latitude) < 1e-6 &&
      Math.abs(prev.longitude - r.longitude) < 1e-6 &&
      Math.abs(prev.latitudeDelta - r.latitudeDelta) < 1e-7 &&
      Math.abs(prev.longitudeDelta - r.longitudeDelta) < 1e-7
        ? prev
        : r
    );
  }, []);

  // What the empty message says, from what's on screen: null = there are
  // events in view (no message); "near" = the map is around you and nothing is
  // within range; "here" = you moved the map to an empty place.
  const emptyView = useMemo<"near" | "here" | null>(() => {
    const v = region ?? initialRegion;
    const inView = pedas.some((p) => {
      const dLng = ((((p.lng - v.longitude) % 360) + 540) % 360) - 180;
      return Math.abs(p.lat - v.latitude) <= v.latitudeDelta / 2 && Math.abs(dLng) <= v.longitudeDelta / 2;
    });
    if (inView) return null;
    const me = userLocation ?? DEFAULT_COORDS;
    const awayKm = distanceKm(me.latitude, me.longitude, v.latitude, v.longitude);
    if (awayKm <= NEAR_RADIUS_KM) {
      return pedas.some((p) => p.distance_km <= NEAR_RADIUS_KM) ? null : "near";
    }
    return "here";
  }, [pedas, region, initialRegion, userLocation?.latitude, userLocation?.longitude]);

  // Most important first: that pin stays on top of its group
  const clusters = useMemo(() => {
    const rank = (p: NearbyPeda) =>
      (danzoNights.has(p.id) ? 1e6 : 0) + (myPedaIds.has(p.id) ? 1e4 : 0) +
      (isUpcoming(p.starts_at) ? 0 : 1e3) + (memberCounts[p.id] ?? 0);
    const sorted = [...pedas].sort((a, b) => rank(b) - rank(a));
    return clusterPins(sorted, region ?? initialRegion, mapSize);
  }, [pedas, region, mapSize, danzoNights, myPedaIds, memberCounts, initialRegion.latitude, initialRegion.longitude]);

  const badgeProps = (peda: NearbyPeda) => ({
    attendeeCount: memberCounts[peda.id] ?? 0,
    kind: peda.kind,
    emoji: peda.emoji,
    startsLabel: shortStart(peda),
    danzoNight: danzoNights.has(peda.id),
  });

  // Group pin: zoom in until its events come apart; same venue: list them
  function openCluster(c: MapCluster<NearbyPeda>) {
    setSelectedPeda(null);
    if (samePlace(c.items)) {
      setPlaceGroup(c.items);
      return;
    }
    mapRef.current?.fitToCoordinates(
      c.items.map((p) => ({ latitude: p.lat, longitude: p.lng })),
      { edgePadding: { top: 180, right: 90, bottom: 260, left: 90 }, animated: true }
    );
  }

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
        onRegionChangeComplete={onRegionDone}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setMapSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
        }}
        onPress={(e) => {
          if (e.nativeEvent.action !== "marker-press") setPlaceGroup(null);
        }}
        showsUserLocation
        showsMyLocationButton={false}
        userInterfaceStyle="dark"
      >
        {clusters.map((c) =>
          c.items.length === 1 ? (
            <PinMarker
              key={c.key}
              redrawKey={JSON.stringify(badgeProps(c.items[0]))}
              coordinate={{ latitude: c.lat, longitude: c.lng }}
              onPress={() => {
                setPlaceGroup(null);
                setSelectedPeda(c.items[0]);
              }}
            >
              <HeatBadge {...badgeProps(c.items[0])} />
            </PinMarker>
          ) : (
            <PinMarker
              key={`group:${c.key}:${c.items.length}`}
              redrawKey={String(c.items.length)}
              coordinate={{ latitude: c.lat, longitude: c.lng }}
              onPress={() => openCluster(c)}
              zIndex={10}
            >
              <ClusterPin n={c.items.length} />
            </PinMarker>
          )
        )}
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
      {member.canParticipate && (
      <TouchableOpacity
        style={[styles.codeBtn, { top: insets.top + spacing.md }]}
        accessibilityLabel={t("joinWithCodeA11y")}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        onPress={() => setCodeModalVisible(true)}
      >
        <Ionicons name="ticket-outline" size={22} color={colors.text} />
      </TouchableOpacity>
      )}

      {/* Create peda FAB (the prompt card has its own create button) */}
      {!showPrompt && member.canParticipate && (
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

      {placeGroup && !selectedPeda && (
        <View style={[styles.pedaCard, { bottom: insets.bottom + TAB_BAR_ALLOWANCE }]}>
          <TouchableOpacity
            style={styles.pedaCardClose}
            onPress={() => setPlaceGroup(null)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel={t("closePartyCard")}
          >
            <Ionicons name="close" size={20} color={colors.textMuted} />
          </TouchableOpacity>
          <Text style={styles.pedaName}>{t("hereN", { n: placeGroup.length })}</Text>
          {placeGroup.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={styles.placeRow}
              onPress={() => {
                setPlaceGroup(null);
                setSelectedPeda(p);
              }}
              accessibilityRole="button"
            >
              <HeatBadge {...badgeProps(p)} />
              <Text style={styles.placeName} numberOfLines={1}>{p.name}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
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
          {danzoNights.has(selectedPeda.id) ? (
            <Text style={styles.listedBy}>{t("danzoNight")}</Text>
          ) : selectedPeda.created_by === OFFICIAL_ACCOUNT_ID ? (
            <Text style={styles.listedBy}>{t("listedBy")}</Text>
          ) : null}
          <View style={styles.pedaInfo}>
            {members?.id === selectedPeda.id && members.n != null && (
              <View style={styles.pedaInfoRow}>
                <Ionicons name="people" size={16} color={colors.textSecondary} />
                <Text style={styles.pedaInfoText}>{t("membersGoing", { n: members.n })}</Text>
              </View>
            )}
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
              : !member.canParticipate ? t("afterApproval")
              : isUpcoming(selectedPeda.starts_at) ? t("going")
              : t("joinParty")
            }
            disabled={!member.canParticipate && !myPedaIds.has(selectedPeda.id)}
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

      {!selectedPeda && <MemberBanner bottom={insets.bottom + TAB_BAR_ALLOWANCE} />}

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
          allowCode={!member.gateEnabled}
          onAnswer={(source) => saveSignupSource(sourceUserId, source)}
          onDone={() => {
            markSignupSourceAsked(sourceUserId);
            setSourceUserId(null);
            // Apple's rating sheet waits until this question is closed
            if (askReview === "1") askForReviewSoon("onboarding");
          }}
        />
      )}

      {/* Only when the part of the map on screen has no events: "nothing near
          you" while the map is around you, "nothing here" once you move it
          somewhere else. Pins on screen = no message (James Dec 13). */}
      {mode === "near" && !selectedPeda && !loading && emptyView !== null && (
        <View style={styles.emptyOverlay} pointerEvents="box-none">
          <Text style={styles.emptyText}>{t(emptyView === "near" ? "emptyTitle" : "emptyHereTitle")}</Text>
          <Text style={styles.emptySubtext}>{t(emptyView === "near" ? "emptySubtitle" : "emptyHereSubtitle")}</Text>
          {emptyView === "near" && (
            <Button
              title={t("emptyCta")}
              onPress={() => router.push("/create-peda")}
              style={styles.emptyBtn}
            />
          )}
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
    backgroundColor: colors.background,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.xs,
    height: 44,
    alignItems: "center",
  },
  // Route B: two words, the active one underlined (no pill)
  modeBtn: { height: 42, paddingHorizontal: 10, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: "transparent" },
  modeBtnOn: { borderBottomColor: colors.text },
  modeText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
  modeTextOn: { color: colors.text },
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
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    width: 44,
    height: 44,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  codeBtn: {
    position: "absolute",
    right: spacing.lg + 44 + spacing.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    width: 44,
    height: 44,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  fab: {
    position: "absolute",
    right: spacing.xl,
    backgroundColor: colors.accent,
    width: 56,
    height: 56,
    borderRadius: 4,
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
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  placeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  placeName: { flex: 1, color: colors.text, fontSize: fonts.body, fontWeight: "600" },
  pedaCardClose: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    zIndex: 1,
  },
  listedBy: { color: colors.textMuted, fontSize: fonts.caption, marginTop: -spacing.sm, marginBottom: spacing.md },
  pedaName: {
    fontFamily: type.serif,
    fontSize: 26,
    lineHeight: 30,
    color: colors.text,
    marginBottom: spacing.md,
    paddingRight: spacing.xxl,
  },
  pedaInfo: {
    marginBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pedaInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pedaInfoText: {
    color: colors.textSecondary,
    fontFamily: type.sans,
    fontSize: fonts.small,
    flex: 1,
  },
  pedaDistance: {
    color: colors.textMuted,
    fontFamily: type.sansMedium,
    fontSize: fonts.caption,
    marginTop: spacing.sm,
  },
  emptyOverlay: {
    position: "absolute",
    top: "40%",
    left: spacing.xl,
    right: spacing.xl,
    alignItems: "center",
  },
  emptyText: {
    color: colors.text,
    fontSize: 28, fontFamily: type.serif,
    textAlign: "center",
  },
  emptySubtext: {
    color: colors.textSecondary,
    fontSize: fonts.body,
    marginTop: spacing.sm,
    textAlign: "center",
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
    fontSize: 28, fontFamily: type.serif,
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
