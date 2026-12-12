import {
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "./ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Button from "./Button";
import { colors, fonts, radii, spacing, type } from "./theme";

type Props = {
  visible: boolean;
  title: string;
  steps: { title: string; body: string }[];
  cta: string;
  closeLabel: string;
  onCta: () => void;
  onClose: () => void;
};

// Bottom sheet with numbered steps, used by the map's guides
export default function GuideSheet({ visible, title, steps, cta, closeLabel, onCta, onClose }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
        />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}>
          <View style={styles.handle} />
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>

          <View style={styles.steps}>
            {steps.map((step, i) => (
              <View key={step.title} style={styles.step}>
                <View style={styles.number}>
                  <Text style={styles.numberText}>{i + 1}</Text>
                </View>
                <View style={styles.stepText}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepBody}>{step.body}</Text>
                </View>
              </View>
            ))}
          </View>

          <Button title={cta} onPress={onCta} />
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
  steps: { gap: spacing.xl, marginTop: spacing.xl, marginBottom: spacing.xxl },
  step: { flexDirection: "row", gap: spacing.md },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { color: colors.background, fontSize: fonts.small, fontWeight: "800" },
  stepText: { flex: 1 },
  stepTitle: { color: colors.text, fontSize: fonts.body, fontWeight: "700" },
  stepBody: { color: colors.textSecondary, fontSize: fonts.small, lineHeight: 20, marginTop: 2 },
});
