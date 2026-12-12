import { useCallback, useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Text } from "./ui/Text";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "../lib/supabase";
import { kindIcon, kindLabel } from "../lib/eventTypes";
import { defineStrings } from "../lib/i18n";
import TimeLeft from "./TimeLeft";
import { colors, spacing, fonts, radii } from "./theme";
import { memberCounts } from "../lib/shareCard";

const t = defineStrings({
  en: {
    members: (p) => `${p.n} members going`,
    photos: (p) => (p.n === 1 ? "1 photo" : `${p.n} photos`),
    emptyTitle: "Nothing live right now",
    emptyText: "When events are happening anywhere in the world, they show up here.",
    watching: "You're watching. Only people who are there can post and spark.",
  },
  es: {
    members: (p) => `${p.n} miembros van`,
    photos: (p) => (p.n === 1 ? "1 foto" : `${p.n} fotos`),
    emptyTitle: "No hay nada en vivo ahorita",
    emptyText: "Cuando haya eventos en cualquier parte del mundo, salen aquí.",
    watching: "Estás viendo. Solo quien está ahí puede subir fotos y mandar sparks.",
  },
  de: {
    members: (p) => (p.n === 1 ? "1 Mitglied geht hin" : `${p.n} Mitglieder gehen hin`),
    photos: (p) => (p.n === 1 ? "1 Foto" : `${p.n} Fotos`),
    emptyTitle: "Gerade läuft nichts live",
    emptyText: "Wenn irgendwo auf der Welt Events laufen, erscheinen sie hier.",
    watching: "Du schaust zu. Nur wer dort ist, kann posten und Sparks schicken.",
  },
  fr: {
    members: (p) => (p.n === 1 ? "1 membre y va" : `${p.n} membres y vont`),
    photos: (p) => (p.n === 1 ? "1 photo" : `${p.n} photos`),
    emptyTitle: "Rien en direct pour l'instant",
    emptyText: "Quand des événements ont lieu n'importe où dans le monde, ils apparaissent ici.",
    watching: "Tu regardes. Seuls ceux qui sont sur place peuvent publier et envoyer des sparks.",
  },
  it: {
    members: (p) => (p.n === 1 ? "1 membro ci va" : `${p.n} membri ci vanno`),
    photos: (p) => (p.n === 1 ? "1 foto" : `${p.n} foto`),
    emptyTitle: "Niente dal vivo in questo momento",
    emptyText: "Quando ci sono eventi in qualsiasi parte del mondo, compaiono qui.",
    watching: "Stai guardando. Solo chi è lì può pubblicare e mandare spark.",
  },
  pt: {
    members: (p) => (p.n === 1 ? "1 membro vai" : `${p.n} membros vão`),
    photos: (p) => (p.n === 1 ? "1 foto" : `${p.n} fotos`),
    emptyTitle: "Nada ao vivo neste momento",
    emptyText: "Quando houver eventos em qualquer parte do mundo, aparecem aqui.",
    watching: "Estás a ver. Só quem está lá pode publicar e mandar sparks.",
  },
});

type WorldEvent = {
  id: string;
  name: string;
  address: string | null;
  expires_at: string;
  attendee_count: number;
  kind: string;
  photo_count: number;
  cover_url: string | null;
};

// "Around the world": the most active live public events anywhere. Tapping one
// opens it; from far away you're a spectator (the 5 km rule on the event screen).
export default function WorldList({ topInset, bottomInset }: { topInset: number; bottomInset: number }) {
  const router = useRouter();
  const [events, setEvents] = useState<WorldEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Same count rule as the map: paying members only, from 5 up
  const [members, setMembers] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("world_pedas", { max_rows: 40 });
    if (!error && Array.isArray(data)) {
      setEvents(data as WorldEvent[]);
      setMembers(await memberCounts((data as WorldEvent[]).map((e) => e.id)));
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoaded(true));
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (!loaded) {
    return (
      <View style={[styles.fill, styles.center]}>
        <ActivityIndicator color={colors.textMuted} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.fill}
      data={events}
      keyExtractor={(e) => e.id}
      contentContainerStyle={{ paddingTop: topInset, paddingBottom: bottomInset, paddingHorizontal: spacing.lg, gap: spacing.md, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      renderItem={({ item }) => (
        <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={() => router.push(`/peda/${item.id}`)}>
          {item.cover_url ? (
            <Image source={{ uri: item.cover_url }} style={styles.cover} contentFit="cover" transition={150} />
          ) : (
            <View style={[styles.cover, styles.coverEmpty]}>
              <Ionicons name={kindIcon(item.kind)} size={28} color={colors.textDim} />
            </View>
          )}
          <View style={styles.kindTag}>
            <Ionicons name={kindIcon(item.kind)} size={13} color={colors.background} />
            <Text style={styles.kindTagText}>{kindLabel(item.kind)}</Text>
          </View>
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            {item.address ? (
              <Text style={styles.address} numberOfLines={1}>
                {item.address}
              </Text>
            ) : null}
            <View style={styles.meta}>
              {members[item.id] != null && (
                <>
                  <Text style={styles.metaText}>{t("members", { n: members[item.id] })}</Text>
                  <Text style={styles.dot}>·</Text>
                </>
              )}
              <Text style={styles.metaText}>{t("photos", { n: item.photo_count })}</Text>
              <Text style={styles.dot}>·</Text>
              <TimeLeft expiresAt={item.expires_at} />
            </View>
          </View>
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        <View style={[styles.center, { flex: 1, paddingHorizontal: spacing.xxl, gap: spacing.sm }]}>
          <Ionicons name="globe-outline" size={44} color={colors.textDim} />
          <Text style={styles.emptyTitle}>{t("emptyTitle")}</Text>
          <Text style={styles.emptyText}>{t("emptyText")}</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  center: { alignItems: "center", justifyContent: "center" },
  watching: { color: colors.textDim, fontSize: fonts.caption, marginBottom: spacing.xs },
  card: { borderRadius: radii.lg, overflow: "hidden", backgroundColor: colors.surface },
  cover: { width: "100%", aspectRatio: 16 / 10, backgroundColor: colors.surface },
  // No photos yet: a short band instead of a big empty box
  coverEmpty: { alignItems: "center", justifyContent: "center", backgroundColor: "#111", aspectRatio: 16 / 5 },
  kindTag: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.text,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  kindTagText: { color: colors.background, fontSize: 11, fontWeight: "800" },
  info: { padding: spacing.md, gap: 2 },
  name: { color: colors.text, fontSize: fonts.body, fontWeight: "800" },
  address: { color: colors.textMuted, fontSize: fonts.small },
  meta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  metaText: { color: colors.textSecondary, fontSize: fonts.caption, fontWeight: "600" },
  dot: { color: colors.textDim, fontSize: fonts.caption },
  emptyTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  emptyText: { color: colors.textMuted, fontSize: fonts.small, textAlign: "center", lineHeight: 20 },
});
