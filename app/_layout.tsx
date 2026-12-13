import { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  ActivityIndicator,
  StyleSheet,
  Animated,
} from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Session } from "@supabase/supabase-js";
import * as Notifications from "expo-notifications";
import { type EventSubscription } from "expo-modules-core";
import { supabase } from "../lib/supabase";
import { linkInstall, logFunnel } from "../lib/funnel";
import { useRouter, useSegments } from "expo-router";
import { ProfileProvider, useProfile } from "../lib/ProfileContext";
import { PlusProvider } from "../lib/plus";
import { MembershipProvider, useMembership } from "../lib/membership";
import { registerPushToken } from "../lib/notifications";
import { afterQuestions } from "../lib/setup";
import { initWeekendReminders, setWeekendReminders } from "../lib/weekendReminders";
import { defineStrings } from "../lib/i18n";
import { Alert, Platform, AppState, TouchableOpacity, Linking, AccessibilityInfo } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MapSplash from "../components/MapSplash";
import { Text } from "../components/ui/Text";

const t = defineStrings({
  en: {
    weekendTitle: "Weekend heads-ups?",
    weekendMsg: "Want a reminder Thursday through Saturday when the night's getting started? You can turn it off anytime in Settings.",
    notNow: "Not now",
    yes: "Yes, remind me",
    updateTitle: "Time to update",
    updateMsg: "This version of Danzo is no longer supported. Get the latest one to keep going.",
    updateBtn: "Update Danzo",
  },
  es: {
    weekendTitle: "¿Avisos de fin de semana?",
    weekendMsg: "¿Quieres un recordatorio de jueves a sábado cuando la noche esté empezando? Lo puedes apagar cuando quieras en Configuración.",
    notNow: "Ahora no",
    yes: "Sí, avísame",
    updateTitle: "Hay que actualizar",
    updateMsg: "Esta versión de Danzo ya no es compatible. Descarga la más reciente para seguir.",
    updateBtn: "Actualizar Danzo",
  },
  de: {
    weekendTitle: "Hinweise fürs Wochenende?",
    weekendMsg: "Möchtest du von Donnerstag bis Samstag eine Erinnerung, wenn der Abend losgeht? Du kannst das jederzeit in den Einstellungen ausschalten.",
    notNow: "Nicht jetzt",
    yes: "Ja, erinnere mich",
    updateTitle: "Zeit für ein Update",
    updateMsg: "Diese Version von Danzo wird nicht mehr unterstützt. Hol dir die neueste, um weiterzumachen.",
    updateBtn: "Danzo aktualisieren",
  },
  fr: {
    weekendTitle: "Des alertes le week-end ?",
    weekendMsg: "Tu veux un rappel du jeudi au samedi quand la soirée commence ? Tu peux le désactiver à tout moment dans Réglages.",
    notNow: "Pas maintenant",
    yes: "Oui, préviens-moi",
    updateTitle: "Mise à jour nécessaire",
    updateMsg: "Cette version de Danzo n'est plus prise en charge. Installe la plus récente pour continuer.",
    updateBtn: "Mettre à jour Danzo",
  },
  it: {
    weekendTitle: "Avvisi per il weekend?",
    weekendMsg: "Vuoi un promemoria dal giovedì al sabato quando la serata sta per iniziare? Puoi disattivarlo quando vuoi in Impostazioni.",
    notNow: "Non ora",
    yes: "Sì, avvisami",
    updateTitle: "È ora di aggiornare",
    updateMsg: "Questa versione di Danzo non è più supportata. Scarica la più recente per continuare.",
    updateBtn: "Aggiorna Danzo",
  },
  pt: {
    weekendTitle: "Avisos ao fim de semana?",
    weekendMsg: "Queres um lembrete de quinta a sábado quando a noite estiver a começar? Podes desligar quando quiseres nas Definições.",
    notNow: "Agora não",
    yes: "Sim, avisa-me",
    updateTitle: "É hora de atualizar",
    updateMsg: "Esta versão do Danzo já não é suportada. Instala a mais recente para continuar.",
    updateBtn: "Atualizar Danzo",
  },
});
import { colors, type } from "../components/theme";
import { goToTab } from "../lib/nav";
import { saveMyLocation } from "../lib/location";
import { registerInstall } from "../lib/installs";
import { startTikTok } from "../modules/tiktok-business";
import { applyPendingCode, linkDevice } from "../lib/referral";
import { logAppOpen } from "../lib/appOpens";
import { needsUpdate, APP_STORE_URL } from "../lib/forceUpdate";
import { Settings } from "react-native-fbsdk-next";
import { useFonts } from "expo-font";

