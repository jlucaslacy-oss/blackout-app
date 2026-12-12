import { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  useWindowDimensions,
} from "react-native";
import { Text, TextInput } from "../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Notifications from "expo-notifications";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as Contacts from "expo-contacts";
import * as Haptics from "expo-haptics";
import { decode } from "base64-arraybuffer";
import { AppEventsLogger } from "react-native-fbsdk-next";
import { tiktokRegistration } from "../modules/tiktok-business";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import Animated, {
  FadeInRight,
  FadeOut,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { supabase } from "../lib/supabase";
import { markAboutPhotosToAsk } from "../lib/profilePhotos";
import { markWelcomePending } from "../lib/mapPrompt";
import { useMembership } from "../lib/membership";
import { notify, registerPushToken } from "../lib/notifications";
import { useProfile } from "../lib/ProfileContext";
import Avatar from "../components/Avatar";
import ReferralCodeField, { type ReferralCodeHandle } from "../components/ReferralCodeField";
import { colors, spacing, fonts, radii, layout, type } from "../components/theme";
import {
  defineStrings,
  PHONE_COUNTRIES,
  DEFAULT_PHONE_COUNTRY,
} from "../lib/i18n";

import { a11y } from "../lib/a11y";
import { logFunnel } from "../lib/funnel";
import { showsFace } from "../modules/face-check";
import * as Location from "expo-location";
import NearbyPulse from "../components/NearbyPulse";
import AsyncStorage from "@react-native-async-storage/async-storage";
const t = defineStrings({
  en: {
    oops: "Oops",
    error: "Oops",
    tooYoungTitle: "Not yet",
    tooYoungMsg: "Danzo is 18+ only. See you when you're old enough.",
    saveFailedConnection: "Couldn't save. Check your connection and try again.",
    noSession: "You're not signed in. Sign in again.",
    saveFailed: "Couldn't save. Try again.",
    photoUploadFailed: "Couldn't upload the photo. Try again.",
    photoPermission: "Danzo can't open your photos. Allow photo access in Settings.",
    photoNotNow: "Not now",
    photoSettings: "Open Settings",
    photoSaveFailed: "Couldn't save the photo. Try again.",
    phoneSaveFailed: "Couldn't save your number. Try again or skip this step.",
    contactsFailed: "Couldn't read your contacts. Try again.",
    followFailed: "Couldn't send the request. Try again.",
    profileCreateFailed: "Couldn't create your profile. Try again.",
    profileUpdateFailed: "Couldn't update your profile. Try again.",
    skip: "Skip for now",
    continue: "Continue",
    checking: "Checking...",
    available: "Available",
    taken: "That username is taken",
    usernameRules:
      "3-20 characters: lowercase letters, numbers, periods or underscores",
    requested: "Requested",
    follow: "Follow",
    birthdayTitle: "When's your birthday?",
    birthdaySubtitle: "Danzo is 18+ only",
    termsTitle: "Terms of Use",
    scrollHint: "Scroll to the end to accept",
    accept: "Accept",
    usernameTitle: "Pick a username",
    usernameSubtitle: "It's how people find you on Danzo",
    usernamePlaceholder: "yourusername",
    profileTitle: "Show who you are",
    profileSubtitle: "Pick one that clearly shows your face. You can add more from your profile later.",
    noFace: "This photo doesn't clearly show your face. Tap it to choose another one.",
    checkingFace: "Checking your photo...",
    locTitle: "See what's happening near you",
    locSubtitle: "Events, cafés and plans close to you, on the map. We never show your location to other people.",
    locOn: "Turn on location",
    genderTitle: "Which best describes you?",
    genderSubtitle: "This stays private. It's never shown on your profile.",
    woman: "Woman",
    man: "Man",
    other: "Other",
    profilePhotoLabel: "Profile photo",
    photosRequired: "Add your profile photo to continue",
    uploadingPhotos: "Uploading your photo...",
    bioLabel: "Bio",
    bioPlaceholder: "Tell us about yourself...",
    phoneTitle: "Add your number",
    phoneSubtitle: "So your friends can find you",
    optional: "Optional",
    changeCountryCode: "Change country code",
    friendsTitle: "Find your friends",
    friendsSubtitle: "People you might know on Danzo",
    syncContacts: "Sync contacts",
    noContactsAccess: "No access to contacts",
    findFriends: "Find your friends",
    connected: "Connected ✓",
    connect: "Connect",
    contactsConsentTitle: "Find friends from your contacts?",
    contactsConsentMsg: "To show you which of your contacts are already on Danzo, the app will send the phone numbers in your contacts to our server. They're used only to find those matches: they aren't saved, shown to anyone or used for anything else.",
    contactsConsentAllow: "Allow",
    contactsConsentDeny: "Not now",
    contactsNote: "Numbers are sent to our server only to find matches.",
    searchPlaceholder: "Search users...",
    fromContacts: "From your contacts",
    noSearchResults: "Nobody by that name",
    noSuggestions: "No suggestions yet",
    notifTitle: "Know when the night starts",
    notifSubtitle: "Sparks and matches, plus a reminder Thursday to Saturday when the night's getting started. Turn reminders off anytime in Settings.",
    mockLiked: "is out near you",
    mockFollowed: "sparked you back. Say hi!",
    mockNewParty: "Someone sent a spark to your photo",
    mock2m: "2m ago",
    mock5m: "5m ago",
    mockNow: "now",
    enableNotifications: "Turn on notifications and reminders",
    mockWeekend: "Weekend starts tonight. See what's happening",
  },
  es: {
    oops: "Ups",
    error: "Ups",
    tooYoungTitle: "Aún no",
    tooYoungMsg:
      "Danzo es solo para mayores de 18 años. Te esperamos cuando los cumplas.",
    saveFailedConnection:
      "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.",
    noSession: "No hay una sesión activa. Inicia sesión de nuevo.",
    saveFailed: "No se pudo guardar. Intenta de nuevo.",
    photoUploadFailed: "No se pudo subir la foto. Intenta de nuevo.",
    photoPermission: "Danzo no puede abrir tus fotos. Permite el acceso en Configuración.",
    photoNotNow: "Ahora no",
    photoSettings: "Abrir Configuración",
    photoSaveFailed: "No se pudo guardar la foto. Intenta de nuevo.",
    phoneSaveFailed:
      "No se pudo guardar tu número. Inténtalo de nuevo u omite este paso.",
    contactsFailed: "No se pudieron leer tus contactos. Intenta de nuevo.",
    followFailed: "No se pudo enviar la solicitud. Intenta de nuevo.",
    profileCreateFailed: "No se pudo crear tu perfil. Inténtalo de nuevo.",
    profileUpdateFailed: "No se pudo actualizar tu perfil. Inténtalo de nuevo.",
    skip: "Omitir por ahora",
    continue: "Continuar",
    checking: "Comprobando...",
    available: "Disponible",
    taken: "Ese usuario ya está ocupado",
    usernameRules:
      "3-20 caracteres: letras minúsculas, números, puntos o guiones bajos",
    requested: "Solicitado",
    follow: "Seguir",
    birthdayTitle: "¿Cuándo naciste?",
    birthdaySubtitle: "Danzo es solo para mayores de 18 años",
    termsTitle: "Términos y condiciones",
    scrollHint: "Desliza hasta el final para aceptar",
    accept: "Aceptar",
    usernameTitle: "Elige tu nombre de usuario",
    usernameSubtitle: "Así te encontrará la gente en Danzo",
    usernamePlaceholder: "tuusuario",
    profileTitle: "Muestra quién eres",
    profileSubtitle: "Elige una donde se vea bien tu cara. Puedes agregar más desde tu perfil después.",
    noFace: "En esta foto no se ve bien tu cara. Tócala para elegir otra.",
    checkingFace: "Revisando tu foto...",
    locTitle: "Mira qué hay cerca de ti",
    locSubtitle: "Eventos, cafés y planes cerca de ti, en el mapa. Nunca mostramos tu ubicación a otras personas.",
    locOn: "Activar ubicación",
    genderTitle: "¿Cuál te describe mejor?",
    genderSubtitle: "Es privado. Nunca se muestra en tu perfil.",
    woman: "Mujer",
    man: "Hombre",
    other: "Otro",
    profilePhotoLabel: "Foto de perfil",
    photosRequired: "Agrega tu foto de perfil para continuar",
    uploadingPhotos: "Subiendo tu foto...",
    bioLabel: "Bio",
    bioPlaceholder: "Cuéntanos de ti...",
    phoneTitle: "Añade tu número",
    phoneSubtitle: "Lo usamos para que tus amigos te encuentren",
    optional: "Opcional",
    changeCountryCode: "Cambiar código de país",
    friendsTitle: "Encuentra a tus amigos",
    friendsSubtitle: "Gente que podrías conocer en Danzo",
    syncContacts: "Sincronizar contactos",
    noContactsAccess: "Sin acceso a contactos",
    findFriends: "Encuentra a tus amigos",
    connected: "Conectado ✓",
    connect: "Conectar",
    contactsConsentTitle: "¿Buscar amigos en tus contactos?",
    contactsConsentMsg: "Para mostrarte cuáles de tus contactos ya están en Danzo, la app enviará los números de teléfono de tus contactos a nuestro servidor. Solo se usan para encontrar esas coincidencias: no se guardan, no se muestran a nadie y no se usan para nada más.",
    contactsConsentAllow: "Permitir",
    contactsConsentDeny: "Ahora no",
    contactsNote: "Los números se envían a nuestro servidor solo para buscar coincidencias.",
    searchPlaceholder: "Buscar usuarios...",
    fromContacts: "De tus contactos",
    noSearchResults: "No encontramos a nadie con ese nombre",
    noSuggestions: "Aún no hay sugerencias",
    notifTitle: "Entérate cuando empieza la noche",
    notifSubtitle: "Sparks y matches, y un recordatorio de jueves a sábado cuando la noche está empezando. Apaga los recordatorios cuando quieras en Configuración.",
    mockLiked: "salió cerca de ti",
    mockFollowed: "te regresó el spark. ¡Salúdalo!",
    mockNewParty: "Alguien le mandó un spark a tu foto",
    mock2m: "hace 2m",
    mock5m: "hace 5m",
    mockNow: "ahora",
    enableNotifications: "Activar notificaciones y recordatorios",
    mockWeekend: "El fin empieza hoy. Mira qué está pasando",
  },
  de: {
    oops: "Hoppla",
    error: "Hoppla",
    tooYoungTitle: "Noch nicht",
    tooYoungMsg: "Danzo ist erst ab 18. Wir sehen uns, wenn du alt genug bist.",
    saveFailedConnection: "Speichern fehlgeschlagen. Prüf deine Verbindung und versuch es nochmal.",
    noSession: "Du bist nicht angemeldet. Melde dich erneut an.",
    saveFailed: "Speichern fehlgeschlagen. Versuch es nochmal.",
    photoUploadFailed: "Das Foto konnte nicht hochgeladen werden. Versuch es nochmal.",
    photoPermission: "Danzo kann deine Fotos nicht öffnen. Erlaube den Fotozugriff in den Einstellungen.",
    photoNotNow: "Nicht jetzt",
    photoSettings: "Einstellungen öffnen",
    photoSaveFailed: "Das Foto konnte nicht gespeichert werden. Versuch es nochmal.",
    phoneSaveFailed: "Deine Nummer konnte nicht gespeichert werden. Versuch es nochmal oder überspring diesen Schritt.",
    contactsFailed: "Deine Kontakte konnten nicht gelesen werden. Versuch es nochmal.",
    followFailed: "Die Anfrage konnte nicht gesendet werden. Versuch es nochmal.",
    profileCreateFailed: "Dein Profil konnte nicht erstellt werden. Versuch es nochmal.",
    profileUpdateFailed: "Dein Profil konnte nicht aktualisiert werden. Versuch es nochmal.",
    skip: "Jetzt überspringen",
    continue: "Weiter",
    checking: "Wird geprüft...",
    available: "Verfügbar",
    taken: "Dieser Benutzername ist vergeben",
    usernameRules: "3-20 Zeichen: Kleinbuchstaben, Zahlen, Punkte oder Unterstriche",
    requested: "Angefragt",
    follow: "Folgen",
    birthdayTitle: "Wann hast du Geburtstag?",
    birthdaySubtitle: "Danzo ist erst ab 18",
    termsTitle: "Nutzungsbedingungen",
    scrollHint: "Scroll bis zum Ende, um zu akzeptieren",
    accept: "Akzeptieren",
    usernameTitle: "Wähl einen Benutzernamen",
    usernameSubtitle: "So finden dich andere auf Danzo",
    usernamePlaceholder: "deinbenutzername",
    profileTitle: "Zeig, wer du bist",
    profileSubtitle: "Wähl eins, auf dem dein Gesicht gut zu sehen ist. Weitere kannst du später im Profil hinzufügen.",
    noFace: "Auf diesem Foto ist dein Gesicht nicht gut zu sehen. Tipp darauf, um ein anderes zu wählen.",
    checkingFace: "Dein Foto wird geprüft...",
    locTitle: "Sieh, was in deiner Nähe los ist",
    locSubtitle: "Events, Cafés und Pläne in deiner Nähe, auf der Karte. Wir zeigen deinen Standort nie anderen Leuten.",
    locOn: "Standort aktivieren",
    genderTitle: "Was beschreibt dich am besten?",
    genderSubtitle: "Das bleibt privat. Es wird nie in deinem Profil angezeigt.",
    woman: "Frau",
    man: "Mann",
    other: "Divers",
    profilePhotoLabel: "Profilfoto",
    photosRequired: "Füg dein Profilfoto hinzu, um weiterzumachen",
    uploadingPhotos: "Dein Foto wird hochgeladen...",
    bioLabel: "Bio",
    bioPlaceholder: "Erzähl etwas über dich...",
    phoneTitle: "Füg deine Nummer hinzu",
    phoneSubtitle: "Damit deine Freunde dich finden",
    optional: "Optional",
    changeCountryCode: "Ländervorwahl ändern",
    friendsTitle: "Finde deine Freunde",
    friendsSubtitle: "Leute auf Danzo, die du kennen könntest",
    syncContacts: "Kontakte synchronisieren",
    noContactsAccess: "Kein Zugriff auf Kontakte",
    findFriends: "Finde deine Freunde",
    connected: "Verbunden ✓",
    connect: "Verbinden",
    contactsConsentTitle: "Freunde in deinen Kontakten finden?",
    contactsConsentMsg: "Um dir zu zeigen, welche deiner Kontakte schon auf Danzo sind, sendet die App die Telefonnummern aus deinen Kontakten an unseren Server. Sie werden nur dafür verwendet: Sie werden nicht gespeichert, niemandem angezeigt und für nichts anderes genutzt.",
    contactsConsentAllow: "Erlauben",
    contactsConsentDeny: "Nicht jetzt",
    contactsNote: "Nummern werden nur zum Abgleich an unseren Server gesendet.",
    searchPlaceholder: "Nutzer suchen...",
    fromContacts: "Aus deinen Kontakten",
    noSearchResults: "Niemand mit diesem Namen",
    noSuggestions: "Noch keine Vorschläge",
    notifTitle: "Wissen, wann der Abend losgeht",
    notifSubtitle: "Sparks und Matches, dazu von Donnerstag bis Samstag eine Erinnerung, wenn der Abend losgeht. Erinnerungen kannst du jederzeit in den Einstellungen ausschalten.",
    mockLiked: "ist in deiner Nähe unterwegs",
    mockFollowed: "hat dein Spark erwidert. Sag Hallo!",
    mockNewParty: "Jemand hat deinem Foto ein Spark geschickt",
    mock2m: "vor 2 Min.",
    mock5m: "vor 5 Min.",
    mockNow: "jetzt",
    enableNotifications: "Mitteilungen und Erinnerungen aktivieren",
    mockWeekend: "Heute Abend startet das Wochenende. Sieh, was los ist",
  },
  fr: {
    oops: "Oups",
    error: "Oups",
    tooYoungTitle: "Pas encore",
    tooYoungMsg: "Danzo est réservé aux 18 ans et plus. À bientôt quand tu auras l'âge.",
    saveFailedConnection: "Impossible d'enregistrer. Vérifie ta connexion et réessaie.",
    noSession: "Tu n'es pas connecté. Reconnecte-toi.",
    saveFailed: "Impossible d'enregistrer. Réessaie.",
    photoUploadFailed: "Impossible d'envoyer la photo. Réessaie.",
    photoPermission: "Danzo ne peut pas ouvrir tes photos. Autorise l'accès aux photos dans Réglages.",
    photoNotNow: "Pas maintenant",
    photoSettings: "Ouvrir Réglages",
    photoSaveFailed: "Impossible d'enregistrer la photo. Réessaie.",
    phoneSaveFailed: "Impossible d'enregistrer ton numéro. Réessaie ou passe cette étape.",
    contactsFailed: "Impossible de lire tes contacts. Réessaie.",
    followFailed: "Impossible d'envoyer la demande. Réessaie.",
    profileCreateFailed: "Impossible de créer ton profil. Réessaie.",
    profileUpdateFailed: "Impossible de mettre à jour ton profil. Réessaie.",
    skip: "Passer pour l'instant",
    continue: "Continuer",
    checking: "Vérification...",
    available: "Disponible",
    taken: "Ce nom d'utilisateur est déjà pris",
    usernameRules: "3 à 20 caractères : minuscules, chiffres, points ou tirets bas",
    requested: "Demandé",
    follow: "Suivre",
    birthdayTitle: "C'est quand ton anniversaire ?",
    birthdaySubtitle: "Danzo est réservé aux 18 ans et plus",
    termsTitle: "Conditions d'utilisation",
    scrollHint: "Fais défiler jusqu'en bas pour accepter",
    accept: "Accepter",
    usernameTitle: "Choisis un nom d'utilisateur",
    usernameSubtitle: "C'est comme ça qu'on te trouve sur Danzo",
    usernamePlaceholder: "tonpseudo",
    profileTitle: "Montre qui tu es",
    profileSubtitle: "Choisis-en une où l'on voit bien ton visage. Tu pourras en ajouter d'autres depuis ton profil.",
    noFace: "On ne voit pas bien ton visage sur cette photo. Touche-la pour en choisir une autre.",
    checkingFace: "Vérification de ta photo...",
    locTitle: "Vois ce qui se passe près de toi",
    locSubtitle: "Événements, cafés et sorties près de toi, sur la carte. On ne montre jamais ta position aux autres.",
    locOn: "Activer la localisation",
    genderTitle: "Qu'est-ce qui te décrit le mieux ?",
    genderSubtitle: "C'est privé. Ce n'est jamais affiché sur ton profil.",
    woman: "Femme",
    man: "Homme",
    other: "Autre",
    profilePhotoLabel: "Photo de profil",
    photosRequired: "Ajoute ta photo de profil pour continuer",
    uploadingPhotos: "Envoi de ta photo...",
    bioLabel: "Bio",
    bioPlaceholder: "Parle-nous de toi...",
    phoneTitle: "Ajoute ton numéro",
    phoneSubtitle: "Pour que tes amis te trouvent",
    optional: "Facultatif",
    changeCountryCode: "Changer l'indicatif du pays",
    friendsTitle: "Trouve tes amis",
    friendsSubtitle: "Des gens que tu connais peut-être sur Danzo",
    syncContacts: "Synchroniser les contacts",
    noContactsAccess: "Pas d'accès aux contacts",
    findFriends: "Trouve tes amis",
    connected: "Connecté ✓",
    connect: "Connecter",
    contactsConsentTitle: "Trouver des amis dans tes contacts ?",
    contactsConsentMsg: "Pour te montrer lesquels de tes contacts sont déjà sur Danzo, l'app envoie les numéros de téléphone de tes contacts à notre serveur. Ils servent uniquement à trouver ces correspondances : ils ne sont ni enregistrés, ni montrés à qui que ce soit, ni utilisés pour autre chose.",
    contactsConsentAllow: "Autoriser",
    contactsConsentDeny: "Pas maintenant",
    contactsNote: "Les numéros sont envoyés à notre serveur uniquement pour trouver des correspondances.",
    searchPlaceholder: "Rechercher des utilisateurs...",
    fromContacts: "Dans tes contacts",
    noSearchResults: "Personne à ce nom",
    noSuggestions: "Pas encore de suggestions",
    notifTitle: "Sache quand la soirée commence",
    notifSubtitle: "Sparks et matchs, plus un rappel du jeudi au samedi quand la soirée démarre. Désactive les rappels quand tu veux dans Réglages.",
    mockLiked: "est de sortie près de toi",
    mockFollowed: "t'a renvoyé un spark. Dis bonjour !",
    mockNewParty: "Quelqu'un a envoyé un spark à ta photo",
    mock2m: "il y a 2 min",
    mock5m: "il y a 5 min",
    mockNow: "maintenant",
    enableNotifications: "Activer les notifications et les rappels",
    mockWeekend: "Le week-end commence ce soir. Vois ce qui se passe",
  },
  it: {
    oops: "Ops",
    error: "Ops",
    tooYoungTitle: "Non ancora",
    tooYoungMsg: "Danzo è solo per maggiorenni. Ci vediamo quando avrai 18 anni.",
    saveFailedConnection: "Impossibile salvare. Controlla la connessione e riprova.",
    noSession: "Non hai effettuato l'accesso. Accedi di nuovo.",
    saveFailed: "Impossibile salvare. Riprova.",
    photoUploadFailed: "Impossibile caricare la foto. Riprova.",
    photoPermission: "Danzo non può aprire le tue foto. Consenti l'accesso alle foto nelle Impostazioni.",
    photoNotNow: "Non ora",
    photoSettings: "Apri Impostazioni",
    photoSaveFailed: "Impossibile salvare la foto. Riprova.",
    phoneSaveFailed: "Impossibile salvare il tuo numero. Riprova o salta questo passaggio.",
    contactsFailed: "Impossibile leggere i tuoi contatti. Riprova.",
    followFailed: "Impossibile inviare la richiesta. Riprova.",
    profileCreateFailed: "Impossibile creare il tuo profilo. Riprova.",
    profileUpdateFailed: "Impossibile aggiornare il tuo profilo. Riprova.",
    skip: "Salta per ora",
    continue: "Continua",
    checking: "Controllo...",
    available: "Disponibile",
    taken: "Questo nome utente è già in uso",
    usernameRules: "3-20 caratteri: lettere minuscole, numeri, punti o trattini bassi",
    requested: "Richiesto",
    follow: "Segui",
    birthdayTitle: "Quando è il tuo compleanno?",
    birthdaySubtitle: "Danzo è solo per maggiorenni",
    termsTitle: "Termini d'uso",
    scrollHint: "Scorri fino in fondo per accettare",
    accept: "Accetta",
    usernameTitle: "Scegli un nome utente",
    usernameSubtitle: "È così che le persone ti trovano su Danzo",
    usernamePlaceholder: "iltuousername",
    profileTitle: "Mostra chi sei",
    profileSubtitle: "Scegline una dove si veda bene il tuo viso. Potrai aggiungerne altre dal profilo.",
    noFace: "In questa foto non si vede bene il tuo viso. Toccala per sceglierne un'altra.",
    checkingFace: "Controllo della foto...",
    locTitle: "Scopri cosa succede vicino a te",
    locSubtitle: "Eventi, caffè e programmi vicino a te, sulla mappa. Non mostriamo mai la tua posizione agli altri.",
    locOn: "Attiva la posizione",
    genderTitle: "Cosa ti descrive meglio?",
    genderSubtitle: "Resta privato. Non viene mai mostrato sul tuo profilo.",
    woman: "Donna",
    man: "Uomo",
    other: "Altro",
    profilePhotoLabel: "Foto profilo",
    photosRequired: "Aggiungi la foto profilo per continuare",
    uploadingPhotos: "Caricamento della foto...",
    bioLabel: "Bio",
    bioPlaceholder: "Raccontaci di te...",
    phoneTitle: "Aggiungi il tuo numero",
    phoneSubtitle: "Così i tuoi amici possono trovarti",
    optional: "Facoltativo",
    changeCountryCode: "Cambia prefisso internazionale",
    friendsTitle: "Trova i tuoi amici",
    friendsSubtitle: "Persone su Danzo che potresti conoscere",
    syncContacts: "Sincronizza contatti",
    noContactsAccess: "Nessun accesso ai contatti",
    findFriends: "Trova i tuoi amici",
    connected: "Connesso ✓",
    connect: "Connetti",
    contactsConsentTitle: "Cercare amici tra i tuoi contatti?",
    contactsConsentMsg: "Per mostrarti quali dei tuoi contatti sono già su Danzo, l'app invierà i numeri di telefono dei tuoi contatti al nostro server. Vengono usati solo per trovare queste corrispondenze: non vengono salvati, mostrati a nessuno né usati per altro.",
    contactsConsentAllow: "Consenti",
    contactsConsentDeny: "Non ora",
    contactsNote: "I numeri vengono inviati al nostro server solo per trovare corrispondenze.",
    searchPlaceholder: "Cerca utenti...",
    fromContacts: "Dai tuoi contatti",
    noSearchResults: "Nessuno con questo nome",
    noSuggestions: "Ancora nessun suggerimento",
    notifTitle: "Sappi quando inizia la serata",
    notifSubtitle: "Sparks e match, più un promemoria da giovedì a sabato quando la serata sta iniziando. Disattiva i promemoria quando vuoi nelle Impostazioni.",
    mockLiked: "è in giro vicino a te",
    mockFollowed: "ha ricambiato lo spark. Salutalo!",
    mockNewParty: "Qualcuno ha mandato uno spark alla tua foto",
    mock2m: "2 min fa",
    mock5m: "5 min fa",
    mockNow: "ora",
    enableNotifications: "Attiva notifiche e promemoria",
    mockWeekend: "Il weekend inizia stasera. Guarda cosa succede",
  },
  pt: {
    oops: "Ups",
    error: "Ups",
    tooYoungTitle: "Ainda não",
    tooYoungMsg: "O Danzo é só para maiores de 18. Esperamos por ti quando os fizeres.",
    saveFailedConnection: "Não foi possível guardar. Verifica a tua ligação e tenta outra vez.",
    noSession: "Não tens sessão iniciada. Inicia sessão outra vez.",
    saveFailed: "Não foi possível guardar. Tenta outra vez.",
    photoUploadFailed: "Não foi possível carregar a foto. Tenta outra vez.",
    photoPermission: "O Danzo não consegue abrir as tuas fotos. Permite o acesso às fotos nas Definições.",
    photoNotNow: "Agora não",
    photoSettings: "Abrir Definições",
    photoSaveFailed: "Não foi possível guardar a foto. Tenta outra vez.",
    phoneSaveFailed: "Não foi possível guardar o teu número. Tenta outra vez ou salta este passo.",
    contactsFailed: "Não foi possível ler os teus contactos. Tenta outra vez.",
    followFailed: "Não foi possível enviar o pedido. Tenta outra vez.",
    profileCreateFailed: "Não foi possível criar o teu perfil. Tenta outra vez.",
    profileUpdateFailed: "Não foi possível atualizar o teu perfil. Tenta outra vez.",
    skip: "Saltar por agora",
    continue: "Continuar",
    checking: "A verificar...",
    available: "Disponível",
    taken: "Esse nome de utilizador já está ocupado",
    usernameRules: "3-20 caracteres: letras minúsculas, números, pontos ou underscores",
    requested: "Pedido enviado",
    follow: "Seguir",
    birthdayTitle: "Quando fazes anos?",
    birthdaySubtitle: "O Danzo é só para maiores de 18",
    termsTitle: "Termos de utilização",
    scrollHint: "Desliza até ao fim para aceitar",
    accept: "Aceitar",
    usernameTitle: "Escolhe um nome de utilizador",
    usernameSubtitle: "É assim que as pessoas te encontram no Danzo",
    usernamePlaceholder: "oteuutilizador",
    profileTitle: "Mostra quem és",
    profileSubtitle: "Escolhe uma onde se veja bem a tua cara. Podes adicionar mais no teu perfil depois.",
    noFace: "Nesta foto não se vê bem a tua cara. Toca nela para escolher outra.",
    checkingFace: "A verificar a tua foto...",
    locTitle: "Vê o que se passa perto de ti",
    locSubtitle: "Eventos, cafés e planos perto de ti, no mapa. Nunca mostramos a tua localização a outras pessoas.",
    locOn: "Ativar localização",
    genderTitle: "O que te descreve melhor?",
    genderSubtitle: "Fica privado. Nunca aparece no teu perfil.",
    woman: "Mulher",
    man: "Homem",
    other: "Outro",
    profilePhotoLabel: "Foto de perfil",
    photosRequired: "Adiciona a tua foto de perfil para continuar",
    uploadingPhotos: "A carregar a tua foto...",
    bioLabel: "Bio",
    bioPlaceholder: "Fala-nos de ti...",
    phoneTitle: "Adiciona o teu número",
    phoneSubtitle: "Para os teus amigos te encontrarem",
    optional: "Opcional",
    changeCountryCode: "Mudar indicativo do país",
    friendsTitle: "Encontra os teus amigos",
    friendsSubtitle: "Pessoas que talvez conheças no Danzo",
    syncContacts: "Sincronizar contactos",
    noContactsAccess: "Sem acesso aos contactos",
    findFriends: "Encontra os teus amigos",
    connected: "Ligado ✓",
    connect: "Ligar",
    contactsConsentTitle: "Procurar amigos nos teus contactos?",
    contactsConsentMsg: "Para te mostrar quais dos teus contactos já estão no Danzo, a app envia os números de telefone dos teus contactos para o nosso servidor. São usados só para encontrar essas correspondências: não são guardados, não são mostrados a ninguém nem usados para mais nada.",
    contactsConsentAllow: "Permitir",
    contactsConsentDeny: "Agora não",
    contactsNote: "Os números são enviados para o nosso servidor só para encontrar correspondências.",
    searchPlaceholder: "Procurar utilizadores...",
    fromContacts: "Dos teus contactos",
    noSearchResults: "Ninguém com esse nome",
    noSuggestions: "Ainda não há sugestões",
    notifTitle: "Sabe quando a noite começa",
    notifSubtitle: "Sparks e matches, e um lembrete de quinta a sábado quando a noite está a começar. Desliga os lembretes quando quiseres nas Definições.",
    mockLiked: "saiu perto de ti",
    mockFollowed: "devolveu-te o spark. Diz olá!",
    mockNewParty: "Alguém enviou um spark à tua foto",
    mock2m: "há 2m",
    mock5m: "há 5m",
    mockNow: "agora",
    enableNotifications: "Ativar notificações e lembretes",
    mockWeekend: "O fim de semana começa hoje. Vê o que se passa",
  },
});

// Example number shown in the phone field, per country code
const PHONE_PLACEHOLDERS: Record<string, string> = {
  "+1": "214 555 0123",
  "+52": "55 1234 5678",
};

const TOTAL_STEPS = 7;
const USERNAME_REGEX = /^[a-z0-9._]{3,20}$/;
const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

const EULA_TEXT = `TERMS AND CONDITIONS OF USE — Danzo

1. ACCEPTANCE
By using Danzo, you accept these terms. If you do not agree, do not use the app.

2. REQUIREMENTS
You must be 18 years or older. By signing up, you confirm that you meet this requirement.

3. CONTENT
Photos and videos posted inside a party are deleted automatically when the party ends. Posts on your profile stay until you delete them. You are responsible for the content you upload. The following is not permitted:
- Sexually explicit content or nudity
- Violence or threats
- Harassment or bullying
- Content involving minors
- Illegal content

4. ZERO TOLERANCE POLICY
Danzo has a zero tolerance policy toward objectionable or abusive content. Violations will result in immediate content removal and possible account suspension.

5. PRIVACY
Your location is used to show you nearby parties. If you add your phone number or sync your contacts, we use them only to help friends find each other on Danzo. We do not sell your data to third parties. See the Privacy Policy for details.

6. MODERATION
We reserve the right to remove content and suspend accounts that violate these terms. Reports are reviewed within 24 hours.

7. ACCOUNT DELETION
You can delete your account at any time from your profile settings. All your data will be permanently deleted.

8. CHANGES
We may modify these terms. We will notify you of significant changes.

9. LIMITATION OF LIABILITY
Danzo is not responsible for the actions of other users or the content they upload.

Last updated: October 2026`;

type UsernameStatus = "idle" | "invalid" | "checking" | "available" | "taken";
type ContactsState = "idle" | "loading" | "connected" | "denied";

interface SuggestedUser {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// "Find your friends" (1.0.24, James Dec 6): only people with a profile photo,
// and these accounts never show here
const HIDDEN_HERE = ["5ef89837-a874-4700-bf8c-c4602dfc9de2"];

export default function OnboardingScreen() {
  const router = useRouter();
  const { refreshProfile } = useProfile();
  const member = useMembership();
  // Applicants can't follow anyone yet, so they skip "Find your friends".
  // Notifications come before the photo now (1.0.17), so the phone or friends
  // step is the last one.
  function afterPhone() {
    if (member.canParticipate) setStepIndex(5);
    else toLocationOrFinish();
  }

  // 1.0.29 (James, Dec 8): location is asked on its own step, the last one of
  // sign-up (after friends, before the questions). Only people iOS/Android
  // hasn't asked yet see it; everyone else finishes right away.
  async function toLocationOrFinish() {
    try {
      const now = await Location.getForegroundPermissionsAsync();
      if (now.status !== "granted" && now.canAskAgain) {
        logFunnel("loc_prompt_view");
        setStepIndex(8);
        return;
      }
    } catch {}
    finishOnboarding(false);
  }

  async function enableLocation() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      logFunnel(status === "granted" ? "loc_allowed" : "loc_denied", null, "os");
    } catch {
      logFunnel("loc_denied", null, "error");
    }
    finishOnboarding(false);
  }

  const [stepIndex, setStepIndex] = useState(0);

  // 1.0.27: the "How it works" screen is gone (people already saw it in the ad
  // and the store; a third of sign-ups stopped there). Profile steps start now.
  const introDone = true;
  const [loading, setLoading] = useState(false);
  const [myId, setMyId] = useState<string | null>(null);

  // Step 1 — Age
  // Starts on today, not on an adult date, so everyone has to pick their own
  const [birthdate, setBirthdate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [birthdatePicked, setBirthdatePicked] = useState(false);

  // Step 2 — Terms
  const [eulaScrolled, setEulaScrolled] = useState(false);
  const [eulaContentHeight, setEulaContentHeight] = useState(0);
  const [eulaLayoutHeight, setEulaLayoutHeight] = useState(0);

  // Step 3 — Username
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const usernameSeq = useRef(0);
  const usernameRetry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [usernameTick, setUsernameTick] = useState(0);
  // Invite code (1.0.20): typed but not sent yet goes out with Continue
  const referralField = useRef<ReferralCodeHandle>(null);
  const usernameScroll = useRef<ScrollView>(null);
  // Small phones (iPhone SE): the keyboard would hide the invite code, so it
  // only opens when they tap
  const roomy = useWindowDimensions().height >= 740;

  // Step 4 — Name and photo
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  // Picked but not uploaded yet: everything uploads on Continue
  const [avatarLocal, setAvatarLocal] = useState<string | null>(null);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  // 1.0.29: the picked photo must show a face (checked on the phone)
  const [face, setFace] = useState<"idle" | "checking" | "ok" | "no">("idle");
  const faceSeq = useRef(0);

  // 1.0.29 (James, Dec 8): "Which best describes you?" Stored privately
  // (profile_private.gender), never shown on a profile.
  const [gender, setGender] = useState<"woman" | "man" | "other" | null>(null);
  const [bio, setBio] = useState("");

  // Step 5 — Phone
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState<string>(DEFAULT_PHONE_COUNTRY);

  // Step 6 — Friends
  const [contactsState, setContactsState] = useState<ContactsState>("idle");
  const [contactMatches, setContactMatches] = useState<SuggestedUser[]>([]);
  const [suggested, setSuggested] = useState<SuggestedUser[]>([]);
  const [suggestedLoaded, setSuggestedLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<SuggestedUser[]>([]);
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const searchSeq = useRef(0);

  // Progress bar
  // 6 visible steps: step index 1 (Terms) is skipped
  // Order on screen (1.0.29): age, gender, username, photo, phone, friends.
  // Notifications moved to the end, before the rating and the results (app/ready.tsx).
  const ORDER = [0, 7, 2, 3, 4, 5, 8];
  const visibleStep = (i: number) => Math.max(1, ORDER.indexOf(i) + 1);
  const progress = useSharedValue(1 / (TOTAL_STEPS - 1));
  useEffect(() => {
    progress.value = withTiming(visibleStep(stepIndex) / (TOTAL_STEPS - 1), {
      duration: 300,
    });
  }, [stepIndex, progress]);
  const progressStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setMyId(user.id);
    });
  }, []);

  // If the EULA fits without scrolling, enable the accept button right away —
  // otherwise the near-bottom scroll detection can never fire.
  useEffect(() => {
    if (
      eulaContentHeight > 0 &&
      eulaLayoutHeight > 0 &&
      eulaContentHeight <= eulaLayoutHeight + 50
    ) {
      setEulaScrolled(true);
    }
  }, [eulaContentHeight, eulaLayoutHeight]);

  // 1.0.27: suggest a free username from the email, so most people only tap
  // Continue (people stopped on an empty field). Never from Apple's hidden email.
  const usernameSuggested = useRef(false);
  useEffect(() => {
    if (stepIndex !== 2 || username || usernameSuggested.current) return;
    usernameSuggested.current = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const email = data.session?.user.email ?? "";
      if (!email || /@privaterelay\.appleid\.com$/i.test(email)) return;
      const base = email
        .split("@")[0]
        .toLowerCase()
        .replace(/\+.*$/, "")
        .replace(/[^a-z0-9._]/g, "")
        .replace(/^[._]+|[._]+$/g, "")
        .slice(0, 16);
      if (base.length < 3) return;
      const rnd = () => String(Math.floor(10 + Math.random() * 90));
      const options = [base, base + rnd(), base + rnd() + rnd()];
      const { data: taken, error } = await supabase.from("profiles").select("username").in("username", options);
      if (error) return;
      const used = new Set((taken ?? []).map((r: { username: string }) => r.username));
      const pick = options.find((o) => !used.has(o) && USERNAME_REGEX.test(o));
      // Only if they haven't started typing meanwhile
      if (pick) setUsername((cur) => cur || pick);
    })();
  }, [stepIndex, username]);

  // Debounced username availability check
  useEffect(() => {
    if (!username) {
      setUsernameStatus("idle");
      return;
    }
    if (!USERNAME_REGEX.test(username)) {
      setUsernameStatus("invalid");
      return;
    }
    setUsernameStatus("checking");
    const seq = ++usernameSeq.current;
    const timer = setTimeout(async () => {
      let query = supabase
        .from("profiles")
        .select("id")
        .eq("username", username);
      if (myId) query = query.neq("id", myId);
      const { data, error } = await query.maybeSingle();
      if (seq !== usernameSeq.current) return;
      if (error) {
        // No signal: don't say "available". Continue stays off until we know.
        usernameRetry.current = setTimeout(() => setUsernameTick((n) => n + 1), 3000);
        return;
      }
      setUsernameStatus(data ? "taken" : "available");
    }, 400);
    return () => {
      clearTimeout(timer);
      if (usernameRetry.current) clearTimeout(usernameRetry.current);
    };
  }, [username, myId, usernameTick]);

  // Debounced user search (step 6)
  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const seq = ++searchSeq.current;
    const timer = setTimeout(async () => {
      let query = supabase
        .from("profiles")
        .select("id, username, avatar_url, bio")
        .ilike("username", `%${q}%`)
        .not("avatar_url", "is", null)
        .not("id", "in", `(${HIDDEN_HERE.join(",")})`)
        .limit(20);
      if (myId) query = query.neq("id", myId);
      const { data } = await query;
      if (seq !== searchSeq.current) return;
      setSearchResults((data ?? []) as SuggestedUser[]);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, myId]);

  // Load suggested users when arriving at step 6
  useEffect(() => {
    if (stepIndex !== 5 || suggestedLoaded || !myId) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, avatar_url, bio")
        .neq("id", myId)
        .not("avatar_url", "is", null)
        .not("id", "in", `(${HIDDEN_HERE.join(",")})`)
        .order("created_at", { ascending: false })
        .limit(15);
      setSuggested((data ?? []) as SuggestedUser[]);
      setSuggestedLoaded(true);
    })();
  }, [stepIndex, suggestedLoaded, myId]);

  function goBack() {
    // Step 1 (Terms) is skipped: it was accepted on the login screen
    if (stepIndex === 7) setStepIndex(0);
    else if (stepIndex === 8) setStepIndex(member.canParticipate ? 5 : 4);
    else if (stepIndex === 2) setStepIndex(7);
    else if (stepIndex === 3) setStepIndex(2);
    else if (stepIndex > 0) setStepIndex(stepIndex - 1);
  }

  function getAge(date: Date): number {
    const today = new Date();
    let age = today.getFullYear() - date.getFullYear();
    const monthDiff = today.getMonth() - date.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
      age--;
    }
    return age;
  }

  // --- Step 1: Age ---
  async function handleAgeNext() {
    const age = getAge(birthdate);
    if (age < 18) {
      Alert.alert(t("tooYoungTitle"), t("tooYoungMsg"));
      return;
    }
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      Alert.alert(t("oops"), t("noSession"));
      return;
    }
    {
      const { error } = await supabase
        .from("profiles")
        // The Terms were accepted on the login screen (required checkbox with
        // links), so record it here instead of a second scroll-to-accept step
        .update({ birthdate: birthdate.toISOString().split("T")[0], eula_accepted_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) {
        setLoading(false);
        Alert.alert(t("oops"), t("saveFailedConnection"));
        return;
      }
    }
    setLoading(false);
    setStepIndex(7);
  }

  // --- Gender (1.0.29) ---
  async function handleGenderNext() {
    if (!gender || loading) return;
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      Alert.alert(t("oops"), t("noSession"));
      return;
    }
    const { error } = await supabase.from("profile_private").upsert({ id: user.id, gender });
    setLoading(false);
    if (error) {
      Alert.alert(t("oops"), t("saveFailedConnection"));
      return;
    }
    setStepIndex(2);
  }

  // --- Step 2: Terms ---
  function handleEulaScroll(event: any) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const nearBottom =
      contentOffset.y + layoutMeasurement.height >= contentSize.height - 50;
    if (nearBottom) setEulaScrolled(true);
  }

  async function handleEulaAccept() {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase
        .from("profiles")
        .update({ eula_accepted_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) {
        setLoading(false);
        Alert.alert(t("oops"), t("saveFailedConnection"));
        return;
      }
    }
    setLoading(false);
    setStepIndex(2);
  }

  // --- Step 3: Username ---
  function onChangeUsername(value: string) {
    const clean = value
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, "")
      .slice(0, 20);
    setUsername(clean);
  }

  async function handleUsernameNext() {
    if (usernameStatus !== "available") return;
    setLoading(true);
    if (referralField.current && !(await referralField.current.submit())) {
      setLoading(false);
      return;
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      Alert.alert(t("oops"), t("noSession"));
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ username })
      .eq("id", user.id);
    setLoading(false);
    if (error) {
      if (error.code === "23505") {
        setUsernameStatus("taken");
        logFunnel("username_taken");
      } else {
        Alert.alert(t("oops"), t("saveFailed"));
      }
      return;
    }
    setStepIndex(3);
  }

  // --- Step 4: Name and photo ---
  // Photo step funnel (1.0.17): half of sign-ups stop here, find out where
  const photoViewLogged = useRef(false);
  useEffect(() => {
    if (stepIndex !== 3 || photoViewLogged.current) return;
    photoViewLogged.current = true;
    logFunnel("photo_step_view");
  }, [stepIndex]);

  // Someone who left halfway keeps what they already uploaded
  useEffect(() => {
    if (stepIndex !== 3 || photosLoaded) return;
    let cancelled = false;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data: me } = await supabase
        .from("profiles")
        .select("avatar_url, bio")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (me?.avatar_url) setAvatarUrl(me.avatar_url);
      if (me?.bio) setBio((b) => b || me.bio);
      setPhotosLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [stepIndex, photosLoaded]);

  async function pickAvatar() {
    if (avatarLocal || avatarUrl) logFunnel("photo_retry");
    logFunnel("photo_picker_open");
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
    } catch (e: any) {
      const code = String(e?.code ?? e?.name ?? "picker");
      if (/permission/i.test(code + " " + String(e?.message ?? ""))) {
        logFunnel("photo_permission_denied", null, code);
        Alert.alert(t("oops"), t("photoPermission"), [
          { text: t("photoNotNow"), style: "cancel" },
          { text: t("photoSettings"), onPress: () => Linking.openSettings() },
        ]);
      } else {
        logFunnel("photo_upload_error", null, `picker:${code}`);
        Alert.alert(t("oops"), t("photoUploadFailed"));
      }
      return;
    }
    if (result.canceled || !result.assets[0]) {
      logFunnel("photo_picker_cancel");
      return;
    }
    logFunnel("photo_picked");
    const uri = result.assets[0].uri;
    setAvatarLocal(uri);
    const seq = ++faceSeq.current;
    setFace("checking");
    const found = await showsFace(uri);
    if (seq !== faceSeq.current) return;
    logFunnel("photo_face", null, found);
    setFace(found === "no" ? "no" : "ok");
  }

  // Returns the new URL, or an error code for the funnel ("resize", "storage:403"...)
  async function uploadAvatar(uri: string, userId: string): Promise<{ url: string } | { error: string }> {
    const fileName = `${userId}/avatar.jpg`;
    // Re-encoded so the public file never carries the photo's GPS metadata
    let clean;
    try {
      clean = await manipulateAsync(uri, [{ resize: { width: 720 } }], {
        compress: 0.8,
        format: SaveFormat.JPEG,
      });
    } catch (e: any) {
      return { error: `resize:${e?.code ?? "fail"}` };
    }
    let base64: string;
    try {
      base64 = await FileSystem.readAsStringAsync(clean.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
    } catch (e: any) {
      return { error: `read:${e?.code ?? "fail"}` };
    }
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(fileName, decode(base64), {
        contentType: "image/jpeg",
        upsert: true,
      });
    if (uploadError) {
      const status = (uploadError as any).statusCode ?? (uploadError as any).status ?? uploadError.name ?? "fail";
      return { error: `storage:${status}` };
    }
    const {
      data: { publicUrl },
    } = supabase.storage.from("avatars").getPublicUrl(fileName);
    const newAvatarUrl = `${publicUrl}?t=${Date.now()}`;
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: newAvatarUrl })
      .eq("id", userId);
    return updateError ? { error: `profile:${updateError.code ?? "fail"}` } : { url: newAvatarUrl };
  }

  // A new photo counts once the face check passed (or couldn't run)
  const photosReady = photosLoaded && (avatarLocal ? face === "ok" : !!avatarUrl);

  async function handleProfileNext() {
    if (!photosReady || loading) return;
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert(t("oops"), t("noSession"));
        return;
      }
      if (avatarLocal) {
        setUploadStatus(t("uploadingPhotos"));
        const up = await uploadAvatar(avatarLocal, user.id);
        if ("error" in up) {
          logFunnel("photo_upload_error", null, up.error);
          Alert.alert(t("oops"), t("photoUploadFailed"));
          return;
        }
        logFunnel("photo_uploaded");
        setAvatarUrl(up.url);
        setAvatarLocal(null);
      }
      // Members are asked for 3 "about you" photos after their first event.
      // Applicants send their photos in the application.
      if (member.canParticipate) await markAboutPhotosToAsk(user.id);
      if (bio.trim()) {
        await supabase.from("profiles").update({ bio: bio.trim() }).eq("id", user.id);
      }
      setStepIndex(4);
    } catch (e: any) {
      if (avatarLocal) logFunnel("photo_upload_error", null, `exception:${e?.code ?? e?.name ?? "fail"}`);
      Alert.alert(t("oops"), t("photoUploadFailed"));
    } finally {
      setUploadStatus(null);
      setLoading(false);
    }
  }

  // --- Step 5: Phone ---
  const phoneValid = phone.length === 0 || phone.length === 10;
  const countryFlag =
    PHONE_COUNTRIES.find((c) => c.code === countryCode)?.flag ?? "";

  function cycleCountry() {
    const i = PHONE_COUNTRIES.findIndex((c) => c.code === countryCode);
    setCountryCode(PHONE_COUNTRIES[(i + 1) % PHONE_COUNTRIES.length].code);
  }

  async function handlePhoneNext() {
    if (!phoneValid) return;
    if (phone.length === 10) {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from("profiles")
          .update({ phone: `${countryCode}${phone}` })
          .eq("id", user.id);
        if (error) {
          setLoading(false);
          Alert.alert(t("oops"), t("phoneSaveFailed"));
          return;
        }
      }
      setLoading(false);
    }
    afterPhone();
  }

  // --- Step 6: Friends ---
  // App Store 5.1.2: explain the upload and get consent before reading contacts
  function askContactsConsent() {
    Alert.alert(t("contactsConsentTitle"), t("contactsConsentMsg"), [
      { text: t("contactsConsentDeny"), style: "cancel" },
      { text: t("contactsConsentAllow"), onPress: () => syncContacts() },
    ]);
  }

  async function syncContacts() {
    setContactsState("loading");
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== "granted") {
        setContactsState("denied");
        return;
      }
      const { data: deviceContacts } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
      });

      const phoneVariants = new Set<string>();
      for (const contact of deviceContacts ?? []) {
        for (const p of contact.phoneNumbers ?? []) {
          const digits = (p.number ?? "").replace(/\D/g, "");
          if (digits.length < 10) continue;
          const last10 = digits.slice(-10);
          phoneVariants.add(last10);
          // Match profiles saved under either supported country code
          for (const c of PHONE_COUNTRIES) {
            phoneVariants.add(`${c.code}${last10}`);
          }
        }
      }

      const matches: SuggestedUser[] = [];
      const seen = new Set<string>();
      for (const chunk of chunkArray([...phoneVariants], 200)) {
        let { data, error } = await supabase.rpc("match_contact_phones", { phones: chunk });
        if (error) {
          // Older backend without the RPC
          let query = supabase
            .from("profiles")
            .select("id, username, avatar_url, bio")
            .in("phone", chunk);
          if (myId) query = query.neq("id", myId);
          ({ data } = await query);
        }
        for (const row of (data ?? []) as SuggestedUser[]) {
          if (row.id === myId) continue;
          if (!seen.has(row.id)) {
            seen.add(row.id);
            matches.push(row);
          }
        }
      }
      setContactMatches(matches);
      setContactsState("connected");
    } catch {
      setContactsState("idle");
      Alert.alert(t("oops"), t("contactsFailed"));
    }
  }

  async function followUser(target: SuggestedUser) {
    if (!myId || followed[target.id]) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Optimistic: accounts are request-based, so the follow lands as pending
    setFollowed((prev) => ({ ...prev, [target.id]: true }));
    const { error } = await supabase.from("follows").insert({
      follower_id: myId,
      following_id: target.id,
    });
    if (error) {
      setFollowed((prev) => ({ ...prev, [target.id]: false }));
      Alert.alert(t("error"), t("followFailed"));
      return;
    }
    notify(target.id, "follow_request");
  }

  // --- Notifications (before the photo since 1.0.17) ---
  // Push token and weekend reminders are set up here, so people who stop at
  // the photo still get them. Reminders only start if they tap the button.
  // Which step people reach and finish
  const lastStep = useRef<number | null>(null);
  useEffect(() => {
    if (!introDone) return;
    const names: Record<number, string> = { 0: "birthday", 7: "gender", 2: "username", 3: "photo", 4: "phone", 5: "friends", 8: "location" };
    const prev = lastStep.current;
    if (prev !== null && ORDER.indexOf(stepIndex) > ORDER.indexOf(prev)) logFunnel("onb_step_done", null, names[prev]);
    lastStep.current = stepIndex;
    if (names[stepIndex]) logFunnel("onb_step_view", null, names[stepIndex]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex, introDone]);

  // Someone who stopped at the photo comes back to it (e.g. from a reminder)
  const resumeKey = myId ? `onboarding:photo:${myId}` : null;
  useEffect(() => {
    if (!resumeKey) return;
    if (stepIndex === 3) AsyncStorage.setItem(resumeKey, "1").catch(() => {});
  }, [stepIndex, resumeKey]);
  const resumeChecked = useRef(false);
  useEffect(() => {
    if (!resumeKey || resumeChecked.current) return;
    resumeChecked.current = true;
    AsyncStorage.getItem(resumeKey)
      .then((v) => {
        if (v === "1") {
          setStepIndex((i) => (i === 0 ? 3 : i));
        }
      })
      .catch(() => {});
  }, [resumeKey]);

  // --- Step 7: Notificaciones + finish ---
  const finishOnboarding = useCallback(
    async (requestNotifications: boolean) => {
      if (requestNotifications && Platform.OS !== "web") {
        try {
          const { status } = await Notifications.requestPermissionsAsync();
          if (status === "granted") await registerPushToken();
        } catch {
          // Permission errors shouldn't block finishing onboarding
        }
      }

      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert(t("oops"), t("noSession"));
        setLoading(false);
        return;
      }

      const { data: profileRow } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

      if (!profileRow) {
        const { error: insertErr } = await supabase.from("profiles").insert({
          id: user.id,
          username: username || `user_${user.id.slice(0, 8)}`,
          onboarding_completed: true,
          birthdate: birthdate.toISOString().split("T")[0],
          eula_accepted_at: new Date().toISOString(),
        });
        if (insertErr) {
          Alert.alert(t("oops"), t("profileCreateFailed"));
          setLoading(false);
          return;
        }
      } else {
        const { error: updateErr } = await supabase
          .from("profiles")
          .update({ onboarding_completed: true })
          .eq("id", user.id);
        if (updateErr) {
          Alert.alert(t("oops"), t("profileUpdateFailed"));
          setLoading(false);
          return;
        }
      }

      // Tells Meta ads a new account was created (aggregated measurement, no
      // tracking prompt, no advertising ID). Lets campaigns optimize for signups.
      const regMethod =
        user.app_metadata?.provider === "apple" ? "apple" : user.app_metadata?.provider === "google" ? "google" : "email";
      try {
        AppEventsLogger.logEvent(AppEventsLogger.AppEvents.CompletedRegistration, {
          [AppEventsLogger.AppEventParams.RegistrationMethod]: regMethod,
        });
      } catch {}
      // Same signup for TikTok (iPhone, App Events SDK)
      tiktokRegistration(regMethod);

      logFunnel("onb_step_done", null, "all");
      await markWelcomePending(user.id);
      await refreshProfile();
      setLoading(false);
      // New people follow nobody yet: start on the map, on their location,
      // zoomed to fit every event in their area
      // The map asks for a rating after its signup question, only if they
      // already sent a follow request here (otherwise their first follow asks)
      router.replace({
        pathname: "/(tabs)/map",
        params: { welcome: "1", ...(Object.values(followed).some(Boolean) ? { askReview: "1" } : {}) },
      });
    },
    [username, birthdate, refreshProfile, router, followed]
  );

  // --- Shared chrome ---
  function renderHeader() {
    return (
      <View style={styles.header}>
        {stepIndex > 0 ? (
          <TouchableOpacity onPress={goBack} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("back")}>
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backPlaceholder} />
        )}
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, progressStyle]} />
        </View>
        <View style={styles.backPlaceholder} />
      </View>
    );
  }

  function renderFooter(opts: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    onSkip?: () => void;
  }) {
    const isDisabled = opts.disabled || loading;
    return (
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.cta, isDisabled && styles.ctaDisabled]}
          onPress={opts.onPress}
          disabled={isDisabled}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color={colors.background} />
          ) : (
            <Text style={styles.ctaText}>{opts.title}</Text>
          )}
        </TouchableOpacity>
        {opts.onSkip ? (
          <TouchableOpacity
            onPress={opts.onSkip}
            disabled={loading}
            hitSlop={HIT_SLOP}
            style={styles.skipBtn}
          >
            <Text style={styles.skipText}>{t("skip")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  function renderTitle(title: string, subtitle?: string) {
    return (
      <View style={styles.titleBlock}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    );
  }

  function renderUsernameStatus() {
    switch (usernameStatus) {
      case "checking":
        return (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={colors.textMuted} />
            <Text style={styles.statusTextMuted}>{t("checking")}</Text>
          </View>
        );
      case "available":
        return (
          <View style={styles.statusRow}>
            <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
            <Text style={styles.statusTextOk}>{t("available")}</Text>
          </View>
        );
      case "taken":
        return (
          <View style={styles.statusRow}>
            <Ionicons name="close-circle" size={16} color={colors.error} />
            <Text style={styles.statusTextError}>{t("taken")}</Text>
          </View>
        );
      case "invalid":
        return (
          <View style={styles.statusRow}>
            <Text style={styles.statusTextMuted}>{t("usernameRules")}</Text>
          </View>
        );
      default:
        return <View style={styles.statusRow} />;
    }
  }

  function renderFollowRow({ item }: { item: SuggestedUser }) {
    const isFollowed = !!followed[item.id];
    return (
      <View style={styles.userRow}>
        <Avatar username={item.username} avatarUrl={item.avatar_url} size="md" />
        <View style={styles.userInfo}>
          <Text style={styles.userName} numberOfLines={1}>
            {item.username}
          </Text>
          {item.bio ? (
            <Text style={styles.userBio} numberOfLines={1}>
              {item.bio}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.followBtn, isFollowed && styles.followBtnDone]}
          onPress={() => followUser(item)}
          disabled={isFollowed}
          activeOpacity={0.8}
        >
          <Text
            style={[styles.followBtnText, isFollowed && styles.followBtnTextDone]}
          >
            {isFollowed ? t("requested") : t("follow")}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // --- Steps ---
  function renderStep() {
    switch (stepIndex) {
      case 0:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("birthdayTitle"), t("birthdaySubtitle"))}
            <View style={styles.centerFill}>
              <DateTimePicker
                value={birthdate}
                mode="date"
                display="spinner"
                onChange={(_, date) => {
                  if (!date) return;
                  setBirthdate(date);
                  setBirthdatePicked(true);
                }}
                maximumDate={new Date()}
                minimumDate={new Date(1940, 0, 1)}
                textColor={colors.text}
                themeVariant="dark"
              />
            </View>
            {renderFooter({ title: t("continue"), onPress: handleAgeNext, disabled: !birthdatePicked })}
          </View>
        );

      case 1:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("termsTitle"))}
            <ScrollView
              style={styles.eulaScroll}
              onScroll={handleEulaScroll}
              scrollEventThrottle={200}
              onContentSizeChange={(_, height) => setEulaContentHeight(height)}
              onLayout={(e) => setEulaLayoutHeight(e.nativeEvent.layout.height)}
            >
              <Text style={styles.eulaText}>{EULA_TEXT}</Text>
            </ScrollView>
            {!eulaScrolled && (
              <Text style={styles.scrollHint}>{t("scrollHint")}</Text>
            )}
            {renderFooter({
              title: t("accept"),
              onPress: handleEulaAccept,
              disabled: !eulaScrolled,
            })}
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContent}>
            {/* Scrolls behind the keyboard so Continue always stays in view */}
            <ScrollView
              ref={usernameScroll}
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
            >
            {renderTitle(t("usernameTitle"), t("usernameSubtitle"))}
            <View style={styles.fieldWrap}>
              <View style={styles.inputPill}>
                <Text style={styles.atPrefix}>@</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={onChangeUsername}
                  placeholder={t("usernamePlaceholder")}
                  placeholderTextColor={colors.textDim}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={20}
                  autoFocus={roomy}
                />
              </View>
              {renderUsernameStatus()}
              <ReferralCodeField
                ref={referralField}
                onFocus={() => setTimeout(() => usernameScroll.current?.scrollToEnd({ animated: true }), 250)}
              />
            </View>
            </ScrollView>
            {renderFooter({
              title: t("continue"),
              onPress: handleUsernameNext,
              disabled: usernameStatus !== "available",
            })}
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("profileTitle"), t("profileSubtitle"))}
            <ScrollView
              style={styles.flex}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
            <View style={styles.avatarSection}>
              <TouchableOpacity
                onPress={pickAvatar}
                activeOpacity={0.8}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={t("profilePhotoLabel")}
              >
                <View style={[styles.avatarCircle, face === "no" && !!avatarLocal && styles.avatarCircleNoFace]}>
                  {avatarLocal || avatarUrl ? (
                    <Image
                      source={{ uri: avatarLocal ?? avatarUrl! }}
                      style={styles.avatarImage}
                      transition={200}
                    />
                  ) : (
                    <Ionicons
                      name="person"
                      size={48}
                      color={colors.textDim}
                    />
                  )}
                </View>
                <View style={styles.avatarPlusChip}>
                  <Ionicons
                    name={avatarLocal || avatarUrl ? "pencil" : "add"}
                    size={avatarLocal || avatarUrl ? 13 : 16}
                    color={colors.background}
                  />
                </View>
              </TouchableOpacity>
              <Text style={styles.avatarCaption}>{t("profilePhotoLabel")}</Text>
            </View>
            </ScrollView>
            <Text style={[styles.photosNotice, !!avatarLocal && face === "no" && styles.photosNoticeNoFace]}>
              {uploadStatus ??
                (avatarLocal && face === "checking"
                  ? t("checkingFace")
                  : avatarLocal && face === "no"
                    ? t("noFace")
                    : photosReady
                      ? " "
                      : t("photosRequired"))}
            </Text>
            {renderFooter({
              title: t("continue"),
              onPress: handleProfileNext,
              disabled: !photosReady,
            })}
          </View>
        );

      case 4:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("phoneTitle"), t("phoneSubtitle"))}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>{t("optional")}</Text>
              <View style={styles.inputPill}>
                <TouchableOpacity
                  style={styles.countryChip}
                  onPress={cycleCountry}
                  hitSlop={HIT_SLOP}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={t("changeCountryCode")}
                >
                  <Text style={styles.countryChipText}>
                    {countryFlag} {countryCode}
                  </Text>
                </TouchableOpacity>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
                  placeholder={PHONE_PLACEHOLDERS[countryCode] ?? PHONE_PLACEHOLDERS["+1"]}
                  placeholderTextColor={colors.textDim}
                  keyboardType="number-pad"
                  maxLength={10}
                />
                {phone.length === 10 && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={colors.accent}
                  />
                )}
              </View>
            </View>
            <View style={styles.flexSpacer} />
            {renderFooter({
              title: t("continue"),
              onPress: handlePhoneNext,
              disabled: !phoneValid,
              onSkip: afterPhone,
            })}
          </View>
        );

      case 5: {
        const matchIds = new Set(contactMatches.map((m) => m.id));
        const showingSearch = search.trim().length > 0;
        const listData = (showingSearch
          ? searchResults
          : [...contactMatches, ...suggested.filter((s) => !matchIds.has(s.id))]
        ).filter((u) => !!u.avatar_url && !HIDDEN_HERE.includes(u.id));
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("friendsTitle"), t("friendsSubtitle"))}

            <View style={styles.contactsCard}>
              <View style={styles.contactsIconWrap}>
                <Ionicons name="people" size={22} color={colors.text} />
              </View>
              <View style={styles.contactsInfo}>
                <Text style={styles.contactsTitle}>{t("syncContacts")}</Text>
                <Text style={styles.contactsSub}>
                  {contactsState === "denied"
                    ? t("noContactsAccess")
                    : t("findFriends")}
                </Text>
                {contactsState !== "connected" && (
                  <Text style={styles.contactsNote}>{t("contactsNote")}</Text>
                )}
              </View>
              {contactsState === "connected" ? (
                <View style={styles.connectedChip}>
                  <Text style={styles.connectedChipText}>{t("connected")}</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.connectBtn}
                  onPress={askContactsConsent}
                  disabled={contactsState === "loading"}
                  activeOpacity={0.8}
                >
                  {contactsState === "loading" ? (
                    <ActivityIndicator size="small" color={colors.background} />
                  ) : (
                    <Text style={styles.connectBtnText}>{t("connect")}</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>

            <View style={[styles.inputPill, styles.searchPill]}>
              <Ionicons name="search" size={18} color={colors.textDim} />
              <TextInput
                style={styles.input}
                value={search}
                onChangeText={setSearch}
                placeholder={t("searchPlaceholder")}
                placeholderTextColor={colors.textDim}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <FlatList
              data={listData}
              keyExtractor={(item) => item.id}
              renderItem={renderFollowRow}
              style={styles.userList}
              ListHeaderComponent={
                !showingSearch && contactMatches.length > 0 ? (
                  <Text style={styles.sectionLabel}>{t("fromContacts")}</Text>
                ) : null
              }
              ListEmptyComponent={
                <Text style={styles.emptyList}>
                  {showingSearch
                    ? t("noSearchResults")
                    : t("noSuggestions")}
                </Text>
              }
              keyboardShouldPersistTaps="handled"
            />

            {renderFooter({
              title: t("continue"),
              onPress: () => toLocationOrFinish(),
              onSkip: () => toLocationOrFinish(),
            })}
          </View>
        );
      }

      case 8:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("locTitle"), t("locSubtitle"))}
            <NearbyPulse />
            <View style={{ flex: 1 }} />
            {renderFooter({
              title: t("locOn"),
              onPress: enableLocation,
              onSkip: () => {
                logFunnel("loc_denied", null, "skip");
                finishOnboarding(false);
              },
            })}
          </View>
        );

      case 7:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("genderTitle"), t("genderSubtitle"))}
            <View style={styles.genderList} accessibilityRole="radiogroup">
              {(["woman", "man", "other"] as const).map((g) => (
                <TouchableOpacity
                  key={g}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setGender(g);
                  }}
                  style={[styles.genderOption, gender === g && styles.genderOptionOn]}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: gender === g }}
                >
                  <Text style={[styles.genderText, gender === g && styles.genderTextOn]}>{t(g)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.flexSpacer} />
            {renderFooter({ title: t("continue"), onPress: handleGenderNext, disabled: !gender })}
          </View>
        );

      default:
        return null;
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {renderHeader()}
        <Animated.View
          key={stepIndex}
          entering={FadeInRight.duration(250)}
          exiting={FadeOut.duration(120)}
          style={styles.flex}
        >
          {renderStep()}
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  backPlaceholder: { width: 26 },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  stepContent: {
    flex: 1,
    // Centered column on wide screens (unfolded iPhone Duo)
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxxl,
  },
  titleBlock: {
    marginBottom: spacing.xxxl,
  },
  title: {
    fontSize: 32, fontFamily: type.serif,
    color: colors.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: fonts.body,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  centerFill: {
    flex: 1,
    justifyContent: "center",
  },
  flexSpacer: { flex: 1 },
  footer: {
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
  },
  cta: {
    backgroundColor: colors.accent,
    height: 56,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaDisabled: {
    opacity: 0.4,
  },
  ctaText: {
    color: colors.background,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  skipBtn: {
    alignSelf: "center",
    marginTop: spacing.lg,
  },
  skipText: {
    color: colors.textMuted,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  // EULA
  eulaScroll: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  eulaText: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    lineHeight: 22,
    paddingBottom: spacing.lg,
  },
  scrollHint: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    textAlign: "center",
    marginTop: spacing.md,
  },
  // Inputs
  fieldWrap: {
    gap: spacing.sm,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    marginLeft: spacing.xs,
  },
  inputPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    height: 56,
    gap: spacing.sm,
  },
  atPrefix: {
    color: colors.textMuted,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: fonts.body,
    height: "100%",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: 20,
    marginLeft: spacing.xs,
  },
  statusTextMuted: {
    color: colors.textMuted,
    fontSize: fonts.caption,
  },
  statusTextOk: {
    color: colors.accent,
    fontSize: fonts.caption,
    fontWeight: "600",
  },
  statusTextError: {
    color: colors.error,
    fontSize: fonts.caption,
    fontWeight: "600",
  },
  // Avatar step
  avatarSection: {
    alignItems: "center",
    marginBottom: spacing.xxxl,
  },
  avatarCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarCaption: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  avatarCircleNoFace: { borderWidth: 2, borderColor: colors.error },
  photosNoticeNoFace: { color: colors.error, paddingHorizontal: spacing.xl },
  genderList: { paddingHorizontal: spacing.xl, gap: spacing.md, marginTop: spacing.lg },
  genderOption: {
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  genderOptionOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  genderText: { color: colors.text, fontFamily: type.sansMedium, fontSize: 17 },
  genderTextOn: { color: colors.background },
  photosNotice: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    textAlign: "center",
    paddingTop: spacing.sm,
  },
  avatarPlusChip: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.background,
  },
  // Phone step
  countryChip: {
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  countryChipText: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  // Friends step
  contactsCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  contactsIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  contactsInfo: { flex: 1 },
  contactsTitle: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  contactsSub: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: 2,
  },
  contactsNote: {
    color: colors.textDim,
    fontSize: 11,
    marginTop: 4,
  },
  connectBtn: {
    backgroundColor: colors.accent,
    borderRadius: 4,
    paddingHorizontal: spacing.lg,
    height: 34,
    minWidth: 88,
    alignItems: "center",
    justifyContent: "center",
  },
  connectBtnText: {
    color: colors.background,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  connectedChip: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  connectedChipText: {
    color: colors.textSecondary,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  searchPill: {
    height: 48,
    marginBottom: spacing.sm,
  },
  userList: { flex: 1 },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    paddingVertical: spacing.sm,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  userInfo: { flex: 1 },
  userName: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  userBio: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: 1,
  },
  followBtn: {
    backgroundColor: colors.accent,
    borderRadius: 4,
    paddingHorizontal: spacing.lg,
    height: 32,
    minWidth: 92,
    alignItems: "center",
    justifyContent: "center",
  },
  followBtnDone: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.border,
  },
  followBtnText: {
    color: colors.background,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  followBtnTextDone: {
    color: colors.textSecondary,
  },
  emptyList: {
    color: colors.textDim,
    fontSize: fonts.small,
    textAlign: "center",
    paddingVertical: spacing.xxl,
  },
  // Notifications mock
  mockStack: {
    gap: spacing.md,
  },
  mockCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  mockCardBack: {
    opacity: 0.5,
    transform: [{ scale: 0.94 }, { rotate: "-1.5deg" }],
    marginBottom: -spacing.sm,
  },
  mockCardMid: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }, { rotate: "1deg" }],
    marginBottom: -spacing.sm,
  },
  mockCardFront: {
    transform: [{ rotate: "-0.5deg" }],
  },
  mockAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  mockTextWrap: { flex: 1 },
  mockText: {
    color: colors.text,
    fontSize: fonts.small,
  },
  mockBold: {
    fontWeight: "800",
  },
  mockTime: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginTop: 2,
  },
});
