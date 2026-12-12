import { useEffect, useState, useCallback } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";
import { colors, type } from "../../components/theme";
import { defineStrings } from "../../lib/i18n";
import { incomingSparks, markSparksSeen, seenSparkIds } from "../../lib/sparks";
import NewSparksPopup from "../../components/NewSparksPopup";
import AddEmailSheet from "../../components/AddEmailSheet";
import { shouldAskEmail } from "../../lib/email";
import { useMembership } from "../../lib/membership";

const t = defineStrings({
  en: {
    feed: "Feed",
    map: "Map",
    sparks: "Sparks",
    profile: "Profile",
  },
  es: {
    feed: "Feed",
    map: "Mapa",
    sparks: "Sparks",
    profile: "Perfil",
  },
  de: {
    feed: "Feed",
    map: "Karte",
    sparks: "Sparks",
    profile: "Profil",
  },
  fr: {
    feed: "Fil",
    map: "Carte",
    sparks: "Sparks",
    profile: "Profil",
  },
  it: {
    feed: "Feed",
    map: "Mappa",
    sparks: "Spark",
    profile: "Profilo",
  },
  pt: {
    feed: "Feed",
    map: "Mapa",
    sparks: "Sparks",
    profile: "Perfil",
  },
});

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const member = useMembership();
  const [userId, setUserId] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [sparkCount, setSparkCount] = useState(0);
  const [newSparks, setNewSparks] = useState(0);
  const onSparksTab = pathname === "/sparks";
  const [askEmail, setAskEmail] = useState(false);
  useEffect(() => {
    if (!member.loaded || member.needsPaywall || member.needsQuestions) return;
    let alive = true;
    const k = setTimeout(() => shouldAskEmail().then((y) => alive && y && setAskEmail(true)), 6000);
    return () => {
      alive = false;
      clearTimeout(k);
    };
  }, [member.loaded, member.needsPaywall, member.needsQuestions]);

  // Pending sparks drive the tab badge; ones the user hasn't been told about
  // yet show the small pop-up (once each), unless they're already on the tab.
  const checkSparks = useCallback(async (silent: boolean) => {
    const pending = await incomingSparks();
    setSparkCount(pending.length);
    if (silent) return;
    const seen = await seenSparkIds();
    const fresh = pending.filter((s) => !seen.has(s.spark_id));
    if (!fresh.length) return;
    markSparksSeen(fresh.map((s) => s.spark_id));
    setNewSparks(fresh.length);
  }, []);


  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setUserId(user.id);
    });
  }, []);

  useEffect(() => {
    if (!userId) return;
    checkSparks(false);

    const channel = supabase
      .channel(`notifications-badge-${Date.now()}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => checkSparks(false)
      )
      .subscribe();

    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") checkSparks(false);
    });

    return () => {
      supabase.removeChannel(channel);
      appStateSub.remove();
    };
  }, [userId, checkSparks]);

  // Badge refresh when leaving the tab (accepted sparks drop off). On the tab
  // itself the list is on screen, so no pop-up.
  useEffect(() => {
    if (!userId) return;
    checkSparks(true);
    if (onSparksTab) setNewSparks(0);
  }, [userId, onSparksTab, checkSparks]);

  return (
    <>
    <Tabs
      screenOptions={{
        headerShown: false,
        // Route B: flat bar along the bottom with a 1 px line and labels
        tabBarShowLabel: true,
        tabBarLabelStyle: { fontFamily: type.sansMedium, fontSize: 11 },
        tabBarStyle: {
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 58 + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
        },
        tabBarItemStyle: {
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textDim,
      }}
    >
      <Tabs.Screen
        name="map"
        options={{
          title: t("map"),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "map" : "map-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          href: member.canParticipate ? undefined : null,
          title: t("feed"),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "image" : "image-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="sparks"
        options={{
          href: member.canParticipate ? undefined : null,
          title: t("sparks"),
          tabBarBadge: sparkCount > 0 ? sparkCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.accent,
            color: colors.background,
            fontSize: 10,
            fontFamily: type.sansSemi,
          },
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "flash" : "flash-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("profile"),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
    <NewSparksPopup
      count={onSparksTab ? 0 : newSparks}
      onSee={() => {
        setNewSparks(0);
        router.navigate("/(tabs)/sparks");
      }}
      onClose={() => setNewSparks(0)}
    />
    <AddEmailSheet visible={askEmail && !newSparks} origin="prompt" onClose={() => setAskEmail(false)} />
    </>
  );
}
