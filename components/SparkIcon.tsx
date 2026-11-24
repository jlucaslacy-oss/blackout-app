import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "./theme";

// The Spark mark: black bolt on a white circle (never the ⚡ emoji).
// `bare` draws just the black bolt, for use on white surfaces.
export default function SparkIcon({ size = 18, bare = false }: { size?: number; bare?: boolean }) {
  if (bare) return <Ionicons name="flash" size={size} color={colors.background} />;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.text,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name="flash" size={Math.round(size * 0.62)} color={colors.background} />
    </View>
  );
}
