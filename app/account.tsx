import { logFunnel } from "../lib/funnel";
import { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { Text } from "../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { supabase } from "../lib/supabase";
import { useProfile } from "../lib/ProfileContext";
import { colors, spacing, fonts, radii, layout } from "../components/theme";
import { defineStrings, lang, locale } from "../lib/i18n";
import { usePlus } from "../lib/plus";
import { deleteAccount, LEAVE_REASONS, type LeaveReason } from "../lib/deleteAccount";

import { a11y } from "../lib/a11y";
import { goBack } from "../lib/nav";
const t = defineStrings({
  en: {
    title: "Account",
    username: "Username",
    deleteAccount: "Delete account",
    deleteInfo:
      "Permanently deletes your profile, photos, videos, comments, messages and events. This can't be undone.",
    confirmTitle: "Delete your account?",
    confirmMsg: 'This can\'t be undone. Type your username "{username}" to confirm.',
    cancel: "Cancel",
    delete: "Delete",
    mismatchTitle: "Username doesn't match",
    mismatchMsg: "Your account was not deleted.",
    errorTitle: "Couldn't delete your account",
    errorMsg: "Check your connection and try again.",
    plusTitle: "You have Danzo+ until {date}",
    plusMsg:
      "Deleting your account ends it right away. If you subscribed through Apple, deleting your account doesn't cancel the subscription: cancel it with Apple.",
    plusManage: "Manage Apple subscription",
    reasonTitle: "What made you leave? (optional)",
    skip: "Skip",
    reason_nobody: "Nobody was there",
    reason_expensive: "Too expensive",
    reason_confusing: "Didn't understand it",
    reason_trying: "Just trying it",
    reason_other: "Other",
  },
  es: {
    title: "Cuenta",
    username: "Usuario",
    deleteAccount: "Eliminar cuenta",
    deleteInfo:
      "Borra para siempre tu perfil, fotos, videos, comentarios, mensajes y eventos. No se puede deshacer.",
    confirmTitle: "¿Eliminar tu cuenta?",
    confirmMsg: 'No se puede deshacer. Escribe tu usuario "{username}" para confirmar.',
    cancel: "Cancelar",
    delete: "Eliminar",
    mismatchTitle: "El usuario no coincide",
    mismatchMsg: "Tu cuenta no se eliminó.",
    errorTitle: "No pudimos eliminar tu cuenta",
    errorMsg: "Revisa tu conexión e inténtalo de nuevo.",
    plusTitle: "Tienes Danzo+ hasta el {date}",
    plusMsg:
      "Al eliminar tu cuenta lo pierdes de inmediato. Si te suscribiste con Apple, eliminar la cuenta no cancela la suscripción: cancélala con Apple.",
    plusManage: "Administrar suscripción de Apple",
    reasonTitle: "¿Por qué te vas? (opcional)",
    skip: "Omitir",
    reason_nobody: "No había nadie",
    reason_expensive: "Muy caro",
    reason_confusing: "No le entendí",
    reason_trying: "Solo la estaba probando",
    reason_other: "Otro",
  },
  de: {
    title: "Konto",
    username: "Benutzername",
    deleteAccount: "Konto löschen",
    deleteInfo:
      "Löscht dein Profil, deine Fotos, Videos, Kommentare, Nachrichten und Events dauerhaft. Das kann nicht rückgängig gemacht werden.",
    confirmTitle: "Dein Konto löschen?",
    confirmMsg: 'Das kann nicht rückgängig gemacht werden. Gib deinen Benutzernamen "{username}" ein, um zu bestätigen.',
    cancel: "Abbrechen",
    delete: "Löschen",
    mismatchTitle: "Benutzername stimmt nicht überein",
    mismatchMsg: "Dein Konto wurde nicht gelöscht.",
    errorTitle: "Dein Konto konnte nicht gelöscht werden",
    errorMsg: "Prüf deine Verbindung und versuch es noch mal.",
    plusTitle: "Du hast Danzo+ bis zum {date}",
    plusMsg:
      "Wenn du dein Konto löschst, endet es sofort. Wenn du über Apple abonniert hast, wird das Abo durch das Löschen nicht gekündigt: Kündige es bei Apple.",
    plusManage: "Apple-Abo verwalten",
    reasonTitle: "Warum gehst du? (optional)",
    skip: "Überspringen",
    reason_nobody: "Es war niemand da",
    reason_expensive: "Zu teuer",
    reason_confusing: "Hab's nicht verstanden",
    reason_trying: "Wollte es nur ausprobieren",
    reason_other: "Anderes",
  },
  fr: {
    title: "Compte",
    username: "Nom d'utilisateur",
    deleteAccount: "Supprimer le compte",
    deleteInfo:
      "Supprime définitivement ton profil, tes photos, vidéos, commentaires, messages et événements. C'est irréversible.",
    confirmTitle: "Supprimer ton compte ?",
    confirmMsg: "C'est irréversible. Tape ton nom d'utilisateur « {username} » pour confirmer.",
    cancel: "Annuler",
    delete: "Supprimer",
    mismatchTitle: "Le nom d'utilisateur ne correspond pas",
    mismatchMsg: "Ton compte n'a pas été supprimé.",
    errorTitle: "Impossible de supprimer ton compte",
    errorMsg: "Vérifie ta connexion et réessaie.",
    plusTitle: "Tu as Danzo+ jusqu'au {date}",
    plusMsg:
      "Supprimer ton compte y met fin immédiatement. Si tu t'es abonné via Apple, supprimer ton compte n'annule pas l'abonnement : annule-le auprès d'Apple.",
    plusManage: "Gérer l'abonnement Apple",
    reasonTitle: "Pourquoi pars-tu ? (facultatif)",
    skip: "Passer",
    reason_nobody: "Il n'y avait personne",
    reason_expensive: "Trop cher",
    reason_confusing: "Je n'ai pas compris",
    reason_trying: "Je testais juste",
    reason_other: "Autre",
  },
  it: {
    title: "Account",
    username: "Nome utente",
    deleteAccount: "Elimina account",
    deleteInfo:
      "Elimina per sempre il tuo profilo, foto, video, commenti, messaggi ed eventi. Non si può annullare.",
    confirmTitle: "Eliminare il tuo account?",
    confirmMsg: 'Non si può annullare. Scrivi il tuo nome utente "{username}" per confermare.',
    cancel: "Annulla",
    delete: "Elimina",
    mismatchTitle: "Il nome utente non corrisponde",
    mismatchMsg: "Il tuo account non è stato eliminato.",
    errorTitle: "Impossibile eliminare il tuo account",
    errorMsg: "Controlla la connessione e riprova.",
    plusTitle: (p) =>
      `Hai Danzo+ fino ${/^(8|11)\b/.test(String(p.date)) ? "all'" : "al "}${p.date}`,
    plusMsg:
      "Eliminando l'account lo perdi subito. Se ti sei abbonato tramite Apple, eliminare l'account non annulla l'abbonamento: annullalo con Apple.",
    plusManage: "Gestisci abbonamento Apple",
    reasonTitle: "Perché te ne vai? (facoltativo)",
    skip: "Salta",
    reason_nobody: "Non c'era nessuno",
    reason_expensive: "Troppo caro",
    reason_confusing: "Non l'ho capito",
    reason_trying: "Lo stavo solo provando",
    reason_other: "Altro",
  },
  pt: {
    title: "Conta",
    username: "Nome de utilizador",
    deleteAccount: "Eliminar conta",
    deleteInfo:
      "Apaga para sempre o teu perfil, fotos, vídeos, comentários, mensagens e eventos. Não pode ser desfeito.",
    confirmTitle: "Eliminar a tua conta?",
    confirmMsg: 'Não pode ser desfeito. Escreve o teu nome de utilizador "{username}" para confirmar.',
    cancel: "Cancelar",
    delete: "Eliminar",
    mismatchTitle: "O nome de utilizador não coincide",
    mismatchMsg: "A tua conta não foi eliminada.",
    errorTitle: "Não foi possível eliminar a tua conta",
    errorMsg: "Verifica a tua ligação e tenta de novo.",
    plusTitle: "Tens o Danzo+ até {date}",
    plusMsg:
      "Ao eliminar a conta, perdes o Danzo+ de imediato. Se subscreveste através da Apple, eliminar a conta não cancela a subscrição: cancela-a na Apple.",
    plusManage: "Gerir subscrição da Apple",
    reasonTitle: "Porque te vais embora? (opcional)",
    skip: "Saltar",
    reason_nobody: "Não estava lá ninguém",
    reason_expensive: "Demasiado caro",
    reason_confusing: "Não percebi",
    reason_trying: "Só estava a experimentar",
    reason_other: "Outro",
  },
});

function day(iso: string) {
  return new Date(iso).toLocaleDateString(locale, {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
  });
}

// Account deletion lives here (Settings > Account) instead of the main
// settings sheet so it isn't tapped by accident. Apple requires it to stay
// easy to find, so it's one tap deeper, not hidden.
export default function AccountScreen() {
  const router = useRouter();
  const { profile } = useProfile();
  const [deleting, setDeleting] = useState(false);
  const plus = usePlus();
  // Small phones: everything, the last reason included, fits without scrolling
  const compact = useWindowDimensions().height < 740;
  // Optional: never needed to delete
  const [reason, setReason] = useState<LeaveReason | null>(null);
  const [asking, setAsking] = useState(true);
  const username = profile?.username ?? "";

  useEffect(() => {
    logFunnel("delete_view");
  }, []);

  async function reallyDelete() {
    setDeleting(true);
    const { error } = await deleteAccount(reason);
    if (error) {
      setDeleting(false);
      Alert.alert(t("errorTitle"), t("errorMsg"));
      return;
    }
    await supabase.auth.signOut();
  }

  function confirmDelete() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.prompt(
      t("confirmTitle"),
      t("confirmMsg", { username }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: (typed?: string) => {
            if ((typed ?? "").trim().toLowerCase() === username.toLowerCase() && username) {
              reallyDelete();
            } else {
              Alert.alert(t("mismatchTitle"), t("mismatchMsg"));
            }
          },
        },
      ],
      "plain-text",
      "",
      "default"
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("title")}</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={[styles.content, compact && styles.contentCompact]}>
        <View style={styles.row}>
          <Text style={styles.label}>{t("username")}</Text>
          <Text style={styles.value}>{username}</Text>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, compact && styles.scrollCompact]} showsVerticalScrollIndicator={false}>
          {plus.info.active && plus.info.plusUntil ? (
            <View style={styles.plusBox}>
              <Text style={styles.plusTitle}>{t("plusTitle", { date: day(plus.info.plusUntil) })}</Text>
              <Text style={styles.plusMsg}>{t("plusMsg")}</Text>
              <TouchableOpacity onPress={plus.manage} hitSlop={8} accessibilityRole="link">
                <Text style={styles.plusLink}>{t("plusManage")}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {asking && (
            <View>
              <View style={styles.reasonHead}>
                <Text style={styles.reasonTitle}>{t("reasonTitle")}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setReason(null);
                    setAsking(false);
                  }}
                  hitSlop={12}
                  accessibilityRole="button"
                >
                  <Text style={styles.skip}>{t("skip")}</Text>
                </TouchableOpacity>
              </View>
              {LEAVE_REASONS.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.reasonRow, compact && styles.reasonRowCompact]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    // Tap again to take it back
                    setReason((cur) => (cur === r ? null : r));
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: reason === r }}
                >
                  <Ionicons
                    name={reason === r ? "radio-button-on" : "radio-button-off"}
                    size={20}
                    color={reason === r ? colors.text : colors.textMuted}
                  />
                  <Text style={styles.reasonText}>{t(`reason_${r}` as "reason_other")}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={styles.dangerZone}>
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={confirmDelete}
            disabled={deleting}
            activeOpacity={0.8}
          >
            {deleting ? (
              <ActivityIndicator color={colors.error} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={20} color={colors.error} />
                <Text style={styles.deleteText}>{t("deleteAccount")}</Text>
              </>
            )}
          </TouchableOpacity>
          <Text style={styles.deleteInfo}>{t("deleteInfo")}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  headerTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  content: {
    flex: 1,
    padding: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  label: { color: colors.textMuted, fontSize: fonts.small },
  value: { color: colors.text, fontSize: fonts.small, fontWeight: "600" },
  contentCompact: { paddingTop: 0, paddingBottom: 0 },
  scrollCompact: { paddingVertical: spacing.sm, gap: spacing.md },
  reasonRowCompact: { minHeight: 38 },
  scroll: { flex: 1 },
  scrollContent: { paddingVertical: spacing.lg, gap: spacing.xl },
  plusBox: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, padding: spacing.md, gap: spacing.sm },
  plusTitle: { color: colors.text, fontSize: fonts.small, fontWeight: "700" },
  plusMsg: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20 },
  plusLink: { color: colors.text, fontSize: fonts.small, fontWeight: "600", textDecorationLine: "underline" },
  reasonHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.xs },
  reasonTitle: { color: colors.text, fontSize: fonts.small, fontWeight: "700", flex: 1, marginRight: spacing.md },
  skip: { color: colors.textSecondary, fontSize: fonts.small, textDecorationLine: "underline" },
  reasonRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  reasonText: { color: colors.text, fontSize: fonts.small },
  dangerZone: { paddingTop: spacing.md, paddingBottom: spacing.sm },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: 50,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.4)",
  },
  deleteText: { color: colors.error, fontSize: fonts.body, fontWeight: "700" },
  deleteInfo: {
    color: colors.textDim,
    fontSize: fonts.caption,
    textAlign: "center",
    marginTop: spacing.md,
    lineHeight: 18,
  },
});
