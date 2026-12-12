import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Text } from "./ui/Text";
import Button from "./Button";
import { colors, fonts, layout, spacing, type } from "./theme";
import { useEffect } from "react";
import { defineStrings } from "../lib/i18n";
import { logFunnel } from "../lib/funnel";

// First screen of sign-up: what Danzo is, before the profile steps.
// Copy: marketing/agent/venta-5-dolares.md ("Guion del onboarding").
const t = defineStrings({
  en: {
    context: "How it works",
    title: "Where people meet in person.",
    line: "Too many chats, not enough plans. Danzo is for people who actually want to go out and meet.",
    r1: "See where people are going.",
    r1s: "Nights out, all on one map.",
    r2: "Join and see who's going.",
    r2s: "Know who you could meet before you walk in.",
    r3: "Send a spark.",
    r3s: "For a night out, for friends or for work. Only they see it.",
    cta: "Make your profile",
  },
  es: {
    context: "Cómo funciona",
    title: "Donde la gente se conoce en persona.",
    line: "Muchos chats, pocos planes. Danzo es para gente que de verdad quiere salir y conocerse.",
    r1: "Mira a dónde va la gente.",
    r1s: "Salidas, todas en un mapa.",
    r2: "Únete y mira quién va.",
    r2s: "Sabe a quién podrías conocer antes de entrar.",
    r3: "Manda un spark.",
    r3s: "Para salir, hacer amigos o trabajo. Solo esa persona lo ve.",
    cta: "Crear mi perfil",
  },
  de: {
    context: "So funktioniert's",
    title: "Wo Leute sich persönlich treffen.",
    line: "Zu viele Chats, zu wenig Pläne. Danzo ist für Leute, die wirklich rausgehen und sich treffen wollen.",
    r1: "Sieh, wohin die Leute gehen.",
    r1s: "Abende draußen, alle auf einer Karte.",
    r2: "Mach mit und sieh, wer hingeht.",
    r2s: "Wisse, wen du treffen könntest, bevor du reingehst.",
    r3: "Schick einen Spark.",
    r3s: "Zum Ausgehen, für Freundschaften oder beruflich. Nur die Person sieht ihn.",
    cta: "Profil erstellen",
  },
  fr: {
    context: "Comment ça marche",
    title: "Là où les gens se rencontrent en vrai.",
    line: "Trop de chats, pas assez de plans. Danzo, c'est pour ceux qui veulent vraiment sortir et se rencontrer.",
    r1: "Vois où vont les gens.",
    r1s: "Les sorties, toutes sur une carte.",
    r2: "Rejoins et vois qui y va.",
    r2s: "Sache qui tu pourrais rencontrer avant d'arriver.",
    r3: "Envoie un spark.",
    r3s: "Pour sortir, se faire des amis ou pour le boulot. Seule cette personne le voit.",
    cta: "Créer mon profil",
  },
  it: {
    context: "Come funziona",
    title: "Dove le persone si conoscono dal vivo.",
    line: "Troppe chat, pochi piani. Danzo è per chi vuole davvero uscire e conoscersi.",
    r1: "Guarda dove va la gente.",
    r1s: "Le uscite, tutte su una mappa.",
    r2: "Unisciti e guarda chi va.",
    r2s: "Scopri chi potresti conoscere prima di entrare.",
    r3: "Manda uno spark.",
    r3s: "Per uscire, per fare amicizia o per lavoro. Lo vede solo quella persona.",
    cta: "Crea il mio profilo",
  },
  pt: {
    context: "Como funciona",
    title: "Onde as pessoas se conhecem pessoalmente.",
    line: "Demasiadas conversas, poucos planos. O Danzo é para quem quer mesmo sair e conhecer pessoas.",
    r1: "Vê para onde as pessoas vão.",
    r1s: "Saídas, todas num mapa.",
    r2: "Junta-te e vê quem vai.",
    r2s: "Sabe quem podes conhecer antes de entrares.",
    r3: "Manda um spark.",
    r3s: "Para sair, fazer amigos ou trabalho. Só essa pessoa o vê.",
    cta: "Criar o meu perfil",
  },
});

export default function HowItWorks({ onContinue }: { onContinue: () => void }) {
  useEffect(() => {
    logFunnel("howitworks_view");
  }, []);
  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.masthead}>
        <Text style={styles.mastName}>Danzo</Text>
        <Text style={styles.mastContext}>{t("context")}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header">{t("title")}</Text>
        <Text style={styles.line}>{t("line")}</Text>
        <View style={styles.rows}>
          {(["r1", "r2", "r3"] as const).map((k) => (
            <View key={k} style={styles.row}>
              <Text style={styles.rowTitle}>{t(k)}</Text>
              <Text style={styles.rowSub}>{t(`${k}s` as "r1s")}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.bottom}>
        <Button title={t("cta")} onPress={onContinue} onPaper />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  masthead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  mastName: { color: colors.ink, fontFamily: type.serif, fontSize: 26 },
  mastContext: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.caption },
  body: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  title: { color: colors.ink, fontFamily: type.serif, fontSize: 44, lineHeight: 46, letterSpacing: -0.5 },
  line: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.body, lineHeight: 22, marginTop: spacing.md },
  rows: { marginTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.rule },
  row: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  rowTitle: { color: colors.ink, fontFamily: type.sansSemi, fontSize: fonts.body },
  rowSub: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: 3, lineHeight: 20 },
  bottom: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
});