// Returns true once the user is on the screen they belong on, so the splash
// can stay up until then (no flash of the login screen on cold start).
const MEMBER_SCREENS = new Set([
  "camera",
  "create-peda",
  "messages",
  "notifications",
  "follow-requests",
  "user",
  "post",
  "spark",
  "plus",
]);

function useProtectedRoute(session: Session | null): boolean {
  const { profile, loaded } = useProfile();
  const member = useMembership();
  const segments = useSegments() as string[];
  const router = useRouter();

  const inAuthGroup = segments[0] === "(auth)";
  // Terms and Privacy must be readable from the login screen (App Store 1.2)
  // "r" is the invite link (blackout://r?c=CODE): it keeps the code and moves on.
  // "e" is a shared event (blackout://e?id=...): it keeps the event and moves on.
  const inPublicPage = segments[0] === "terms" || segments[0] === "privacy" || segments[0] === "r" || segments[0] === "e";
  const inOnboarding = segments[0] === "onboarding";
  const atRoot = segments.length === 0 || segments[0] === "index";
  const needsOnboarding = loaded && (!profile || !profile.onboarding_completed);
  const inApply = segments[0] === "apply";
  const inAccount = segments[0] === "account";
  const inQuestions = segments[0] === "questions";
  // The paywall can open Invite (get in by inviting someone, 1.0.19)
  const inJoin = segments[0] === "join" || segments[0] === "week" || segments[0] === "ready" || segments[0] === "invite";
  // Danzo+ for everyone: questions first, then the paywall, then the app.
  // Account (delete / log out), Terms and Privacy always stay reachable.
  const inAlwaysOpen = inPublicPage || inAccount;
  // Screens for approved members only (the server enforces this too)
  const membersOnly =
    MEMBER_SCREENS.has(segments[0]) ||
    (segments[0] === "(tabs)" && (segments[1] === "feed" || segments[1] === "sparks"));
  const mustApply = member.loaded && member.needsApplication;
  const applyDone = member.canParticipate || (member.status === "pending" && member.hasApplication);

  useEffect(() => {
    if (!session) {
      if (!inAuthGroup && !inPublicPage) router.replace("/(auth)/login");
      return;
    }
    if (!loaded) return;
    if (needsOnboarding) {
      if (!inOnboarding) router.replace("/onboarding");
      return;
    }
    if (!member.loaded) return;
    if (member.needsQuestions) {
      if (!inQuestions && !inAlwaysOpen) router.replace("/questions");
    } else if (member.needsPaywall) {
      // Right after the questions: the result first, then the paywall (sending
      // them to /join here is why nobody saw /week in 1.0.19)
      if (!inJoin && !inAlwaysOpen) router.replace(inQuestions ? afterQuestions() : "/join");
    } else if (mustApply) {
      if (!inApply && !inPublicPage && !inAccount) router.replace("/apply");
    } else if (inAuthGroup || atRoot) {
      router.replace("/(tabs)/map");
    } else if (inApply && applyDone) {
      router.replace("/(tabs)/map");
    } else if (!member.canParticipate && membersOnly) {
      router.replace("/(tabs)/map");
    }
  }, [
    session,
    loaded,
    needsOnboarding,
    inAuthGroup,
    inPublicPage,
    inOnboarding,
    atRoot,
    member.loaded,
    member.canParticipate,
    member.needsQuestions,
    member.needsPaywall,
    inQuestions,
    inJoin,
    inAlwaysOpen,
    mustApply,
    applyDone,
    inApply,
    inAccount,
    membersOnly,
  ]);

  if (!session) return inAuthGroup || inPublicPage;
  if (!loaded) return false;
  if (needsOnboarding) return inOnboarding;
  if (!member.loaded) return false;
  if (member.needsQuestions) return inQuestions || inAlwaysOpen;
  if (member.needsPaywall) return inJoin || inAlwaysOpen;
  if (mustApply) return inApply || inPublicPage || inAccount;
  return !inAuthGroup && !atRoot;
}

