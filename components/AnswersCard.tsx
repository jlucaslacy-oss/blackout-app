import { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "./ui/Text";
import { colors, fonts, radii, spacing, type } from "./theme";
import { defineStrings } from "../lib/i18n";
import { PublicAnswers, fetchAnswers, label } from "../lib/answers";

const t = defineStrings({
  en: {
    lookingFor: "Here for",
    night: "Ideal night",
    inCommon: "{n} in common",
    oneInCommon: "1 in common",
    edit: "Edit your answers",
  },
  es: {
    lookingFor: "Busca",
    night: "Noche ideal",
    inCommon: "{n} en común",
    oneInCommon: "1 en común",
    edit: "Editar tus respuestas",
  },
  de: {
    lookingFor: "Hier für",
    night: "Perfekter Abend",
    inCommon: "{n} gemeinsam",
    oneInCommon: "1 gemeinsam",
    edit: "Antworten bearbeiten",
  },
  fr: {
    lookingFor: "Ici pour",
    night: "Soirée idéale",
    inCommon: "{n} en commun",
    oneInCommon: "1 en commun",
    edit: "Modifier tes réponses",
  },
  it: {
    lookingFor: "Qui per",
    night: "Serata ideale",
    inCommon: "{n} in comune",
    oneInCommon: "1 in comune",
    edit: "Modifica le tue risposte",
  },
  pt: {
    lookingFor: "Está cá para",
    night: "Noite ideal",
    inCommon: "{n} em comum",
    oneInCommon: "1 em comum",
    edit: "Editar as tuas respostas",
  },
});

// Someone's answers to the profile questions, with what you have in common
// highlighted. Shows nothing if they haven't answered.
export default function AnswersCard({
  userId,
  myId,
  fallback = null,
  onEdit,
}: {
  userId: string;
  myId: string | null;
  // Shown when there are no answers (the danzo account, older profiles)
  fallback?: React.ReactNode;
  // Own profile: an Edit link
  onEdit?: () => void;
}) {
  const [theirs, setTheirs] = useState<PublicAnswers | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [mine, setMine] = useState<PublicAnswers | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAnswers(userId), myId && myId !== userId ? fetchAnswers(myId) : Promise.resolve(null)]).then(
      ([a, b]) => {
        if (cancelled) return;
        setTheirs(a);
        setMine(b);
        setLoaded(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [userId, myId]);

  if (!theirs) return loaded ? <>{fallback}</> : null;
  const shared = new Set((mine?.interests ?? []).filter((i) => theirs.interests.includes(i)));
  const interests = [...theirs.interests].sort((a, b) => Number(shared.has(b)) - Number(shared.has(a)));

  return (
    <View style={styles.card}>
      <Line title={t("lookingFor")} value={theirs.looking_for.map(label).join(" · ")} />
      <Line title={t("night")} value={label(theirs.night)} />

      {shared.size > 0 && (
        <Text style={styles.common}>{shared.size === 1 ? t("oneInCommon") : t("inCommon", { n: shared.size })}</Text>
      )}
      <View style={styles.chips}>
        {interests.map((id) => (
          <View key={id} style={[styles.chip, shared.has(id) && styles.chipShared]}>
            <Text style={[styles.chipText, shared.has(id) && styles.chipTextShared]}>{label(id)}</Text>
          </View>
        ))}
        {theirs.traits.map((id) => (
          <View key={id} style={styles.chip}>
            <Text style={styles.chipText}>{label(id)}</Text>
          </View>
        ))}
      </View>
      {onEdit && (
        <TouchableOpacity onPress={onEdit} hitSlop={8} accessibilityRole="button" style={styles.edit}>
          <Text style={styles.editText}>{t("edit")}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function Line({ title, value }: { title: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineTitle}>{title}</Text>
      <Text style={styles.lineValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  line: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  lineTitle: { color: colors.textMuted, fontFamily: type.sans, fontSize: fonts.small, width: 110 },
  lineValue: { flex: 1, color: colors.text, fontFamily: type.sans, fontSize: fonts.small, lineHeight: 20 },
  common: { color: colors.text, fontFamily: type.sansSemi, fontSize: fonts.caption, marginTop: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipShared: { backgroundColor: colors.paper, borderColor: colors.paper },
  chipText: { color: colors.textSecondary, fontFamily: type.sansMedium, fontSize: fonts.caption },
  chipTextShared: { color: colors.ink },
  edit: { marginTop: spacing.md, alignSelf: "flex-start" },
  editText: { color: colors.textSecondary, fontFamily: type.sansMedium, fontSize: fonts.small, textDecorationLine: "underline" },
});
