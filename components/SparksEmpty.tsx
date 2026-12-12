import { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./ui/Text";
import Button from "./Button";
import { colors, fonts, spacing, type } from "./theme";
import { defineStrings } from "../lib/i18n";
import { formatStart } from "../lib/eventTime";
import { goToTab } from "../lib/nav";
import { supabase } from "../lib/supabase";

// Empty Sparks tab: how sparks work, plus the next real event nearby.
const t = defineStrings({
  en: {
    title: "No sparks yet.",
    r1: "Join an event.",
    r1s: "Sparks only happen at events you joined.",
    r2: "Send a spark on a photo.",
    r2s: "Only they see it. Nobody knows if they pass.",
    r3: "Spark back and you match.",
    r3s: "Then you can chat and meet there.",
    next: "Next near you",
    now: "Happening now",
    cta: "See the map",
  },
  es: {
    title: "Aún no hay sparks.",
    r1: "Únete a un evento.",
    r1s: "Los sparks solo pasan en eventos a los que te uniste.",
    r2: "Manda un spark en una foto.",
    r2s: "Solo esa persona lo ve. Nadie se entera si pasa.",
    r3: "Si te responde, hacen match.",
    r3s: "Luego pueden platicar y verse ahí.",
    next: "Lo próximo cerca de ti",
    now: "Pasando ahora",
    cta: "Ver el mapa",
  },
  de: {
    title: "Noch keine Sparks.",
    r1: "Tritt einem Event bei.",
    r1s: "Sparks gibt es nur bei Events, denen du beigetreten bist.",
    r2: "Schick einen Spark auf ein Foto.",
    r2s: "Nur die Person sieht ihn. Niemand erfährt, wenn sie ablehnt.",
    r3: "Kommt ein Spark zurück, habt ihr ein Match.",
    r3s: "Dann könnt ihr chatten und euch dort treffen.",
    next: "Als Nächstes in deiner Nähe",
    now: "Läuft gerade",
    cta: "Zur Karte",
  },
  fr: {
    title: "Pas encore de sparks.",
    r1: "Rejoins un événement.",
    r1s: "Les sparks n'existent qu'aux événements que tu as rejoints.",
    r2: "Envoie un spark sur une photo.",
    r2s: "Seule cette personne le voit. Personne ne sait si elle passe.",
    r3: "Un spark en retour, et c'est un match.",
    r3s: "Ensuite vous pouvez discuter et vous voir sur place.",
    next: "Bientôt près de toi",
    now: "En ce moment",
    cta: "Voir la carte",
  },
  it: {
    title: "Ancora nessuno spark.",
    r1: "Unisciti a un evento.",
    r1s: "Gli spark nascono solo agli eventi a cui ti sei unito.",
    r2: "Manda uno spark su una foto.",
    r2s: "Lo vede solo quella persona. Nessuno sa se passa.",
    r3: "Se ricambia, è match.",
    r3s: "Poi potete chattare e vedervi lì.",
    next: "Prossimamente vicino a te",
    now: "In corso ora",
    cta: "Vedi la mappa",
  },
  pt: {
    title: "Ainda não há sparks.",
    r1: "Junta-te a um evento.",
    r1s: "Os sparks só acontecem em eventos a que te juntaste.",
    r2: "Manda um spark numa foto.",
    r2s: "Só essa pessoa o vê. Ninguém sabe se ela passar.",
    r3: "Se te devolver, há match.",
    r3s: "Depois podem conversar e encontrar-se lá.",
    next: "A seguir perto de ti",
    now: "A acontecer agora",
    cta: "Ver o mapa",
  },
});

const DALLAS = { lat: 32.7767, lng: -96.797 };

type Next = { id: string; name: string; starts_at: string | null; is_private: boolean };

export default function SparksEmpty() {
  const router = useRouter();
  const [next, setNext] = useState<Next | null>(null);

  useEffect(() => {
    supabase
      .rpc("nearby_pedas", { user_lat: DALLAS.lat, user_lng: DALLAS.lng, radius_km: 60 })
      .then(({ data }) => {
        const list = ((data as Next[]) ?? []).filter((e) => !e.is_private);
        const now = Date.now();
        list.sort((a, b) => (a.starts_at ? Date.parse(a.starts_at) : now) - (b.starts_at ? Date.parse(b.starts_at) : now));
        setNext(list[0] ?? null);
      });
  }, []);

  const upcoming = !!next?.starts_at && Date.parse(next.starts_at) > Date.now();

  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">{t("title")}</Text>
      <View style={styles.rows}>
        {(["r1", "r2", "r3"] as const).map((k) => (
          <View key={k} style={styles.row}>
            <Text style={styles.rowTitle}>{t(k)}</Text>
            <Text style={styles.rowSub}>{t(`${k}s` as "r1s")}</Text>
          </View>
        ))}
      </View>
      {next && (
        <TouchableOpacity
          style={styles.next}
          onPress={() => router.push(`/peda/${next.id}`)}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.nextLabel}>{t("next")}</Text>
            <Text style={styles.nextName} numberOfLines={1}>{next.name}</Text>
            <Text style={styles.nextWhen}>{upcoming ? formatStart(next.starts_at!) : t("now")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      )}
      <Button title={t("cta")} onPress={() => goToTab(router, "/(tabs)/map")} style={styles.cta} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, alignSelf: "stretch" },
  title: { color: colors.text, fontFamily: type.serif, fontSize: 34, lineHeight: 38 },
  rows: { marginTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border },
  row: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { color: colors.text, fontFamily: type.sansSemi, fontSize: fonts.body },
  rowSub: { color: colors.textSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: 3, lineHeight: 20 },
  next: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  nextLabel: { color: colors.textMuted, fontFamily: type.sansMedium, fontSize: fonts.caption },
  nextName: { color: colors.text, fontFamily: type.serif, fontSize: 24, marginTop: 2 },
  nextWhen: { color: colors.textSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: 2 },
  cta: { marginTop: spacing.xl },
});
