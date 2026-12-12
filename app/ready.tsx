import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Text } from "../components/ui/Text";
import Avatar from "../components/Avatar";
import Button from "../components/Button";
import { colors, fonts, layout, spacing, type } from "../components/theme";
import { defineStrings } from "../lib/i18n";
import { formatStart } from "../lib/eventTime";
import { logFunnel } from "../lib/funnel";
import { askForReviewSoon } from "../lib/review";
import * as Notifications from "expo-notifications";
import { registerPushToken } from "../lib/notifications";
import { setWeekendReminders } from "../lib/weekendReminders";
import { useProfile } from "../lib/ProfileContext";
import { label } from "../lib/answers";
import { saveBring, savedBring, type Bring } from "../lib/inviteShare";
import { justAnswered, nextPlan, peopleSharing, words, type Plan } from "../lib/setup";

// 1.0.24: first a short note from the team with real messages people sent the
// founder (quoted word for word, no names), then the setup. A few seconds after
// the note shows, Apple's own rating sheet (James, Dec 6). No custom rating UI
// (Apple 5.6.1); iOS decides whether the sheet shows.
// Look: "C · Carta" (James, Dec 6): a letter, then a black member card.
// Between the last question and the paywall (1.0.21). Every line is something
// the person answered or a real number; a line with nothing behind it isn't
// shown. No names, faces or ids of anyone else reach the app.
const t = defineStrings({
  en: {
    setting: "Setting up your Danzo",
    finding: "Finding people into {a} and {b}",
    checking: "Checking this week's plans near you",
    saving: "Saving your ideal night: {night}",
    ready: "Your Danzo is ready.",
    people: "{n} people on Danzo share 2 or more of your interests",
    plan: "Your first plan",
    vibe: "Your vibe",
    bring: "Who would you bring?",
    best_friend: "Best friend",
    coworker: "Coworker",
    someone_new: "Someone new",
    skip: "Skip",
    next: "Continue",
    us_note: "A note from the Danzo team",
    us_hello: "Hi, and welcome in.",
    us_body: "Danzo is just getting started. We're a small team building an easier way to meet people who are out. Every person who joins makes it better for everyone.",
    us_sign: "\u2014 The Danzo team",
    stars: "5 out of 5 stars",
    welcome: "Welcome to Danzo",
    member: "Member",
    us_said: "What people told us",
    q1: "This is a really cool idea, and thanks for putting this together.",
    q1_who: "Visiting for the weekend",
    q2: "Congrats on the app btw, this is so cool.",
    q2_who: "Danzo member",
    us_review: "A review means a lot to us as we grow our community.",
    notif_kicker: "One last thing",
    notif_title: "Know when events start",
    notif_body: "Sparks, matches and messages, plus a reminder Thursday to Saturday with what's happening near you. Turn reminders off anytime in Settings.",
    notif_m1: "Someone sent you a spark",
    notif_m2: "New message",
    notif_m3: "The weekend starts today. See what's happening",
    notif_now: "now",
    notif_on: "Turn on notifications",
    notif_skip: "Not now",
  },
  es: {
    setting: "Preparando tu Danzo",
    finding: "Buscando gente a la que le gusta {a} y {b}",
    checking: "Revisando los planes de esta semana cerca de ti",
    saving: "Guardando tu noche ideal: {night}",
    ready: "Tu Danzo está listo.",
    people: "{n} personas en Danzo comparten 2 o más de tus intereses",
    plan: "Tu primer plan",
    vibe: "Tu estilo",
    bring: "¿A quién llevarías?",
    best_friend: "Mejor amigo",
    coworker: "Del trabajo",
    someone_new: "Alguien nuevo",
    skip: "Saltar",
    next: "Continuar",
    us_note: "Una nota del equipo de Danzo",
    us_hello: "Hola, qué bueno que llegaste.",
    us_body: "Danzo apenas está empezando. Somos un equipo chico creando una forma más fácil de conocer gente que está afuera. Cada persona que entra lo hace mejor para todos.",
    us_sign: "\u2014 El equipo de Danzo",
    stars: "5 de 5 estrellas",
    welcome: "Bienvenido a Danzo",
    member: "Miembro",
    us_said: "Lo que nos han dicho",
    q1: "This is a really cool idea, and thanks for putting this together.",
    q1_who: "De visita el fin de semana",
    q2: "Congrats on the app btw, this is so cool.",
    q2_who: "Miembro de Danzo",
    us_review: "Una reseña significa mucho para nosotros mientras crece nuestra comunidad.",
    notif_kicker: "Una última cosa",
    notif_title: "Entérate cuando empiecen los eventos",
    notif_body: "Sparks, matches y mensajes, más un recordatorio de jueves a sábado con lo que está pasando cerca de ti. Apaga los recordatorios cuando quieras en Configuración.",
    notif_m1: "Alguien te mandó un spark",
    notif_m2: "Mensaje nuevo",
    notif_m3: "El fin empieza hoy. Mira qué está pasando",
    notif_now: "ahora",
    notif_on: "Activar notificaciones",
    notif_skip: "Ahora no",
  },
  de: {
    setting: "Dein Danzo wird eingerichtet",
    finding: "Wir suchen Leute, die {a} und {b} mögen",
    checking: "Wir checken die Pläne dieser Woche in deiner Nähe",
    saving: "Deine ideale Nacht wird gespeichert: {night}",
    ready: "Dein Danzo ist bereit.",
    people: "{n} Leute auf Danzo teilen 2 oder mehr deiner Interessen",
    plan: "Dein erster Plan",
    vibe: "Dein Vibe",
    bring: "Wen würdest du mitbringen?",
    best_friend: "Bester Freund",
    coworker: "Arbeitskollege",
    someone_new: "Jemand Neues",
    skip: "Überspringen",
    next: "Weiter",
    us_note: "Eine Nachricht vom Danzo-Team",
    us_hello: "Hi, schön, dass du da bist.",
    us_body: "Danzo fängt gerade erst an. Wir sind ein kleines Team und bauen einen einfacheren Weg, Leute kennenzulernen, die unterwegs sind. Jede Person, die mitmacht, macht es für alle besser.",
    us_sign: "— Dein Danzo-Team",
    stars: "5 von 5 Sternen",
    welcome: "Willkommen bei Danzo",
    member: "Mitglied",
    us_said: "Was uns Leute gesagt haben",
    q1: "This is a really cool idea, and thanks for putting this together.",
    q1_who: "Übers Wochenende zu Besuch",
    q2: "Congrats on the app btw, this is so cool.",
    q2_who: "Danzo-Mitglied",
    us_review: "Eine Bewertung bedeutet uns viel, während unsere Community wächst.",
    notif_kicker: "Noch eine Sache",
    notif_title: "Erfahre, wann Events starten",
    notif_body: "Sparks, Matches und Nachrichten, dazu von Donnerstag bis Samstag eine Erinnerung, was in deiner Nähe los ist. Erinnerungen kannst du jederzeit in den Einstellungen ausschalten.",
    notif_m1: "Jemand hat dir einen Spark geschickt",
    notif_m2: "Neue Nachricht",
    notif_m3: "Heute startet das Wochenende. Schau, was los ist",
    notif_now: "jetzt",
    notif_on: "Mitteilungen aktivieren",
    notif_skip: "Nicht jetzt",
  },
  fr: {
    setting: "On prépare ton Danzo",
    finding: "On cherche des gens qui aiment {a} et {b}",
    checking: "On regarde les plans de la semaine près de toi",
    saving: "On enregistre ta soirée idéale : {night}",
    ready: "Ton Danzo est prêt.",
    people: "{n} personnes sur Danzo partagent au moins 2 de tes centres d'intérêt",
    plan: "Ton premier plan",
    vibe: "Ton style",
    bring: "Qui emmènerais-tu ?",
    best_friend: "Meilleur ami",
    coworker: "Un collègue",
    someone_new: "Quelqu'un de nouveau",
    skip: "Passer",
    next: "Continuer",
    us_note: "Un mot de l'équipe Danzo",
    us_hello: "Salut, et bienvenue.",
    us_body: "Danzo ne fait que commencer. On est une petite équipe qui crée un moyen plus simple de rencontrer les gens qui sont de sortie. Chaque personne qui nous rejoint rend l'app meilleure pour tout le monde.",
    us_sign: "— L'équipe Danzo",
    stars: "5 étoiles sur 5",
    welcome: "Bienvenue sur Danzo",
    member: "Membre",
    us_said: "Ce qu'on nous a dit",
    q1: "This is a really cool idea, and thanks for putting this together.",
    q1_who: "De passage pour le week-end",
    q2: "Congrats on the app btw, this is so cool.",
    q2_who: "Membre de Danzo",
    us_review: "Un avis compte beaucoup pour nous pendant que notre communauté grandit.",
    notif_kicker: "Une dernière chose",
    notif_title: "Sache quand les événements commencent",
    notif_body: "Sparks, matchs et messages, plus un rappel du jeudi au samedi avec ce qui se passe près de toi. Désactive les rappels quand tu veux dans Réglages.",
    notif_m1: "Quelqu'un t'a envoyé un spark",
    notif_m2: "Nouveau message",
    notif_m3: "Le week-end commence aujourd'hui. Vois ce qui se passe",
    notif_now: "maintenant",
    notif_on: "Activer les notifications",
    notif_skip: "Pas maintenant",
  },
  it: {
    setting: "Stiamo preparando il tuo Danzo",
    finding: "Cerchiamo persone a cui piacciono {a} e {b}",
    checking: "Controlliamo i piani di questa settimana vicino a te",
    saving: "Salviamo la tua serata ideale: {night}",
    ready: "Il tuo Danzo è pronto.",
    people: "{n} persone su Danzo condividono almeno 2 dei tuoi interessi",
    plan: "Il tuo primo piano",
    vibe: "Il tuo stile",
    bring: "Chi porteresti?",
    best_friend: "Migliore amico",
    coworker: "Un collega",
    someone_new: "Qualcuno di nuovo",
    skip: "Salta",
    next: "Continua",
    us_note: "Un messaggio dal team di Danzo",
    us_hello: "Ciao, e benvenuto.",
    us_body: "Danzo è appena nato. Siamo un piccolo team che sta creando un modo più semplice per conoscere le persone che sono fuori. Ogni persona che entra lo rende migliore per tutti.",
    us_sign: "— Il team di Danzo",
    stars: "5 stelle su 5",
    welcome: "Benvenuto su Danzo",
    member: "Membro",
    us_said: "Cosa ci hanno detto",
    q1: "This is a really cool idea, and thanks for putting this together.",
    q1_who: "In visita per il weekend",
    q2: "Congrats on the app btw, this is so cool.",
    q2_who: "Membro di Danzo",
    us_review: "Una recensione significa molto per noi mentre la nostra community cresce.",
    notif_kicker: "Un'ultima cosa",
    notif_title: "Sappi quando iniziano gli eventi",
    notif_body: "Spark, match e messaggi, più un promemoria dal giovedì al sabato su cosa succede vicino a te. Disattiva i promemoria quando vuoi in Impostazioni.",
    notif_m1: "Qualcuno ti ha inviato uno spark",
    notif_m2: "Nuovo messaggio",
    notif_m3: "Il weekend inizia oggi. Guarda cosa succede",
    notif_now: "ora",
    notif_on: "Attiva le notifiche",
    notif_skip: "Non ora",
  },
  pt: {
    setting: "A preparar o teu Danzo",
    finding: "À procura de pessoas que gostam de {a} e {b}",
    checking: "A ver os planos desta semana perto de ti",
    saving: "A guardar a tua noite ideal: {night}",
    ready: "O teu Danzo está pronto.",
    people: "{n} pessoas no Danzo partilham 2 ou mais dos teus interesses",
    plan: "O teu primeiro plano",
    vibe: "O teu estilo",
    bring: "Quem levarias?",
    best_friend: "Melhor amigo",
    coworker: "Do trabalho",
    someone_new: "Alguém novo",
    skip: "Saltar",
    next: "Continuar",
    us_note: "Uma nota da equipa Danzo",
    us_hello: "Olá, e bem-vindo.",
    us_body: "O Danzo está só a começar. Somos uma equipa pequena a criar uma forma mais fácil de conhecer pessoas que estão na rua. Cada pessoa que entra torna-o melhor para todos.",
    us_sign: "— A equipa Danzo",
    stars: "5 de 5 estrelas",
    welcome: "Bem-vindo ao Danzo",
    member: "Membro",
    us_said: "O que nos disseram",
    q1: "This is a really cool idea, and thanks for putting this together.",
    q1_who: "De visita no fim de semana",
    q2: "Congrats on the app btw, this is so cool.",
    q2_who: "Membro do Danzo",
    us_review: "Uma avaliação significa muito para nós enquanto a nossa comunidade cresce.",
    notif_kicker: "Só mais uma coisa",
    notif_title: "Sabe quando os eventos começam",
    notif_body: "Sparks, matches e mensagens, mais um lembrete de quinta a sábado com o que está a acontecer perto de ti. Desativa os lembretes quando quiseres nas Definições.",
    notif_m1: "Alguém te enviou um spark",
    notif_m2: "Nova mensagem",
    notif_m3: "O fim de semana começa hoje. Vê o que está a acontecer",
    notif_now: "agora",
    notif_on: "Ativar notificações",
    notif_skip: "Agora não",
  },
});

