import { Modal, View, TouchableOpacity, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./ui/Text";
import { colors, spacing, fonts, type } from "./theme";
import { defineStrings } from "../lib/i18n";

const t = defineStrings({
  en: {
    title: "Add to this event",
    photo: "Photo or video",
    photoSub: "Take one or pick from your photos",
    text: "Write something",
    textSub: "A short note everyone here can see",
  },
  es: {
    title: "Agrega algo al evento",
    photo: "Foto o video",
    photoSub: "Toma una o elige de tus fotos",
    text: "Escribir algo",
    textSub: "Una nota corta que todos aquí pueden ver",
  },
  de: {
    title: "Zu diesem Event hinzufügen",
    photo: "Foto oder Video",
    photoSub: "Nimm eins auf oder wähl aus deinen Fotos",
    text: "Etwas schreiben",
    textSub: "Eine kurze Notiz, die alle hier sehen",
  },
  fr: {
    title: "Ajouter à cet événement",
    photo: "Photo ou vidéo",
    photoSub: "Prends-en une ou choisis dans tes photos",
    text: "Écrire quelque chose",
    textSub: "Une courte note visible par tous ici",
  },
  it: {
    title: "Aggiungi a questo evento",
    photo: "Foto o video",
    photoSub: "Scattane una o scegli dalle tue foto",
    text: "Scrivi qualcosa",
    textSub: "Una breve nota che tutti qui possono vedere",
  },
  pt: {
    title: "Adiciona algo ao evento",
    photo: "Foto ou vídeo",
    photoSub: "Tira uma ou escolhe das tuas fotos",
    text: "Escrever algo",
    textSub: "Uma nota curta que todos aqui podem ver",
  },
});

// The "+" on an event: a photo/video and a written note are two different
// things, so each one is its own choice (James, Dec 6)
export default function PostChoiceSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (kind: "camera" | "text") => void;
}) {
  const insets = useSafeAreaInsets();
  const row = (kind: "camera" | "text", icon: React.ReactNode, title: string, sub: string) => (
    <TouchableOpacity style={styles.row} onPress={() => onPick(kind)} activeOpacity={0.8} accessibilityRole="button">
      <View style={styles.icon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
    </TouchableOpacity>
  );
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.xl) }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>{t("title")}</Text>
          {row("camera", <Ionicons name="camera" size={24} color={colors.background} />, t("photo"), t("photoSub"))}
          {row("text", <Text style={styles.aa}>Aa</Text>, t("text"), t("textSub"))}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.xl,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textDim,
    alignSelf: "center",
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  title: { color: colors.text, fontFamily: type.serif, fontSize: 26, marginBottom: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  aa: { color: colors.background, fontFamily: type.serif, fontSize: 24, lineHeight: 28 },
  rowTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  rowSub: { color: colors.textMuted, fontSize: fonts.small, marginTop: 2 },
});
