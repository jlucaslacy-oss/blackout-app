import { ScrollView, Text, StyleSheet, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { colors, spacing, fonts, radii } from "../components/theme";

import { a11y } from "../lib/a11y";
import { goBack } from "../lib/nav";
export default function PrivacyScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        <Text style={styles.updated}>Last updated: November 2026</Text>

        <Text style={styles.heading}>1. Information We Collect</Text>
        <Text style={styles.body}>
          We collect the information you provide when creating your account (username, date of birth, profile photo, bio and, if you choose to add it, your phone number) and the content you share (photos, videos, captions, comments). We collect location data when you create or join a party. If you allow location access, we also save your approximate location (rounded to about 1 km) when you open the app, only to let you know when people you follow start a party near you. It is never shown to other users. If you choose to sync your contacts, you are asked for consent first, and the phone numbers in your address book are then sent to our servers only to find which of your contacts already use Danzo. They are not saved, shown to other users or used for any other purpose. If you turn on notifications, we store a device token so we can send them. We also record which days you open the app and your app version, linked to your account, to measure whether people come back. If you answer the optional "How did you find Danzo?" question, we save your answer with your account to understand how people discover the app. If you enter an invite code, we save it with your account to know which invite brought you to Danzo and whether you later joined an event.
        </Text>

        <Text style={styles.heading}>2. How We Use Your Information</Text>
        <Text style={styles.body}>
          We use your information to operate the app: show nearby parties, share content with your followers, enable interaction between users, and understand how often people return so we can improve the app. We do not sell your personal information. We advertise Danzo on Instagram and use Meta's SDK to measure whether those ads lead to installs and sign-ups. It sends Meta app events, such as app installs and opens, purchases and completed sign-ups, along with technical information such as your device, app version and IP address. We do not collect your device's advertising identifier (IDFA).
        </Text>

        <Text style={styles.heading}>3. Sharing Information</Text>
        <Text style={styles.body}>
          Your username, profile photo, and bio are visible to other users. Photos from public parties are visible to all attendees. Feed photos are only visible to your accepted followers.
        </Text>

        <Text style={styles.heading}>4. Storage and Security</Text>
        <Text style={styles.body}>
          Your information is stored securely on Supabase servers. Photos and videos posted in an event are automatically deleted shortly after the event ends. Posts on your profile stay until you delete them. You can delete your account and all your data at any time from settings. If a post was reported, we may keep its photo or video for up to 30 days for safety review, even if the post is deleted.
        </Text>

        <Text style={styles.heading}>5. Your Rights</Text>
        <Text style={styles.body}>
          You can edit or delete your profile, block users, and delete your entire account. When you delete your account, all your data is permanently removed within 30 days.
        </Text>

        <Text style={styles.heading}>6. Location</Text>
        <Text style={styles.body}>
          We use your location only to show you nearby parties on the map. We do not track your location in the background. You can revoke location permission at any time from your device settings.
        </Text>

        <Text style={styles.heading}>7. Contact</Text>
        <Text style={styles.body}>
          If you have questions about this privacy policy, contact us at jlucaslacy@gmail.com.
        </Text>
      </ScrollView>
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
  headerTitle: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  content: { flex: 1 },
  contentInner: {
    padding: spacing.xl,
    paddingBottom: 60,
  },
  updated: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginBottom: spacing.xl,
  },
  heading: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  body: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    lineHeight: 22,
  },
});
