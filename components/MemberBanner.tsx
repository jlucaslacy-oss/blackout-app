import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "./ui/Text";
import { useRouter } from "expo-router";
import { colors, fonts, radii, spacing } from "./theme";
import { defineStrings } from "../lib/i18n";
import { useMembership } from "../lib/membership";

const t = defineStrings({
  en: {
    reviewTitle: "Your application is in review",
    reviewBody: "You can look around the map while you wait.",
    rejectedTitle: "We couldn't approve your application",
    rejectedBody: "You can apply again on {date}.",
    reapplyBody: "You can apply again now.",
    reapply: "Apply again",
    pausedTitle: "Your account is paused",
    pausedBody: "We're reviewing a report. You can still look around the map.",
    demoBack: "App Review: back to member view",
  },
  es: {
    reviewTitle: "Tu solicitud está en revisión",
    reviewBody: "Puedes ver el mapa mientras esperas.",
    rejectedTitle: "No pudimos aprobar tu solicitud",
    rejectedBody: "Puedes volver a aplicar el {date}.",
    reapplyBody: "Ya puedes volver a aplicar.",
    reapply: "Aplicar otra vez",
    pausedTitle: "Tu cuenta está en pausa",
    pausedBody: "Estamos revisando un reporte. Puedes seguir viendo el mapa.",
    demoBack: "App Review: volver a la vista de miembro",
  },
  de: {
    reviewTitle: "Deine Bewerbung wird geprüft",
    reviewBody: "Du kannst dich auf der Karte umsehen, während du wartest.",
    rejectedTitle: "Wir konnten deine Bewerbung nicht annehmen",
    rejectedBody: "Du kannst dich am {date} erneut bewerben.",
    reapplyBody: "Du kannst dich jetzt erneut bewerben.",
    reapply: "Erneut bewerben",
    pausedTitle: "Dein Konto ist pausiert",
    pausedBody: "Wir prüfen eine Meldung. Du kannst dich weiter auf der Karte umsehen.",
    demoBack: "App Review: zurück zur Mitgliederansicht",
  },
  fr: {
    reviewTitle: "Ta candidature est en cours d'examen",
    reviewBody: "Tu peux explorer la carte en attendant.",
    rejectedTitle: "Nous n'avons pas pu approuver ta candidature",
    rejectedBody: "Tu pourras postuler à nouveau le {date}.",
    reapplyBody: "Tu peux postuler à nouveau maintenant.",
    reapply: "Postuler à nouveau",
    pausedTitle: "Ton compte est en pause",
    pausedBody: "Nous examinons un signalement. Tu peux toujours explorer la carte.",
    demoBack: "App Review : retour à la vue membre",
  },
  it: {
    reviewTitle: "La tua richiesta è in revisione",
    reviewBody: "Puoi guardare la mappa mentre aspetti.",
    rejectedTitle: "Non abbiamo potuto approvare la tua richiesta",
    rejectedBody: "Puoi fare di nuovo richiesta il {date}.",
    reapplyBody: "Puoi già fare di nuovo richiesta.",
    reapply: "Richiedi di nuovo",
    pausedTitle: "Il tuo account è in pausa",
    pausedBody: "Stiamo esaminando una segnalazione. Puoi continuare a guardare la mappa.",
    demoBack: "App Review: torna alla vista membro",
  },
  pt: {
    reviewTitle: "O teu pedido está em análise",
    reviewBody: "Podes ver o mapa enquanto esperas.",
    rejectedTitle: "Não conseguimos aprovar o teu pedido",
    rejectedBody: "Podes voltar a candidatar-te a {date}.",
    reapplyBody: "Já podes voltar a candidatar-te.",
    reapply: "Candidatar outra vez",
    pausedTitle: "A tua conta está em pausa",
    pausedBody: "Estamos a analisar uma denúncia. Podes continuar a ver o mapa.",
    demoBack: "App Review: voltar à vista de membro",
  },
});

export default function MemberBanner({ bottom }: { bottom: number }) {
  const router = useRouter();
  const member = useMembership();
  if (!member.loaded || member.canParticipate) return null;

  const date = member.reapplyAfter
    ? new Date(member.reapplyAfter).toLocaleDateString(undefined, { month: "short", day: "numeric" })
    : "";
  const title =
    member.status === "pending" ? t("reviewTitle")
    : member.status === "rejected" ? t("rejectedTitle")
    : t("pausedTitle");
  const body =
    member.status === "pending" ? t("reviewBody")
    : member.status === "paused" ? t("pausedBody")
    : member.canReapply ? t("reapplyBody")
    : t("rejectedBody", { date });

  return (
    <View style={[styles.card, { bottom }]} accessibilityLiveRegion="polite">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {member.canReapply && (
        <TouchableOpacity style={styles.action} onPress={() => router.push("/apply")} accessibilityRole="button">
          <Text style={styles.actionText}>{t("reapply")}</Text>
        </TouchableOpacity>
      )}
      {member.isDemo && (
        <TouchableOpacity style={styles.demo} onPress={() => member.setDemoApplicant(false)} accessibilityRole="button">
          <Text style={styles.demoText}>{t("demoBack")}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { color: colors.text, fontSize: fonts.body, fontWeight: "800" },
  body: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20, marginTop: spacing.xs },
  action: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.text,
  },
  demo: { minHeight: 44, justifyContent: "center", marginTop: spacing.xs },
  demoText: { color: colors.text, fontSize: fonts.small, fontWeight: "600", textDecorationLine: "underline" },
  actionText: { color: colors.background, fontSize: fonts.small, fontWeight: "700" },
});
