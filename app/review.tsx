import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "../components/ui/Text";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../components/Button";
import { colors, fonts, radii, spacing } from "../components/theme";
import { defineStrings } from "../lib/i18n";
import { placeLabel, useMembership } from "../lib/membership";
import { goBack } from "../lib/nav";
import { supabase } from "../lib/supabase";

const BUCKET = "member-applications";

const t = defineStrings({
  en: {
    title: "Applications",
    empty: "No applications waiting",
    invited: "Invited",
    screenshot: "Instagram",
    selfie: "Selfie",
    photo: "Photo {n}",
    approve: "Approve",
    reject: "Reject",
    rejectTitle: "Why can't this be approved?",
    not_real: "Not a real person",
    not_dallas: "Not in an open city",
    incomplete: "Incomplete or doesn't match",
    under_18: "Looks under 18",
    other: "Other",
    cancel: "Cancel",
    oops: "Oops",
    failed: "Couldn't save it. Try again.",
    back: "Back",
  },
  es: {
    title: "Solicitudes",
    empty: "No hay solicitudes en espera",
    invited: "Con invitación",
    screenshot: "Instagram",
    selfie: "Selfie",
    photo: "Foto {n}",
    approve: "Aprobar",
    reject: "Rechazar",
    rejectTitle: "¿Por qué no se puede aprobar?",
    not_real: "No es una persona real",
    not_dallas: "No está en una ciudad abierta",
    incomplete: "Incompleta o no coincide",
    under_18: "Parece menor de 18",
    other: "Otro",
    cancel: "Cancelar",
    oops: "Ups",
    failed: "No se pudo guardar. Inténtalo de nuevo.",
    back: "Atrás",
  },
  de: {
    title: "Bewerbungen",
    empty: "Keine offenen Bewerbungen",
    invited: "Eingeladen",
    screenshot: "Instagram",
    selfie: "Selfie",
    photo: "Foto {n}",
    approve: "Annehmen",
    reject: "Ablehnen",
    rejectTitle: "Warum kann das nicht angenommen werden?",
    not_real: "Keine echte Person",
    not_dallas: "Nicht in einer offenen Stadt",
    incomplete: "Unvollständig oder passt nicht",
    under_18: "Wirkt unter 18",
    other: "Anderes",
    cancel: "Abbrechen",
    oops: "Hoppla",
    failed: "Konnte nicht gespeichert werden. Versuch es nochmal.",
    back: "Zurück",
  },
  fr: {
    title: "Candidatures",
    empty: "Aucune candidature en attente",
    invited: "Invité",
    screenshot: "Instagram",
    selfie: "Selfie",
    photo: "Photo {n}",
    approve: "Approuver",
    reject: "Refuser",
    rejectTitle: "Pourquoi ça ne peut pas être approuvé ?",
    not_real: "Pas une vraie personne",
    not_dallas: "Pas dans une ville ouverte",
    incomplete: "Incomplet ou ne correspond pas",
    under_18: "Semble avoir moins de 18 ans",
    other: "Autre",
    cancel: "Annuler",
    oops: "Oups",
    failed: "Impossible d'enregistrer. Réessaie.",
    back: "Retour",
  },
  it: {
    title: "Richieste",
    empty: "Nessuna richiesta in attesa",
    invited: "Con invito",
    screenshot: "Instagram",
    selfie: "Selfie",
    photo: "Foto {n}",
    approve: "Approva",
    reject: "Rifiuta",
    rejectTitle: "Perché non si può approvare?",
    not_real: "Non è una persona reale",
    not_dallas: "Non è in una città aperta",
    incomplete: "Incompleta o non corrisponde",
    under_18: "Sembra minorenne",
    other: "Altro",
    cancel: "Annulla",
    oops: "Ops",
    failed: "Impossibile salvare. Riprova.",
    back: "Indietro",
  },
  pt: {
    title: "Pedidos",
    empty: "Não há pedidos em espera",
    invited: "Com convite",
    screenshot: "Instagram",
    selfie: "Selfie",
    photo: "Foto {n}",
    approve: "Aprovar",
    reject: "Rejeitar",
    rejectTitle: "Porque é que não pode ser aprovado?",
    not_real: "Não é uma pessoa real",
    not_dallas: "Não está numa cidade aberta",
    incomplete: "Incompleto ou não corresponde",
    under_18: "Parece ter menos de 18",
    other: "Outro",
    cancel: "Cancelar",
    oops: "Ups",
    failed: "Não foi possível guardar. Tenta outra vez.",
    back: "Voltar",
  },
});

type Item = {
  user_id: string;
  username: string;
  avatar_url: string | null;
  instagram: string;
  screenshot_path: string;
  selfie_path: string;
  photo_paths: string[];
  places: string[];
  queue_priority: boolean;
  screenshotUrl: string | null;
  selfieUrl: string | null;
  photoUrls: (string | null)[];
};

const REASONS = ["not_real", "not_dallas", "incomplete", "under_18", "other"] as const;

