import { useEffect, useState, useCallback, useRef, memo } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Pressable,
  RefreshControl,
  Dimensions,
  Alert,
  ActivityIndicator,
  Modal,
  Share,
  Switch,
  useWindowDimensions,
  Platform,
} from "react-native";
import { Text } from "../../components/ui/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { usePhotoRatio } from "../../lib/photoRatio";
import { VideoView, useVideoPlayer } from "expo-video";
import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library/legacy";
import { GestureDetector, Gesture, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withDelay,
  runOnJS,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { supabase } from "../../lib/supabase";
import { PROFILE_COLUMNS, myHiddenPeople } from "../../lib/profilePrivacy";
import { Peda, Post, Profile } from "../../lib/types";
import { notify } from "../../lib/notifications";
import TimeLeft from "../../components/TimeLeft";
import PinchZoom from "../../components/PinchZoom";
import Avatar from "../../components/Avatar";
import Button from "../../components/Button";
import { colors, spacing, fonts, radii, layout, type } from "../../components/theme";
import { defineStrings, formatDistance } from "../../lib/i18n";
import { hereRadiusMiles, useHere } from "../../lib/here";
import { parsePoint } from "../../lib/geo";
import { announceParty } from "../../lib/partyAlerts";
import { sendSpark, sparkedPostIds } from "../../lib/sparks";
import { startConversation } from "../../lib/messages";
import { useProfile } from "../../lib/ProfileContext";
import MatchModal from "../../components/MatchModal";
import PostChoiceSheet from "../../components/PostChoiceSheet";
import { goToTab, goBack } from "../../lib/nav";
import SparkIcon from "../../components/SparkIcon";
import { usePlus } from "../../lib/plus";
import { useMembership } from "../../lib/membership";
import MemberBanner from "../../components/MemberBanner";
import { JoinNudge, decideJoinNudge } from "../../lib/joinNudge";
import { OFFICIAL_ACCOUNT_ID, formatStart, isUpcoming } from "../../lib/eventTime";

import { a11y } from "../../lib/a11y";
import { VerifiedBadge } from "../../components/VerifiedBadge";
import ShareCard from "../../components/ShareCard";
import { FB_APP_ID, ShareCardData, buildShareCard, memberCount, shareLink } from "../../lib/shareCard";
import { copyText, shareToInstagramStories } from "../../modules/ig-stories";
import { logFunnel } from "../../lib/funnel";
import { sendPlan, sharePromptDue, whoGoingDue, whoGoingIgnored, whoGoingTapped } from "../../lib/shareEvent";
const t = defineStrings({
  en: {
    viewComments: (p) => (p.n === 1 ? "View 1 comment" : `View all ${p.n} comments`),
    deleteTitle: "Delete post",
    deleteConfirm: "Are you sure? This can't be undone.",
    cancel: "Cancel",
    delete: "Delete",
    error: "Oops",
    deleteFailed: "Couldn't delete the post. Try again.",
    reportTitle: "Report content",
    reportWhy: "Why are you reporting this?",
    inappropriate: "Inappropriate",
    spam: "Spam",
    harassment: "Harassment",
    reportFailed: "Couldn't send the report. Try again.",
    thanks: "Thanks",
    reportSent: "Your report was sent",
    sharePrivate: "{emoji} {name}: you're invited! Code: {code}\n{url}",
    sharePublic: "{emoji} {name}: you're invited!\n{url}",
    permissionTitle: "Permission needed",
    permissionMsg: "We need access to your photos to save this",
    downloadFailed: (p) =>
      p.video
        ? "Couldn't download the video. Try again."
        : "Couldn't download the photo. Try again.",
    done: "Done",
    saved: (p) => (p.video ? "Video saved to your photos" : "Photo saved to your photos"),
    saveFailed: (p) => (p.video ? "Couldn't save the video" : "Couldn't save the photo"),
    mediaCount: (p) => `${p.n} ${p.n === 1 ? "post" : "posts"}`,
    bringTitle: "Going alone? Bring someone",
    bringBody: "It's easier to walk in with a friend.",
    bringCta: "Invite a friend",
    sharePromptTitle: "Your event is live. Send it to someone?",
    sharePromptShare: "Share",
    sharePromptLater: "Not now",
    whoGoing: "Who are you going with? Send them the plan",
    ended: "This event has ended",
    gone: "This event isn't available",
    codeLabel: "Code:",
    emptyTitle: "Nothing here yet",
    emptySub: "Be the first to post something",
    joinToSee: "Join to see what's happening",
    stepsTitle: "When you join",
    seeWho: "Who's going",
    membersGoing: "{n} members going",
    s1: "See who's going.",
    s1sub: "The list opens to people who joined.",
    s2: "Post when you get there.",
    s2sub: "Photos and texts open once you're within {n} miles.",
    s2open: "Post now.",
    s2subOpen: "Photos and texts are open from anywhere for this event.",
    s3: "Send a spark.",
    s3sub: "On someone's photo. Only they see it.",
    joinToSeeSub: "Photos from this event are for people who joined.",
    joinEvent: "Join event",
    imGoing: "I'm going",
    shareStory: "Share to your story",
    linkCopied: "Link copied. Add it with the link sticker.",
    shareFailed: "Couldn't make the image. Try again.",
    joinFailed: "Couldn't join the event. Try again.",
    comment: "Comment",
    attendeesTitle: "Who's going ({n})",
    attendeesEmpty: "No one's here yet",
    attendeesLocked: "Join the event to see who's here.",
    attendeesFar: "Only people at the event can see who's here.",
    watching: "Watching from {d} away · join in when you're here",
    sparkSent: "Sent. Only they can see it.",
    sparkAlready: "You already sent them a spark today",
    sparkLimit: "You've used your sparks for today",
    sparkLeft: (p) => (p.n === 1 ? "Sent. 1 spark left tonight." : `Sent. ${p.n} sparks left tonight.`),
    noteTitle: "Add a note",
    noteMsg: "Goes with your spark. Only they see it.",
    noteSend: "Send spark",
    addNote: "Add a note",
    boostMe: "Boost me",
    boosted: "You're first on the list for 30 minutes.",
    boostOn: "Boosted",
    boostWait: "Your next boost is ready on {date}.",
    boostWaitSoon: "You get one boost a week.",
    boostFar: "Join the event to boost.",
    listedBy: "Listed by Danzo · Not the organizer",
    danzoNight: "A Danzo night · Hosted by Danzo",
    starts: "Starts {when}",
    notStarted: "Photos and sparks are open now.",
    openAll: "Open to everyone",
    openAllSub: "Members can post and spark from any distance, before it starts. Only you see this.",
    openOn: "Open from any distance",
    openFailed: "Couldn't change it. Try again.",
    nudgeHereTitle: "You're here.",
    nudgeHereBody: "Post a photo so people here can spark you.",
    nudgeAdd: "Add something",
    nudgeNotNow: "Not now",
    nudgeAway: "You're in. Photos and sparks open when you get here.",
    nudgeAwayPlus: "You're in. With Danzo+ you can post and spark from anywhere.",
    sparkFar: "Sparks are for people at the event",
    postFar: "Posting is for people at the event",
    memberOnly: "For members",
    memberOnlySub: "Members can join and see what's happening.",
    sparkFailed: "Couldn't send the spark. Try again.",
    sendSpark: "Send a spark",
    sparkedPill: "Spark sent",
    showMe: "Show me in this list",
    showMeHint: "Only people at this event can see the list.",
  },
  es: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentario" : `Ver los ${p.n} comentarios`),
    deleteTitle: "Borrar publicación",
    deleteConfirm: "¿Estás seguro? Esto no se puede deshacer.",
    cancel: "Cancelar",
    delete: "Borrar",
    error: "Ups",
    deleteFailed: "No se pudo borrar la publicación. Inténtalo de nuevo.",
    reportTitle: "Reportar contenido",
    reportWhy: "¿Por qué quieres reportarlo?",
    inappropriate: "Inapropiado",
    spam: "Spam",
    harassment: "Acoso",
    reportFailed: "No se pudo enviar el reporte. Inténtalo de nuevo.",
    thanks: "Gracias",
    reportSent: "Tu reporte fue enviado",
    sharePrivate: "{emoji} {name}: ¡estás invitado! Código: {code}\n{url}",
    sharePublic: "{emoji} {name}: ¡estás invitado!\n{url}",
    permissionTitle: "Permiso necesario",
    permissionMsg: "Necesitamos acceso a tu galería para guardar",
    downloadFailed: (p) =>
      p.video
        ? "No se pudo descargar el video. Inténtalo de nuevo."
        : "No se pudo descargar la foto. Inténtalo de nuevo.",
    done: "Listo",
    saved: (p) => (p.video ? "Video guardado en tu galería" : "Foto guardada en tu galería"),
    saveFailed: (p) => (p.video ? "No se pudo guardar el video" : "No se pudo guardar la foto"),
    mediaCount: (p) => `${p.n} ${p.n === 1 ? "publicación" : "publicaciones"}`,
    bringTitle: "¿Vas solo? Trae a alguien",
    bringBody: "Es más fácil llegar con alguien.",
    bringCta: "Invitar a un amigo",
    sharePromptTitle: "Tu evento está listo. ¿Se lo mandas a alguien?",
    sharePromptShare: "Compartir",
    sharePromptLater: "Ahora no",
    whoGoing: "¿Con quién vas? Mándale el plan",
    ended: "El evento terminó",
    gone: "Este evento no está disponible",
    codeLabel: "Código:",
    emptyTitle: "Aún no hay contenido",
    emptySub: "Sé el primero en subir algo",
    joinToSee: "Únete para ver qué está pasando",
    stepsTitle: "Cuando te unes",
    seeWho: "Quién va",
    membersGoing: "{n} miembros van",
    s1: "Mira quién va.",
    s1sub: "La lista se abre para quienes se unieron.",
    s2: "Publica cuando llegues.",
    s2sub: "Fotos y textos se abren a menos de {n} millas.",
    s2open: "Publica ya.",
    s2subOpen: "En este evento puedes publicar desde cualquier lugar.",
    s3: "Manda un spark.",
    s3sub: "En la foto de alguien. Solo esa persona lo ve.",
    joinToSeeSub: "Las fotos de este evento son para quienes se unieron.",
    joinEvent: "Unirme al evento",
    imGoing: "Voy a ir",
    shareStory: "Compartir en tu historia",
    linkCopied: "Link copiado. Agrégalo con el sticker de link.",
    shareFailed: "No se pudo crear la imagen. Intenta de nuevo.",
    joinFailed: "No se pudo unir al evento. Intenta de nuevo.",
    comment: "Comentar",
    attendeesTitle: "Asistentes ({n})",
    attendeesEmpty: "Aún no hay asistentes",
    attendeesLocked: "Únete al evento para ver quién está.",
    attendeesFar: "Solo la gente que está en el evento puede ver quién está.",
    watching: "Lo ves a {d} · participa cuando estés aquí",
    sparkSent: "Enviado. Solo esa persona lo ve.",
    sparkAlready: "Ya le mandaste un spark hoy",
    sparkLimit: "Ya usaste tus sparks de hoy",
    sparkLeft: (p) => (p.n === 1 ? "Enviado. Te queda 1 spark hoy." : `Enviado. Te quedan ${p.n} sparks hoy.`),
    noteTitle: "Agrega una nota",
    noteMsg: "Va con tu spark. Solo esa persona la ve.",
    noteSend: "Mandar spark",
    addNote: "Agregar nota",
    boostMe: "Boost",
    boosted: "Sales primero en la lista por 30 minutos.",
    boostOn: "Con boost",
    boostWait: "Tu próximo boost estará listo el {date}.",
    boostWaitSoon: "Tienes un boost por semana.",
    boostFar: "Únete al evento para usar boost.",
    listedBy: "Publicado por Danzo · No somos quien lo organiza",
    danzoNight: "Una noche de Danzo · La organiza Danzo",
    starts: "Empieza {when}",
    notStarted: "Ya puedes subir fotos y mandar sparks.",
    openAll: "Abierto para todos",
    openAllSub: "Los miembros pueden subir fotos y mandar sparks desde cualquier distancia, antes de que empiece. Solo tú ves esto.",
    openOn: "Abierto desde cualquier distancia",
    openFailed: "No se pudo cambiar. Inténtalo de nuevo.",
    nudgeHereTitle: "Ya estás aquí.",
    nudgeHereBody: "Sube una foto para que la gente de aquí te pueda mandar un spark.",
    nudgeAdd: "Agregar algo",
    nudgeNotNow: "Ahora no",
    nudgeAway: "Ya te uniste. Las fotos y los sparks se abren cuando llegues.",
    nudgeAwayPlus: "Ya te uniste. Con Danzo+ puedes subir fotos y mandar sparks desde cualquier lugar.",
    sparkFar: "Los sparks son para la gente que está en el evento",
    postFar: "Publicar es para quien está en el evento",
    memberOnly: "Para miembros",
    memberOnlySub: "Los miembros pueden unirse y ver qué está pasando.",
    sparkFailed: "No se pudo mandar el spark. Intenta de nuevo.",
    sendSpark: "Mandar un spark",
    sparkedPill: "Spark enviado",
    showMe: "Aparecer en esta lista",
    showMeHint: "Solo la gente de este evento puede ver la lista.",
  },
  de: {
    viewComments: (p) => (p.n === 1 ? "1 Kommentar ansehen" : `Alle ${p.n} Kommentare ansehen`),
    deleteTitle: "Post löschen",
    deleteConfirm: "Bist du sicher? Das kann nicht rückgängig gemacht werden.",
    cancel: "Abbrechen",
    delete: "Löschen",
    error: "Hoppla",
    deleteFailed: "Post konnte nicht gelöscht werden. Versuch es nochmal.",
    reportTitle: "Inhalt melden",
    reportWhy: "Warum meldest du das?",
    inappropriate: "Unangemessen",
    spam: "Spam",
    harassment: "Belästigung",
    reportFailed: "Meldung konnte nicht gesendet werden. Versuch es nochmal.",
    thanks: "Danke",
    reportSent: "Deine Meldung wurde gesendet",
    sharePrivate: "{emoji} {name}: du bist eingeladen! Code: {code}\n{url}",
    sharePublic: "{emoji} {name}: du bist eingeladen!\n{url}",
    permissionTitle: "Berechtigung nötig",
    permissionMsg: "Wir brauchen Zugriff auf deine Fotos, um das zu speichern",
    downloadFailed: (p) =>
      p.video
        ? "Das Video konnte nicht geladen werden. Versuch es nochmal."
        : "Das Foto konnte nicht geladen werden. Versuch es nochmal.",
    done: "Fertig",
    saved: (p) => (p.video ? "Video in deinen Fotos gespeichert" : "Foto in deinen Fotos gespeichert"),
    saveFailed: (p) => (p.video ? "Video konnte nicht gespeichert werden" : "Foto konnte nicht gespeichert werden"),
    mediaCount: (p) => `${p.n} ${p.n === 1 ? "Post" : "Posts"}`,
    bringTitle: "Allein unterwegs? Bring jemanden mit",
    bringBody: "Mit einem Freund reinzugehen ist leichter.",
    bringCta: "Freund einladen",
    sharePromptTitle: "Dein Event ist live. Schickst du es jemandem?",
    sharePromptShare: "Teilen",
    sharePromptLater: "Jetzt nicht",
    whoGoing: "Mit wem gehst du hin? Schick den Plan",
    ended: "Dieses Event ist vorbei",
    gone: "Dieses Event ist nicht verfügbar",
    codeLabel: "Code:",
    emptyTitle: "Noch nichts hier",
    emptySub: "Poste als Erster etwas",
    joinToSee: "Mach mit und sieh, was los ist",
    stepsTitle: "Wenn du mitmachst",
    seeWho: "Wer hingeht",
    membersGoing: "{n} Mitglieder gehen hin",
    s1: "Sieh, wer hingeht.",
    s1sub: "Die Liste ist für alle offen, die beigetreten sind.",
    s2: "Poste, wenn du da bist.",
    s2sub: "Fotos und Texte öffnen sich, sobald du weniger als {n} Meilen entfernt bist.",
    s2open: "Poste jetzt.",
    s2subOpen: "Bei diesem Event sind Fotos und Texte von überall aus offen.",
    s3: "Schick ein Spark.",
    s3sub: "Auf das Foto von jemandem. Nur diese Person sieht es.",
    joinToSeeSub: "Fotos von diesem Event sind für alle, die beigetreten sind.",
    joinEvent: "Event beitreten",
    imGoing: "Ich gehe hin",
    shareStory: "In deiner Story teilen",
    linkCopied: "Link kopiert. Füg ihn mit dem Link-Sticker hinzu.",
    shareFailed: "Das Bild konnte nicht erstellt werden. Versuch es nochmal.",
    joinFailed: "Beitritt zum Event fehlgeschlagen. Versuch es nochmal.",
    comment: "Kommentieren",
    attendeesTitle: "Wer hingeht ({n})",
    attendeesEmpty: "Noch niemand hier",
    attendeesLocked: "Tritt dem Event bei, um zu sehen, wer da ist.",
    attendeesFar: "Nur Leute beim Event sehen, wer da ist.",
    watching: "Du schaust aus {d} Entfernung zu · mach mit, wenn du da bist",
    sparkSent: "Gesendet. Nur diese Person sieht es.",
    sparkAlready: "Du hast dieser Person heute schon ein Spark geschickt",
    sparkLimit: "Deine Sparks für heute sind aufgebraucht",
    sparkLeft: (p) => (p.n === 1 ? "Gesendet. Noch 1 Spark heute Abend." : `Gesendet. Noch ${p.n} Sparks heute Abend.`),
    noteTitle: "Notiz hinzufügen",
    noteMsg: "Kommt mit deinem Spark. Nur diese Person sieht sie.",
    noteSend: "Spark senden",
    addNote: "Notiz hinzufügen",
    boostMe: "Boosten",
    boosted: "Du stehst 30 Minuten lang ganz oben auf der Liste.",
    boostOn: "Geboostet",
    boostWait: "Dein nächster Boost ist am {date} bereit.",
    boostWaitSoon: "Du hast einen Boost pro Woche.",
    boostFar: "Tritt dem Event bei, um zu boosten.",
    listedBy: "Gelistet von Danzo · Nicht der Veranstalter",
    danzoNight: "Ein Danzo-Abend · Veranstaltet von Danzo",
    starts: "Beginnt {when}",
    notStarted: "Fotos und Sparks sind jetzt offen.",
    openAll: "Offen für alle",
    openAllSub: "Mitglieder können schon vor Beginn aus jeder Entfernung posten und Sparks senden. Nur du siehst das.",
    openOn: "Offen aus jeder Entfernung",
    openFailed: "Konnte nicht geändert werden. Versuch es nochmal.",
    nudgeHereTitle: "Du bist da.",
    nudgeHereBody: "Poste ein Foto, damit dir die Leute hier ein Spark senden können.",
    nudgeAdd: "Etwas hinzufügen",
    nudgeNotNow: "Nicht jetzt",
    nudgeAway: "Du bist dabei. Fotos und Sparks öffnen sich, wenn du da bist.",
    nudgeAwayPlus: "Du bist dabei. Mit Danzo+ kannst du von überall posten und Sparks senden.",
    sparkFar: "Sparks sind für Leute beim Event",
    postFar: "Posten ist für Leute beim Event",
    memberOnly: "Für Mitglieder",
    memberOnlySub: "Mitglieder können beitreten und sehen, was los ist.",
    sparkFailed: "Spark konnte nicht gesendet werden. Versuch es nochmal.",
    sendSpark: "Spark senden",
    sparkedPill: "Spark gesendet",
    showMe: "Mich in dieser Liste zeigen",
    showMeHint: "Nur Leute bei diesem Event sehen die Liste.",
  },
  fr: {
    viewComments: (p) => (p.n === 1 ? "Voir 1 commentaire" : `Voir les ${p.n} commentaires`),
    deleteTitle: "Supprimer le post",
    deleteConfirm: "Tu es sûr ? C'est irréversible.",
    cancel: "Annuler",
    delete: "Supprimer",
    error: "Oups",
    deleteFailed: "Impossible de supprimer le post. Réessaie.",
    reportTitle: "Signaler le contenu",
    reportWhy: "Pourquoi tu le signales ?",
    inappropriate: "Inapproprié",
    spam: "Spam",
    harassment: "Harcèlement",
    reportFailed: "Impossible d'envoyer le signalement. Réessaie.",
    thanks: "Merci",
    reportSent: "Ton signalement a été envoyé",
    sharePrivate: "{emoji} {name} : tu es invité ! Code : {code}\n{url}",
    sharePublic: "{emoji} {name} : tu es invité !\n{url}",
    permissionTitle: "Autorisation requise",
    permissionMsg: "On a besoin d'accéder à tes photos pour enregistrer ceci",
    downloadFailed: (p) =>
      p.video
        ? "Impossible de télécharger la vidéo. Réessaie."
        : "Impossible de télécharger la photo. Réessaie.",
    done: "C'est fait",
    saved: (p) => (p.video ? "Vidéo enregistrée dans tes photos" : "Photo enregistrée dans tes photos"),
    saveFailed: (p) => (p.video ? "Impossible d'enregistrer la vidéo" : "Impossible d'enregistrer la photo"),
    mediaCount: (p) => `${p.n} ${p.n === 1 ? "post" : "posts"}`,
    bringTitle: "Tu y vas seul ? Viens avec quelqu'un",
    bringBody: "C'est plus facile d'arriver avec un ami.",
    bringCta: "Inviter un ami",
    sharePromptTitle: "Ton événement est en ligne. Tu l'envoies à quelqu'un ?",
    sharePromptShare: "Partager",
    sharePromptLater: "Pas maintenant",
    whoGoing: "Tu y vas avec qui ? Envoie le plan",
    ended: "Cet événement est terminé",
    gone: "Cet événement n'est pas disponible",
    codeLabel: "Code :",
    emptyTitle: "Rien pour l'instant",
    emptySub: "Sois le premier à poster quelque chose",
    joinToSee: "Rejoins pour voir ce qui se passe",
    stepsTitle: "Quand tu rejoins",
    seeWho: "Qui y va",
    membersGoing: "{n} membres y vont",
    s1: "Vois qui y va.",
    s1sub: "La liste s'ouvre à ceux qui ont rejoint.",
    s2: "Poste une fois sur place.",
    s2sub: "Photos et textes s'ouvrent dès que tu es à moins de {n} miles.",
    s2open: "Poste maintenant.",
    s2subOpen: "Pour cet événement, photos et textes sont ouverts de partout.",
    s3: "Envoie un spark.",
    s3sub: "Sur la photo de quelqu'un. Seule cette personne le voit.",
    joinToSeeSub: "Les photos de cet événement sont pour ceux qui ont rejoint.",
    joinEvent: "Rejoindre l'événement",
    imGoing: "J'y vais",
    shareStory: "Partager en story",
    linkCopied: "Lien copié. Ajoute-le avec le sticker lien.",
    shareFailed: "Impossible de créer l'image. Réessaie.",
    joinFailed: "Impossible de rejoindre l'événement. Réessaie.",
    comment: "Commenter",
    attendeesTitle: "Qui y va ({n})",
    attendeesEmpty: "Personne pour l'instant",
    attendeesLocked: "Rejoins l'événement pour voir qui est là.",
    attendeesFar: "Seules les personnes sur place voient qui est là.",
    watching: "Tu regardes à {d} · participe une fois sur place",
    sparkSent: "Envoyé. Seule cette personne le voit.",
    sparkAlready: "Tu lui as déjà envoyé un spark aujourd'hui",
    sparkLimit: "Tu as utilisé tes sparks du jour",
    sparkLeft: (p) => (p.n === 1 ? "Envoyé. Il te reste 1 spark ce soir." : `Envoyé. Il te reste ${p.n} sparks ce soir.`),
    noteTitle: "Ajoute un mot",
    noteMsg: "Il accompagne ton spark. Seule cette personne le voit.",
    noteSend: "Envoyer le spark",
    addNote: "Ajouter un mot",
    boostMe: "Me booster",
    boosted: "Tu es en tête de liste pendant 30 minutes.",
    boostOn: "Boosté",
    boostWait: "Ton prochain boost sera prêt le {date}.",
    boostWaitSoon: "Tu as un boost par semaine.",
    boostFar: "Rejoins l'événement pour booster.",
    listedBy: "Publié par Danzo · Pas l'organisateur",
    danzoNight: "Une soirée Danzo · Organisée par Danzo",
    starts: "Commence {when}",
    notStarted: "Photos et sparks sont ouverts.",
    openAll: "Ouvert à tous",
    openAllSub: "Les membres peuvent poster et envoyer des sparks de n'importe où, avant le début. Toi seul vois ceci.",
    openOn: "Ouvert à toute distance",
    openFailed: "Impossible de modifier. Réessaie.",
    nudgeHereTitle: "Tu es sur place.",
    nudgeHereBody: "Poste une photo pour que les gens ici puissent t'envoyer un spark.",
    nudgeAdd: "Ajouter quelque chose",
    nudgeNotNow: "Pas maintenant",
    nudgeAway: "C'est bon, tu es inscrit. Photos et sparks s'ouvrent à ton arrivée.",
    nudgeAwayPlus: "C'est bon, tu es inscrit. Avec Danzo+, tu peux poster et envoyer des sparks de partout.",
    sparkFar: "Les sparks sont pour les personnes sur place",
    postFar: "Poster, c'est pour les personnes sur place",
    memberOnly: "Pour les membres",
    memberOnlySub: "Les membres peuvent rejoindre et voir ce qui se passe.",
    sparkFailed: "Impossible d'envoyer le spark. Réessaie.",
    sendSpark: "Envoyer un spark",
    sparkedPill: "Spark envoyé",
    showMe: "M'afficher dans cette liste",
    showMeHint: "Seules les personnes à cet événement voient la liste.",
  },
  it: {
    viewComments: (p) => (p.n === 1 ? "Vedi 1 commento" : `Vedi tutti i ${p.n} commenti`),
    deleteTitle: "Elimina post",
    deleteConfirm: "Sei sicuro? Non si può annullare.",
    cancel: "Annulla",
    delete: "Elimina",
    error: "Ops",
    deleteFailed: "Impossibile eliminare il post. Riprova.",
    reportTitle: "Segnala contenuto",
    reportWhy: "Perché lo segnali?",
    inappropriate: "Inappropriato",
    spam: "Spam",
    harassment: "Molestie",
    reportFailed: "Impossibile inviare la segnalazione. Riprova.",
    thanks: "Grazie",
    reportSent: "La tua segnalazione è stata inviata",
    sharePrivate: "{emoji} {name}: sei invitato! Codice: {code}\n{url}",
    sharePublic: "{emoji} {name}: sei invitato!\n{url}",
    permissionTitle: "Serve un permesso",
    permissionMsg: "Ci serve l'accesso alle tue foto per salvarlo",
    downloadFailed: (p) =>
      p.video
        ? "Impossibile scaricare il video. Riprova."
        : "Impossibile scaricare la foto. Riprova.",
    done: "Fatto",
    saved: (p) => (p.video ? "Video salvato nelle tue foto" : "Foto salvata nelle tue foto"),
    saveFailed: (p) => (p.video ? "Impossibile salvare il video" : "Impossibile salvare la foto"),
    mediaCount: (p) => `${p.n} post`,
    bringTitle: "Vai da solo? Porta qualcuno",
    bringBody: "È più facile arrivare con un amico.",
    bringCta: "Invita un amico",
    sharePromptTitle: "Il tuo evento è online. Lo mandi a qualcuno?",
    sharePromptShare: "Condividi",
    sharePromptLater: "Non ora",
    whoGoing: "Con chi ci vai? Manda il piano",
    ended: "Questo evento è finito",
    gone: "Questo evento non è disponibile",
    codeLabel: "Codice:",
    emptyTitle: "Ancora niente qui",
    emptySub: "Pubblica tu per primo",
    joinToSee: "Partecipa per vedere cosa succede",
    stepsTitle: "Quando partecipi",
    seeWho: "Chi ci va",
    membersGoing: "{n} membri ci vanno",
    s1: "Vedi chi ci va.",
    s1sub: "La lista si apre a chi partecipa.",
    s2: "Pubblica quando arrivi.",
    s2sub: "Foto e testi si aprono quando sei a meno di {n} miglia.",
    s2open: "Pubblica ora.",
    s2subOpen: "Per questo evento foto e testi sono aperti da ovunque.",
    s3: "Manda uno spark.",
    s3sub: "Sulla foto di qualcuno. Lo vede solo quella persona.",
    joinToSeeSub: "Le foto di questo evento sono per chi partecipa.",
    joinEvent: "Partecipa all'evento",
    imGoing: "Ci vado",
    shareStory: "Condividi nella storia",
    linkCopied: "Link copiato. Aggiungilo con lo sticker link.",
    shareFailed: "Impossibile creare l'immagine. Riprova.",
    joinFailed: "Impossibile partecipare all'evento. Riprova.",
    comment: "Commenta",
    attendeesTitle: "Chi ci va ({n})",
    attendeesEmpty: "Ancora nessuno qui",
    attendeesLocked: "Partecipa all'evento per vedere chi c'è.",
    attendeesFar: "Solo chi è all'evento può vedere chi c'è.",
    watching: "Guardi da {d} di distanza · partecipa quando sei qui",
    sparkSent: "Inviato. Lo vede solo quella persona.",
    sparkAlready: "Gli hai già mandato uno spark oggi",
    sparkLimit: "Hai usato i tuoi sparks di oggi",
    sparkLeft: (p) => (p.n === 1 ? "Inviato. Ti resta 1 spark stasera." : `Inviato. Ti restano ${p.n} sparks stasera.`),
    noteTitle: "Aggiungi una nota",
    noteMsg: "Va con il tuo spark. La vede solo quella persona.",
    noteSend: "Invia spark",
    addNote: "Aggiungi nota",
    boostMe: "Boost",
    boosted: "Sei primo nella lista per 30 minuti.",
    boostOn: "Con boost",
    boostWait: "Il tuo prossimo boost sarà pronto il {date}.",
    boostWaitSoon: "Hai un boost a settimana.",
    boostFar: "Partecipa all'evento per usare il boost.",
    listedBy: "Pubblicato da Danzo · Non è l'organizzatore",
    danzoNight: "Una serata Danzo · Organizzata da Danzo",
    starts: "Inizia {when}",
    notStarted: "Foto e sparks sono già aperti.",
    openAll: "Aperto a tutti",
    openAllSub: "I membri possono pubblicare e mandare sparks da qualsiasi distanza, prima che inizi. Lo vedi solo tu.",
    openOn: "Aperto da qualsiasi distanza",
    openFailed: "Impossibile cambiarlo. Riprova.",
    nudgeHereTitle: "Sei qui.",
    nudgeHereBody: "Pubblica una foto così chi è qui può mandarti uno spark.",
    nudgeAdd: "Aggiungi qualcosa",
    nudgeNotNow: "Non ora",
    nudgeAway: "Ci sei. Foto e sparks si aprono quando arrivi.",
    nudgeAwayPlus: "Ci sei. Con Danzo+ puoi pubblicare e mandare sparks da ovunque.",
    sparkFar: "Gli sparks sono per chi è all'evento",
    postFar: "Pubblicare è per chi è all'evento",
    memberOnly: "Per i membri",
    memberOnlySub: "I membri possono partecipare e vedere cosa succede.",
    sparkFailed: "Impossibile mandare lo spark. Riprova.",
    sendSpark: "Manda uno spark",
    sparkedPill: "Spark inviato",
    showMe: "Mostrami in questa lista",
    showMeHint: "Solo chi è a questo evento può vedere la lista.",
  },
  pt: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentário" : `Ver os ${p.n} comentários`),
    deleteTitle: "Eliminar publicação",
    deleteConfirm: "Tens a certeza? Isto não pode ser desfeito.",
    cancel: "Cancelar",
    delete: "Eliminar",
    error: "Ups",
    deleteFailed: "Não foi possível eliminar a publicação. Tenta outra vez.",
    reportTitle: "Denunciar conteúdo",
    reportWhy: "Porque queres denunciar isto?",
    inappropriate: "Inapropriado",
    spam: "Spam",
    harassment: "Assédio",
    reportFailed: "Não foi possível enviar a denúncia. Tenta outra vez.",
    thanks: "Obrigado",
    reportSent: "A tua denúncia foi enviada",
    sharePrivate: "{emoji} {name}: estás convidado! Código: {code}\n{url}",
    sharePublic: "{emoji} {name}: estás convidado!\n{url}",
    permissionTitle: "Permissão necessária",
    permissionMsg: "Precisamos de acesso às tuas fotos para guardar isto",
    downloadFailed: (p) =>
      p.video
        ? "Não foi possível transferir o vídeo. Tenta outra vez."
        : "Não foi possível transferir a foto. Tenta outra vez.",
    done: "Feito",
    saved: (p) => (p.video ? "Vídeo guardado nas tuas fotos" : "Foto guardada nas tuas fotos"),
    saveFailed: (p) => (p.video ? "Não foi possível guardar o vídeo" : "Não foi possível guardar a foto"),
    mediaCount: (p) => `${p.n} ${p.n === 1 ? "publicação" : "publicações"}`,
    bringTitle: "Vais sozinho? Leva alguém",
    bringBody: "É mais fácil chegar com um amigo.",
    bringCta: "Convidar um amigo",
    sharePromptTitle: "O teu evento está no ar. Envias a alguém?",
    sharePromptShare: "Partilhar",
    sharePromptLater: "Agora não",
    whoGoing: "Com quem vais? Envia o plano",
    ended: "Este evento terminou",
    gone: "Este evento não está disponível",
    codeLabel: "Código:",
    emptyTitle: "Ainda não há nada",
    emptySub: "Sê o primeiro a publicar algo",
    joinToSee: "Junta-te para ver o que se passa",
    stepsTitle: "Quando te juntas",
    seeWho: "Quem vai",
    membersGoing: "{n} membros vão",
    s1: "Vê quem vai.",
    s1sub: "A lista abre para quem se juntou.",
    s2: "Publica quando chegares.",
    s2sub: "Fotos e textos abrem quando estiveres a menos de {n} milhas.",
    s2open: "Publica já.",
    s2subOpen: "Neste evento, fotos e textos estão abertos em qualquer lugar.",
    s3: "Envia um spark.",
    s3sub: "Na foto de alguém. Só essa pessoa o vê.",
    joinToSeeSub: "As fotos deste evento são para quem se juntou.",
    joinEvent: "Juntar-me ao evento",
    imGoing: "Eu vou",
    shareStory: "Partilhar na tua story",
    linkCopied: "Link copiado. Adiciona-o com o sticker de link.",
    shareFailed: "Não foi possível criar a imagem. Tenta outra vez.",
    joinFailed: "Não foi possível juntar-te ao evento. Tenta outra vez.",
    comment: "Comentar",
    attendeesTitle: "Quem vai ({n})",
    attendeesEmpty: "Ainda não está ninguém",
    attendeesLocked: "Junta-te ao evento para ver quem está.",
    attendeesFar: "Só quem está no evento pode ver quem está.",
    watching: "Estás a ver a {d} · participa quando estiveres aqui",
    sparkSent: "Enviado. Só essa pessoa o vê.",
    sparkAlready: "Já lhe enviaste um spark hoje",
    sparkLimit: "Já usaste os teus sparks de hoje",
    sparkLeft: (p) => (p.n === 1 ? "Enviado. Resta-te 1 spark esta noite." : `Enviado. Restam-te ${p.n} sparks esta noite.`),
    noteTitle: "Adiciona uma nota",
    noteMsg: "Vai com o teu spark. Só essa pessoa a vê.",
    noteSend: "Enviar spark",
    addNote: "Adicionar nota",
    boostMe: "Boost",
    boosted: "Ficas em primeiro na lista durante 30 minutos.",
    boostOn: "Com boost",
    boostWait: "O teu próximo boost fica pronto a {date}.",
    boostWaitSoon: "Tens um boost por semana.",
    boostFar: "Junta-te ao evento para usar o boost.",
    listedBy: "Publicado pelo Danzo · Não é o organizador",
    danzoNight: "Uma noite Danzo · Organizada pelo Danzo",
    starts: "Começa {when}",
    notStarted: "Fotos e sparks já estão abertos.",
    openAll: "Aberto a todos",
    openAllSub: "Os membros podem publicar e enviar sparks de qualquer distância, antes de começar. Só tu vês isto.",
    openOn: "Aberto a qualquer distância",
    openFailed: "Não foi possível alterar. Tenta outra vez.",
    nudgeHereTitle: "Já estás aqui.",
    nudgeHereBody: "Publica uma foto para que as pessoas aqui te possam enviar um spark.",
    nudgeAdd: "Adicionar algo",
    nudgeNotNow: "Agora não",
    nudgeAway: "Já estás dentro. Fotos e sparks abrem quando chegares.",
    nudgeAwayPlus: "Já estás dentro. Com o Danzo+ podes publicar e enviar sparks de qualquer lugar.",
    sparkFar: "Os sparks são para quem está no evento",
    postFar: "Publicar é para quem está no evento",
    memberOnly: "Para membros",
    memberOnlySub: "Os membros podem juntar-se e ver o que se passa.",
    sparkFailed: "Não foi possível enviar o spark. Tenta outra vez.",
    sendSpark: "Enviar um spark",
    sparkedPill: "Spark enviado",
    showMe: "Aparecer nesta lista",
    showMeHint: "Só quem está neste evento pode ver a lista.",
  },
});

