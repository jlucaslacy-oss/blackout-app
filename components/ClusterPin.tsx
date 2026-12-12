import { View, StyleSheet } from "react-native";
import { Text } from "./ui/Text";
import { colors } from "./theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: { events: (p) => `${p.n} events here. Tap to see them` },
  es: { events: (p) => `${p.n} eventos aquí. Toca para verlos` },
  de: { events: (p) => `${p.n} Events hier. Tippe, um sie zu sehen` },
  fr: { events: (p) => `${p.n} événements ici. Touche pour les voir` },
  it: { events: (p) => `${p.n} eventi qui. Tocca per vederli` },
  pt: { events: (p) => `${p.n} eventos aqui. Toca para os ver` },
});

// Several events that would pile up on the map (lib/mapClusters.ts): a round
// pin with how many there are (look A, James's pick, Dec 6)
export default function ClusterPin({ n }: { n: number }) {
  return (
    <View style={styles.ring} accessibilityLabel={t("events", { n })}>
      <View style={styles.count}>
        <Text style={styles.countText}>{n}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { padding: 3, borderRadius: 30, backgroundColor: "rgba(0,0,0,0.35)" },
  count: {
    minWidth: 40,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: colors.background,
    borderWidth: 2,
    borderColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  countText: { color: colors.text, fontSize: 16, fontWeight: "800" },
});
