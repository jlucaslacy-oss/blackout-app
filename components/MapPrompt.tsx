import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Button from "./Button";
import GuideSheet from "./GuideSheet";
import { colors, fonts, radii, spacing } from "./theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: {
    title: "Going out today?",
    body: "Put your plan on the map so people nearby can join you.",
    create: "Create event",
    howTo: "How to get seen",
    close: "Close",
    guideTitle: "How to get seen on Danzo",
    step1: "Put your plan on the map",
    step1Body: "Create an event or join one nearby.",
    step2: "Add a photo when you're there",
    step2Body: "It's how people at the event see you.",
    step3: "Get a spark",
    step3Body: "Spark back and you've got {hours} hours to meet.",
  },
  es: {
    title: "¿Sales hoy?",
    body: "Pon tu plan en el mapa para que la gente cerca se una.",
    create: "Crear evento",
    howTo: "Cómo darte a conocer",
    close: "Cerrar",
    guideTitle: "Cómo darte a conocer en Danzo",
    step1: "Pon tu plan en el mapa",
    step1Body: "Crea un evento o únete a uno cerca.",
    step2: "Sube una foto cuando estés ahí",
    step2Body: "Así te ve la gente del evento.",
    step3: "Recibe un spark",
    step3Body: "Regrésalo y tienen {hours} horas para verse.",
  },
});

type Props = {
  bottom: number;
  // How long a match lasts for this person (48 with Danzo+)
  matchHours: number;
  onCreate: () => void;
  onClose: () => void;
};

export default function MapPrompt({ bottom, matchHours, onCreate, onClose }: Props) {
  const [guideOpen, setGuideOpen] = useState(false);

  const steps = [
    { title: t("step1"), body: t("step1Body") },
    { title: t("step2"), body: t("step2Body") },
    { title: t("step3"), body: t("step3Body", { hours: matchHours }) },
  ];

  return (
    <>
      <View style={[styles.card, { bottom }]}>
        <TouchableOpacity
          style={styles.close}
          onPress={onClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={t("close")}
        >
          <Ionicons name="close" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={styles.title}>{t("title")}</Text>
        <Text style={styles.body}>{t("body")}</Text>

        <View style={styles.actions}>
          <Button title={t("create")} onPress={onCreate} compact style={styles.createBtn} />
          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() => setGuideOpen(true)}
            accessibilityRole="button"
          >
            <Text style={styles.link}>{t("howTo")}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <GuideSheet
        visible={guideOpen}
        title={t("guideTitle")}
        steps={steps}
        cta={t("create")}
        closeLabel={t("close")}
        onCta={() => {
          setGuideOpen(false);
          onCreate();
        }}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.background,
    borderRadius: radii.lg,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  close: { position: "absolute", top: spacing.md, right: spacing.md, zIndex: 1 },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
    marginRight: spacing.xxl,
  },
  body: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    lineHeight: 20,
    marginTop: spacing.xs,
    marginRight: spacing.lg,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
    marginTop: spacing.md,
  },
  createBtn: { minHeight: 44, paddingHorizontal: spacing.lg },
  linkBtn: { minHeight: 44, justifyContent: "center", flexShrink: 1 },
  link: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});
