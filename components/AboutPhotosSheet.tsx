import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "./ui/Text";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "./Button";
import { colors, fonts, radii, spacing, type } from "./theme";
import { defineStrings } from "../lib/i18n";
import { uploadAboutPhoto } from "../lib/profilePhotos";

const t = defineStrings({
  en: {
    title: "Show more of you",
    body: "Add up to {n} photos: your hobbies, your people, places you love. They show on your profile.",
    save: "Add to my profile",
    notNow: "Not now",
    add: "Add photo",
    remove: "Remove photo",
    uploading: "Uploading your photos... {n}/{total}",
    oops: "Oops",
    failed: "Couldn't upload your photo. Try again.",
  },
  es: {
    title: "Muestra más de ti",
    body: "Agrega hasta {n} fotos: tus hobbies, tu gente, los lugares que te gustan. Se ven en tu perfil.",
    save: "Agregar a mi perfil",
    notNow: "Ahora no",
    add: "Agregar foto",
    remove: "Quitar foto",
    uploading: "Subiendo tus fotos... {n}/{total}",
    oops: "Ups",
    failed: "No pudimos subir tu foto. Inténtalo de nuevo.",
  },
  de: {
    title: "Zeig mehr von dir",
    body: "Füge bis zu {n} Fotos hinzu: deine Hobbys, deine Leute, Orte, die du liebst. Sie erscheinen in deinem Profil.",
    save: "Zu meinem Profil hinzufügen",
    notNow: "Nicht jetzt",
    add: "Foto hinzufügen",
    remove: "Foto entfernen",
    uploading: "Deine Fotos werden hochgeladen... {n}/{total}",
    oops: "Hoppla",
    failed: "Dein Foto konnte nicht hochgeladen werden. Versuch es nochmal.",
  },
  fr: {
    title: "Montre-toi un peu plus",
    body: "Ajoute jusqu'à {n} photos : tes hobbies, tes proches, les lieux que tu aimes. Elles apparaissent sur ton profil.",
    save: "Ajouter à mon profil",
    notNow: "Pas maintenant",
    add: "Ajouter une photo",
    remove: "Retirer la photo",
    uploading: "Envoi de tes photos... {n}/{total}",
    oops: "Oups",
    failed: "Impossible d'envoyer ta photo. Réessaie.",
  },
  it: {
    title: "Mostra di più di te",
    body: "Aggiungi fino a {n} foto: i tuoi hobby, la tua gente, i posti che ami. Appaiono sul tuo profilo.",
    save: "Aggiungi al mio profilo",
    notNow: "Non ora",
    add: "Aggiungi foto",
    remove: "Rimuovi foto",
    uploading: "Caricamento delle tue foto... {n}/{total}",
    oops: "Ops",
    failed: "Impossibile caricare la tua foto. Riprova.",
  },
  pt: {
    title: "Mostra mais de ti",
    body: "Adiciona até {n} fotos: os teus hobbies, a tua malta, os sítios de que gostas. Aparecem no teu perfil.",
    save: "Adicionar ao meu perfil",
    notNow: "Agora não",
    add: "Adicionar foto",
    remove: "Remover foto",
    uploading: "A carregar as tuas fotos... {n}/{total}",
    oops: "Ups",
    failed: "Não foi possível carregar a tua foto. Tenta outra vez.",
  },
});

type Props = {
  // How many "about you" photos are still missing (1 to 3)
  slots: number;
  onDone: () => void;
};

export default function AboutPhotosSheet({ slots, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [photos, setPhotos] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const busy = status !== null;

  async function pick() {
    const remaining = slots - photos.length;
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      orderedSelection: true,
      quality: 0.8,
    });
    if (result.canceled) return;
    setPhotos((cur) => [...cur, ...result.assets.map((a) => a.uri)].slice(0, slots));
  }

  async function save() {
    if (busy || !photos.length) return;
    const total = photos.length;
    let left = [...photos];
    try {
      for (let i = 0; i < total; i++) {
        setStatus(t("uploading", { n: i + 1, total }));
        await uploadAboutPhoto(photos[i]);
        // If a later one fails, the ones already up aren't uploaded again
        left = left.slice(1);
        setPhotos(left);
      }
      onDone();
    } catch {
      Alert.alert(t("oops"), t("failed"));
    } finally {
      setStatus(null);
    }
  }

  return (
    <Modal visible animationType="slide" transparent onRequestClose={() => !busy && onDone()}>
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          disabled={busy}
          onPress={onDone}
          accessibilityRole="button"
          accessibilityLabel={t("notNow")}
        />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.handle} />
          <Text style={styles.title} accessibilityRole="header">
            {t("title")}
          </Text>
          <Text style={styles.body}>{t("body", { n: slots })}</Text>

          <View style={styles.row}>
            {Array.from({ length: slots }).map((_, i) => {
              const uri = photos[i];
              return uri ? (
                <View key={uri} style={styles.slot}>
                  <Image source={{ uri }} style={styles.image} contentFit="cover" transition={150} />
                  <TouchableOpacity
                    style={styles.remove}
                    disabled={busy}
                    onPress={() => setPhotos((cur) => cur.filter((p) => p !== uri))}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={t("remove")}
                  >
                    <Ionicons name="close" size={14} color={colors.text} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  key={`empty-${i}`}
                  style={[styles.slot, styles.slotEmpty]}
                  disabled={busy}
                  onPress={pick}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={t("add")}
                >
                  <Ionicons name="add" size={26} color={colors.textMuted} />
                </TouchableOpacity>
              );
            })}
          </View>

          {busy ? (
            <View style={styles.statusRow}>
              <ActivityIndicator color={colors.text} />
              <Text style={styles.status}>{status}</Text>
            </View>
          ) : (
            <>
              <Button title={t("save")} onPress={save} disabled={!photos.length} />
              <TouchableOpacity style={styles.later} onPress={onDone} accessibilityRole="button">
                <Text style={styles.laterText}>{t("notNow")}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.xl,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  title: { color: colors.text, fontSize: 28, fontFamily: type.serif, },
  body: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20, marginTop: spacing.xs },
  row: { flexDirection: "row", gap: spacing.sm, marginVertical: spacing.xl },
  slot: {
    flex: 1,
    aspectRatio: 4 / 5,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  slotEmpty: {
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
  },
  image: { width: "100%", height: "100%" },
  remove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  status: { color: colors.textSecondary, fontSize: fonts.small },
  later: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: spacing.xs },
  laterText: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
});