async function signed(path: string) {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

export default function ReviewScreen() {
  const router = useRouter();
  const member = useMembership();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("review_queue");
    if (!error && data) {
      const rows = await Promise.all(
        (data as Omit<Item, "screenshotUrl" | "selfieUrl" | "photoUrls">[]).map(async (row) => ({
          ...row,
          screenshotUrl: await signed(row.screenshot_path),
          selfieUrl: await signed(row.selfie_path),
          photoUrls: await Promise.all((row.photo_paths ?? []).map(signed)),
        }))
      );
      setItems(rows);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (member.loaded && member.isReviewer) load();
    else if (member.loaded) router.replace("/(tabs)/map");
  }, [member.loaded, member.isReviewer, load, router]);

  async function decide(userId: string, decision: "approved" | "rejected", reason?: string) {
    setBusy(userId);
    const { data, error } = await supabase.rpc("decide_member", {
      p_user: userId,
      p_decision: decision,
      p_reason: reason ?? null,
    });
    setBusy(null);
    if (error || (data !== "ok" && data !== "not_pending")) {
      Alert.alert(t("oops"), t("failed"));
      return;
    }
    setItems((cur) => cur.filter((i) => i.user_id !== userId));
  }

  function askReject(userId: string) {
    Alert.alert(t("rejectTitle"), undefined, [
      ...REASONS.map((reason) => ({
        text: t(reason),
        onPress: () => decide(userId, "rejected", reason),
      })),
      { text: t("cancel"), style: "cancel" as const },
    ]);
  }

  const renderItem = ({ item }: { item: Item }) => (
    <View style={styles.card}>
      <View style={styles.person}>
        {item.avatar_url ? (
          <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={styles.avatar} />
        )}
        <View style={styles.flex}>
          <Text style={styles.username} numberOfLines={1}>{item.username}</Text>
          <TouchableOpacity
            onPress={() => Linking.openURL(`https://www.instagram.com/${encodeURIComponent(item.instagram)}/`)}
            accessibilityRole="link"
          >
            <Text style={styles.instagram}>@{item.instagram}</Text>
          </TouchableOpacity>
        </View>
        {item.queue_priority && <Text style={styles.invited}>{t("invited")}</Text>}
      </View>

      <View style={styles.photos}>
        {[
          { label: t("screenshot"), url: item.screenshotUrl },
          { label: t("selfie"), url: item.selfieUrl },
        ].map((photo) => (
          <View key={photo.label} style={styles.flex}>
            <Text style={styles.photoLabel}>{photo.label}</Text>
            <View style={styles.photoBox}>
              {photo.url && <Image source={{ uri: photo.url }} style={styles.photo} contentFit="contain" />}
            </View>
          </View>
        ))}
      </View>

      <View style={styles.photos}>
        {item.photoUrls.map((url, i) => (
          <View key={i} style={styles.flex}>
            <Text style={styles.photoLabel}>{t("photo", { n: i + 1 })}</Text>
            <View style={styles.smallBox}>
              {url && <Image source={{ uri: url }} style={styles.photo} contentFit="cover" />}
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.places}>{item.places.map(placeLabel).join(" · ")}</Text>

      {busy === item.user_id ? (
        <ActivityIndicator color={colors.text} style={styles.busy} />
      ) : (
        <View style={styles.actions}>
          <Button title={t("reject")} variant="outline" compact style={styles.action} onPress={() => askReject(item.user_id)} />
          <Button title={t("approve")} compact style={styles.action} onPress={() => decide(item.user_id, "approved")} />
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("back")}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title} accessibilityRole="header">{t("title")}</Text>
        <View style={styles.headerSpace} />
      </View>
      {loading ? (
        <ActivityIndicator color={colors.text} style={styles.loading} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.user_id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshing={loading}
          onRefresh={load}
          ListEmptyComponent={<Text style={styles.empty}>{t("empty")}</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerSpace: { width: 26 },
  title: { color: colors.text, fontSize: fonts.body, fontWeight: "800" },
  loading: { marginTop: spacing.xxxl },
  list: { padding: spacing.lg, gap: spacing.lg },
  empty: { color: colors.textMuted, fontSize: fonts.body, textAlign: "center", marginTop: spacing.xxxl },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg },
  person: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.border },
  username: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  instagram: { color: colors.textSecondary, fontSize: fonts.small, textDecorationLine: "underline", marginTop: 2 },
  invited: { color: colors.text, fontSize: fonts.caption, fontWeight: "700" },
  photos: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  photoLabel: { color: colors.textMuted, fontSize: fonts.caption, marginBottom: spacing.xs },
  photoBox: { height: 300, borderRadius: radii.md, overflow: "hidden", backgroundColor: colors.background },
  smallBox: { height: 190, borderRadius: radii.md, overflow: "hidden", backgroundColor: colors.background },
  photo: { width: "100%", height: "100%" },
  places: { color: colors.textSecondary, fontSize: fonts.small, marginTop: spacing.md },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  action: { flex: 1, minHeight: 44 },
  busy: { minHeight: 44, marginTop: spacing.md },
});
