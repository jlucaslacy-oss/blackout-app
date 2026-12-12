import { logFunnel } from "../../lib/funnel";
import { useBothGetWeek } from "../../lib/referral";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Alert,
  FlatList,
  Dimensions,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Switch,
  useWindowDimensions,
  Share,
} from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { VideoView, useVideoPlayer } from "expo-video";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import { decode } from "base64-arraybuffer";
import { GestureDetector, Gesture, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, withRepeat, runOnJS } from "react-native-reanimated";
import { supabase } from "../../lib/supabase";
import { PROFILE_COLUMNS } from "../../lib/profilePrivacy";
import { Profile, Post, FollowStatus } from "../../lib/types";
import Avatar from "../../components/Avatar";
import CommentSheet from "../../components/CommentSheet";
import PinchZoom from "../../components/PinchZoom";
import Button from "../../components/Button";
import { colors, spacing, fonts, radii, type } from "../../components/theme";
import AnswersCard from "../../components/AnswersCard";
import { getWeekendPref, setWeekendReminders } from "../../lib/weekendReminders";
import { useMembership } from "../../lib/membership";
import { defineStrings } from "../../lib/i18n";
import { useFreeUntil } from "../../lib/freeUntil";
import SparkIcon from "../../components/SparkIcon";
import { usePlus } from "../../lib/plus";