function InnerLayout({
  session,
  onReady,
}: {
  session: Session | null;
  onReady: () => void;
}) {
  const ready = useProtectedRoute(session);
  useEffect(() => {
    if (ready) onReady();
  }, [ready, onReady]);

  useEffect(() => {
    registerInstall();
    // TikTok App Events SDK (iPhone): install + launch for TikTok App Promotion
    // campaigns. No tracking prompt; it does nothing until the IDs exist.
    startTikTok();
    // Meta SDK runs without the tracking prompt: tell it explicitly that
    // tracking is off, so it only sends aggregated (AEM/SKAdNetwork) data.
    if (Platform.OS === "ios") {
      try {
        Settings.setAdvertiserTrackingEnabled(false).catch(() => {});
      } catch {}
    }
  }, []);

  // Referrals (1.0.19): remember this phone for the account, and send a code
  // that came in through an invite link before the account existed.
  useEffect(() => {
    if (!session?.user?.id) return;
    linkDevice().then(() => applyPendingCode());
    linkInstall();
    // Retry when coming back to the app (no network the first time)
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") applyPendingCode().catch(() => {});
    });
    return () => sub.remove();
  }, [session?.user?.id]);

  // Ask for notification permission only once onboarding is done (onboarding
  // has its own screen for it). Covers people who tapped "Skip for now".
  const { profile } = useProfile();
  const onboarded = !!profile?.onboarding_completed;
  useEffect(() => {
    if (!session || !onboarded) return;
    // 1.0.29: new people are asked on their own page after the questions
    // (app/ready.tsx), so no cold system prompt here in their first day. Older
    // accounts that never answered (left before that page) are still asked.
    const ageMs = Date.now() - new Date(profile?.created_at ?? 0).getTime();
    registerPushToken({ prompt: ageMs > 24 * 3600 * 1000 });
    let cancelled = false;
    // Weekend reminders only go to people who said yes.
    initWeekendReminders(profile?.created_at).then((result) => {
      if (cancelled || result !== "ask") return;
      // Right after signup the map has its own question: ask on a later open
      const accountAge = Date.now() - new Date(profile?.created_at ?? 0).getTime();
      if (accountAge < 30 * 60 * 1000) return;
      setTimeout(() => {
        if (cancelled) return;
        Alert.alert(t("weekendTitle"), t("weekendMsg"), [
          { text: t("notNow"), style: "cancel", onPress: () => setWeekendReminders(false) },
          { text: t("yes"), onPress: () => setWeekendReminders(true) },
        ]);
      }, 2500);
    });
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, onboarded]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="(tabs)" />
      {/* A card, not a modal: profiles are pushed from here, and iOS can't
          push a regular screen on top of a modal in the same stack. */}
      <Stack.Screen
        name="peda/[id]"
        options={{ presentation: "card" }}
      />
      <Stack.Screen
        name="camera"
        options={{ presentation: "fullScreenModal" }}
      />
      <Stack.Screen
        name="create-peda"
        options={{ presentation: "modal" }}
      />
      <Stack.Screen
        name="user/[id]"
        options={{ presentation: "card" }}
      />
      <Stack.Screen
        name="notifications"
        options={{ presentation: "card" }}
      />
      <Stack.Screen
        name="follow-requests"
        options={{ presentation: "card" }}
      />
      <Stack.Screen
        name="plus"
        options={{ presentation: "modal" }}
      />
      <Stack.Screen
        name="apply"
        options={{ presentation: "card", gestureEnabled: false }}
      />
      <Stack.Screen
        name="questions"
        options={{ presentation: "card", gestureEnabled: false }}
      />
      <Stack.Screen
        name="ready"
        options={{ presentation: "card", gestureEnabled: false }}
      />
      <Stack.Screen
        name="week"
        options={{ presentation: "card", gestureEnabled: false }}
      />
      <Stack.Screen
        name="join"
        options={{ presentation: "card", gestureEnabled: false }}
      />
      <Stack.Screen
        name="invite"
        options={{ presentation: "card" }}
      />
      <Stack.Screen
        name="r"
        options={{ animation: "none" }}
      />
      <Stack.Screen
        name="e"
        options={{ animation: "none" }}
      />
      <Stack.Screen
        name="review"
        options={{ presentation: "card" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  // Route B type. If the fonts fail, text falls back to the system font.
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSerif: require("../assets/fonts/InstrumentSerif_400Regular.ttf"),
    "InstrumentSerif-Italic": require("../assets/fonts/InstrumentSerif_400Regular_Italic.ttf"),
    InstrumentSans: require("../assets/fonts/InstrumentSans_400Regular.ttf"),
    "InstrumentSans-Medium": require("../assets/fonts/InstrumentSans_500Medium.ttf"),
    "InstrumentSans-SemiBold": require("../assets/fonts/InstrumentSans_600SemiBold.ttf"),
  });
  const fontsReady = fontsLoaded || !!fontError;
  const [session, setSession] = useState<Session | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [routeReady, setRouteReady] = useState(false);
  const markRouteReady = useCallback(() => setRouteReady(true), []);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const splashShownAt = useRef(Date.now());
  // The map launch animation: the first time the app opens each day on this
  // phone (James Dec 13; it was first launch only). Later launches that day
  // keep the quick D. null = still checking.
  const [mapSplash, setMapSplash] = useState<boolean | null>(null);
  const [mapSplashDone, setMapSplashDone] = useState(false);
  useEffect(() => {
    const KEY = "splash:map:day";
    const today = new Date().toDateString();
    Promise.all([AsyncStorage.getItem(KEY), AccessibilityInfo.isReduceMotionEnabled().catch(() => false)])
      .then(([seenOn, still]) => {
        const show = seenOn !== today && !still;
        setMapSplash(show);
        if (show) AsyncStorage.setItem(KEY, today).catch(() => {});
      })
      .catch(() => setMapSplash(false));
  }, []);
  const router = useRouter();
  const responseListener = useRef<EventSubscription | null>(null);
  const loggedReminder = useRef<string | null>(null);
  const openedPush = useRef<string | null>(null);
  const pendingPush = useRef<Record<string, any> | null | undefined>(null);
  const routeReadyRef = useRef(false);
  // Blocking "update the app" screen, driven by app_config.ios_min_version.
  // Checked at launch and whenever the app comes back to the foreground.
  const [mustUpdate, setMustUpdate] = useState(false);
  useEffect(() => {
    needsUpdate().then(setMustUpdate);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") needsUpdate().then(setMustUpdate);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setSessionChecked(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Fade the splash once the user is on the right screen (login, onboarding
  // or feed), keeping it up at least ~800ms so it never blinks. The 6s cap
  // keeps a slow/failed profile fetch from leaving the splash up forever.
  useEffect(() => {
    if (!sessionChecked || splashDone) return;
    const fade = () =>
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => setSplashDone(true));
    // The map animation plays to its end (its own last frame is the dark app)
    if (mapSplash === null || (mapSplash && !mapSplashDone)) {
      const cap = setTimeout(fade, Math.max(0, 8000 - (Date.now() - splashShownAt.current)));
      return () => clearTimeout(cap);
    }
    if (routeReady && fontsReady) {
      const elapsed = Date.now() - splashShownAt.current;
      const timer = setTimeout(fade, Math.max(0, 800 - elapsed));
      return () => clearTimeout(timer);
    }
    const cap = setTimeout(fade, Math.max(0, 6000 - (Date.now() - splashShownAt.current)));
    return () => clearTimeout(cap);
  }, [sessionChecked, routeReady, fontsReady, splashDone, mapSplash, mapSplashDone]);

  useEffect(() => {
    if (!session) return;

    registerPushToken({ prompt: false });
    saveMyLocation();

    // Opens from a weekend reminder, split by finished / not finished sign-up
    const logReminder = (response: Notifications.NotificationResponse | null) => {
      if (!response || response.notification.request.content.data?.kind !== "weekend") return;
      const key = `${response.notification.request.identifier}:${response.notification.date}`;
      if (loggedReminder.current === key) return;
      loggedReminder.current = key;
      supabase
        .from("profiles")
        .select("onboarding_completed")
        .eq("id", session.user.id)
        .maybeSingle()
        .then(({ data: p }) => logFunnel("reminder_open", null, p?.onboarding_completed ? "member" : "onboarding"));
    };
    // Tapped with the app closed: the listener below starts too late for that
    // one, so ask for it. Opened once, after the route guard put them in the app.
    const handle = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      logReminder(response);
      const key = `${response.notification.request.identifier}:${response.notification.date}`;
      if (openedPush.current === key) return;
      openedPush.current = key;
      const data = response.notification.request.content.data;
      if (data?.kind !== "weekend") logFunnel("push_open", null, String(data?.campaign ?? data?.screen ?? "none"));
      if (routeReadyRef.current) openPush(data);
      else pendingPush.current = data;
      try {
        Notifications.clearLastNotificationResponse();
      } catch {}
    };
    Notifications.getLastNotificationResponseAsync().then(handle, () => {});
    responseListener.current = Notifications.addNotificationResponseReceivedListener(handle);

    return () => {
      responseListener.current?.remove();
    };
  }, [session]);

  // The guard's own navigation (to the map) goes first
  useEffect(() => {
    routeReadyRef.current = routeReady;
    if (!routeReady || !pendingPush.current) return;
    const data = pendingPush.current;
    pendingPush.current = null;
    const timer = setTimeout(() => openPush(data), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeReady, session?.user?.id]);

  function openPush(data: Record<string, any> | null | undefined) {
    if (data?.screen === "sparks") {
      goToTab(router, "/(tabs)/sparks");
    } else if (data?.screen === "messages") {
      router.push("/messages");
    } else if (data?.screen === "peda" && data.pedaId) {
      router.push(`/peda/${data.pedaId}`);
    } else if (data?.screen === "chat" && data.conversationId) {
      router.push(`/messages/${data.conversationId}`);
    } else if (data?.screen === "follow-requests") {
      router.push("/follow-requests");
    } else if (data?.screen === "user" && data.userId) {
      router.push(`/user/${data.userId}`);
    } else if (data?.screen === "notifications") {
      router.push("/notifications");
    } else if (data?.screen === "review") {
      router.push("/review");
    } else if (data?.screen === "map") {
      goToTab(router, "/(tabs)/map");
    } else if (data?.screen === "feed") {
      goToTab(router, "/(tabs)/feed");
    } else if (data?.screen === "invite") {
      // A referral counted (1.0.19): fresh access, then the dates
      router.push("/invite");
    }
  }

  // Daily app open, at launch and when coming back from the background
  const openUserId = session?.user?.id;
  useEffect(() => {
    if (!openUserId) return;
    logAppOpen(openUserId);
    logFunnel("app_open");
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        logAppOpen(openUserId);
        logFunnel("app_open"); // once every 30 minutes
      }
    });
    return () => sub.remove();
  }, [openUserId]);

  if (mustUpdate) {
    return (
      <View style={splashStyles.container}>
        <StatusBar style="light" />
        <Animated.Image
          source={require("../assets/icon.png")}
          style={splashStyles.updateLogo}
          resizeMode="contain"
        />
        <Text style={splashStyles.updateTitle}>{t("updateTitle")}</Text>
        <Text style={splashStyles.updateMsg}>{t("updateMsg")}</Text>
        <TouchableOpacity
          style={splashStyles.updateBtn}
          onPress={() => Linking.openURL(APP_STORE_URL).catch(() => {})}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={splashStyles.updateBtnText}>{t("updateBtn")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={splashDone ? "light" : "dark"} />
      {/* Until the session is known only the launch D. shows (same one throughout) */}
      {sessionChecked ? (
        <ProfileProvider session={session}>
          <MembershipProvider userId={session?.user?.id ?? null}>
            <PlusProvider userId={session?.user?.id ?? null}>
              <InnerLayout session={session} onReady={markRouteReady} />
            </PlusProvider>
          </MembershipProvider>
        </ProfileProvider>
      ) : null}

      {!splashDone && (
        <Animated.View
          style={[splashStyles.splash, splashStyles.overlay, { opacity: splashOpacity }]}
          pointerEvents="none"
        >
          <MapSplash play={mapSplash === true} onDone={() => setMapSplashDone(true)} />
        </Animated.View>
      )}
    </View>
  );
}

const splashStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  // Same ivory and same 120 pt "D." as the native launch screen
  // (ios/Danzo/SplashScreen.storyboard), so the hand-off is seamless
  splash: {
    flex: 1,
    backgroundColor: "#F1EBDD",
    justifyContent: "center",
    alignItems: "center",
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  logo: {
    width: 120,
    height: 120,
  },
  updateLogo: { width: 88, height: 88, borderRadius: 20, marginBottom: 28 },
  updateTitle: {
    color: colors.text,
    fontSize: 28, fontFamily: type.serif,
    textAlign: "center",
    paddingHorizontal: 32,
  },
  updateMsg: {
    color: colors.textSecondary,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 10,
    paddingHorizontal: 40,
  },
  updateBtn: {
    marginTop: 28,
    backgroundColor: colors.text,
    paddingVertical: 15,
    paddingHorizontal: 36,
    borderRadius: 4,
  },
  updateBtnText: { color: colors.background, fontSize: 17, fontWeight: "800" },
});
