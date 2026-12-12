import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "../components/ui/Text";
import { colors } from "../components/theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: { connecting: "No connection. Trying again..." },
  es: { connecting: "Sin conexión. Intentando de nuevo..." },
  de: { connecting: "Keine Verbindung. Neuer Versuch..." },
  fr: { connecting: "Pas de connexion. Nouvel essai..." },
  it: { connecting: "Nessuna connessione. Riprovo..." },
  pt: { connecting: "Sem ligação. A tentar outra vez..." },
});

// Where the app starts. The layout moves people on at once; if that takes
// longer than the splash there's no signal, so say it instead of a black screen.
export default function Index() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 16 }}>
      {slow && (
        <>
          <ActivityIndicator color={colors.text} />
          <Text style={{ color: colors.textSecondary, fontSize: 16 }}>{t("connecting")}</Text>
        </>
      )}
    </View>
  );
}