import { a11y } from "../../lib/a11y";
import { VerifiedBadge } from "../../components/VerifiedBadge";
import AddEmailSheet from "../../components/AddEmailSheet";
import { myEmail } from "../../lib/email";
import { openWriteReview } from "../../lib/review";
const t = defineStrings({
  en: {
    viewComments: (p) => (p.n === 1 ? "View 1 comment" : `View all ${p.n} comments`),
    error: "Oops",
    usernameEmpty: "Username can't be empty",
    usernameMin: "At least {min} characters",
    usernameMax: "{max} characters max",
    usernameChars: "Only lowercase letters, numbers, periods and underscores",
    usernameTaken: "That username is taken",
    saveFailed: "Couldn't save. Try again.",
    account: "Account",
    emailRow: "Email",
    rate: "Rate Danzo",
    rateSub: "A review helps more people find us",
    addEmail: "Add your email",
    cancel: "Cancel",
    delete: "Delete",
    options: "Options",
    deletePost: "Delete post",
    deletePostConfirm: "Are you sure? This can't be undone.",
    deletePostFailed: "Couldn't delete the post. Try again.",
    posts: "Posts",
    followers: "Followers",
    following: "Following",
    usernamePlaceholder: "Username",
    bioPlaceholder: "Bio (optional)",
    save: "Save",
    editProfile: "Edit profile",
    changePhoto: "Change photo",
    allYourPhotos: "All your posts",
    comment: "Comment",
    noOneYet: "No one here yet",
    settings: "Settings",
    logOut: "Log out",
    demoQuestions: "App Review: see the questions",
    demoQuestionsSub: "What every new account answers",
    demoPaywall: "App Review: see the paywall",
    demoPaywallSub: "Danzo+ is required for every account. This demo is exempt.",
    answers: "About you",
    answersSub: "Interests, what you like to do and more",
    applications: "Applications",
    applicationsSub: "Review who joins Danzo",
    weekendReminders: "Weekend reminders",
    weekendRemindersSub: "Thursday–Saturday heads-ups",
    notifDisabled: "Notifications are off for Danzo. Turn them on in your iPhone Settings.",
    privacy: "Privacy",
    terms: "Terms of Use",
    plusSub: "Unlimited sparks, 48h matches",
    plusExempt: "Included with your account. You don't pay.",
    invite: "Refer a friend",
    inviteSub: "Get a week of Danzo+ on us for each one. No limit.",
    referBtn: "Refer a friend, get a week on us",
    referBtnBoth: "Bring a friend, you both get a week",
    plusActive: "Active",
    freeUntil: "Free until {date}",
    shareProfile: "Share profile",
    shareMsg: "I'm on Danzo as @{username}. See who's out and come say hi: {url}",
    emptyTitle: "Share your first photo",
    emptySub: "Post where you are tonight. Event photos disappear when the event ends.",
    emptyCta: "Post a photo",
  },
  es: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentario" : `Ver los ${p.n} comentarios`),
    error: "Ups",
    usernameEmpty: "El nombre de usuario no puede estar vacío",
    usernameMin: "Mínimo {min} caracteres",
    usernameMax: "Máximo {max} caracteres",
    usernameChars: "Solo minúsculas, números, puntos y guiones bajos",
    usernameTaken: "Ese nombre de usuario ya está ocupado",
    saveFailed: "No se pudo guardar. Intenta de nuevo.",
    account: "Cuenta",
    emailRow: "Correo",
    rate: "Califica Danzo",
    rateSub: "Una reseña ayuda a que más gente nos encuentre",
    addEmail: "Agrega tu correo",
    cancel: "Cancelar",
    delete: "Eliminar",
    options: "Opciones",
    deletePost: "Eliminar post",
    deletePostConfirm: "¿Seguro? Esto no se puede deshacer.",
    deletePostFailed: "No se pudo eliminar el post. Intenta de nuevo.",
    posts: "Posts",
    followers: "Seguidores",
    following: "Siguiendo",
    usernamePlaceholder: "Nombre de usuario",
    bioPlaceholder: "Bio (opcional)",
    save: "Guardar",
    editProfile: "Editar perfil",
    changePhoto: "Cambiar foto",
    allYourPhotos: "Todas tus fotos",
    comment: "Comentar",
    noOneYet: "Aún no hay nadie",
    settings: "Configuración",
    logOut: "Cerrar sesión",
    demoQuestions: "App Review: ver las preguntas",
    demoQuestionsSub: "Lo que contesta cada cuenta nueva",
    demoPaywall: "App Review: ver el paywall",
    demoPaywallSub: "Danzo+ es obligatorio para todas las cuentas. Este demo está exento.",
    answers: "Sobre ti",
    answersSub: "Intereses, lo que te gusta hacer y más",
    applications: "Solicitudes",
    applicationsSub: "Revisa quién entra a Danzo",
    weekendReminders: "Avisos de fin de semana",
    weekendRemindersSub: "Recordatorios de jueves a sábado",
    notifDisabled: "Las notificaciones de Danzo están apagadas. Actívalas en Ajustes de tu iPhone.",
    privacy: "Privacidad",
    terms: "Términos de uso",
    plusSub: "Sparks ilimitados, matches de 48h",
    plusExempt: "Incluido con tu cuenta. No pagas.",
    invite: "Invita a un amigo",
    inviteSub: "Te damos una semana de Danzo+ por cada uno. Sin límite.",
    referBtn: "Invita a un amigo, te damos una semana",
    referBtnBoth: "Trae a un amigo, los dos reciben una semana",
    plusActive: "Activo",
    freeUntil: "Gratis hasta el {date}",
    shareProfile: "Compartir perfil",
    shareMsg: "Estoy en Danzo como @{username}. Mira quién salió y ven a saludar: {url}",
    emptyTitle: "Comparte tu primera foto",
    emptySub: "Sube una foto de donde estás. Las fotos de eventos se borran cuando termina el evento.",
    emptyCta: "Subir foto",
  },
  de: {
    viewComments: (p) => (p.n === 1 ? "1 Kommentar ansehen" : `Alle ${p.n} Kommentare ansehen`),
    error: "Hoppla",
    usernameEmpty: "Der Benutzername darf nicht leer sein",
    usernameMin: "Mindestens {min} Zeichen",
    usernameMax: "Höchstens {max} Zeichen",
    usernameChars: "Nur Kleinbuchstaben, Zahlen, Punkte und Unterstriche",
    usernameTaken: "Dieser Benutzername ist vergeben",
    saveFailed: "Speichern fehlgeschlagen. Versuch es nochmal.",
    account: "Konto",
    emailRow: "E-Mail",
    rate: "Danzo bewerten",
    rateSub: "Eine Bewertung hilft mehr Leuten, uns zu finden",
    addEmail: "E-Mail hinzufügen",
    cancel: "Abbrechen",
    delete: "Löschen",
    options: "Optionen",
    deletePost: "Post löschen",
    deletePostConfirm: "Bist du sicher? Das kann nicht rückgängig gemacht werden.",
    deletePostFailed: "Post konnte nicht gelöscht werden. Versuch es nochmal.",
    posts: "Posts",
    followers: "Follower",
    following: "Folge ich",
    usernamePlaceholder: "Benutzername",
    bioPlaceholder: "Bio (optional)",
    save: "Speichern",
    editProfile: "Profil bearbeiten",
    changePhoto: "Foto ändern",
    allYourPhotos: "Alle deine Posts",
    comment: "Kommentieren",
    noOneYet: "Noch niemand hier",
    settings: "Einstellungen",
    logOut: "Abmelden",
    demoQuestions: "App Review: Fragen ansehen",
    demoQuestionsSub: "Was jedes neue Konto beantwortet",
    demoPaywall: "App Review: Paywall ansehen",
    demoPaywallSub: "Danzo+ ist für jedes Konto Pflicht. Diese Demo ist ausgenommen.",
    answers: "Über dich",
    answersSub: "Interessen, was du gern machst und mehr",
    applications: "Anfragen",
    applicationsSub: "Prüfe, wer Danzo beitritt",
    weekendReminders: "Wochenend-Erinnerungen",
    weekendRemindersSub: "Hinweise von Donnerstag bis Samstag",
    notifDisabled: "Mitteilungen für Danzo sind aus. Schalte sie in den iPhone-Einstellungen ein.",
    privacy: "Datenschutz",
    terms: "Nutzungsbedingungen",
    plusSub: "Unbegrenzte Sparks, 48h-Matches",
    plusExempt: "In deinem Konto enthalten. Du zahlst nichts.",
    invite: "Freund einladen",
    inviteSub: "Für jeden bekommst du eine Woche Danzo+ gratis. Ohne Limit.",
    referBtn: "Lade einen Freund ein, hol dir eine Woche gratis",
    referBtnBoth: "Bring einen Freund mit, ihr bekommt beide eine Woche",
    plusActive: "Aktiv",
    freeUntil: "Gratis bis {date}",
    shareProfile: "Profil teilen",
    shareMsg: "Ich bin auf Danzo als @{username}. Sieh, wer unterwegs ist, und sag Hallo: {url}",
    emptyTitle: "Teile dein erstes Foto",
    emptySub: "Poste, wo du heute Abend bist. Event-Fotos verschwinden, wenn das Event endet.",
    emptyCta: "Foto posten",
  },
  fr: {
    viewComments: (p) => (p.n === 1 ? "Voir 1 commentaire" : `Voir les ${p.n} commentaires`),
    error: "Oups",
    usernameEmpty: "Le nom d'utilisateur ne peut pas être vide",
    usernameMin: "Au moins {min} caractères",
    usernameMax: "{max} caractères max",
    usernameChars: "Seulement minuscules, chiffres, points et tirets bas",
    usernameTaken: "Ce nom d'utilisateur est déjà pris",
    saveFailed: "Impossible d'enregistrer. Réessaie.",
    account: "Compte",
    emailRow: "E-mail",
    rate: "Noter Danzo",
    rateSub: "Un avis aide plus de gens à nous trouver",
    addEmail: "Ajoute ton e-mail",
    cancel: "Annuler",
    delete: "Supprimer",
    options: "Options",
    deletePost: "Supprimer le post",
    deletePostConfirm: "Tu es sûr ? C'est irréversible.",
    deletePostFailed: "Impossible de supprimer le post. Réessaie.",
    posts: "Posts",
    followers: "Abonnés",
    following: "Abonnements",
    usernamePlaceholder: "Nom d'utilisateur",
    bioPlaceholder: "Bio (facultatif)",
    save: "Enregistrer",
    editProfile: "Modifier le profil",
    changePhoto: "Changer la photo",
    allYourPhotos: "Tous tes posts",
    comment: "Commenter",
    noOneYet: "Personne ici pour l'instant",
    settings: "Réglages",
    logOut: "Se déconnecter",
    demoQuestions: "App Review : voir les questions",
    demoQuestionsSub: "Ce à quoi répond chaque nouveau compte",
    demoPaywall: "App Review : voir le paywall",
    demoPaywallSub: "Danzo+ est obligatoire pour chaque compte. Cette démo en est exemptée.",
    answers: "À propos de toi",
    answersSub: "Centres d'intérêt, ce que tu aimes faire et plus",
    applications: "Demandes",
    applicationsSub: "Vérifie qui rejoint Danzo",
    weekendReminders: "Rappels du week-end",
    weekendRemindersSub: "Alertes du jeudi au samedi",
    notifDisabled: "Les notifications de Danzo sont désactivées. Active-les dans les Réglages de ton iPhone.",
    privacy: "Confidentialité",
    terms: "Conditions d'utilisation",
    plusSub: "Sparks illimités, matchs de 48 h",
    plusExempt: "Inclus avec ton compte. Tu ne paies rien.",
    invite: "Parrainer un ami",
    inviteSub: "Une semaine de Danzo+ offerte pour chacun. Sans limite.",
    referBtn: "Parraine un ami, gagne une semaine offerte",
    referBtnBoth: "Invite un ami, vous gagnez tous deux une semaine",
    plusActive: "Actif",
    freeUntil: "Gratuit jusqu'au {date}",
    shareProfile: "Partager le profil",
    shareMsg: "Je suis sur Danzo : @{username}. Vois qui est de sortie et viens dire bonjour : {url}",
    emptyTitle: "Partage ta première photo",
    emptySub: "Poste là où tu es ce soir. Les photos d'événements disparaissent à la fin de l'événement.",
    emptyCta: "Poster une photo",
  },
  it: {
    viewComments: (p) => (p.n === 1 ? "Vedi 1 commento" : `Vedi tutti i ${p.n} commenti`),
    error: "Ops",
    usernameEmpty: "Il nome utente non può essere vuoto",
    usernameMin: "Almeno {min} caratteri",
    usernameMax: "Massimo {max} caratteri",
    usernameChars: "Solo lettere minuscole, numeri, punti e trattini bassi",
    usernameTaken: "Questo nome utente è già in uso",
    saveFailed: "Impossibile salvare. Riprova.",
    account: "Account",
    emailRow: "Email",
    rate: "Valuta Danzo",
    rateSub: "Una recensione aiuta più persone a trovarci",
    addEmail: "Aggiungi la tua email",
    cancel: "Annulla",
    delete: "Elimina",
    options: "Opzioni",
    deletePost: "Elimina post",
    deletePostConfirm: "Sei sicuro? Non si può annullare.",
    deletePostFailed: "Impossibile eliminare il post. Riprova.",
    posts: "Post",
    followers: "Follower",
    following: "Seguiti",
    usernamePlaceholder: "Nome utente",
    bioPlaceholder: "Bio (facoltativa)",
    save: "Salva",
    editProfile: "Modifica profilo",
    changePhoto: "Cambia foto",
    allYourPhotos: "Tutti i tuoi post",
    comment: "Commenta",
    noOneYet: "Ancora nessuno qui",
    settings: "Impostazioni",
    logOut: "Esci",
    demoQuestions: "App Review: vedi le domande",
    demoQuestionsSub: "A cosa risponde ogni nuovo account",
    demoPaywall: "App Review: vedi il paywall",
    demoPaywallSub: "Danzo+ è obbligatorio per ogni account. Questa demo è esente.",
    answers: "Su di te",
    answersSub: "Interessi, cosa ti piace fare e altro",
    applications: "Richieste",
    applicationsSub: "Controlla chi entra in Danzo",
    weekendReminders: "Promemoria del weekend",
    weekendRemindersSub: "Avvisi da giovedì a sabato",
    notifDisabled: "Le notifiche di Danzo sono disattivate. Attivale nelle Impostazioni dell'iPhone.",
    privacy: "Privacy",
    terms: "Termini d'uso",
    plusSub: "Sparks illimitati, match di 48h",
    plusExempt: "Incluso nel tuo account. Non paghi.",
    invite: "Invita un amico",
    inviteSub: "Ti regaliamo una settimana di Danzo+ per ognuno. Senza limiti.",
    referBtn: "Invita un amico, ricevi una settimana in regalo",
    referBtnBoth: "Porta un amico, ricevete entrambi una settimana",
    plusActive: "Attivo",
    freeUntil: "Gratis fino al {date}",
    shareProfile: "Condividi profilo",
    shareMsg: "Sono su Danzo come @{username}. Guarda chi è in giro e vieni a salutare: {url}",
    emptyTitle: "Condividi la tua prima foto",
    emptySub: "Pubblica dove sei stasera. Le foto degli eventi spariscono quando l'evento finisce.",
    emptyCta: "Pubblica una foto",
  },
  pt: {
    viewComments: (p) => (p.n === 1 ? "Ver 1 comentário" : `Ver os ${p.n} comentários`),
    error: "Ups",
    usernameEmpty: "O nome de utilizador não pode estar vazio",
    usernameMin: "Pelo menos {min} caracteres",
    usernameMax: "Máximo {max} caracteres",
    usernameChars: "Só minúsculas, números, pontos e underscores",
    usernameTaken: "Esse nome de utilizador já está ocupado",
    saveFailed: "Não foi possível guardar. Tenta outra vez.",
    account: "Conta",
    emailRow: "Email",
    rate: "Avalia o Danzo",
    rateSub: "Uma avaliação ajuda mais pessoas a encontrar-nos",
    addEmail: "Adiciona o teu email",
    cancel: "Cancelar",
    delete: "Eliminar",
    options: "Opções",
    deletePost: "Eliminar publicação",
    deletePostConfirm: "Tens a certeza? Isto não pode ser desfeito.",
    deletePostFailed: "Não foi possível eliminar a publicação. Tenta outra vez.",
    posts: "Publicações",
    followers: "Seguidores",
    following: "A seguir",
    usernamePlaceholder: "Nome de utilizador",
    bioPlaceholder: "Bio (opcional)",
    save: "Guardar",
    editProfile: "Editar perfil",
    changePhoto: "Mudar foto",
    allYourPhotos: "Todas as tuas publicações",
    comment: "Comentar",
    noOneYet: "Ainda não há ninguém",
    settings: "Definições",
    logOut: "Terminar sessão",
    demoQuestions: "App Review: ver as perguntas",
    demoQuestionsSub: "O que cada conta nova responde",
    demoPaywall: "App Review: ver o paywall",
    demoPaywallSub: "O Danzo+ é obrigatório para todas as contas. Esta demo está isenta.",
    answers: "Sobre ti",
    answersSub: "Interesses, o que gostas de fazer e mais",
    applications: "Pedidos",
    applicationsSub: "Revê quem entra no Danzo",
    weekendReminders: "Avisos de fim de semana",
    weekendRemindersSub: "Lembretes de quinta a sábado",
    notifDisabled: "As notificações do Danzo estão desligadas. Ativa-as nas Definições do iPhone.",
    privacy: "Privacidade",
    terms: "Termos de utilização",
    plusSub: "Sparks ilimitados, matches de 48h",
    plusExempt: "Incluído na tua conta. Não pagas.",
    invite: "Convida um amigo",
    inviteSub: "Damos-te uma semana de Danzo+ por cada um. Sem limite.",
    referBtn: "Convida um amigo, ganha uma semana",
    referBtnBoth: "Traz um amigo, ambos ganham uma semana",
    plusActive: "Ativo",
    freeUntil: "Grátis até {date}",
    shareProfile: "Partilhar perfil",
    shareMsg: "Estou no Danzo como @{username}. Vê quem está a sair e vem dizer olá: {url}",
    emptyTitle: "Partilha a tua primeira foto",
    emptySub: "Publica onde estás esta noite. As fotos de eventos desaparecem quando o evento acaba.",
    emptyCta: "Publicar foto",
  },
});

