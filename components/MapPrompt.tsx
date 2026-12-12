import { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "./ui/Text";
import { Ionicons } from "@expo/vector-icons";
import Button from "./Button";
import GuideSheet from "./GuideSheet";
import { colors, fonts, radii, spacing, type } from "./theme";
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
  de: {
    title: "Heute unterwegs?",
    body: "Setz deinen Plan auf die Karte, damit Leute in der Nähe dazukommen.",
    create: "Event erstellen",
    howTo: "So wirst du gesehen",
    close: "Schließen",
    guideTitle: "So wirst du auf Danzo gesehen",
    step1: "Setz deinen Plan auf die Karte",
    step1Body: "Erstell ein Event oder tritt einem in der Nähe bei.",
    step2: "Teile ein Foto, wenn du dort bist",
    step2Body: "So sehen dich die Leute beim Event.",
    step3: "Bekomm einen Spark",
    step3Body: "Schick einen zurück und ihr habt {hours} Stunden, um euch zu treffen.",
  },
  fr: {
    title: "Tu sors aujourd'hui ?",
    body: "Mets ton plan sur la carte pour que les gens autour te rejoignent.",
    create: "Créer un événement",
    howTo: "Comment être vu",
    close: "Fermer",
    guideTitle: "Comment être vu sur Danzo",
    step1: "Mets ton plan sur la carte",
    step1Body: "Crée un événement ou rejoins-en un près de toi.",
    step2: "Ajoute une photo quand tu y es",
    step2Body: "C'est comme ça que les gens de l'événement te voient.",
    step3: "Reçois un spark",
    step3Body: "Renvoie-le et vous avez {hours} heures pour vous voir.",
  },
  it: {
    title: "Esci oggi?",
    body: "Metti il tuo piano sulla mappa così chi è vicino può unirsi.",
    create: "Crea evento",
    howTo: "Come farti vedere",
    close: "Chiudi",
    guideTitle: "Come farti vedere su Danzo",
    step1: "Metti il tuo piano sulla mappa",
    step1Body: "Crea un evento o unisciti a uno vicino.",
    step2: "Aggiungi una foto quando sei lì",
    step2Body: "È così che ti vede chi è all'evento.",
    step3: "Ricevi uno spark",
    step3Body: "Ricambialo e avete {hours} ore per vedervi.",
  },
  pt: {
    title: "Vais sair hoje?",
    body: "Põe o teu plano no mapa para que quem está perto se junte.",
    create: "Criar evento",
    howTo: "Como seres visto",
    close: "Fechar",
    guideTitle: "Como seres visto no Danzo",
    step1: "Põe o teu plano no mapa",
    step1Body: "Cria um evento ou junta-te a um perto de ti.",
    step2: "Publica uma foto quando lá estiveres",
    step2Body: "É assim que as pessoas do evento te veem.",
    step3: "Recebe um spark",
    step3Body: "Devolve-o e têm {hours} horas para se encontrarem.",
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
    fontSize: 23, fontFamily: type.serif,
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
