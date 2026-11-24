import GuideSheet from "./GuideSheet";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: {
    title: "How Danzo works",
    step1: "Find a spot on the map",
    step1Body: "Join an event near you, or start your own.",
    step2: "Post a photo when you're there",
    step2Body: "That's how people there see you and can spark you.",
    step3: "Send a spark",
    step3Body: "See someone you want to meet? Send a spark. If they spark back, you've got {hours} hours to meet.",
    cta: "Open the map",
    close: "Close",
  },
  es: {
    title: "Cómo funciona Danzo",
    step1: "Encuentra un lugar en el mapa",
    step1Body: "Únete a un evento cerca o crea el tuyo.",
    step2: "Sube una foto cuando estés ahí",
    step2Body: "Así te ve la gente de ahí y te puede mandar un spark.",
    step3: "Manda un spark",
    step3Body: "¿Ves a alguien que quieres conocer? Mándale un spark. Si te lo regresa, tienen {hours} horas para verse.",
    cta: "Abrir el mapa",
    close: "Cerrar",
  },
});

export default function WelcomeGuide({ matchHours, onDone }: { matchHours: number; onDone: () => void }) {
  return (
    <GuideSheet
      visible
      title={t("title")}
      steps={[
        { title: t("step1"), body: t("step1Body") },
        { title: t("step2"), body: t("step2Body") },
        { title: t("step3"), body: t("step3Body", { hours: matchHours }) },
      ]}
      cta={t("cta")}
      closeLabel={t("close")}
      onCta={onDone}
      onClose={onDone}
    />
  );
}
