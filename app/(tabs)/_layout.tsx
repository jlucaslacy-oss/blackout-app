import { useEffect, useState, useCallback } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";
import { colors } from "../../components/theme";
import { defineStrings } from "../../lib/i18n";
import { incomingSparks, markSparksSeen, seenSparkIds } from "../../lib/sparks";
import NewSparksPopup from "../../components/NewSparksPopup";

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
});

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const [userId, setUserId] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [sparkCount, setSparkCount] = useState(0);
  const [newSparks, setNewSparks] = useState(0);
  const onSparksTab = pathname === "/sparks";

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
        tabBarShowLabel: false,
        tabBarStyle: {
          position: "absolute",
          bottom: Math.max(insets.bottom, 16) + 8,
          marginHorizontal: 24,
          height: 64,
          borderRadius: 32,
          overflow: "hidden",
          backgroundColor: "transparent",
          borderTopWidth: 0,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: "rgba(255,255,255,0.15)",
          elevation: 0,
        },
        tabBarItemStyle: {
          paddingTop: 10,
        },
        tabBarBackground: () => (
          <BlurView
            tint="dark"
            intensity={60}
            style={StyleSheet.absoluteFill}
          >
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: "rgba(15,15,15,0.55)" },
              ]}
            />
          </BlurView>
        ),
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textDim,
      }}
    >
      <Tabs.Screen
        name="feed"
        options={{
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
        name="sparks"
        options={{
          title: t("sparks"),
          tabBarBadge: sparkCount > 0 ? sparkCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.accent,
            color: colors.background,
            fontSize: 10,
            fontWeight: "700",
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
    </>
  );
}