const GRID_GAP = 1;
// Landing page that sends people to the App Store; ?s= is counted in link_clicks
const SHARE_URL = "https://jlucaslacy-oss.github.io/blackout-app/get/?s=share_profile";
const USERNAME_MAX = 20;
const USERNAME_MIN = 3;
const USERNAME_REGEX = /^[a-z0-9._]+$/;

function SkeletonPulse({ style }: { style?: object | object[] }) {
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [opacity]);
  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[{ backgroundColor: colors.surface }, style, animStyle]}
    />
  );
}

function VideoPlayer({ uri, active }: { uri: string; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    if (active) p.play();
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return (
    <VideoView
      style={styles.fullMedia}
      player={player}
      nativeControls
    />
  );
}

export default function ProfileScreen() {
  // Live window size: changes when an iPhone Duo is folded or unfolded.
  // Wide screens get a 4-column grid.
  const { width: winW, height: screenHeight } = useWindowDimensions();
  const gridCols = winW >= 600 ? 4 : 3;
  const gridSize = (winW - GRID_GAP * (gridCols - 1)) / gridCols;
  const pagerRef = useRef<FlatList<Post>>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedIndexRef = useRef(0);
  selectedIndexRef.current = selectedIndex;
  useEffect(() => {
    pagerRef.current?.scrollToOffset({ offset: selectedIndexRef.current * winW, animated: false });
  }, [winW]);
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
  const [pagerLocked, setPagerLocked] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [emailSheet, setEmailSheet] = useState(false);
  const [myMail, setMyMail] = useState<string | null>(null);
  useEffect(() => {
    if (settingsVisible) myEmail().then(setMyMail);
  }, [settingsVisible]);
  const plus = usePlus();
  const freeUntil = useFreeUntil();
  const member = useMembership();
  const bothWeeks = useBothGetWeek();
  const [weekendOn, setWeekendOn] = useState(false);
  useEffect(() => {
    if (settingsVisible) getWeekendPref().then((v) => setWeekendOn(v === "on"));
  }, [settingsVisible]);
  async function toggleWeekend(next: boolean) {
    setWeekendOn(next);
    const ok = await setWeekendReminders(next);
    if (!ok) {
      setWeekendOn(false);
      if (next) Alert.alert(t("error"), t("notifDisabled"));
    }
  }
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [followListVisible, setFollowListVisible] = useState(false);
  const [followListTitle, setFollowListTitle] = useState("");
  const [followListUsers, setFollowListUsers] = useState<Profile[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);
  const swipeY = useSharedValue(0);
  const bgOpacity = useSharedValue(1);

  function openModal(post: Post, index: number) {
    setSelectedPost(post);
    setSelectedIndex(index);
    setModalVisible(true);
    swipeY.value = 0;
    bgOpacity.value = 1;
  }

  function dismissModal() {
    setModalVisible(false);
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

  const fetchProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", user.id)
      .single();

    if (data) {
      const p = data as Profile;
      setProfile(p);
      setUsername(p.username);
      setBio(p.bio ?? "");
    }
  }, []);

  const fetchPosts = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("posts")
      .select(`*, profiles(${PROFILE_COLUMNS}), pedas:peda_id(is_private, expires_at)`)
      .eq("user_id", user.id)
      .eq("moderation_status", "approved")
      .order("created_at", { ascending: false });

    if (data) {
      const now = new Date().toISOString();
      const visible = data.filter((p: any) => {
        if (!p.peda_id) return true;
        if (p.pedas?.is_private) return false;
        if (p.pedas?.expires_at && p.pedas.expires_at < now) return false;
        return true;
      });
      const postIds = visible.map((p: any) => p.id);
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
        visible.map((p: any) => ({
          ...p,
          liked_by_me: likedSet.has(p.id),
        })) as Post[]
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      Promise.all([fetchProfile(), fetchPosts()]).finally(() =>
        setLoading(false)
      );
    }, [fetchProfile, fetchPosts])
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([fetchProfile(), fetchPosts()]);
    setRefreshing(false);
  }

  async function pickAndUploadAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets[0]) return;

    setUploadingAvatar(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setUploadingAvatar(false);
        return;
      }

      const uri = result.assets[0].uri;
      const fileName = `${user.id}/avatar.jpg`;

      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, decode(base64), {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) {
        Alert.alert(t("error"), uploadError.message);
        setUploadingAvatar(false);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName);

      const avatarUrl = `${publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("id", user.id);

      if (updateError) {
        Alert.alert(t("error"), updateError.message);
      } else {
        fetchProfile();
      }
    } catch (e: any) {
      Alert.alert(t("error"), e.message);
    }
    setUploadingAvatar(false);
  }

  function validateUsername(value: string): string | null {
    const trimmed = value.trim();
    // An untouched username always passes: accounts created before these
    // rules may have capitals or spaces and must still be able to edit a bio.
    if (trimmed === (profile?.username ?? "")) return null;
    if (!trimmed) return t("usernameEmpty");
    if (trimmed.length < USERNAME_MIN)
      return t("usernameMin", { min: USERNAME_MIN });
    if (trimmed.length > USERNAME_MAX)
      return t("usernameMax", { max: USERNAME_MAX });
    if (!USERNAME_REGEX.test(trimmed))
      return t("usernameChars");
    return null;
  }

  function onChangeUsername(raw: string) {
    // New usernames are lowercase (same rule as onboarding)
    const value = raw === profile?.username ? raw : raw.toLowerCase();
    setUsername(value);
    setUsernameError(value.trim() ? validateUsername(value) : null);
  }

  async function saveProfile() {
    const validationError = validateUsername(username);
    if (validationError) {
      setUsernameError(validationError);
      return;
    }
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ username: username.trim(), bio: bio.trim() || null })
      .eq("id", user.id);

    setSaving(false);
    if (error) {
      if (error.code === "23505") {
        setUsernameError(t("usernameTaken"));
      } else {
        Alert.alert(t("error"), t("saveFailed"));
      }
    } else {
      setEditing(false);
      setUsernameError(null);
      fetchProfile();
    }
  }

  function shareProfile() {
    if (!profile) return;
    Share.share({
      message: t("shareMsg", { username: profile.username, url: SHARE_URL }),
    }).catch(() => {});
  }

  async function signOut() {
    setSettingsVisible(false);
    logFunnel("logout");
    // This phone stops getting the account's pushes
    if (profile?.id) {
      try {
        await Promise.race([
          supabase.from("profile_private").update({ push_token: null }).eq("id", profile.id),
          new Promise((r) => setTimeout(r, 3000)),
        ]);
      } catch {}
    }
    const { error } = await supabase.auth.signOut();
    // No signal: at least close the session on this phone
    if (error) await supabase.auth.signOut({ scope: "local" });
  }

  function showPostMenu(postId: string) {
    Alert.alert(t("options"), "", [
      {
        text: t("deletePost"),
        style: "destructive",
        onPress: () => deletePost(postId),
      },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  async function deletePost(postId: string) {
    Alert.alert(t("deletePost"), t("deletePostConfirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: async () => {
          // Optimistic removal with rollback if the delete fails
          const prevPosts = posts;
          setPosts((prev) => prev.filter((p) => p.id !== postId));
          setModalVisible(false);
          setSelectedPost(null);
          const { error } = await supabase
            .from("posts")
            .delete()
            .eq("id", postId);
          if (error) {
            setPosts(prevPosts);
            Alert.alert(t("error"), t("deletePostFailed"));
          }
        },
      },
    ]);
  }

  function applyLike(postId: string, liked: boolean, delta: number) {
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
  }

  const likeInFlight = useRef<Set<string>>(new Set());
  async function toggleLike(post: Post) {
    if (likeInFlight.current.has(post.id)) return;
    likeInFlight.current.add(post.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const wasLiked = !!post.liked_by_me;
    // Optimistic flip
    applyLike(post.id, !wasLiked, wasLiked ? -1 : 1);
    try {
      const { data, error } = await supabase.rpc("toggle_like", {
        target_post_id: post.id,
      });
      if (error) {
        // Roll back
        applyLike(post.id, wasLiked, wasLiked ? 1 : -1);
        return;
      }
      const liked = data as boolean;
      if (liked !== !wasLiked) {
        // Reconcile with the server result
        applyLike(post.id, liked, liked ? 1 : -1);
      }
    } finally {
      likeInFlight.current.delete(post.id);
    }
  }

  async function openFollowList(kind: "followers" | "following") {
    if (!profile) return;
    setFollowListTitle(kind === "followers" ? t("followers") : t("following"));
    setFollowListUsers([]);
    setFollowListLoading(true);
    setFollowListVisible(true);
    const { data } =
      kind === "followers"
        ? await supabase
            .from("follows")
            .select(`follower_id, profiles:follower_id(${PROFILE_COLUMNS})`)
            .eq("following_id", profile.id)
            .eq("status", "accepted")
        : await supabase
            .from("follows")
            .select(`following_id, profiles:following_id(${PROFILE_COLUMNS})`)
            .eq("follower_id", profile.id)
            .eq("status", "accepted");
    setFollowListUsers(
      ((data ?? []) as any[]).map((f: any) => f.profiles).filter(Boolean) as Profile[]
    );
    setFollowListLoading(false);
  }

  const renderHeader = () => (
    <View>
      <View style={styles.profileHeader}>
        {/* The photo can only be changed while editing the profile */}
        <TouchableOpacity
          onPress={pickAndUploadAvatar}
          activeOpacity={0.7}
          disabled={!editing || uploadingAvatar}
        >
          <Avatar
            username={profile?.username ?? "?"}
            avatarUrl={profile?.avatar_url}
            size="lg"
          />
          {(editing || uploadingAvatar) && (
            <View style={styles.avatarCameraBadge}>
              {uploadingAvatar ? (
                <ActivityIndicator size={12} color={colors.background} />
              ) : (
                <Ionicons name="camera" size={12} color={colors.background} />
              )}
            </View>
          )}
        </TouchableOpacity>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{posts.length}</Text>
            <Text style={styles.statLabel}>{t("posts")}</Text>
          </View>
          <TouchableOpacity
            style={styles.stat}
            onPress={() => openFollowList("followers")}
          >
            <Text style={styles.statNumber}>
              {profile?.follower_count ?? 0}
            </Text>
            <Text style={styles.statLabel}>{t("followers")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.stat}
            onPress={() => openFollowList("following")}
          >
            <Text style={styles.statNumber}>
              {profile?.following_count ?? 0}
            </Text>
            <Text style={styles.statLabel}>{t("following")}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {editing ? (
        <View style={styles.editSection}>
          <TouchableOpacity
            onPress={pickAndUploadAvatar}
            disabled={uploadingAvatar}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.changePhotoBtn}
          >
            <Text style={styles.changePhotoText}>{t("changePhoto")}</Text>
          </TouchableOpacity>
          <Text style={styles.fieldLabel}>{t("usernamePlaceholder")}</Text>
          <TextInput
            style={[styles.editInput, usernameError ? styles.editInputError : null]}
            value={username}
            onChangeText={onChangeUsername}
            placeholder={t("usernamePlaceholder")}
            placeholderTextColor={colors.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={USERNAME_MAX}
          />
          {usernameError ? (
            <Text style={styles.inputError}>{usernameError}</Text>
          ) : null}
          <View style={styles.editButtons}>
            <Button
              title={t("save")}
              onPress={saveProfile}
              loading={saving}
              style={styles.editBtn}
            />
            <Button
              title={t("cancel")}
              variant="outline"
              onPress={() => {
                setEditing(false);
                setUsername(profile?.username ?? "");
                setBio(profile?.bio ?? "");
                setUsernameError(null);
              }}
              style={styles.editBtn}
            />
          </View>
        </View>
      ) : (
        <View style={styles.infoSection}>
          {/* Answers replace the bio; older profiles keep their bio */}
          {profile?.id ? (
            <AnswersCard
              userId={profile.id}
              myId={null}
              onEdit={() => router.push("/questions?edit=1")}
              fallback={profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            />
          ) : null}
          <View style={styles.editRow}>
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={() => setEditing(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Text style={styles.headerBtnText}>{t("editProfile")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={shareProfile}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Text style={styles.headerBtnText}>{t("shareProfile")}</Text>
            </TouchableOpacity>
          </View>
          {/* Referrals (1.0.19): always here, so people can invite again and again */}
          <TouchableOpacity
            style={styles.referBtn}
            onPress={() => router.push("/invite")}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Ionicons name="gift-outline" size={18} color={colors.text} />
            <Text style={styles.headerBtnText}>{t(bothWeeks ? "referBtnBoth" : "referBtn")}</Text>
          </TouchableOpacity>
        </View>
      )}

      {posts.length > 0 && (
        <Text style={styles.gridTitle}>{t("allYourPhotos")}</Text>
      )}
    </View>
  );

  const topBar = (
    <View style={styles.topBar}>
      <Text style={styles.topBarTitle} numberOfLines={1}>
        {profile?.username ?? ""}
        {profile?.verified_at ? <>{" "}<VerifiedBadge size={18} /></> : null}
      </Text>
      <TouchableOpacity
        onPress={() => setSettingsVisible(true)}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel={a11y("settings")}
      >
        <Ionicons name="menu" size={28} color={colors.text} />
      </TouchableOpacity>
    </View>
  );

  if (loading && !profile) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
        <View style={styles.topBar}>
          <SkeletonPulse style={styles.skeletonUsername} />
        </View>
        <View style={styles.profileHeader}>
          <SkeletonPulse style={styles.skeletonAvatar} />
          <View style={styles.statsRow}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.stat}>
                <SkeletonPulse style={styles.skeletonStatNumber} />
                <SkeletonPulse style={styles.skeletonStatLabel} />
              </View>
            ))}
          </View>
        </View>
        <View style={styles.infoSection}>
          <SkeletonPulse style={styles.skeletonUsername} />
          <SkeletonPulse style={styles.skeletonBio} />
        </View>
        <View style={styles.skeletonGrid}>
          {Array.from({ length: gridCols * 3 }).map((_, i) => (
            <SkeletonPulse key={i} style={[styles.skeletonGridCell, { width: gridSize, height: gridSize }]} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {topBar}
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        numColumns={gridCols}
        key={`grid-${gridCols}`}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 88 }}
        columnWrapperStyle={styles.gridRow}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={
          editing ? null : (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <Ionicons name="camera-outline" size={30} color={colors.text} />
              </View>
              <Text style={styles.emptyTitle}>{t("emptyTitle")}</Text>
              <Text style={styles.emptySub}>{t("emptySub")}</Text>
              <TouchableOpacity
                style={styles.emptyCta}
                onPress={() => router.push("/camera")}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.emptyCtaText}>{t("emptyCta")}</Text>
              </TouchableOpacity>
            </View>
          )
        }
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={[styles.gridItem, { width: gridSize, height: gridSize }]}
            onPress={() => openModal(item, index)}
            activeOpacity={0.8}
          >
            {item.media_type === "video" && !item.thumbnail_url ? (
              <View style={[styles.gridImage, styles.videoPlaceholder]}>
                <Ionicons name="play-circle" size={32} color={colors.text} />
              </View>
            ) : (
              <Image
                source={{ uri: item.thumbnail_url || item.media_url }}
                style={styles.gridImage}
                placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                placeholderContentFit="cover"
                transition={200}
              />
            )}
            {item.media_type === "video" && item.thumbnail_url && (
              <View style={styles.videoIcon}>
                <Ionicons name="play-circle" size={16} color={colors.text} />
              </View>
            )}
            {item.peda_id && (
              <View style={styles.pedaBadge}>
                <Ionicons name="flame" size={10} color={colors.text} />
              </View>
            )}
          </TouchableOpacity>
        )}
      />

      {/* Photo fullscreen modal */}
      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={dismissModal}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Animated.View style={[styles.modalOverlay, overlayStyle]}>
            <SafeAreaView style={styles.modalSafe}>
              {selectedPost && (
                <TouchableOpacity
                  style={[styles.modalMenuTop, { top: insets.top + spacing.sm }]}
                  onPress={() => showPostMenu(selectedPost.id)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel={a11y("more")}
                >
                  <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
                </TouchableOpacity>
              )}
              <GestureDetector gesture={panGesture}>
                <Animated.View style={[{ flex: 1 }, swipeStyle]}>
              <FlatList
                ref={pagerRef}
                data={posts}
                keyExtractor={(item) => item.id}
                horizontal
                pagingEnabled
                scrollEnabled={!pagerLocked}
                showsHorizontalScrollIndicator={false}
                initialScrollIndex={selectedIndex}
                getItemLayout={(_, index) => ({
                  length: winW,
                  offset: winW * index,
                  index,
                })}
                onMomentumScrollEnd={(e) => {
                  const newIndex = Math.round(e.nativeEvent.contentOffset.x / winW);
                  setSelectedIndex(newIndex);
                  setSelectedPost(posts[newIndex]);
                }}
                renderItem={({ item, index }) => (
                  <View style={{ width: winW, flex: 1 }}>
                    {item.media_type === "video" ? (
                      <VideoPlayer
                        uri={item.media_url}
                        active={modalVisible && index === selectedIndex}
                      />
                    ) : (
                      <PinchZoom style={styles.fullMedia} onZoomChange={setPagerLocked}>
                        <Image
                          source={{ uri: item.media_url }}
                          placeholder={item.blur_data ? { uri: item.blur_data } : { blurhash: "L00000fQfQfQ~qfQfQfQfQfQfQfQ" }}
                          placeholderContentFit="contain"
                          style={styles.fullMedia}
                          contentFit="contain"
                          transition={300}
                        />
                      </PinchZoom>
                    )}
                  </View>
                )}
                style={styles.mediaContainer}
              />

              {selectedPost && (
                <View style={styles.viewerFooter}>
                  <View style={styles.igBar}>
                    <TouchableOpacity
                      style={styles.igCommentPill}
                      onPress={() => setCommentPostId(selectedPost.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.igCommentPillText}>{selectedPost.comment_count > 0 ? t("viewComments", { n: selectedPost.comment_count }) : t("comment")}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.igHeart}
                      onPress={() => toggleLike(selectedPost)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={selectedPost.liked_by_me ? "heart" : "heart-outline"}
                        size={30}
                        color={selectedPost.liked_by_me ? colors.error : colors.text}
                      />
                      {selectedPost.like_count > 0 && (
                        <Text style={styles.actionCount}>
                          {selectedPost.like_count}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  {posts.length > 1 && (
                    <Text style={styles.modalCounter}>
                      {selectedIndex + 1} / {posts.length}
                    </Text>
                  )}
                </View>
              )}
                </Animated.View>
              </GestureDetector>
            </SafeAreaView>

            <CommentSheet
              onCountChange={applyCommentCount}
              onNavigateAway={dismissModal}
              onCommentDeleted={() => {
                setPosts((prev) =>
                  prev.map((p) =>
                    p.id === commentPostId
                      ? { ...p, comment_count: Math.max(0, p.comment_count - 1) }
                      : p
                  )
                );
                if (selectedPost?.id === commentPostId) {
                  setSelectedPost((prev) =>
                    prev
                      ? { ...prev, comment_count: Math.max(0, prev.comment_count - 1) }
                      : prev
                  );
                }
              }}
              postId={commentPostId}
              postOwnerId={profile?.id}
              visible={!!commentPostId}
              onClose={() => setCommentPostId(null)}
              onCommentAdded={() => {
                setPosts((prev) =>
                  prev.map((p) =>
                    p.id === commentPostId
                      ? { ...p, comment_count: p.comment_count + 1 }
                      : p
                  )
                );
                if (selectedPost?.id === commentPostId) {
                  setSelectedPost((prev) =>
                    prev
                      ? { ...prev, comment_count: prev.comment_count + 1 }
                      : null
                  );
                }
              }}
            />
          </Animated.View>
        </GestureHandlerRootView>
      </Modal>

      {/* Followers/Following modal */}
      <Modal visible={followListVisible} animationType="slide" transparent onRequestClose={() => setFollowListVisible(false)}>
        <TouchableOpacity
          style={styles.followListOverlay}
          activeOpacity={1}
          onPress={() => setFollowListVisible(false)}
        >
          <View
            style={[
              styles.followListSheet,
              { paddingBottom: Math.max(insets.bottom, spacing.xl) },
            ]}
          >
            <View style={styles.followListHandle} />
            <Text style={styles.followListTitle}>{followListTitle}</Text>
            {followListLoading ? (
              <View style={styles.followListContent}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={styles.followListRow}>
                    <SkeletonPulse style={styles.skeletonRowAvatar} />
                    <SkeletonPulse style={styles.skeletonRowName} />
                  </View>
                ))}
              </View>
            ) : (
              <FlatList
                data={followListUsers}
                keyExtractor={(item) => item.id}
                style={styles.followListContent}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.followListRow}
                    onPress={() => {
                      setFollowListVisible(false);
                      if (item.id === profile?.id) return;
                      router.push(`/user/${item.id}`);
                    }}
                  >
                    <Avatar
                      username={item.username}
                      avatarUrl={item.avatar_url}
                      size="sm"
                    />
                    <Text style={styles.followListName}>{item.username}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.followListEmpty}>{t("noOneYet")}</Text>
                }
              />
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Settings modal */}
      <Modal visible={settingsVisible} animationType="slide" transparent onRequestClose={() => setSettingsVisible(false)}>
        <TouchableOpacity
          style={styles.settingsOverlay}
          activeOpacity={1}
          onPress={() => setSettingsVisible(false)}
        >
          <View
            style={[
              styles.settingsSheet,
              { paddingBottom: Math.max(insets.bottom, spacing.xl) },
            ]}
          >
            <View style={styles.settingsHandle} />
            <Text style={styles.settingsTitle}>{t("settings")}</Text>

            {member.isDemo && (
              <TouchableOpacity
                style={styles.settingsRow}
                onPress={() => {
                  setSettingsVisible(false);
                  router.push("/questions?preview=1");
                }}
              >
                <Ionicons name="list-outline" size={22} color={colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsRowTitle}>{t("demoQuestions")}</Text>
                  <Text style={styles.settingsSub}>{t("demoQuestionsSub")}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </TouchableOpacity>
            )}
            {member.isDemo && (
              <TouchableOpacity
                style={styles.settingsRow}
                onPress={() => {
                  setSettingsVisible(false);
                  router.push("/join?preview=1");
                }}
              >
                <Ionicons name="card-outline" size={22} color={colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsRowTitle}>{t("demoPaywall")}</Text>
                  <Text style={styles.settingsSub}>{t("demoPaywallSub")}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/questions?edit=1");
              }}
            >
              <Ionicons name="person-circle-outline" size={22} color={colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsRowTitle}>{t("answers")}</Text>
                <Text style={styles.settingsSub}>{t("answersSub")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            {member.exempt && !plus.info.active ? (
              <View style={styles.settingsRow}>
                <SparkIcon size={22} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsRowTitle}>Danzo+</Text>
                  <Text style={styles.settingsSub}>{t("plusExempt")}</Text>
                </View>
              </View>
            ) : plus.info.enabled && member.canParticipate && (
              <TouchableOpacity
                style={styles.settingsRow}
                onPress={() => {
                  setSettingsVisible(false);
                  router.push("/plus");
                }}
              >
                <SparkIcon size={22} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsRowTitle}>Danzo+</Text>
                  <Text style={styles.settingsSub}>
                    {plus.info.active ? t("plusActive") : freeUntil ? t("freeUntil", { date: freeUntil }) : t("plusSub")}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/invite");
              }}
            >
              <Ionicons name="gift-outline" size={22} color={colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsRowTitle}>{t("invite")}</Text>
                <Text style={styles.settingsSub}>{t("inviteSub")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <View style={styles.settingsRow}>
              <Ionicons
                name="notifications-outline"
                size={22}
                color={colors.textSecondary}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsRowTitle}>{t("weekendReminders")}</Text>
                <Text style={styles.settingsSub}>{t("weekendRemindersSub")}</Text>
              </View>
              <Switch
                value={weekendOn}
                onValueChange={toggleWeekend}
                trackColor={{ false: colors.border, true: colors.accent }}
                thumbColor={weekendOn ? colors.background : colors.text}
                ios_backgroundColor={colors.border}
              />
            </View>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/privacy");
              }}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={22}
                color={colors.textSecondary}
              />
              <Text style={styles.settingsText}>{t("privacy")}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/terms");
              }}
            >
              <Ionicons
                name="document-text-outline"
                size={22}
                color={colors.textSecondary}
              />
              <Text style={styles.settingsText}>{t("terms")}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                if (myMail) return;
                setSettingsVisible(false);
                setTimeout(() => setEmailSheet(true), 350);
              }}
              disabled={!!myMail}
              accessibilityRole="button"
            >
              <Ionicons name="mail-outline" size={22} color={colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsRowTitle}>{t("emailRow")}</Text>
                <Text style={styles.settingsSub} numberOfLines={1}>{myMail ?? t("addEmail")}</Text>
              </View>
              {!myMail && <Ionicons name="chevron-forward" size={18} color={colors.textDim} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                router.push("/account");
              }}
            >
              <Ionicons
                name="person-circle-outline"
                size={22}
                color={colors.textSecondary}
              />
              <Text style={styles.settingsText}>{t("account")}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setSettingsVisible(false);
                openWriteReview("settings");
              }}
              accessibilityRole="button"
            >
              <Ionicons name="star-outline" size={22} color={colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsRowTitle}>{t("rate")}</Text>
                <Text style={styles.settingsSub}>{t("rateSub")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.settingsRow, styles.logoutRow]} onPress={signOut}>
              <Ionicons
                name="log-out-outline"
                size={22}
                color={colors.accent}
              />
              <Text style={styles.settingsText}>{t("logOut")}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      <AddEmailSheet
        visible={emailSheet}
        origin="settings"
        onClose={(added) => {
          setEmailSheet(false);
          if (added) myEmail().then(setMyMail);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    minHeight: 44,
  },
  topBarTitle: {
    flex: 1,
    color: colors.text,
    fontFamily: type.serif,
    fontSize: 30,
  },
  headerBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  headerBtnText: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  emptyWrap: {
    alignItems: "center",
    paddingHorizontal: spacing.xxxl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: colors.text,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  emptySub: {
    color: colors.textMuted,
    fontSize: fonts.small,
    lineHeight: 20,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  emptyCta: {
    marginTop: spacing.xl,
    backgroundColor: colors.text,
    borderRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: spacing.xxl,
  },
  emptyCtaText: {
    color: colors.background,
    fontSize: fonts.small,
    fontWeight: "800",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  avatarCameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: colors.accent,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.background,
  },
  statsRow: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  stat: { alignItems: "center" },
  statNumber: {
    color: colors.text,
    fontSize: 23, fontFamily: type.serif,
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: 2,
  },
  infoSection: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
  },
  username: {
    color: colors.text,
    fontSize: 28, fontFamily: type.serif,
  },
  bio: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    marginTop: spacing.xs,
  },
  referBtn: {
    minHeight: 38,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  editProfileBtn: {
    flex: 1,
    paddingVertical: 8,
    minHeight: 36,
  },
  gearBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  editSection: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  changePhotoBtn: {
    alignSelf: "flex-start",
    paddingVertical: spacing.xs,
  },
  changePhotoText: {
    color: colors.accent,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  editInput: {
    backgroundColor: colors.surface,
    color: colors.text,
    padding: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: fonts.body,
  },
  bioInput: { height: 80, textAlignVertical: "top" },
  fieldLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    marginTop: spacing.xs,
  },
  fieldCount: { color: colors.textDim, fontSize: fonts.caption },
  editInputError: {
    borderColor: colors.error,
  },
  inputError: {
    color: colors.error,
    fontSize: fonts.caption,
    marginTop: -2,
  },
  editButtons: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  editBtn: { flex: 1 },
  gridTitle: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  gridRow: {
    gap: GRID_GAP,
  },
  gridItem: {
    marginBottom: GRID_GAP,
    position: "relative",
  },
  gridImage: {
    width: "100%",
    height: "100%",
    backgroundColor: colors.surface,
  },
  videoIcon: {
    position: "absolute",
    bottom: 4,
    right: 4,
  },
  videoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  pedaBadge: {
    position: "absolute",
    top: 4,
    left: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 8,
    padding: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
  },
  modalSafe: { flex: 1, paddingTop: 10 },
  viewerFooter: {
    position: "absolute",
    bottom: spacing.xl,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  igBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    alignSelf: "stretch",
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
  modalMenuTop: {
    position: "absolute",
    top: spacing.md,
    right: spacing.lg,
    zIndex: 10,
    padding: spacing.sm,
  },
  modalCounter: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
    marginTop: spacing.sm,
  },
  menuBtn: {
    justifyContent: "center",
  },
  mediaContainer: {
    flex: 1,
  },
  fullMedia: {
    flex: 1,
    width: "100%",
  },
  modalActions: {
    flexDirection: "row",
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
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
  settingsOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  settingsSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.xl,
  },
  settingsHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  settingsTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  settingsText: {
    color: colors.text,
    fontSize: fonts.small,
    flex: 1,
  },
  // Title above a subtitle (inside a flex: 1 column, so no flex here)
  settingsRowTitle: {
    color: colors.text,
    fontSize: fonts.small,
  },
  logoutRow: { marginTop: spacing.lg },
  settingsSub: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginTop: 2,
  },
  followListOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  followListSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
  },
  followListHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
  },
  followListTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  followListContent: {
    paddingHorizontal: spacing.xl,
  },
  followListRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  followListName: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  followListEmpty: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
    paddingVertical: spacing.xxl,
  },
  // Skeleton
  skeletonAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  skeletonStatNumber: {
    width: 28,
    height: 20,
    borderRadius: radii.sm,
  },
  skeletonStatLabel: {
    width: 48,
    height: 10,
    borderRadius: radii.sm,
    marginTop: 6,
  },
  skeletonUsername: {
    width: 140,
    height: 22,
    borderRadius: radii.sm,
  },
  skeletonBio: {
    width: 200,
    height: 12,
    borderRadius: radii.sm,
    marginTop: spacing.sm,
  },
  skeletonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP,
    marginTop: spacing.lg,
  },
  skeletonGridCell: {
  },
  skeletonRowAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  skeletonRowName: {
    width: 120,
    height: 14,
    borderRadius: radii.sm,
  },
});
