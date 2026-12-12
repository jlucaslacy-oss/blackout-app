import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { Text } from "./ui/Text";
import { colors, fonts } from "./theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: { ended: "Ended", left: "{x} left" },
  es: { ended: "Terminada", left: "Quedan {x}" },
  de: { ended: "Beendet", left: "Noch {x}" },
  fr: { ended: "Terminé", left: "Encore {x}" },
  it: { ended: "Terminato", left: "Ancora {x}" },
  pt: { ended: "Terminado", left: "Faltam {x}" },
});

interface Props {
  expiresAt: string;
}

function format(ms: number): string {
  if (ms <= 0) return t("ended");
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  // "27d left" reads better than "671h 34m"
  const x = h >= 48 ? `${Math.floor(h / 24)}d` : h >= 24 ? `1d ${h - 24}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  return t("left", { x });
}

export default function TimeLeft({ expiresAt }: Props) {
  const [remaining, setRemaining] = useState(
    new Date(expiresAt).getTime() - Date.now()
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining(new Date(expiresAt).getTime() - Date.now());
    }, 60_000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const expired = remaining <= 0;

  return (
    <Text style={[styles.text, expired && styles.expired]}>
      {format(remaining)}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    color: colors.accent,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  expired: {
    color: colors.textDim,
  },
});
