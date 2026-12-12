import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "../components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import Button from "../components/Button";
import { colors, fonts, radii, spacing, layout, type } from "../components/theme";
import { logFunnel } from "../lib/funnel";
import { defineStrings } from "../lib/i18n";
import { useMembership } from "../lib/membership";
import { useProfile } from "../lib/ProfileContext";
import { goBack } from "../lib/nav";
import { supabase } from "../lib/supabase";
import { afterQuestions, keepAnswers, loadSetupSwitch } from "../lib/setup";
import { Answers, QUESTIONS, optionText, questionText, saveAnswers } from "../lib/answers";

const t = defineStrings({
  en: {
    introNewTitle: "Let's get to know you",
    introNewBody: "So we can show you what you have in common. It takes less than a minute.",
    introTitle: "We're making Danzo better for you",
    introBody:
      "Answer a few quick questions so we can connect you with people who like the same things you do. It takes less than a minute.",
    start: "Let's go",
    next: "Continue",
    finish: "Done",
    step: "{n} of {total}",
    oops: "Oops",
    failed: "Couldn't save your answers. Try again.",
    back: "Back",
    about: "About you",
  },
  es: {
    introNewTitle: "Queremos conocerte",
    introNewBody: "Así te mostramos lo que tienes en común con otros. Toma menos de un minuto.",
    introTitle: "Estamos mejorando Danzo para ti",
    introBody:
      "Contesta unas preguntas rápidas para conectarte con gente a la que le gusta lo mismo que a ti. Toma menos de un minuto.",
    start: "Empezar",
    next: "Continuar",
    finish: "Listo",
    step: "{n} de {total}",
    oops: "Ups",
    failed: "No se pudieron guardar tus respuestas. Inténtalo de nuevo.",
    back: "Atrás",
    about: "Sobre ti",
  },
  de: {
    introNewTitle: "Lass uns dich kennenlernen",
    introNewBody: "So zeigen wir dir, was ihr gemeinsam habt. Dauert keine Minute.",
    introTitle: "Wir machen Danzo besser für dich",
    introBody:
      "Beantworte ein paar kurze Fragen, damit wir dich mit Leuten verbinden, die dasselbe mögen wie du. Dauert keine Minute.",
    start: "Los geht's",
    next: "Weiter",
    finish: "Fertig",
    step: "{n} von {total}",
    oops: "Hoppla",
    failed: "Deine Antworten konnten nicht gespeichert werden. Versuch es nochmal.",
    back: "Zurück",
    about: "Über dich",
  },
  fr: {
    introNewTitle: "Faisons connaissance",
    introNewBody: "Pour te montrer ce que vous avez en commun. Ça prend moins d'une minute.",
    introTitle: "On améliore Danzo pour toi",
    introBody:
      "Réponds à quelques questions rapides pour qu'on te connecte avec des gens qui aiment les mêmes choses que toi. Ça prend moins d'une minute.",
    start: "C'est parti",
    next: "Continuer",
    finish: "Terminé",
    step: "{n} sur {total}",
    oops: "Oups",
    failed: "Impossible d'enregistrer tes réponses. Réessaie.",
    back: "Retour",
    about: "À propos de toi",
  },
  it: {
    introNewTitle: "Facciamo conoscenza",
    introNewBody: "Così ti mostriamo cosa avete in comune. Ci vuole meno di un minuto.",
    introTitle: "Stiamo migliorando Danzo per te",
    introBody:
      "Rispondi a qualche domanda veloce così ti mettiamo in contatto con persone a cui piacciono le stesse cose. Ci vuole meno di un minuto.",
    start: "Iniziamo",
    next: "Continua",
    finish: "Fatto",
    step: "{n} di {total}",
    oops: "Ops",
    failed: "Impossibile salvare le tue risposte. Riprova.",
    back: "Indietro",
    about: "Su di te",
  },
  pt: {
    introNewTitle: "Queremos conhecer-te",
    introNewBody: "Assim mostramos-te o que tens em comum com os outros. Demora menos de um minuto.",
    introTitle: "Estamos a melhorar o Danzo para ti",
    introBody:
      "Responde a umas perguntas rápidas para te ligarmos a pessoas que gostam das mesmas coisas que tu. Demora menos de um minuto.",
    start: "Vamos lá",
    next: "Continuar",
    finish: "Feito",
    step: "{n} de {total}",
    oops: "Ups",
    failed: "Não foi possível guardar as tuas respostas. Tenta outra vez.",
    back: "Voltar",
    about: "Sobre ti",
  },
});

const EMPTY: Answers = { looking_for: [], meet: [], interests: [], night: [], traits: [], drinks: [], work: [] };

