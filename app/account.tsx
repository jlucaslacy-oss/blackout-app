import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { supabase } from "../lib/supabase";
import { useProfile } from "../lib/ProfileContext";
import { colors, spacing, fonts, radii, layout } from "../components/theme";
import { defineStrings } from "../lib/i18n";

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
    error: "Error",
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
    error: "Error",
  },
});

// Account deletion lives here (Settings > Account) instead of the main
// settings sheet so it isn't tapped by accident. Apple requires it to stay
// easy to find, so it's one tap deeper, not hidden.
export default function AccountScreen() {
  const router = useRouter();
  const { profile } = useProfile();
  const [deleting, setDeleting] = useState(false);
  const username = profile?.username ?? "";

  async function reallyDelete() {
    setDeleting(true);
    const { error } = await supabase.rpc("delete_user_account");
    if (error) {
      setDeleting(false);
      Alert.alert(t("error"), error.message);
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

      <View style={styles.content}>
        <View style={styles.row}>
          <Text style={styles.label}>{t("username")}</Text>
          <Text style={styles.value}>{username}</Text>
        </View>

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
  dangerZone: { marginTop: "auto", paddingBottom: spacing.xl },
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
