import { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
} from "react-native";
import { Text } from "../../components/ui/Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { BlurView } from "expo-blur";
import Animated, { FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { supabase } from "../../lib/supabase";
import { setBlocked } from "../../lib/profilePrivacy";
import { useProfile } from "../../lib/ProfileContext";
import { IncomingSpark, incomingSparks, respondSpark } from "../../lib/sparks";
import { startConversation } from "../../lib/messages";
import Avatar from "../../components/Avatar";
import MatchModal from "../../components/MatchModal";
import { colors, spacing, fonts, radii, layout, type } from "../../components/theme";
import { defineStrings, timeAgo } from "../../lib/i18n";
import SparkIcon from "../../components/SparkIcon";

import { a11y } from "../../lib/a11y";
import { goBack } from "../../lib/nav";
const t = defineStrings({
  en: {
    sentYou: "sent you a spark",
    onYourPhoto: "On your photo from {party}",
    onYourPhotoNoParty: "On your photo",
    leftHours: "Disappears in {h}h",
    theirPhotos: "Their photos",
    holdHint: "Hold a photo to see it big",
    noPhotos: "No photos on their profile yet",
    sparkBack: "Spark back",
    message: "Message",
    notNow: "Not now",
    decline: "Decline",
    gone: "This spark has expired.",
    report: "Report",
    block: "Block",
    cancel: "Cancel",
    reportWhy: "Why are you reporting this person?",
    harassment: "Harassment",
    inappropriate: "Inappropriate",
    spam: "Spam",
    thanks: "Thanks",
    reportSent: "We'll review it within 24 hours.",
    blockConfirm: "Block {name}? They won't be able to see your profile or message you.",
    error: "Error",
    failed: "Something went wrong. Try again.",
  },
  es: {
    sentYou: "te mandó un spark",
    onYourPhoto: "En tu foto de {party}",
    onYourPhotoNoParty: "En tu foto",
    leftHours: "Desaparece en {h} h",
    theirPhotos: "Sus fotos",
    holdHint: "Deja picada una foto para verla en grande",
    noPhotos: "Aún no tiene fotos en su perfil",
    sparkBack: "Regresar el spark",
    message: "Mensaje",
    notNow: "Ahora no",
    decline: "Rechazar",
    gone: "Este spark ya expiró.",
    report: "Reportar",
    block: "Bloquear",
    cancel: "Cancelar",
    reportWhy: "¿Por qué reportas a esta persona?",
    harassment: "Acoso",
    inappropriate: "Inapropiado",
    spam: "Spam",
    thanks: "Gracias",
    reportSent: "Lo revisaremos en menos de 24 horas.",
    blockConfirm: "¿Bloquear a {name}? No podrá ver tu perfil ni escribirte.",
    error: "Error",
    failed: "Algo salió mal. Intenta de nuevo.",
  },
  de: {
    sentYou: "hat dir einen Spark geschickt",
    onYourPhoto: "Auf deinem Foto von {party}",
    onYourPhotoNoParty: "Auf deinem Foto",
    leftHours: "Verschwindet in {h} Std.",
    theirPhotos: "Profilfotos",
    holdHint: "Halte ein Foto gedrückt, um es groß zu sehen",
    noPhotos: "Noch keine Fotos im Profil",
    sparkBack: "Spark zurück",
    message: "Nachricht",
    notNow: "Nicht jetzt",
    decline: "Ablehnen",
    gone: "Dieser Spark ist abgelaufen.",
    report: "Melden",
    block: "Blockieren",
    cancel: "Abbrechen",
    reportWhy: "Warum meldest du diese Person?",
    harassment: "Belästigung",
    inappropriate: "Unangemessen",
    spam: "Spam",
    thanks: "Danke",
    reportSent: "Wir prüfen es innerhalb von 24 Stunden.",
    blockConfirm: "{name} blockieren? Die Person kann dann dein Profil nicht mehr sehen und dir nicht schreiben.",
    error: "Fehler",
    failed: "Etwas ist schiefgelaufen. Versuch es noch mal.",
  },
  fr: {
    sentYou: "t'a envoyé un spark",
    onYourPhoto: "Sur ta photo de {party}",
    onYourPhotoNoParty: "Sur ta photo",
    leftHours: "Disparaît dans {h} h",
    theirPhotos: "Ses photos",
    holdHint: "Maintiens une photo pour l'agrandir",
    noPhotos: "Pas encore de photos sur son profil",
    sparkBack: "Renvoyer un spark",
    message: "Message",
    notNow: "Pas maintenant",
    decline: "Refuser",
    gone: "Ce spark a expiré.",
    report: "Signaler",
    block: "Bloquer",
    cancel: "Annuler",
    reportWhy: "Pourquoi signales-tu cette personne ?",
    harassment: "Harcèlement",
    inappropriate: "Inapproprié",
    spam: "Spam",
    thanks: "Merci",
    reportSent: "Nous l'examinerons sous 24 heures.",
    blockConfirm: "Bloquer {name} ? Cette personne ne pourra plus voir ton profil ni t'écrire.",
    error: "Erreur",
    failed: "Un problème est survenu. Réessaie.",
  },
  it: {
    sentYou: "ti ha mandato uno spark",
    onYourPhoto: "Sulla tua foto di {party}",
    onYourPhotoNoParty: "Sulla tua foto",
    leftHours: "Sparisce tra {h} h",
    theirPhotos: "Le sue foto",
    holdHint: "Tieni premuta una foto per vederla in grande",
    noPhotos: "Ancora nessuna foto nel profilo",
    sparkBack: "Ricambia lo spark",
    message: "Messaggio",
    notNow: "Non ora",
    decline: "Rifiuta",
    gone: "Questo spark è scaduto.",
    report: "Segnala",
    block: "Blocca",
    cancel: "Annulla",
    reportWhy: "Perché segnali questa persona?",
    harassment: "Molestie",
    inappropriate: "Inappropriato",
    spam: "Spam",
    thanks: "Grazie",
    reportSent: "Lo esamineremo entro 24 ore.",
    blockConfirm: "Bloccare {name}? Non potrà più vedere il tuo profilo né scriverti.",
    error: "Errore",
    failed: "Qualcosa è andato storto. Riprova.",
  },
  pt: {
    sentYou: "enviou-te um spark",
    onYourPhoto: "Na tua foto de {party}",
    onYourPhotoNoParty: "Na tua foto",
    leftHours: "Desaparece em {h} h",
    theirPhotos: "Fotos do perfil",
    holdHint: "Mantém uma foto premida para a veres em grande",
    noPhotos: "Ainda não tem fotos no perfil",
    sparkBack: "Devolver o spark",
    message: "Mensagem",
    notNow: "Agora não",
    decline: "Recusar",
    gone: "Este spark já expirou.",
    report: "Denunciar",
    block: "Bloquear",
    cancel: "Cancelar",
    reportWhy: "Porque estás a denunciar esta pessoa?",
    harassment: "Assédio",
    inappropriate: "Inapropriado",
    spam: "Spam",
    thanks: "Obrigado",
    reportSent: "Vamos analisar em menos de 24 horas.",
    blockConfirm: "Bloquear {name}? Não vai poder ver o teu perfil nem enviar-te mensagens.",
    error: "Erro",
    failed: "Algo correu mal. Tenta de novo.",
  },
});

const GAP = 2;

// The ⚡ card: who sparked you, their photos (unlocked for 24h by the spark),
// and the choice. The sender never learns if you ignore it.
export default function SparkCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { profile: me } = useProfile();
  const [spark, setSpark] = useState<IncomingSpark | null>(null);
  const [photos, setPhotos] = useState<{ id: string; url: string; full: string }[]>([]);
  // Photo shown big while the finger is held on it (released = closes)
  const [peek, setPeek] = useState<{ id: string; url: string; full: string } | null>(null);
  const [actionsHeight, setActionsHeight] = useState(220);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [matched, setMatched] = useState(false);

  useEffect(() => {
    (async () => {
      const list = await incomingSparks();
      const s = list.find((x) => x.spark_id === id) ?? null;
      setSpark(s);
      if (s) {
        const { data } = await supabase
          .from("posts")
          .select("id, media_url, thumbnail_url, media_type")
          .eq("user_id", s.from_id)
          .is("peda_id", null)
          .eq("moderation_status", "approved")
          .order("created_at", { ascending: false })
          .limit(60);
        setPhotos(
          ((data ?? []) as any[]).map((p) => {
            const url = p.thumbnail_url || p.media_url;
            return { id: p.id, url, full: p.media_type === "video" ? url : p.media_url };
          })
        );
      }
      setLoading(false);
    })();
  }, [id]);

  async function accept(openChat: boolean) {
    if (!spark || busy) return;
    setBusy(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const result = await respondSpark(spark.spark_id, "accept", spark.from_id);
    setBusy(false);
    if (result !== "matched") {
      Alert.alert(t("error"), t("failed"));
      return;
    }
    if (openChat) goToChat();
    else setMatched(true);
  }

  async function goToChat() {
    if (!spark) return;
    setMatched(false);
    const conversationId = await startConversation(spark.from_id);
    if (conversationId) router.replace(`/messages/${conversationId}`);
    else goBack(router);
  }

  // "Not now" only closes the card: the spark stays in the Sparks tab until it
  // expires after 24 hours. "Decline" removes it. The sender never knows either way.
  function notNow() {
    goBack(router);
  }

  async function decline() {
    if (!spark || busy) return;
    Haptics.selectionAsync();
    await respondSpark(spark.spark_id, "dismiss");
    goBack(router);
  }

  function showOptions() {
    if (!spark) return;
    Alert.alert(spark.username, "", [
      { text: t("report"), onPress: report },
      { text: t("block"), style: "destructive", onPress: confirmBlock },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  function report() {
    Alert.alert(t("report"), t("reportWhy"), [
      { text: t("harassment"), onPress: () => submitReport("harassment") },
      { text: t("inappropriate"), onPress: () => submitReport("inappropriate") },
      { text: t("spam"), onPress: () => submitReport("spam") },
      { text: t("cancel"), style: "cancel" },
    ]);
  }

  async function submitReport(reason: string) {
    if (!spark || !me) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: me.id,
      target_type: "user",
      target_id: spark.from_id,
      reason,
      description: "Reported from a spark",
    });
    if (error) {
      Alert.alert(t("error"), t("failed"));
      return;
    }
    Alert.alert(t("thanks"), t("reportSent"));
  }

  function confirmBlock() {
    if (!spark) return;
    Alert.alert(t("block"), t("blockConfirm", { name: spark.username }), [
      { text: t("cancel"), style: "cancel" },
      { text: t("block"), style: "destructive", onPress: block },
    ]);
  }

  async function block() {
    if (!spark || !me) return;
    if (!(await setBlocked(me.id, spark.from_id, true))) {
      Alert.alert(t("error"), t("failed"));
      return;
    }
    await supabase.from("follows").delete().eq("follower_id", me.id).eq("following_id", spark.from_id);
    await supabase.from("follows").delete().eq("follower_id", spark.from_id).eq("following_id", me.id);
    await respondSpark(spark.spark_id, "dismiss");
    goBack(router);
  }

  const cols = width >= 600 ? 4 : 3;
  const contentWidth = Math.min(width, layout.contentMaxWidth) - spacing.xl * 2;
  const cell = (contentWidth - GAP * (cols - 1)) / cols;
  const hoursLeft = spark
    ? Math.max(1, Math.round((new Date(spark.expires_at).getTime() - Date.now()) / 3_600_000))
    : 0;

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} accessibilityRole="button" accessibilityLabel={a11y("close")}>
          <Ionicons name="close" size={28} color={colors.text} />
        </TouchableOpacity>
        {spark && (
          <TouchableOpacity onPress={showOptions} hitSlop={12} accessibilityRole="button" accessibilityLabel={a11y("more")}>
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 80 }} color={colors.textMuted} />
      ) : !spark ? (
        <Text style={styles.gone}>{t("gone")}</Text>
      ) : (
        <>
          <ScrollView
            scrollEnabled={!peek}
            contentContainerStyle={[styles.scroll, { paddingBottom: actionsHeight + spacing.xl }]}
          >
            <View style={styles.hero}>
              <View style={styles.avatarWrap}>
                <Avatar username={spark.username} avatarUrl={spark.avatar_url} size="lg" />
                <View style={styles.boltBadge}>
                  <Ionicons name="flash" size={14} color={colors.background} />
                </View>
              </View>
              <Text style={styles.name}>{spark.username}</Text>
              <Text style={styles.sub}>
                {t("sentYou")} · {timeAgo(spark.created_at)}
              </Text>
              <Text style={styles.left}>{t("leftHours", { h: hoursLeft })}</Text>
              {!!spark.note && (
                <View style={styles.noteBubble}>
                  <Text style={styles.noteText}>{spark.note}</Text>
                </View>
              )}
            </View>

            {spark.post_media && (
              <View style={styles.context}>
                <Image source={{ uri: spark.post_media }} style={styles.contextThumb} contentFit="cover" />
                <Text style={styles.contextText}>
                  {spark.peda_name ? t("onYourPhoto", { party: spark.peda_name }) : t("onYourPhotoNoParty")}
                </Text>
              </View>
            )}

            <View style={styles.sectionRow}>
              <Text style={styles.section}>
                {t("theirPhotos")}
                {photos.length > 0 ? ` · ${photos.length}` : ""}
              </Text>
              {photos.length > 0 && <Text style={styles.holdHint}>{t("holdHint")}</Text>}
            </View>
            {photos.length === 0 ? (
              <Text style={styles.noPhotos}>{t("noPhotos")}</Text>
            ) : (
              <View style={styles.grid}>
                {photos.map((p) => (
                  <Pressable
                    key={p.id}
                    delayLongPress={180}
                    onLongPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setPeek(p);
                    }}
                    onPressOut={() => setPeek(null)}
                  >
                    <Image
                      source={{ uri: p.url }}
                      style={{ width: cell, height: cell, backgroundColor: colors.surface }}
                      contentFit="cover"
                      transition={150}
                    />
                  </Pressable>
                ))}
              </View>
            )}
          </ScrollView>

          <View
            style={[styles.actions, { paddingBottom: insets.bottom + spacing.md }]}
            onLayout={(e) => setActionsHeight(e.nativeEvent.layout.height)}
          >
            <TouchableOpacity
              style={styles.primary}
              onPress={() => accept(false)}
              disabled={busy}
              activeOpacity={0.85}
            >
              {busy ? (
                <ActivityIndicator color={colors.background} />
              ) : (
                <View style={styles.primaryRow}>
                  <SparkIcon size={18} bare />
                  <Text style={styles.primaryText}>{t("sparkBack")}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondary}
              onPress={() => accept(true)}
              disabled={busy}
              activeOpacity={0.85}
            >
              <Text style={styles.secondaryText}>{t("message")}</Text>
            </TouchableOpacity>
            <View style={styles.tertiaryRow}>
              <TouchableOpacity onPress={notNow} hitSlop={10} style={styles.tertiary}>
                <Text style={styles.tertiaryText}>{t("notNow")}</Text>
              </TouchableOpacity>
              <View style={styles.tertiaryDot} />
              <TouchableOpacity onPress={decline} hitSlop={10} style={styles.tertiary} disabled={busy}>
                <Text style={styles.tertiaryText}>{t("decline")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      {/* Not a Modal: the finger stays on the grid photo, so lifting it
          reaches that Pressable and closes the peek. */}
      {peek && spark && (
        <Animated.View
          entering={FadeIn.duration(120)}
          exiting={FadeOut.duration(120)}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill}>
            <View style={styles.peekDim} />
          </BlurView>
          <View style={styles.peekCenter}>
            <Animated.View
              entering={ZoomIn.springify().damping(18).stiffness(220)}
              style={[styles.peekCard, { width: Math.min(width, layout.contentMaxWidth) - spacing.xl * 2 }]}
            >
              <View style={styles.peekHeader}>
                <Avatar username={spark.username} avatarUrl={spark.avatar_url} size="sm" />
                <Text style={styles.peekName}>{spark.username}</Text>
              </View>
              <Image
                source={{ uri: peek.full }}
                placeholder={{ uri: peek.url }}
                style={styles.peekImage}
                contentFit="cover"
                transition={120}
              />
            </Animated.View>
          </View>
        </Animated.View>
      )}

      <MatchModal
        visible={matched}
        me={me ? { username: me.username, avatar_url: me.avatar_url } : null}
        other={spark ? { username: spark.username, avatar_url: spark.avatar_url } : null}
        party={spark?.peda_name}
        onMessage={goToChat}
        onClose={() => {
          setMatched(false);
          goBack(router);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  hero: { alignItems: "center", paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  avatarWrap: { marginBottom: spacing.lg },
  boltBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.text,
    borderWidth: 3,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { color: colors.text, fontFamily: type.serif, fontSize: 30, lineHeight: 34 },
  sub: { color: colors.textSecondary, fontFamily: type.sans, fontSize: fonts.small, marginTop: 6 },
  left: { color: colors.textDim, fontSize: fonts.caption, marginTop: 4 },
  context: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.xxl,
  },
  contextThumb: { width: 44, height: 44, borderRadius: radii.md },
  noteBubble: {
    marginTop: spacing.lg,
    backgroundColor: colors.text,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    maxWidth: "90%",
  },
  noteText: { color: colors.background, fontSize: fonts.body, fontWeight: "600" },
  contextText: { color: colors.textSecondary, fontSize: fonts.small, flex: 1 },
  sectionRow: { marginBottom: spacing.md },
  section: {
    color: colors.text,
    fontFamily: type.serif,
    fontSize: 22,
  },
  holdHint: { color: colors.textMuted, fontFamily: type.sans, fontSize: fonts.caption, marginTop: 4 },
  peekDim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  peekCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  peekCard: {
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  peekHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "#111",
  },
  peekName: { color: colors.text, fontSize: fonts.small, fontWeight: "700" },
  peekImage: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.surface },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, borderRadius: radii.md, overflow: "hidden" },
  noPhotos: { color: colors.textDim, fontSize: fonts.small, paddingVertical: spacing.lg },
  gone: { color: colors.textMuted, fontSize: fonts.body, textAlign: "center", marginTop: 80 },
  actions: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    backgroundColor: "rgba(15,15,13,0.96)",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.sm,
    alignItems: "center",
  },
  primary: {
    width: "100%",
    maxWidth: 480,
    height: 52,
    borderRadius: radii.sm,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.background, fontFamily: type.sansSemi, fontSize: fonts.body },
  primaryRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  secondary: {
    width: "100%",
    maxWidth: 480,
    height: 48,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.text, fontFamily: type.sansSemi, fontSize: fonts.body },
  tertiary: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  tertiaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  tertiaryDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.textDim },
  tertiaryText: { color: colors.textMuted, fontFamily: type.sansMedium, fontSize: fonts.small },
});
