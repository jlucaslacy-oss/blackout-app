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
import { useRouter, useSegments } from "expo-router";
import { ProfileProvider, useProfile } from "../lib/ProfileContext";
import { PlusProvider } from "../lib/plus";
import { registerPushToken } from "../lib/notifications";
import { initWeekendReminders, setWeekendReminders } from "../lib/weekendReminders";
import { defineStrings } from "../lib/i18n";
import { Alert, Platform, AppState, Text, TouchableOpacity, Linking } from "react-native";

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
});
import { colors } from "../components/theme";
import { goToTab } from "../lib/nav";
import { saveMyLocation } from "../lib/location";
import { registerInstall } from "../lib/installs";
import { logAppOpen } from "../lib/appOpens";
import { needsUpdate, APP_STORE_URL } from "../lib/forceUpdate";
import { Settings } from "react-native-fbsdk-next";

// Returns true once the user is on the screen they belong on, so the splash
// can stay up until then (no flash of the login screen on cold start).
function useProtectedRoute(session: Session | null): boolean {
  const { profile, loaded } = useProfile();
  const segments = useSegments() as string[];
  const router = useRouter();

  const inAuthGroup = segments[0] === "(auth)";
  // Terms and Privacy must be readable from the login screen (App Store 1.2)
  const inPublicPage = segments[0] === "terms" || segments[0] === "privacy";
  const inOnboarding = segments[0] === "onboarding";
  const atRoot = segments.length === 0 || segments[0] === "index";
  const needsOnboarding = loaded && (!profile || !profile.onboarding_completed);

  useEffect(() => {
    if (!session) {
      if (!inAuthGroup && !inPublicPage) router.replace("/(auth)/login");
      return;
    }
    if (!loaded) return;
    if (needsOnboarding) {
      if (!inOnboarding) router.replace("/onboarding");
    } else if (inAuthGroup || atRoot) {
      router.replace("/(tabs)/feed");
    }
  }, [session, loaded, needsOnboarding, inAuthGroup, inPublicPage, inOnboarding, atRoot]);

  if (!session) return inAuthGroup || inPublicPage;
  if (!loaded) return false;
  return needsOnboarding ? inOnboarding : !inAuthGroup && !atRoot;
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
    // Meta SDK runs without the tracking prompt: tell it explicitly that
    // tracking is off, so it only sends aggregated (AEM/SKAdNetwork) data.
    if (Platform.OS === "ios") {
      try {
        Settings.setAdvertiserTrackingEnabled(false).catch(() => {});
      } catch {}
    }
  }, []);

  // Ask for notification permission only once onboarding is done (onboarding
  // has its own screen for it). Covers people who tapped "Skip for now".
  const { profile } = useProfile();
  const onboarded = !!profile?.onboarding_completed;
  useEffect(() => {
    if (!session || !onboarded) return;
    registerPushToken();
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
        name="host"
        options={{ presentation: "card" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [routeReady, setRouteReady] = useState(false);
  const markRouteReady = useCallback(() => setRouteReady(true), []);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const splashShownAt = useRef(Date.now());
  const router = useRouter();
  const responseListener = useRef<EventSubscription | null>(null);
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
    if (routeReady) {
      const elapsed = Date.now() - splashShownAt.current;
      const timer = setTimeout(fade, Math.max(0, 800 - elapsed));
      return () => clearTimeout(timer);
    }
    const cap = setTimeout(fade, Math.max(0, 6000 - (Date.now() - splashShownAt.current)));
    return () => clearTimeout(cap);
  }, [sessionChecked, routeReady, splashDone]);

  useEffect(() => {
    if (!session) return;

    registerPushToken({ prompt: false });
    saveMyLocation();

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data;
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
        } else if (data?.screen === "map") {
          goToTab(router, "/(tabs)/map");
        } else if (data?.screen === "feed") {
          goToTab(router, "/(tabs)/feed");
        }
      });

    return () => {
      responseListener.current?.remove();
    };
  }, [session]);

  // Daily app open, at launch and when coming back from the background
  const openUserId = session?.user?.id;
  useEffect(() => {
    if (!openUserId) return;
    logAppOpen(openUserId);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") logAppOpen(openUserId);
    });
    return () => sub.remove();
  }, [openUserId]);

  if (!sessionChecked) {
    return (
      <View style={splashStyles.container}>
        <StatusBar style="light" />
        <Animated.Image
          source={require("../assets/icon.png")}
          style={[splashStyles.logo, { opacity: splashOpacity }]}
          resizeMode="contain"
        />
      </View>
    );
  }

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
      <StatusBar style="light" />
      <ProfileProvider session={session}>
        <PlusProvider userId={session?.user?.id ?? null}>
          <InnerLayout session={session} onReady={markRouteReady} />
        </PlusProvider>
      </ProfileProvider>

      {!splashDone && (
        <Animated.View
          style={[splashStyles.container, splashStyles.overlay, { opacity: splashOpacity }]}
          pointerEvents="none"
        >
          <Animated.Image
            source={require("../assets/icon.png")}
            style={splashStyles.logo}
            resizeMode="contain"
          />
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
  updateLogo: { width: 88, height: 88, marginBottom: 28 },
  updateTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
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
    borderRadius: 999,
  },
  updateBtnText: { color: colors.background, fontSize: 17, fontWeight: "800" },
});