const STEP_MS = 750;
// Never longer than this, whatever the network does
const MAX_MS = 2900;

export default function ReadyScreen() {
  const router = useRouter();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const previewing = preview === "1";
  const { profile } = useProfile();
  const compact = useWindowDimensions().height < 740;
  const answers = useRef(justAnswered()).current;
  // 1.0.29 (James, Dec 8): after the questions, notifications first, then the
  // note with Apple's rating sheet, then the results. null = still checking;
  // only people iOS hasn't asked yet see this step.
  const [notif, setNotif] = useState<boolean | null>(previewing ? false : null);
  const [notifBusy, setNotifBusy] = useState(false);
  // The notification cards buzz, unless the phone asks for less motion
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => {});
  }, []);
  const [intro, setIntro] = useState(true);
  const started = useRef(Date.now());
  const readyAt = useRef(0);
  const leaving = useRef(false);
  const [ready, setReady] = useState(false);
  const [n, setN] = useState<number | null>(null);
  const [bring, setBring] = useState<Bring | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);

  const likes = words(answers?.interests ?? [], 2);
  const night = words(answers?.night ?? [], 1)[0];
  const lines = [
    likes.length === 2 ? t("finding", { a: likes[0], b: likes[1] }) : null,
    t("checking"),
    night ? t("saving", { night }) : null,
  ].filter((x): x is string => !!x);
  const fades = useRef(lines.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    savedBring().then(setBring);
  }, []);

  useEffect(() => {
    if (previewing) return;
    let alive = true;
    Notifications.getPermissionsAsync()
      .then(({ status }) => {
        if (!alive) return;
        if (status === "undetermined") {
          logFunnel("onb_step_view", null, "notif");
          logFunnel("notif_prompt_view");
          setNotif(true);
          return;
        }
        if (status === "granted") registerPushToken({ prompt: false }).catch(() => {});
        setNotif(false);
      })
      .catch(() => alive && setNotif(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enableNotifications() {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const on = await setWeekendReminders(true); // asks iOS for permission
      if (on) {
        logFunnel("notif_allowed");
        await registerPushToken({ prompt: false });
      } else logFunnel("notif_denied", null, "os");
    } catch {
      logFunnel("notif_denied", null, "error");
    }
    logFunnel("onb_step_done", null, "notif");
    setNotifBusy(false);
    setNotif(false);
  }

  function skipNotifications() {
    logFunnel("notif_denied", null, "skip");
    setNotif(false);
  }

  useEffect(() => {
    // The note (and its rating sheet) waits until notifications are answered
    if (notif !== false) return;
    if (intro) {
      if (!previewing) {
        logFunnel("onb_step_view", null, "community");
        askForReviewSoon("community", 3000);
      }
      return;
    }
    started.current = Date.now();
    if (!previewing) logFunnel("setup_shown", null, `lines:${lines.length}`);
    // Their photo is there when the card shows
    if (profile?.avatar_url) Image.prefetch(profile.avatar_url).catch(() => {});
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let people: number | null = null;
    let first: Plan | null = null;
    const show = () => {
      if (!alive || readyAt.current) return;
      readyAt.current = Date.now();
      setN(people);
      setPlan(first);
      setReady(true);
      if (!previewing) {
        const secs = Math.round((readyAt.current - started.current) / 1000);
        logFunnel("ready_shown", null, `s:${secs}.n:${people ?? "none"}.plan:${first ? 1 : 0}`);
      }
    };
    const data = Promise.all([
      peopleSharing().then((v) => {
        people = v;
      }),
      nextPlan().then((v) => {
        first = v;
      }),
    ]);
    timers.push(setTimeout(show, MAX_MS));
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!alive) return;
        if (still) fades.forEach((f) => f.setValue(1));
        else
          fades.forEach((f, i) =>
            Animated.timing(f, { toValue: 1, duration: 350, delay: i * STEP_MS, useNativeDriver: true }).start()
          );
        // Enough to read them, then as soon as the data is in
        const read = new Promise((r) => timers.push(setTimeout(r, still ? 1500 : lines.length * STEP_MS + 250)));
        Promise.all([data, read]).then(show);
      });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro, notif]);

  function leaveIntro() {
    if (!intro) return;
    if (!previewing) logFunnel("onb_step_done", null, "community");
    setIntro(false);
  }

  // Same as on /week: the paywall's button changes with it
  function pick(b: Bring) {
    const v = bring === b ? null : b;
    setBring(v);
    saveBring(v);
    if (v && !previewing) logFunnel("bring_pick", null, v);
  }

  function skip() {
    setBring(null);
    saveBring(null);
    next(null);
  }

  function next(who: Bring | null = bring) {
    if (leaving.current) return;
    leaving.current = true;
    if (!previewing) {
      const secs = Math.round((Date.now() - readyAt.current) / 1000);
      logFunnel("ready_tap", null, `s:${secs}.n:${n ?? "none"}.plan:${plan ? 1 : 0}`);
    }
    // The paywall starts where this screen ends
    router.replace(`/join?from=ready${who ? `&with=${who}` : ""}${previewing ? "&preview=1" : ""}`);
  }

  if (notif === null) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  if (notif) {
    const mocks = [t("notif_m1"), t("notif_m2"), t("notif_m3")];
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={[styles.page, compact && styles.pageCompact]} showsVerticalScrollIndicator={false} alwaysBounceVertical={false}>
          <Text style={styles.kicker}>{t("notif_kicker")}</Text>
          <Text style={[styles.hello, compact && styles.helloCompact]} accessibilityRole="header">
            {t("notif_title")}
          </Text>
          <Text style={[styles.letter, compact && styles.letterCompact]}>{t("notif_body")}</Text>
          <View style={styles.notifStack} pointerEvents="none" importantForAccessibility="no-hide-descendants">
            {mocks.map((m, i) => (
              <BuzzCard key={m} index={i} still={reduceMotion} style={[styles.notifCard, i === mocks.length - 1 && styles.notifCardLast]}>
                <Image source={require("../assets/icon.png")} style={styles.notifIcon} />
                <View style={styles.memberText}>
                  <Text style={styles.notifApp}>Danzo</Text>
                  <Text style={styles.notifText} numberOfLines={1}>
                    {m}
                  </Text>
                </View>
                <Text style={styles.notifTime}>{t("notif_now")}</Text>
              </BuzzCard>
            ))}
          </View>
        </ScrollView>
        <View style={styles.bottom}>
          <Button title={t("notif_on")} onPress={enableNotifications} loading={notifBusy} onPaper style={styles.cta} />
          <TouchableOpacity onPress={skipNotifications} disabled={notifBusy} style={styles.skip} accessibilityRole="button">
            <Text style={styles.skipText}>{t("notif_skip")}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (intro) {
    const quotes = [
      { q: t("q1"), who: t("q1_who") },
      { q: t("q2"), who: t("q2_who") },
    ];
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={[styles.page, compact && styles.pageCompact]} showsVerticalScrollIndicator={false} alwaysBounceVertical={false}>
          <Text style={styles.kicker}>{t("us_note")}</Text>
          <Text style={[styles.hello, compact && styles.helloCompact]} accessibilityRole="header">
            {t("us_hello")}
          </Text>
          <Text style={[styles.letter, compact && styles.letterCompact]}>{t("us_body")}</Text>
          <Text style={[styles.sign, compact && styles.letterCompact]}>{t("us_sign")}</Text>
          <View style={[styles.said, compact && styles.saidCompact]}>
            <Text style={styles.kicker}>{t("us_said")}</Text>
            {quotes.map((x, i) => (
              <View key={x.q}>
                {i > 0 ? <View style={styles.hair} /> : null}
                <Text style={styles.quote}>{`“${x.q}”`}</Text>
                {STARS ? (
                  <View style={styles.stars} accessible accessibilityLabel={t("stars")}>
                    {[0, 1, 2, 3, 4].map((k) => (
                      <Ionicons key={k} name="star" size={16} color={colors.ink} />
                    ))}
                  </View>
                ) : null}
                <Text style={styles.who}>{x.who}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
        <View style={styles.bottom}>
          <Text style={styles.usReview}>{t("us_review")}</Text>
          <Button title={t("next")} onPress={leaveIntro} onPaper style={styles.cta} />
        </View>
      </SafeAreaView>
    );
  }

  if (!ready) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <StatusBar style="dark" />
        <View style={styles.setup} accessible accessibilityLabel={[t("setting"), ...lines].join(". ")}>
          <Text style={[styles.hello, compact && styles.helloCompact]}>{t("setting")}</Text>
          <View style={styles.lines}>
            {lines.map((line, i) => (
              <Animated.View key={line} style={[styles.line, { opacity: fades[i] }]}>
                <Text style={styles.lineText}>{line}</Text>
              </Animated.View>
            ))}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const planMeta = [
    plan?.starts_at && new Date(plan.starts_at).getTime() > Date.now() ? formatStart(plan.starts_at) : null,
    plan?.adults ? "21+" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const traits = (answers?.traits ?? []).map((id) => label(id));
  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[styles.page, compact && styles.pageCompact]} showsVerticalScrollIndicator={false} alwaysBounceVertical={false}>
        <Text style={styles.kicker}>{t("welcome")}</Text>
        <Text style={[styles.hello, styles.readyTitle, compact && styles.helloCompact]} accessibilityRole="header">
          {t("ready")}
        </Text>
        {/* Member card: only what the person gave us, and a real count */}
        <View style={[styles.member, compact && styles.memberCompact]}>
          <View style={styles.memberTop}>
            <Text style={styles.memberMark}>Danzo.</Text>
            <Text style={styles.memberTag}>{t("member")}</Text>
          </View>
          {profile ? (
            <View style={styles.memberWho}>
              <Avatar username={profile.username} avatarUrl={profile.avatar_url} size="md" />
              <View style={styles.memberText}>
                <Text style={styles.memberName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  @{profile.username}
                </Text>
                {traits.length > 0 ? (
                  <Text style={styles.memberTraits} numberOfLines={2}>
                    {traits.join(" · ")}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}
          {n !== null ? (
            <>
              <View style={styles.memberHair} />
              <Text style={styles.memberPeople}>{t("people", { n })}</Text>
            </>
          ) : null}
        </View>
        {plan ? (
          <View style={styles.planBox}>
            <Text style={styles.kicker}>{t("plan")}</Text>
            <Text style={styles.planName} numberOfLines={2}>
              {plan.name}
            </Text>
            {planMeta ? <Text style={styles.planMeta}>{planMeta}</Text> : null}
          </View>
        ) : null}
        <View style={styles.bringBlock}>
          <Text style={styles.kicker}>{t("bring")}</Text>
          <View style={styles.bringGrid} accessibilityRole="radiogroup">
            {(["best_friend", "coworker", "someone_new"] as const).map((b) => (
              <TouchableOpacity
                key={b}
                onPress={() => pick(b)}
                style={[styles.option, bring === b && styles.optionOn]}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ selected: bring === b }}
              >
                <Text style={[styles.optionText, bring === b && styles.optionTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {t(b)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
      <View style={styles.bottom}>
        <Button title={t("next")} onPress={() => next()} onPaper style={styles.cta} />
        <TouchableOpacity onPress={skip} style={styles.skip} accessibilityRole="button">
          <Text style={styles.skipText}>{t("skip")}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// Five stars under each quote: James's call (Dec 6), as in the "C · Carta" design
const STARS = true;

const box = "#F7F2E7";
const body = "#2A2824";
const hairLight = "#CFC6B4";
const hairDark = "#3A3833";
const onCard = "#DCD5C6";
const onCardSoft = "#B9B3A6";

// A fake notification that buzzes now and then, like a phone getting one
// (James, Dec 8: "que se vean con ruido"). Cards take turns, so it reads as
// several notifications arriving. Native driver only; still when Reduce Motion.
const BUZZ_GAP_MS = 2400;
const BUZZ_STAGGER_MS = 700;
function BuzzCard({ index, still, style, children }: { index: number; still: boolean; style: any; children: React.ReactNode }) {
  const enter = useRef(new Animated.Value(still ? 1 : 0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      enter.setValue(1);
      return;
    }
    // Drops in one after the other
    Animated.spring(enter, { toValue: 1, delay: 250 + index * 180, damping: 14, stiffness: 160, useNativeDriver: true }).start();
    const hit = (v: number, ms: number) => Animated.timing(shake, { toValue: v, duration: ms, useNativeDriver: true });
    const buzz = Animated.sequence([
      hit(1, 45), hit(-1, 70), hit(0.8, 65), hit(-0.6, 60), hit(0.3, 55), hit(0, 50),
      Animated.delay(140),
      hit(0.8, 45), hit(-0.7, 65), hit(0.3, 55), hit(0, 50),
    ]);
    const loop = Animated.loop(Animated.sequence([buzz, Animated.delay(BUZZ_GAP_MS - 700 + BUZZ_STAGGER_MS)]));
    const start = setTimeout(() => loop.start(), 900 + index * BUZZ_STAGGER_MS);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [still, index, enter, shake]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: enter,
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) },
            { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-3.5, 3.5] }) },
            { rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ["-1.2deg", "1.2deg"] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  page: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  pageCompact: { paddingTop: spacing.md, paddingBottom: spacing.md },
  kicker: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.caption },
  hello: { color: colors.ink, fontFamily: type.serifItalic, fontSize: 34, lineHeight: 38, marginTop: 14 },
  helloCompact: { fontSize: 30, lineHeight: 34, marginTop: 8 },
  readyTitle: { fontSize: 36, lineHeight: 40, marginTop: spacing.md },
  letter: { color: colors.ink, fontFamily: type.serif, fontSize: 20, lineHeight: 27, marginTop: 14 },
  letterCompact: { fontSize: 18, lineHeight: 24 },
  sign: { color: colors.ink, fontFamily: type.serifItalic, fontSize: 20, lineHeight: 27, marginTop: spacing.md },
  said: {
    marginTop: 26,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: 10,
    padding: spacing.lg,
    backgroundColor: box,
    gap: spacing.md,
  },
  saidCompact: { marginTop: spacing.lg },
  hair: { height: 1, backgroundColor: hairLight, marginBottom: spacing.md },
  quote: { color: colors.ink, fontFamily: type.sans, fontSize: fonts.body, lineHeight: 22 },
  stars: { flexDirection: "row", gap: 3, marginTop: 6 },
  who: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.caption, marginTop: 4 },
  usReview: { color: body, fontFamily: type.sans, fontSize: fonts.small, lineHeight: 20, textAlign: "center", marginBottom: spacing.lg },
  setup: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxxl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  lines: { marginTop: spacing.xxl, borderTopWidth: 1, borderTopColor: colors.rule },
  line: { paddingVertical: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.rule },
  lineText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.body, lineHeight: 22 },
  member: { marginTop: 18, backgroundColor: colors.ink, borderRadius: 16, padding: spacing.xl, gap: spacing.lg },
  memberCompact: { marginTop: spacing.md, padding: spacing.lg, gap: spacing.md },
  memberTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  memberMark: { color: colors.paper, fontFamily: type.serifItalic, fontSize: 26, lineHeight: 28 },
  memberTag: { color: onCardSoft, fontFamily: type.sans, fontSize: fonts.caption },
  memberWho: { flexDirection: "row", alignItems: "center", gap: 14 },
  memberText: { flex: 1, gap: 2 },
  memberName: { color: colors.paper, fontFamily: type.sansSemi, fontSize: 17 },
  memberTraits: { color: onCard, fontFamily: type.serifItalic, fontSize: 18, lineHeight: 22 },
  memberHair: { height: 1, backgroundColor: hairDark },
  memberPeople: { color: onCard, fontFamily: type.sans, fontSize: 13, lineHeight: 18 },
  planBox: { marginTop: 14, borderWidth: 1, borderColor: colors.ink, borderRadius: 10, paddingVertical: 14, paddingHorizontal: spacing.lg, gap: 4 },
  planName: { color: colors.ink, fontFamily: type.serif, fontSize: 24, lineHeight: 26 },
  planMeta: { color: body, fontFamily: type.sans, fontSize: 13 },
  bringBlock: { marginTop: spacing.lg, gap: 10 },
  bringGrid: { flexDirection: "row", gap: spacing.sm },
  option: {
    flex: 1,
    height: 44,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  optionOn: { backgroundColor: colors.ink },
  optionText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small },
  optionTextOn: { color: colors.paper },
  cta: { minHeight: 54, borderRadius: 6 },
  skip: { height: 44, marginTop: 6, alignItems: "center", justifyContent: "center" },
  skipText: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: 15 },
  notifStack: { marginTop: 28, gap: 10 },
  notifCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: hairLight,
    backgroundColor: "#F7F3EA",
  },
  notifCardLast: { borderColor: colors.ink },
  notifIcon: { width: 34, height: 34, borderRadius: 8 },
  notifApp: { color: colors.inkSecondary, fontFamily: type.sansSemi, fontSize: 12 },
  notifText: { color: colors.ink, fontFamily: type.sans, fontSize: 15 },
  notifTime: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: 12, alignSelf: "flex-start" },
  bottom: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.lg,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
});