const ICON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

function VideoPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });
  return (
    <VideoView
      style={styles.fullMedia}
      player={player}
      nativeControls
    />
  );
}

interface PedaPostRowProps {
  item: Post;
  userId: string | null;
  onOpenModal: (post: Post) => void;
  onToggleLike: (postId: string) => void;
  onDoubleTapLike: (postId: string) => void;
  onPressUser: (post: Post) => void;
  onMenu: (post: Post) => void;
  // ⚡ only for photos of other people, only when you're at the party
  canSpark: boolean;
  sparked: boolean;
  onSpark: (post: Post) => void;
}

const PedaPostRow = memo(function PedaPostRow({
  item,
  userId,
  onOpenModal,
  onToggleLike,
  onDoubleTapLike,
  onPressUser,
  onMenu,
  canSpark,
  sparked,
  onSpark,
}: PedaPostRowProps) {
  const photo = usePhotoRatio();
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);

  const heartStyle = useAnimatedStyle(() => ({
    opacity: heartOpacity.value,
    transform: [{ scale: heartScale.value }],
  }));

  const handleDoubleTap = useCallback(() => {
    heartScale.value = 0;
    heartOpacity.value = 1;
    heartScale.value = withSequence(
      withSpring(1.2, { damping: 12, stiffness: 220 }),
      withDelay(150, withTiming(0, { duration: 200 }))
    );
    heartOpacity.value = withDelay(400, withTiming(0, { duration: 150 }));
    onDoubleTapLike(item.id);
  }, [item.id, onDoubleTapLike, heartScale, heartOpacity]);

  const handleSingleTap = useCallback(() => {
    onOpenModal(item);
  }, [item, onOpenModal]);

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(250)
    .onEnd((_e, success) => {
      if (success) runOnJS(handleDoubleTap)();
    });

  const singleTap = Gesture.Tap().onEnd((_e, success) => {
    if (success) runOnJS(handleSingleTap)();
  });

  const tapGesture = Gesture.Exclusive(doubleTap, singleTap);

  return (
    <View style={styles.postCard}>
      <TouchableOpacity
        style={styles.postHeader}
        onPress={() => onPressUser(item)}
      >
        <Avatar
          username={item.profiles?.username ?? "?"}
          avatarUrl={item.profiles?.avatar_url}
          size="sm"
        />
        <Text style={styles.postUsername}>
          {item.profiles?.username}
          {item.profiles?.verified_at ? <>{" "}<VerifiedBadge size={13} /></> : null}
        </Text>
      </TouchableOpacity>
      <GestureDetector gesture={tapGesture}>
        <View>
          {item.media_type === "video" && !item.thumbnail_url ? (
            <View style={[styles.postImage, styles.videoPlaceholder]}>
              <Ionicons name="play-circle" size={48} color={colors.text} />
            </View>
          ) : (
            <Image
              // Photos load the full image (the thumbnail can be a 600 px copy that looks soft);
              // videos show their poster frame
              source={{ uri: item.media_type === "video" ? item.thumbnail_url || item.media_url : item.media_url }}
              style={[styles.postImage, { aspectRatio: photo.ratio }]}
              contentFit="cover"
              onLoad={photo.onLoad}
              placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
              placeholderContentFit="cover"
              transition={200}
            />
          )}
          {item.media_type === "video" && item.thumbnail_url && (
            <View style={styles.videoOverlay}>
              <Ionicons name="play-circle" size={40} color={colors.text} />
            </View>
          )}
          <Animated.View pointerEvents="none" style={[styles.heartBurst, heartStyle]}>
            <Ionicons name="heart" size={96} color={colors.text} />
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={styles.postActions}>
        <TouchableOpacity
          style={styles.actionBtnInline}
          onPress={() => onToggleLike(item.id)}
          hitSlop={ICON_HIT_SLOP}
        >
          <Ionicons
            name={item.liked_by_me ? "heart" : "heart-outline"}
            size={22}
            color={item.liked_by_me ? colors.error : colors.text}
          />
          {item.like_count > 0 && (
            <Text style={styles.actionCountInline}>
              {item.like_count}
            </Text>
          )}
        </TouchableOpacity>
        {canSpark && item.user_id !== userId && item.user_id !== OFFICIAL_ACCOUNT_ID && (
          <TouchableOpacity
            style={styles.actionBtnInline}
            onPress={() => onSpark(item)}
            hitSlop={ICON_HIT_SLOP}
            accessibilityLabel={t("sendSpark")}
          >
            <Ionicons
              name={sparked ? "flash" : "flash-outline"}
              size={22}
              color={colors.text}
            />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.menuBtnInline}
          onPress={() => onMenu(item)}
          hitSlop={ICON_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={a11y("more")}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
      {item.caption ? (
        <Text style={styles.postCaption}>
          <Text style={styles.postCaptionUser}>
            {item.profiles?.username}{" "}
          </Text>
          {item.caption}
        </Text>
      ) : null}
    </View>
  );
});

export default function PedaViewScreen() {
  // Live window size: changes when an iPhone Duo is folded or unfolded
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // created=1: just created here (share card once); src=share: opened from a
  // shared link (n=1: by someone who had just installed) (1.0.33)
  const { id, joined, created, src, n } = useLocalSearchParams<{ id: string; joined?: string; created?: string; src?: string; n?: string }>();
  const router = useRouter();
  const [peda, setPeda] = useState<Peda | null>(null);
  const [missing, setMissing] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAttendee, setIsAttendee] = useState(false);
  // Don't flash the Join button before we know if they already joined
  const [attendeeChecked, setAttendeeChecked] = useState(false);
  const [joining, setJoining] = useState(false);
  // ⚡ Spark
  const { profile: me } = useProfile();
  const [sparked, setSparked] = useState<Set<string>>(new Set());
  const [match, setMatch] = useState<{ id: string; username: string; avatar_url: string | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastSpark, setToastSpark] = useState(true);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  // Keep every on-screen counter equal to the real number of comments
  const applyCommentCount = useCallback((postId: string, count: number) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId && p.comment_count !== count ? { ...p, comment_count: count } : p))
    );
    setSelectedPost((prev) =>
      prev && prev.id === postId && prev.comment_count !== count ? { ...prev, comment_count: count } : prev
    );
  }, []);
  const [attendees, setAttendees] = useState<Profile[]>([]);
  const [attendeesVisible, setAttendeesVisible] = useState(false);
  // "+": photo/video or a written note
  const [postSheet, setPostSheet] = useState(false);
  const [myHidden, setMyHidden] = useState(false);
  const swipeY = useSharedValue(0);
  const bgOpacity = useSharedValue(1);
  const likeInFlight = useRef<Set<string>>(new Set());
  const postsRef = useRef<Post[]>([]);
  postsRef.current = posts;

  const openModal = useCallback((post: Post) => {
    setSelectedPost(post);
    setModalVisible(true);
    swipeY.value = 0;
    bgOpacity.value = 1;
  }, [swipeY, bgOpacity]);

  function dismissModal() {
    setModalVisible(false);
    setTimeout(() => {
      setSelectedPost(null);
      swipeY.value = 0;
      bgOpacity.value = 1;
    }, 100);
  }

  const panGesture = Gesture.Pan()
    .maxPointers(1)
    .activeOffsetY([-15, 15])
    .failOffsetX([-10, 10])
    .onUpdate((e) => {
      swipeY.value = e.translationY;
      bgOpacity.value = 1 - Math.min(Math.abs(e.translationY) / 300, 1) * 0.6;
    })
    .onEnd((e) => {
      if (Math.abs(e.translationY) > 120 || Math.abs(e.velocityY) > 500) {
        const dir = e.translationY > 0 ? 1 : -1;
        swipeY.value = withTiming(dir * screenHeight, { duration: 200 });
        bgOpacity.value = withTiming(0, { duration: 200 }, () => {
          runOnJS(dismissModal)();
        });
      } else {
        swipeY.value = withSpring(0);
        bgOpacity.value = withTiming(1, { duration: 150 });
      }
    });

  const swipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: swipeY.value }],
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: bgOpacity.value,
  }));

  const fetchPeda = useCallback(async () => {
    const { data, error } = await supabase
      .from("pedas")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (data) setPeda(data as Peda);
    // Gone, or a private event they haven't joined (no signal isn't "gone")
    setMissing(!data && !error);
  }, [id]);

  const fetchPosts = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("posts")
        .select(`*, profiles(${PROFILE_COLUMNS})`)
        .eq("peda_id", id)
        .eq("moderation_status", "approved")
        .order("created_at", { ascending: false });

      if (error || !data) return;

      const blocked = new Set<string>(await myHiddenPeople(user.id, false));
      const shown = data.filter((p: any) => !blocked.has(p.user_id));
      const postIds = shown.map((p: any) => p.id);
      let likedSet = new Set<string>();
      if (postIds.length > 0) {
        const { data: likes } = await supabase
          .from("likes")
          .select("post_id")
          .eq("user_id", user.id)
          .in("post_id", postIds);
        if (likes) likedSet = new Set(likes.map((l: any) => l.post_id));
      }

      setPosts(
        shown.map((p: any) => ({
          ...p,
          liked_by_me: likedSet.has(p.id),
        })) as Post[]
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchPeda(), fetchPosts()]);
    setRefreshing(false);
  }, [fetchPeda, fetchPosts]);

  // Only attendees can see who else is here (supabase-attendee-privacy.sql),
  // and each attendee can hide themselves from the list.
  async function fetchAttendees() {
    let { data, error }: { data: any[] | null; error: any } = await supabase
      .from("peda_attendees")
      .select("user_id, hidden, boosted_until, profiles:user_id(id, username, avatar_url, verified_at)")
      .eq("peda_id", id)
      .order("joined_at", { ascending: true });
    if (error) {
      // Backend without Danzo+ yet
      ({ data, error } = await supabase
        .from("peda_attendees")
        .select("user_id, hidden, profiles:user_id(id, username, avatar_url, verified_at)")
        .eq("peda_id", id)
        .order("joined_at", { ascending: true }));
    }
    if (error) {
      // Backend without the privacy migration yet
      ({ data } = await supabase
        .from("peda_attendees")
        .select("user_id, profiles:user_id(id, username, avatar_url, verified_at)")
        .eq("peda_id", id)
        .order("joined_at", { ascending: true }));
    }
    if (data) {
      // Danzo+ boost: boosted people first (30 min)
      const now = Date.now();
      const boosted = (r: any) => (r.boosted_until && new Date(r.boosted_until).getTime() > now ? 1 : 0);
      const rows = [...(data as any[])].sort((a, b) => boosted(b) - boosted(a));
      setMyHidden(!!rows.find((r) => r.user_id === userId)?.hidden);
      const blocked = new Set<string>(userId ? await myHiddenPeople(userId) : []);
      setAttendees(
        rows
          .filter((r) => !blocked.has(r.user_id))
          .filter((r) => !r.hidden || r.user_id === userId)
          .map((r) => r.profiles)
          .filter(Boolean) as Profile[]
      );
    }
  }

  async function toggleShowMe(show: boolean) {
    if (!userId) return;
    Haptics.selectionAsync();
    setMyHidden(!show);
    const { error } = await supabase
      .from("peda_attendees")
      .update({ hidden: !show })
      .eq("peda_id", id)
      .eq("user_id", userId);
    if (error) setMyHidden(show);
  }

  function showAttendees() {
    if (isAttendee && !here.here && !here.checking && !openAccess) {
      Alert.alert(peda?.name ?? "", t("attendeesFar"));
      return;
    }
    fetchAttendees();
    setAttendeesVisible(true);
  }

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data } = await supabase
          .from("peda_attendees")
          .select("user_id")
          .eq("peda_id", id)
          .eq("user_id", user.id)
          .maybeSingle();
        setIsAttendee(!!data);
        setAttendeeChecked(true);
      }
    })();
    fetchPeda();
    fetchPosts();
  }, [id, fetchPeda, fetchPosts]);

  useEffect(() => {
    const channel = supabase
      .channel(`peda-posts-${id}-${Date.now()}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "posts",
          filter: `peda_id=eq.${id}`,
        },
        () => fetchPosts()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, fetchPosts]);

  // Back from the camera (or another screen): show the new photo even if the
  // live connection is down
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      fetchPosts();
      fetchPeda();
    }, [fetchPosts, fetchPeda])
  );

  const applyLikeState = useCallback(
    (postId: string, liked: boolean, delta: number) => {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                liked_by_me: liked,
                like_count: Math.max(0, p.like_count + delta),
              }
            : p
        )
      );
      setSelectedPost((prev) =>
        prev && prev.id === postId
          ? {
              ...prev,
              liked_by_me: liked,
              like_count: Math.max(0, prev.like_count + delta),
            }
          : prev
      );
    },
    []
  );

  const toggleLike = useCallback(
    async (postId: string, likeOnly = false) => {
      const post = postsRef.current.find((p) => p.id === postId);
      if (!post) return;
      if (likeOnly && post.liked_by_me) return;
      if (likeInFlight.current.has(postId)) return;
      likeInFlight.current.add(postId);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const nextLiked = likeOnly ? true : !post.liked_by_me;
      const delta = nextLiked ? 1 : -1;
      applyLikeState(postId, nextLiked, delta);

      try {
        const { error } = await supabase.rpc("toggle_like", {
          target_post_id: postId,
        });
        if (error) throw error;
        if (nextLiked) notify(post.user_id, "like", { postId });
      } catch {
        applyLikeState(postId, !nextLiked, -delta);
      } finally {
        likeInFlight.current.delete(postId);
      }
    },
    [applyLikeState]
  );

  const handleToggleLike = useCallback(
    (postId: string) => {
      toggleLike(postId);
    },
    [toggleLike]
  );

  const handleDoubleTapLike = useCallback(
    (postId: string) => {
      toggleLike(postId, true);
    },
    [toggleLike]
  );

  const handleComment = useCallback((postId: string) => {
    setCommentPostId(postId);
  }, []);

  const handleRowMenu = useCallback(
    (post: Post) => handlePostMenu(post.id, post.user_id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId]
  );

  const handlePressUser = useCallback(
    (post: Post) => {
      if (post.user_id === userId) {
        goToTab(router, "/(tabs)/profile");
      } else {
        router.push(`/user/${post.user_id}`);
      }
    },
    [router, userId]
  );

  async function deletePost(postId: string) {
    Alert.alert(t("deleteTitle"), t("deleteConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase
            .from("posts")
            .delete()
            .eq("id", postId);
          if (error) {
            Alert.alert(t("error"), t("deleteFailed"));
            return;
          }
          setPosts((prev) => prev.filter((p) => p.id !== postId));
          dismissModal();
        },
      },
    ]);
  }

  function handlePostMenu(postId: string, postOwnerId: string) {
    const isOwn = postOwnerId === userId;
    if (isOwn) {
      deletePost(postId);
    } else {
      handleReport(postId);
    }
  }

  async function handleReport(postId: string) {
    Alert.alert(t("reportTitle"), t("reportWhy"), [
      {
        text: t("inappropriate"),
        onPress: () => submitReport(postId, "inappropriate"),
      },
      { text: t("spam"), onPress: () => submitReport(postId, "spam") },
      { text: t("harassment"), onPress: () => submitReport(postId, "harassment") },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  async function submitReport(targetId: string, reason: string) {
    if (!userId) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: userId,
      target_type: "post",
      target_id: targetId,
      reason,
    });
    if (error) {
      Alert.alert(t("error"), t("reportFailed"));
      return;
    }
    Alert.alert(t("thanks"), t("reportSent"));
  }

  // Links to the invite page on our site: WhatsApp/iMessage show a branded
  // preview, and the page opens the party in the app (or the App Store).
  async function handleShare() {
    if (!peda) return;
    const emoji = peda.emoji || "🎉";
    const isPrivate = peda.is_private && peda.invite_code;
    // Built by hand: React Native's URLSearchParams is incomplete
    const query = [
      ["id", peda.id],
      ["n", peda.name],
      ["e", emoji],
      ...(isPrivate ? [["c", peda.invite_code as string]] : []),
    ]
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join("&");
    const url = `https://jlucaslacy-oss.github.io/blackout-app/p/?${query}`;
    const message = isPrivate
      ? t("sharePrivate", { emoji, name: peda.name, code: peda.invite_code, url })
      : t("sharePublic", { emoji, name: peda.name, url });
    await Share.share({ message });
  }

  async function saveToGallery() {
    if (!selectedPost) return;
    const isVideo = selectedPost.media_type === "video";
    // Android: saving only, no access to the gallery (Google Play photo policy).
    // iOS keeps asking as before.
    const { status } = await MediaLibrary.requestPermissionsAsync(Platform.OS === "android");
    if (status !== "granted") {
      Alert.alert(
        t("permissionTitle"),
        t("permissionMsg")
      );
      return;
    }
    try {
      const url = selectedPost.media_url;
      const ext = isVideo ? "mp4" : "jpg";
      const localUri = FileSystem.cacheDirectory + `blackout_${Date.now()}.${ext}`;
      const result = await FileSystem.downloadAsync(url, localUri);
      if (result.status < 200 || result.status >= 300) {
        Alert.alert(
          t("error"),
          t("downloadFailed", { video: isVideo })
        );
        return;
      }
      await MediaLibrary.saveToLibraryAsync(result.uri);
      await FileSystem.deleteAsync(result.uri, { idempotent: true });
      Alert.alert(
        t("done"),
        t("saved", { video: isVideo })
      );
    } catch {
      Alert.alert(
        t("error"),
        t("saveFailed", { video: isVideo })
      );
    }
  }

  const isExpired = peda
    ? new Date(peda.expires_at).getTime() < Date.now()
    : false;

  // Here (joined + within the event radius, lib/here.ts) vs watching from afar
  const here = useHere((peda as any)?.location, isAttendee && !isExpired);
  // James's per-event switch (1.0.19): no distance check for photos, sparks
  // and the attendee list. The server enforces the same (send_spark).
  const openAccess = !!(peda as any)?.open_access;
  const [isAdmin, setIsAdmin] = useState(false);
  const [savingOpen, setSavingOpen] = useState(false);
  useEffect(() => {
    if (!userId) return;
    supabase.rpc("is_danzo_admin").then(({ data }) => setIsAdmin(data === true));
  }, [userId]);
  async function toggleOpenAccess(on: boolean) {
    if (!peda || savingOpen) return;
    Haptics.selectionAsync();
    setSavingOpen(true);
    setPeda((cur: any) => (cur ? { ...cur, open_access: on } : cur));
    const { data, error } = await supabase.rpc("set_open_access", { p_peda: peda.id, p_on: on });
    setSavingOpen(false);
    if (error || data !== true) {
      setPeda((cur: any) => (cur ? { ...cur, open_access: !on } : cur));
      Alert.alert(peda.name, t("openFailed"));
    }
  }
  const plus = usePlus();
  const upcoming = isUpcoming(peda?.starts_at);
  const member = useMembership();
  const canJoin = member.canParticipate && attendeeChecked && !isAttendee && !!peda && !peda.is_private && !isExpired;

  // Right after joining, tell them what they can do from where they are
  const [justJoined, setJustJoined] = useState(joined === "1");
  const [joinNudge, setJoinNudge] = useState<JoinNudge | null>(null);
  useEffect(() => {
    if (!justJoined || !isAttendee || !peda || !userId || isExpired) return;
    setJustJoined(false);
    decideJoinNudge({
      userId,
      pedaId: peda.id,
      location: (peda as any).location,
      upcoming,
      plusActive: plus.info.anywhere || openAccess,
    }).then(setJoinNudge);
  }, [justJoined, isAttendee, peda, userId, isExpired, upcoming, plus.info.anywhere, openAccess]);
  useEffect(() => {
    if (!joinNudge || joinNudge === "here") return;
    const timer = setTimeout(() => setJoinNudge(null), 5000);
    return () => clearTimeout(timer);
  }, [joinNudge]);

  // Just joined: bring someone (once per event, after the first message)
  // 1.0.33: no window, one line "Who are you going with?" that opens WhatsApp.
  // Shown once per event; leaving without tapping it counts as ignored.
  const [bringCard, setBringCard] = useState(false);
  const whoPending = useRef(false);
  useEffect(() => () => {
    if (whoPending.current) whoGoingIgnored();
  }, []);
  // It doesn't stay in the way: gone after 20 s (still counts as ignored)
  useEffect(() => {
    if (!bringCard) return;
    const timer = setTimeout(() => setBringCard(false), 20000);
    return () => clearTimeout(timer);
  }, [bringCard]);
  const joinedNow = useRef(false);
  useEffect(() => {
    if (justJoined) joinedNow.current = true;
    if (!joinedNow.current || justJoined || !isAttendee || joinNudge || !peda || isExpired || peda.is_private) return;
    const timer = setTimeout(async () => {
      joinedNow.current = false;
      if (!(await whoGoingDue(peda.id))) return;
      logFunnel("who_going_shown", peda.id);
      whoPending.current = true;
      setBringCard(true);
    }, 1500);
    return () => clearTimeout(timer);
  }, [justJoined, isAttendee, joinNudge, peda, isExpired]);

  useEffect(() => {
    if (peda?.id) logFunnel("event_view", peda.id);
  }, [peda?.id]);

  // The paywall is a router screen: close our own modals first so it isn't
  // hidden behind them.
  function openPlus(reason: "limit" | "note" | "boost") {
    setAttendeesVisible(false);
    if (modalVisible) dismissModal();
    setTimeout(() => router.push(`/plus?reason=${reason}`), 350);
  }

  useEffect(() => {
    if (!posts.length) return;
    // Merge with what's on screen: a refresh must never un-mark a sent spark
    sparkedPostIds(posts.map((p) => p.id)).then((ids) => {
      if (ids) setSparked((prev) => new Set([...prev, ...ids]));
    });
  }, [posts]);

  // Opened from a link or a push: join right here
  async function joinEvent() {
    if (!peda || !userId || joining) return;
    setJoining(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { error } = await supabase
      .from("peda_attendees")
      .upsert({ peda_id: peda.id, user_id: userId });
    setJoining(false);
    if (error) {
      logFunnel("event_join_error", peda.id, error.code || "fail");
      Alert.alert(t("error"), t("joinFailed"));
      return;
    }
    logFunnel("event_join", peda.id, src === "share" ? "share" : "event");
    setIsAttendee(true);
    setJustJoined(true);
    fetchPeda();
    fetchPosts();
    const point = parsePoint((peda as any).location);
    if (point) {
      announceParty(
        { id: peda.id, name: peda.name, lat: point.lat, lng: point.lng, is_private: peda.is_private, starts_at: peda.starts_at, created_by: peda.created_by },
        "joined"
      );
    }
  }

  // Real count for people who haven't joined: paying members, from 5 up
  const [members, setMembers] = useState<number | null>(null);
  useEffect(() => {
    if (id) memberCount(String(id)).then(setMembers);
  }, [id, isAttendee]);

  // "I'm going" card for Instagram Stories (1.0.17)
  const [shareCard, setShareCard] = useState<ShareCardData | null>(null);
  const [sharing, setSharing] = useState(false);
  async function shareStory() {
    if (!peda || sharing) return;
    setSharing(true);
    logFunnel("share_event_tap", peda.id);
    setShareCard(await buildShareCard(peda));
  }
  const onCardCaptured = useCallback(
    async (uri: string | null) => {
      setShareCard(null);
      if (!uri || !peda) {
        setSharing(false);
        showToast(t("shareFailed"), false);
        return;
      }
      const link = shareLink(peda.id);
      // Say the link is copied before Instagram takes over the screen
      copyText(link);
      showToast(t("linkCopied"), false);
      await new Promise((r) => setTimeout(r, 1200));
      const opened = await shareToInstagramStories(uri, FB_APP_ID, link);
      if (opened) {
        logFunnel("share_event_done", peda.id);
      } else {
        // No Instagram: the system share sheet with the image
        try {
          const res = await Share.share({ url: uri });
          if (res.action === Share.sharedAction) logFunnel("share_event_done", peda.id);
        } catch {}
      }
      setSharing(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [peda]
  );

  // 1.0.33: opened from a shared link
  const loggedShareOpen = useRef(false);
  useEffect(() => {
    if (src !== "share" || !id || loggedShareOpen.current) return;
    loggedShareOpen.current = true;
    logFunnel("share_link_opened", String(id), n === "1" ? "new" : "app");
  }, [src, id, n]);

  // 1.0.33: right after creating it, one screen with the card ready to share.
  // "Not now" and it never comes back for this event; the share icon stays.
  const [promptCard, setPromptCard] = useState<ShareCardData | null>(null);
  const [promptUri, setPromptUri] = useState<string | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const promptChecked = useRef(false);
  useEffect(() => {
    if (created !== "1" || promptChecked.current || !peda || !userId) return;
    promptChecked.current = true;
    if (peda.created_by !== userId || peda.is_private || isExpired) return;
    (async () => {
      if (!(await sharePromptDue(peda.id))) return;
      setPromptCard(await buildShareCard(peda));
    })().catch(() => {});
  }, [created, peda, userId, isExpired]);
  const onPromptCaptured = useCallback(
    (uri: string | null) => {
      setPromptCard(null);
      if (!uri || !peda) return;
      setPromptUri(uri);
      setPromptOpen(true);
      logFunnel("share_prompt_shown", peda.id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [peda?.id]
  );
  async function sharePrompt() {
    if (!peda || !promptUri) return;
    logFunnel("share_prompt_tapped", peda.id);
    const link = shareLink(peda.id);
    // The link is on the clipboard too, for the Instagram link sticker
    copyText(link);
    setPromptOpen(false);
    await new Promise((r) => setTimeout(r, 350));
    try {
      const res = await Share.share({ url: promptUri, message: `${peda.name} ${link}` });
      if (res.action === Share.sharedAction) logFunnel("share_prompt_done", peda.id);
    } catch {}
  }
  function skipPrompt() {
    if (peda) logFunnel("share_prompt_skip", peda.id);
    setPromptOpen(false);
  }

  function showToast(text: string, spark = true) {
    setToastSpark(spark);
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }

  const handleSpark = useCallback(
    async (post: Post, note?: string) => {
      // Sparks are only for people at the event
      const far = !here.coords || !here.here;
      if (far && !plus.info.anywhere && !openAccess) {
        showToast(t("sparkFar"));
        return;
      }
      // Out of sparks tonight: straight to Danzo+
      if (plus.info.enabled && !plus.info.active && plus.info.sparksLimit != null
          && plus.info.sparksUsed >= plus.info.sparksLimit) {
        openPlus("limit");
        return;
      }
      if (sparked.has(post.id)) {
        showToast(t("sparkAlready"));
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setSparked((prev) => new Set(prev).add(post.id));
      logFunnel("spark_start", peda?.id);
      const result = await sendSpark(post.id, post.user_id, here.coords ?? { latitude: 0, longitude: 0 }, note);
      logFunnel("spark_done", peda?.id, result);
      if (result === "sent") {
        const limit = plus.info.enabled ? plus.info.sparksLimit : null;
        const left = limit != null ? limit - plus.info.sparksUsed - 1 : null;
        showToast(left != null && left >= 0 ? t("sparkLeft", { n: left }) : t("sparkSent"));
        plus.refresh();
      }
      else if (result === "matched") {
        plus.refresh();
        setMatch({
          id: post.user_id,
          username: post.profiles?.username ?? "",
          avatar_url: post.profiles?.avatar_url ?? null,
        });
      } else {
        if (result !== "already") {
          setSparked((prev) => {
            const next = new Set(prev);
            next.delete(post.id);
            return next;
          });
        }
        if (result === "limit" && plus.info.enabled && !plus.info.active) {
          openPlus("limit");
          return;
        }
        showToast(
          result === "already" ? t("sparkAlready")
          : result === "limit" ? t("sparkLimit")
          : result === "not_here" ? t("sparkFar")
          : t("sparkFailed")
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [here.coords, here.here, sparked, plus.info, modalVisible, openAccess]
  );

  // Danzo+: a note with the spark (free users see what it is)
  function sparkWithNote(post: Post) {
    if (!plus.info.active) {
      openPlus("note");
      return;
    }
    if (sparked.has(post.id)) {
      showToast(t("sparkAlready"));
      return;
    }
    Alert.prompt(
      t("noteTitle"),
      t("noteMsg"),
      [
        { text: t("cancel"), style: "cancel" },
        { text: t("noteSend"), onPress: (text?: string) => handleSpark(post, text ?? "") },
      ],
      "plain-text"
    );
  }

  async function boostMe() {
    if (!plus.info.active) {
      openPlus("boost");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const { data } = await supabase.rpc("boost_at_party", { p_peda: id });
    if (data === "boosted") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMyHidden(false);
      Alert.alert(t("boostOn"), t("boosted"));
      plus.refresh();
      fetchAttendees();
    } else if (data === "wait" && !plus.info.nextBoostAt) {
      Alert.alert(t("boostOn"), t("boostWaitSoon"));
    } else if (data === "wait" && plus.info.nextBoostAt) {
      const date = new Date(plus.info.nextBoostAt).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
      Alert.alert(t("boostOn"), t("boostWait", { date }));
    } else if (data === "not_here") {
      Alert.alert(t("boostOn"), t("boostFar"));
    }
  }

  async function openMatchChat() {
    if (!match) return;
    const other = match.id;
    setMatch(null);
    const conversationId = await startConversation(other);
    if (conversationId) router.push(`/messages/${conversationId}`);
  }

  const renderHeader = () => (
    <View style={styles.headerContent}>
      <View style={styles.pedaMeta}>
        <Text style={styles.pedaName}>{peda?.name ?? (missing ? t("gone") : "")}</Text>
        {peda && !upcoming && <TimeLeft expiresAt={peda.expires_at} />}
      </View>

      {peda?.danzo_night ? (
        <Text style={styles.listedBy}>{t("danzoNight")}</Text>
      ) : peda?.created_by === OFFICIAL_ACCOUNT_ID ? (
        <Text style={styles.listedBy}>{t("listedBy")}</Text>
      ) : null}

      {peda && upcoming && (
        <View style={styles.upcomingBox}>
          <Ionicons name="time-outline" size={16} color={colors.text} />
          <View style={{ flex: 1 }}>
            <Text style={styles.upcomingTitle}>{t("starts", { when: formatStart(peda.starts_at) })}</Text>
            <Text style={styles.upcomingSub}>{t("notStarted")}</Text>
          </View>
        </View>
      )}

      {isAdmin && peda && !isExpired && (
        <View style={styles.openRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.showMeText}>{t("openAll")}</Text>
            <Text style={styles.showMeHint}>{t("openAllSub")}</Text>
          </View>
          <Switch
            value={openAccess}
            onValueChange={toggleOpenAccess}
            disabled={savingOpen}
            trackColor={{ true: colors.text, false: colors.border }}
            thumbColor={colors.background}
            accessibilityLabel={t("openAll")}
          />
        </View>
      )}
      {!isAdmin && openAccess && !isExpired && (
        <Text style={styles.listedBy}>{t("openOn")}</Text>
      )}

      {peda ? (
      <View style={styles.stats}>
        <TouchableOpacity
          style={styles.stat}
          onPress={showAttendees}
          hitSlop={ICON_HIT_SLOP}
        >
          <Ionicons name="people" size={18} color={colors.accent} />
          {/* Small crowds read as empty: attendees see the list, others see no number */}
          <Text style={[styles.statText, styles.statLink]}>
            {isAttendee ? peda?.attendee_count ?? 0 : members != null ? t("membersGoing", { n: members }) : t("seeWho")}
          </Text>
        </TouchableOpacity>
        {isAttendee && (
          <Text style={styles.statText}>{t("mediaCount", { n: posts.length })}</Text>
        )}
      </View>
      ) : null}

      {isExpired && (
        <View style={styles.expiredBadge}>
          <Ionicons name="time-outline" size={14} color={colors.textMuted} />
          <Text style={styles.expiredText}>{t("ended")}</Text>
        </View>
      )}

      {peda?.is_private && peda.invite_code && (
        <View style={styles.codeRow}>
          <Text style={styles.codeLabel}>{t("codeLabel")}</Text>
          <Text style={styles.code}>{peda.invite_code}</Text>
        </View>
      )}
    </View>
  );

  const renderPost = useCallback(
    ({ item }: { item: Post }) => (
      <PedaPostRow
        item={item}
        userId={userId}
        onOpenModal={openModal}
        onToggleLike={handleToggleLike}
        onDoubleTapLike={handleDoubleTapLike}
        canSpark={!isExpired}
        sparked={sparked.has(item.id)}
        onSpark={handleSpark}
        onPressUser={handlePressUser}
        onMenu={handleRowMenu}
      />
    ),
    [
      userId,
      openModal,
      handleToggleLike,
      handleDoubleTapLike,
      isExpired,
      upcoming,
      sparked,
      handleSpark,
      handlePressUser,
      handleRowMenu,
    ]
  );

  const keyExtractor = useCallback((item: Post) => item.id, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => goBack(router)}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={a11y("back")}
          >
            <Ionicons name="chevron-back" size={28} color={colors.text} />
          </TouchableOpacity>
          {peda ? (
          <TouchableOpacity onPress={handleShare} hitSlop={ICON_HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("share")}>
            <Ionicons name="share-outline" size={24} color={colors.text} />
          </TouchableOpacity>
          ) : null}
        </View>

        <FlatList
          data={loading ? [] : posts}
          keyExtractor={keyExtractor}
          ListHeaderComponent={renderHeader}
          renderItem={renderPost}
          // Room for the floating camera button over the last post
          contentContainerStyle={{ paddingBottom: 120 }}
          windowSize={5}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            loading ? null : canJoin ? (
              <View style={styles.steps}>
                <Text style={styles.stepsTitle} accessibilityRole="header">{t("stepsTitle")}</Text>
                {(["s1", "s2", "s3"] as const).map((k) => (
                  <View key={k} style={styles.stepRow}>
                    <Text style={styles.stepTitle}>{t(openAccess && k === "s2" ? "s2open" : k)}</Text>
                    <Text style={styles.stepSub}>{t(openAccess && k === "s2" ? "s2subOpen" : (`${k}sub` as "s1sub"), { n: hereRadiusMiles() })}</Text>
                  </View>
                ))}
              </View>
            ) : missing ? null : (
              <View style={styles.emptyContainer}>
                <Ionicons
                  name="camera-outline"
                  size={48}
                  color={colors.textDimmer}
                />
                <Text style={styles.emptyText}>
                  {!member.canParticipate ? t("memberOnly") : canJoin ? t("joinToSee") : t("emptyTitle")}
                </Text>
                <Text style={styles.emptySubtext}>
                  {!member.canParticipate ? t("memberOnlySub") : canJoin ? t("joinToSeeSub") : t("emptySub")}
                </Text>
              </View>
            )
          }
        />

        <MemberBanner bottom={Math.max(insets.bottom, spacing.lg) + spacing.sm} />

        {canJoin && (
          <TouchableOpacity
            style={[styles.joinBtn, { bottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}
            onPress={joinEvent}
            disabled={joining}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {joining ? (
              <ActivityIndicator color={colors.background} />
            ) : (
              <Text style={styles.joinBtnText}>{upcoming ? t("imGoing") : t("joinEvent")}</Text>
            )}
          </TouchableOpacity>
        )}

        {member.canParticipate && isAttendee && !isExpired && upcoming && !peda?.is_private && (
          <TouchableOpacity
            style={[styles.joinBtn, { bottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}
            onPress={shareStory}
            disabled={sharing}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {sharing ? (
              <ActivityIndicator color={colors.background} />
            ) : (
              <Text style={styles.joinBtnText}>{t("shareStory")}</Text>
            )}
          </TouchableOpacity>
        )}

        {member.canParticipate && isAttendee && !isExpired && !upcoming && !peda?.is_private && joinNudge !== "here" && (
          <TouchableOpacity
            style={styles.shareFab}
            onPress={shareStory}
            disabled={sharing}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t("shareStory")}
          >
            {sharing ? (
              <ActivityIndicator color={colors.text} />
            ) : (
              <Ionicons name="share-outline" size={24} color={colors.text} />
            )}
          </TouchableOpacity>
        )}

        {shareCard && <ShareCard data={shareCard} onCaptured={onCardCaptured} />}
        {promptCard && <ShareCard data={promptCard} onCaptured={onPromptCaptured} />}

        <Modal visible={promptOpen} animationType="fade" transparent onRequestClose={skipPrompt}>
          <View style={styles.promptOverlay}>
            <View style={[styles.promptSheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}>
              <Text style={styles.promptTitle}>{t("sharePromptTitle")}</Text>
              {promptUri && (
                <Image
                  source={{ uri: promptUri }}
                  style={[styles.promptImage, { height: Math.min(screenHeight * 0.5, 470) }]}
                  contentFit="contain"
                  accessibilityIgnoresInvertColors
                />
              )}
              <Button title={t("sharePromptShare")} onPress={sharePrompt} style={styles.promptBtn} />
              <TouchableOpacity onPress={skipPrompt} style={styles.promptLater} accessibilityRole="button">
                <Text style={styles.promptLaterText}>{t("sharePromptLater")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {member.canParticipate && isAttendee && !isExpired && joinNudge !== "here" && (
          <TouchableOpacity
            style={[
              styles.cameraFab,
              // Before it starts the full-width "Share to your story" button sits at the bottom
              upcoming && !peda?.is_private && { bottom: Math.max(insets.bottom, spacing.lg) + spacing.sm + 54 + spacing.lg },
            ]}
            onPress={() => {
              // Photos are only for people at the event
              if (!here.here && !here.checking && !plus.info.anywhere && !openAccess) {
                showToast(t("postFar"));
                return;
              }
              setPostSheet(true);
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={a11y("addPost")}
          >
            <Ionicons name="add" size={34} color={colors.background} />
          </TouchableOpacity>
        )}

        <PostChoiceSheet
          visible={postSheet}
          onClose={() => setPostSheet(false)}
          onPick={(kind) => {
            setPostSheet(false);
            router.push(`/camera?pedaId=${id}${openAccess ? "&open=1" : ""}${kind === "text" ? "&start=text" : ""}`);
          }}
        />


        {joinNudge && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(220)}
            style={[styles.joinNudge, { bottom: insets.bottom + (joinNudge === "here" ? spacing.lg : 96) }]}
            accessibilityLiveRegion="polite"
          >
            {joinNudge === "here" ? (
              <>
                <Text style={styles.joinNudgeTitle}>{t("nudgeHereTitle")}</Text>
                <Text style={styles.joinNudgeBody}>{t("nudgeHereBody")}</Text>
                <View style={styles.joinNudgeActions}>
                  <Button
                    title={t("nudgeAdd")}
                    compact
                    style={styles.joinNudgeBtn}
                    onPress={() => {
                      setJoinNudge(null);
                      setPostSheet(true);
                    }}
                  />
                  <TouchableOpacity
                    style={styles.joinNudgeLater}
                    onPress={() => setJoinNudge(null)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.joinNudgeLaterText}>{t("nudgeNotNow")}</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <Text style={styles.joinNudgeBody}>
                {t(joinNudge === "upcoming" ? "notStarted" : joinNudge === "away_plus" ? "nudgeAwayPlus" : "nudgeAway")}
              </Text>
            )}
          </Animated.View>
        )}

        {bringCard && !joinNudge && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(220)}
            style={[styles.bringCard, { bottom: Math.max(insets.bottom, spacing.lg) + spacing.sm + (upcoming && !peda?.is_private ? 54 + spacing.lg + 84 : 84) }]}
          >
            <TouchableOpacity
              style={styles.whoGoing}
              activeOpacity={0.85}
              accessibilityRole="button"
              onPress={async () => {
                if (!peda) return;
                whoPending.current = false;
                whoGoingTapped();
                logFunnel("who_going_tapped", peda.id);
                setBringCard(false);
                await sendPlan(peda);
              }}
            >
              <Ionicons name="logo-whatsapp" size={20} color={colors.text} />
              <Text style={styles.whoGoingText} numberOfLines={2}>{t("whoGoing")}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </Animated.View>
        )}

        {toast && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(220)}
            style={[styles.toast, { bottom: insets.bottom + 96 }]}
            pointerEvents="none"
          >
            <View style={styles.toastRow}>
              {toastSpark && <SparkIcon size={16} bare />}
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          </Animated.View>
        )}

        <MatchModal
          visible={!!match}
          me={me ? { username: me.username, avatar_url: me.avatar_url } : null}
          other={match}
          party={peda?.name}
          onMessage={openMatchChat}
          onClose={() => setMatch(null)}
        />

        <Modal visible={modalVisible} animationType="none" transparent onRequestClose={dismissModal}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <Animated.View style={[styles.modalOverlay, overlayStyle]}>
              <SafeAreaView style={styles.modalSafe}>
                {selectedPost && (
                  <View style={[styles.modalTopRight, { top: insets.top + spacing.sm }]}>
                    <TouchableOpacity
                      onPress={saveToGallery}
                      hitSlop={ICON_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={a11y("save")}
                    >
                      <Ionicons name="download-outline" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handlePostMenu(selectedPost.id, selectedPost.user_id)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      accessibilityRole="button"
                      accessibilityLabel={a11y("more")}
                    >
                      <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                )}
                <GestureDetector gesture={panGesture}>
                  <Animated.View style={[{ flex: 1 }, swipeStyle]}>
                {selectedPost?.media_type === "video" ? (
                  <VideoPlayer uri={selectedPost.media_url} />
                ) : (
                  <PinchZoom style={styles.fullMedia}>
                    <Image
                      source={{ uri: selectedPost?.media_url }}
                      style={styles.fullMedia}
                      contentFit="contain"
                      placeholder={selectedPost?.blur_data ? { uri: selectedPost.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                      placeholderContentFit="contain"
                      transition={300}
                    />
                  </PinchZoom>
                )}

                {selectedPost && (
                  <View style={styles.igBar}>
                    {!isExpired && selectedPost.user_id !== userId && selectedPost.user_id !== OFFICIAL_ACCOUNT_ID ? (
                      <>
                      <TouchableOpacity
                        style={styles.igCommentPill}
                        onPress={() => handleSpark(selectedPost)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.sparkPillRow}>
                          <SparkIcon size={18} />
                          <Text style={styles.igCommentPillText}>
                            {sparked.has(selectedPost.id) ? t("sparkedPill") : t("sendSpark")}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      {plus.info.enabled && !sparked.has(selectedPost.id) && (
                        <TouchableOpacity
                          style={styles.noteBtn}
                          onPress={() => sparkWithNote(selectedPost)}
                          hitSlop={ICON_HIT_SLOP}
                          accessibilityLabel={t("addNote")}
                        >
                          <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.text} />
                        </TouchableOpacity>
                      )}
                      </>
                    ) : (
                      <View style={{ flex: 1 }} />
                    )}
                    <TouchableOpacity
                      style={styles.igHeart}
                      onPress={() => toggleLike(selectedPost.id)}
                      hitSlop={ICON_HIT_SLOP}
                    >
                      <Ionicons
                        name={
                          selectedPost.liked_by_me
                            ? "heart"
                            : "heart-outline"
                        }
                        size={30}
                        color={
                          selectedPost.liked_by_me
                            ? colors.error
                            : colors.text
                        }
                      />
                      {selectedPost.like_count > 0 && (
                        <Text style={styles.actionCount}>
                          {selectedPost.like_count}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
                  </Animated.View>
                </GestureDetector>
              </SafeAreaView>

            </Animated.View>
          </GestureHandlerRootView>
        </Modal>

        {/* Attendees modal */}
        <Modal visible={attendeesVisible} animationType="slide" transparent onRequestClose={() => setAttendeesVisible(false)}>
          <View style={styles.attendeesOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setAttendeesVisible(false)}
            />
            <View style={styles.attendeesSheet}>
              <View style={styles.attendeesHandle} />
              <Text style={styles.attendeesTitle}>
                {t("attendeesTitle", { n: peda?.attendee_count ?? 0 })}
              </Text>
              {isAttendee && (
                <View style={styles.showMeRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.showMeText}>{t("showMe")}</Text>
                    <Text style={styles.showMeHint}>{t("showMeHint")}</Text>
                  </View>
                  <Switch
                    value={!myHidden}
                    onValueChange={toggleShowMe}
                    trackColor={{ true: colors.text, false: colors.border }}
                    thumbColor={colors.background}
                  />
                </View>
              )}
              {isAttendee && plus.info.enabled && !isExpired && (
                <TouchableOpacity style={styles.boostRow} onPress={boostMe} activeOpacity={0.8}>
                  <View style={styles.boostIcon}>
                    <Ionicons name="trending-up" size={16} color={colors.background} />
                  </View>
                  <Text style={styles.showMeText}>{t("boostMe")}</Text>
                  <Text style={styles.boostPlus}>Danzo+</Text>
                </TouchableOpacity>
              )}
              {!isAttendee ? (
                <Text style={styles.attendeesEmpty}>{t("attendeesLocked")}</Text>
              ) : (
              <FlatList
                data={attendees}
                keyExtractor={(item) => item.id}
                style={styles.attendeesList}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.attendeeRow}
                    onPress={() => {
                      setAttendeesVisible(false);
                      if (item.id === userId) {
                        goToTab(router, "/(tabs)/profile");
                      } else {
                        router.push(`/user/${item.id}`);
                      }
                    }}
                  >
                    <Avatar
                      username={item.username}
                      avatarUrl={item.avatar_url}
                      size="sm"
                    />
                    <Text style={styles.attendeeName}>
                      {item.username}
                      {item.verified_at ? <>{" "}<VerifiedBadge size={13} /></> : null}
                    </Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.attendeesEmpty}>{t("attendeesEmpty")}</Text>
                }
              />
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  headerContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  listedBy: { color: colors.textMuted, fontSize: fonts.caption, marginTop: spacing.sm },
  openRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  upcomingBox: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    marginTop: spacing.md,
  },
  upcomingTitle: { color: colors.text, fontSize: fonts.small, fontWeight: "700" },
  upcomingSub: { color: colors.textMuted, fontSize: fonts.caption, marginTop: 2 },
  pedaMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pedaName: {
    fontSize: 28, fontFamily: type.serif,
    color: colors.text,
    flex: 1,
    marginRight: spacing.md,
  },
  stats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  statText: {
    color: colors.textSecondary,
    fontSize: fonts.small,
  },
  statLink: {
    color: colors.accent,
    fontWeight: "600",
  },
  expiredBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: radii.sm,
    alignSelf: "flex-start",
  },
  expiredText: {
    color: colors.textMuted,
    fontSize: fonts.caption,
  },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.sm,
  },
  codeLabel: { color: colors.textMuted, fontSize: fonts.small },
  code: {
    color: colors.accent,
    fontSize: fonts.body,
    fontWeight: "800",
  },
  postCard: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  postUsername: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  postImage: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: colors.surface,
  },
  watchingBar: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: "rgba(20,20,20,0.92)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    maxWidth: "90%",
  },
  watchingText: { color: colors.textSecondary, fontSize: fonts.caption, fontWeight: "600" },
  bringCard: { position: "absolute", left: spacing.lg, right: spacing.lg },
  whoGoing: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 52, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radii.sm, backgroundColor: colors.surface },
  whoGoingText: { flex: 1, color: colors.text, fontSize: fonts.small, fontFamily: type.sansSemi },
  promptOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  promptSheet: { backgroundColor: colors.background, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, paddingTop: spacing.xl, paddingHorizontal: spacing.lg },
  promptTitle: { color: colors.text, fontFamily: type.serif, fontSize: 28, lineHeight: 32, textAlign: "center", marginBottom: spacing.lg },
  promptImage: { aspectRatio: 9 / 16, alignSelf: "center", borderRadius: radii.sm, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: "rgba(241,235,221,0.35)" },
  promptBtn: { marginTop: spacing.lg },
  promptLater: { alignSelf: "center", paddingVertical: spacing.md, paddingHorizontal: spacing.xl, marginTop: spacing.xs },
  promptLaterText: { color: colors.textSecondary, fontSize: fonts.body },
  toast: {
    position: "absolute",
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.full,
    backgroundColor: colors.text,
    maxWidth: "90%",
  },
  toastText: { color: colors.background, fontSize: fonts.small, fontWeight: "700" },
  toastRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  joinNudge: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  joinNudgeTitle: { color: colors.text, fontSize: 23, fontFamily: type.serif, marginBottom: spacing.xs },
  joinNudgeBody: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20 },
  joinNudgeActions: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
  joinNudgeBtn: { minHeight: 44, paddingHorizontal: spacing.lg },
  joinNudgeLater: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm },
  joinNudgeLaterText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
  sparkPillRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  noteBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  boostRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
  },
  boostIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  boostPlus: { marginLeft: "auto", color: colors.textMuted, fontSize: fonts.caption, fontWeight: "700" },
  menuBtnInline: {
    marginLeft: "auto",
    padding: spacing.xs,
  },
  postActions: {
    flexDirection: "row",
    gap: spacing.lg,
    padding: spacing.md,
  },
  igBar: {
    position: "absolute",
    bottom: spacing.xl,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  igCommentPill: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    borderRadius: radii.full,
    paddingHorizontal: spacing.lg,
    minHeight: 46,
    justifyContent: "center",
  },
  igCommentPillText: {
    color: "rgba(255,255,255,0.6)",
    fontSize: fonts.body,
  },
  igHeart: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 46,
    justifyContent: "center",
  },
  modalTopRight: {
    position: "absolute",
    top: spacing.md,
    right: spacing.lg,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.sm,
  },
  postCaption: {
    color: colors.text,
    fontSize: fonts.body,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    lineHeight: 20,
  },
  viewComments: {
    color: colors.textMuted,
    fontSize: fonts.small,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  postCaptionUser: {
    fontWeight: "700",
  },
  actionBtnInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  actionCountInline: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  videoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  heartBurst: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  steps: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: 120 },
  stepsTitle: { color: colors.text, fontFamily: type.serif, fontSize: 26, marginBottom: spacing.md },
  stepRow: { paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  stepTitle: { color: colors.text, fontFamily: type.sansSemi, fontSize: fonts.body },
  stepSub: { color: colors.textSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: 3, lineHeight: 20 },
  emptyContainer: {
    alignItems: "center",
    paddingTop: 80,
    gap: spacing.sm,
  },
  emptyText: {
    color: colors.textDim,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  emptySubtext: {
    color: colors.textDimmer,
    fontSize: fonts.small,
  },
  joinBtn: {
    position: "absolute",
    left: spacing.xl,
    right: spacing.xl,
    minHeight: 54,
    borderRadius: 4,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  joinBtnText: { color: colors.background, fontSize: fonts.body, fontWeight: "800" },
  shareFab: {
    position: "absolute",
    bottom: spacing.xxxl + 6,
    left: spacing.xl,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraFab: {
    position: "absolute",
    bottom: spacing.xxxl,
    alignSelf: "center",
    backgroundColor: colors.accent,
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
  },
  modalSafe: { flex: 1 },
  fullMedia: {
    flex: 1,
    width: "100%",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  modalActionsLeft: {
    flexDirection: "row",
    gap: spacing.xl,
  },
  modalActionsRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  actionCount: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  attendeesOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  attendeesSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
    paddingBottom: 40,
  },
  attendeesHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
  },
  showMeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
  },
  showMeText: { color: colors.text, fontSize: fonts.small, fontWeight: "600" },
  showMeHint: { color: colors.textMuted, fontSize: fonts.caption, marginTop: 2 },
  attendeesTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  attendeesList: {
    paddingHorizontal: spacing.xl,
  },
  attendeeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  attendeeName: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  attendeesEmpty: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
    paddingVertical: spacing.xxl,
  },
});
