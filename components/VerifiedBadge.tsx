import { Ionicons } from "@expo/vector-icons";
import { colors } from "./theme";

// "Verified" mark: a real person (verified_at on their profile) or an
// approved host. Renders as text, so it can sit inline after a username.
export function VerifiedBadge({ size = 14 }: { size?: number }) {
  return <Ionicons name="checkmark-circle" size={size} color={colors.text} />;
}