export default function QuestionsScreen() {
  const router = useRouter();
  const member = useMembership();
  const { profile } = useProfile();
  const { edit, preview } = useLocalSearchParams<{ edit?: string; preview?: string }>();
  const editing = edit === "1";
  const previewing = preview === "1";
  // Just signed up (vs. an existing member seeing this for the first time)
  const isNew = !!profile?.created_at && Date.now() - new Date(profile.created_at).getTime() < 24 * 3600 * 1000;

  // -1 = intro card. Editing skips it.
  const [index, setIndex] = useState(editing ? 0 : -1);
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [saving, setSaving] = useState(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Editing: start from what they answered before
  useEffect(() => {
    if (!editing && !previewing) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: own } = await supabase.from("profile_answers").select("*").eq("user_id", user.id).maybeSingle();
      if (!own) return;
      setAnswers({
        looking_for: own.looking_for ?? [],
        meet: own.meet ? [own.meet] : [],
        interests: own.interests ?? [],
        night: own.night ? [own.night] : [],
        traits: own.traits ?? [],
        drinks: own.drinks ? [own.drinks] : [],
        work: own.work ? [own.work] : [],
      });
    })();
  }, [editing, previewing]);

  // Which screen comes after the last question
  useEffect(() => {
    if (!editing) loadSetupSwitch();
  }, [editing]);

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  const q = index >= 0 ? QUESTIONS[index] : null;
  const chosen = q ? answers[q.key] : [];
  const isLast = index === QUESTIONS.length - 1;
  const canContinue = !!q && chosen.length >= q.min && chosen.length <= q.max;

  useEffect(() => {
    if (q && !editing && !previewing) logFunnel("question_view", null, `${index + 1}:${q.key}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  async function finish(final: Answers) {
    setSaving(true);
    const ok = await saveAnswers(final);
    if (!ok) {
      setSaving(false);
      Alert.alert(t("oops"), t("failed"));
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (!editing && !previewing) logFunnel("questions_done");
    if (!editing) {
      keepAnswers(final);
      // Known before the route guard moves them on
      await loadSetupSwitch();
    }
    await member.refresh();
    setSaving(false);
    if (editing) goBack(router);
    else if (previewing) router.replace(`${afterQuestions()}?preview=1`);
    // "Your Danzo is ready" (or "Your Dallas this week"), then the paywall (which sends people who
    // already have access straight to the map)
    else router.replace(afterQuestions());
  }

  function next(final = answers) {
    if (q && !editing && !previewing) logFunnel("question_done", null, `${index + 1}:${q.key}`);
    if (isLast) finish(final);
    else setIndex((i) => i + 1);
  }

  function toggle(id: string) {
    if (!q) return;
    Haptics.selectionAsync();
    if (!q.multi) {
      const final = { ...answers, [q.key]: [id] };
      setAnswers(final);
      // One answer: move on by itself, so it's just taps
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => next(final), 220);
      return;
    }
    setAnswers((cur) => {
      const list = cur[q.key];
      if (list.includes(id)) return { ...cur, [q.key]: list.filter((x) => x !== id) };
      if (list.length >= q.max) return cur;
      return { ...cur, [q.key]: [...list, id] };
    });
  }

  function back() {
    if (index > (editing ? 0 : -1)) setIndex((i) => i - 1);
    else if (editing || previewing) goBack(router);
  }

  if (index < 0) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <StatusBar style="dark" />
        <View style={[styles.masthead, styles.mastRule]}>
          <Text style={styles.mastName}>Danzo</Text>
          {previewing ? (
            <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("back")}>
              <Ionicons name="close" size={24} color={colors.ink} />
            </TouchableOpacity>
          ) : (
            <Text style={styles.mastContext}>{t("about")}</Text>
          )}
        </View>
        <View style={styles.intro}>
          <Text style={styles.introTitle} accessibilityRole="header">
            {isNew ? t("introNewTitle") : t("introTitle")}
          </Text>
          <Text style={styles.introBody}>{isNew ? t("introNewBody") : t("introBody")}</Text>
        </View>
        <View style={styles.bottom}>
          <Button title={t("start")} onPress={() => setIndex(0)} onPaper />
        </View>
      </SafeAreaView>
    );
  }

  const grid = q!.options.length > 8;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.masthead}>
        <TouchableOpacity
          onPress={back}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t("back")}
          style={index === 0 && !editing && !previewing ? styles.hidden : undefined}
          disabled={index === 0 && !editing && !previewing}
        >
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.mastContext}>{t("step", { n: index + 1, total: QUESTIONS.length })}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${((index + 1) / QUESTIONS.length) * 100}%` }]} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header">{questionText(q!.key)}</Text>
        <Text style={styles.hint}>{questionText(`${q!.key}_hint` as any)}</Text>
        <View style={grid ? styles.grid : styles.rows}>
          {q!.options.map((id) => {
            const on = chosen.includes(id);
            return (
              <TouchableOpacity
                key={id}
                style={[grid ? styles.cell : styles.row, on && styles.optionOn]}
                onPress={() => toggle(id)}
                activeOpacity={0.8}
                accessibilityRole={q!.multi ? "checkbox" : "radio"}
                accessibilityState={{ checked: on }}
              >
                <Text style={[styles.optionText, on && styles.optionTextOn]}>{optionText(id as any)}</Text>
                {!grid && on && <Ionicons name="checkmark" size={18} color={colors.paper} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {(q!.multi || isLast || editing) && (
        <View style={styles.bottom}>
          {saving ? (
            <ActivityIndicator color={colors.ink} style={styles.saving} />
          ) : (
            <Button title={isLast ? t("finish") : t("next")} onPress={() => next()} disabled={!canContinue} onPaper />
          )}
        </View>
      )}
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
    minHeight: 44,
  },
  mastName: { color: colors.ink, fontFamily: type.serif, fontSize: 26 },
  mastContext: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.caption },
  mastRule: { borderBottomWidth: 1, borderBottomColor: colors.rule },
  hidden: { opacity: 0 },
  track: { height: 1, marginHorizontal: spacing.xl, backgroundColor: "rgba(15,15,13,0.2)" },
  fill: { height: 1, backgroundColor: colors.rule },
  intro: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  introTitle: { color: colors.ink, fontFamily: type.serif, fontSize: 44, lineHeight: 46, letterSpacing: -0.5 },
  introBody: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.body, lineHeight: 24, marginTop: spacing.md },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  title: { color: colors.ink, fontFamily: type.serif, fontSize: 30, lineHeight: 32 },
  hint: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.small, lineHeight: 20, marginTop: spacing.sm },
  rows: { marginTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.rule },
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xl },
  cell: {
    flexBasis: "45%",
    flexGrow: 1,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  optionOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  optionText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.body },
  optionTextOn: { color: colors.paper },
  bottom: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  saving: { minHeight: 48 },
});
