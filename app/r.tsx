import { useEffect } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors } from "../components/theme";
import { applyPendingCode, savePendingCode } from "../lib/referral";

// blackout://r?c=CODE (from the invite page): keep the code, then carry on.
// Signed in, it's sent right here; otherwise as soon as the account exists
// (app/_layout.tsx).
export default function ReferralLink() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  const router = useRouter();
  useEffect(() => {
    (async () => {
      if (typeof c === "string" && c) {
        await savePendingCode(c);
        applyPendingCode().catch(() => {});
      }
      router.replace("/");
    })();
  }, [c, router]);
  return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
}
