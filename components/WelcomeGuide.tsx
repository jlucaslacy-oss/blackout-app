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
  de: {
    title: "So funktioniert Danzo",
    step1: "Finde einen Ort auf der Karte",
    step1Body: "Tritt einem Event in deiner Nähe bei oder starte dein eigenes.",
    step2: "Teile ein Foto, wenn du dort bist",
    step2Body: "So sehen dich die Leute dort und können dir einen Spark schicken.",
    step3: "Schick einen Spark",
    step3Body: "Jemand, den du kennenlernen willst? Schick einen Spark. Kommt einer zurück, habt ihr {hours} Stunden, um euch zu treffen.",
    cta: "Karte öffnen",
    close: "Schließen",
  },
  fr: {
    title: "Comment marche Danzo",
    step1: "Trouve un lieu sur la carte",
    step1Body: "Rejoins un événement près de toi ou crée le tien.",
    step2: "Ajoute une photo quand tu y es",
    step2Body: "C'est comme ça que les gens sur place te voient et peuvent t'envoyer un spark.",
    step3: "Envoie un spark",
    step3Body: "Tu vois quelqu'un que tu veux rencontrer ? Envoie un spark. S'il est renvoyé, vous avez {hours} heures pour vous voir.",
    cta: "Ouvrir la carte",
    close: "Fermer",
  },
  it: {
    title: "Come funziona Danzo",
    step1: "Trova un posto sulla mappa",
    step1Body: "Unisciti a un evento vicino o crea il tuo.",
    step2: "Aggiungi una foto quando sei lì",
    step2Body: "È così che ti vede chi è lì e può mandarti uno spark.",
    step3: "Manda uno spark",
    step3Body: "Vedi qualcuno che vuoi conoscere? Mandagli uno spark. Se lo ricambia, avete {hours} ore per vedervi.",
    cta: "Apri la mappa",
    close: "Chiudi",
  },
  pt: {
    title: "Como funciona o Danzo",
    step1: "Encontra um sítio no mapa",
    step1Body: "Junta-te a um evento perto de ti ou cria o teu.",
    step2: "Publica uma foto quando lá estiveres",
    step2Body: "É assim que as pessoas de lá te veem e te podem mandar um spark.",
    step3: "Manda um spark",
    step3Body: "Vês alguém que queres conhecer? Manda-lhe um spark. Se te devolver, têm {hours} horas para se encontrarem.",
    cta: "Abrir o mapa",
    close: "Fechar",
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
