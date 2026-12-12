import {
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
} from "react-native";
import { Text } from "./ui/Text";
import { colors, radii, fonts, type } from "./theme";

type Variant = "primary" | "secondary" | "outline";

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  // Smaller text/height for rows of buttons (profile headers)
  compact?: boolean;
  // On the ivory (paper) screens: black button with ivory text
  onPaper?: boolean;
}

export default function Button({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  style,
  compact = false,
  onPaper = false,
}: Props) {
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        variant === "primary" && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "outline" && styles.outline,
        isDisabled && styles.disabled,
        compact && styles.compact,
        onPaper && variant === "primary" && styles.primaryPaper,
        onPaper && variant !== "primary" && styles.outlinePaper,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator
          color={onPaper ? (variant === "primary" ? colors.paper : colors.ink) : variant === "primary" ? colors.background : colors.text}
        />
      ) : (
        <Text
          style={[
            styles.text,
            variant === "outline" && styles.outlineText,
            variant === "secondary" && styles.secondaryText,
            compact && styles.compactText,
            onPaper && (variant === "primary" ? styles.primaryPaperText : styles.outlinePaperText),
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  primary: {
    backgroundColor: colors.accent,
  },
  secondary: {
    backgroundColor: colors.surface,
  },
  outline: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  disabled: {
    opacity: 0.5,
  },
  compact: {
    paddingVertical: 0,
    paddingHorizontal: 12,
    minHeight: 38,
  },
  compactText: {
    fontSize: fonts.small,
    letterSpacing: 0,
  },
  text: {
    color: colors.background,
    fontSize: fonts.body,
    fontFamily: type.sansSemi,
  },
  primaryPaper: { backgroundColor: colors.ink },
  primaryPaperText: { color: colors.paper },
  outlinePaper: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.rule },
  outlinePaperText: { color: colors.ink },
  outlineText: {
    color: colors.accent,
  },
  secondaryText: {
    color: colors.textSecondary,
  },
});
