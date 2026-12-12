import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "../components/ui/Text";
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
        <Text style={styles.updated}>Last updated: December 2026</Text>

        <Text style={styles.heading}>1. Information We Collect</Text>
        <Text style={styles.body}>
          We collect the information you provide when creating your account (your email address, or the one Apple shares if you use Sign in with Apple, username, date of birth, profile photo, bio and, if you choose to add it, your phone number). We use your email only to send you sign-in codes and important account messages; it is never shown to other users and the content you share (photos, videos, captions, comments). During sign-up you also tell us which best describes you (woman, man or other). It is stored privately, never shown on your profile or to other users, and used only to understand who uses Danzo. When you pick a profile photo, your phone checks on the device whether a face is visible in it, so profiles show real people. This check runs only on your phone: the photo is not analyzed on our servers, no face data is created or stored, and it is not used to identify you. When you join, you also answer a few multiple-choice profile questions (what brings you to Danzo, your interests and similar). Danzo requires a Danzo+ subscription sold by Apple; Apple tells us whether it is active, and we never receive your payment details. In the United States you can also pay on the web: that payment is processed by Stripe, which receives your card and email under its own privacy policy and tells us only your customer number and whether your plan is active. If you delete your account, your web plan is cancelled. We collect location data when you create or join a party. If you allow location access, we also save your approximate location (rounded to about 1 km) when you open the app, only to let you know when people you follow start a party near you. It is never shown to other users. If you choose to sync your contacts, you are asked for consent first, and the phone numbers in your address book are then sent to our servers only to find which of your contacts already use Danzo. They are not saved, shown to other users or used for any other purpose. If you turn on notifications, we store a device token so we can send them. We also record which days you open the app and your app version, linked to your account, to measure whether people come back. If you answer the optional "How did you find Danzo?" question, we save your answer with your account to understand how people discover the app. If you use a friend's invite code, we link the invite to your account to know which invite brought you to Danzo and whether you later joined an event. The person who invited you sees your username once you finish your profile. We also save a random identifier of your phone so one phone can't be used for many accounts. We record the steps you take in the app (screens opened, sign-up steps, events joined, posts and sparks sent, invites and payments started), linked to your account, to improve Danzo. Before you have an account, these steps are saved with a random install identifier; if you create an account, we link them to it. To join Danzo you send your Instagram username, a screenshot of your own Instagram profile, a selfie taken in the app, 2 more photos of you and the areas where you go out. A person on our team compares them by eye to confirm you are real. We do not use facial recognition or create face templates. Your screenshot and selfie are stored privately and are not shown to other members. The screenshot, selfie and Instagram username are deleted when your application is decided. If you are approved, your 2 photos appear on your profile; if not, they are deleted. Files from an application you never send are deleted after about 7 days. The areas you pick stay with your account until you delete it.
        </Text>

        <Text style={styles.heading}>2. How We Use Your Information</Text>
        <Text style={styles.body}>
          We use your information to operate the app: show nearby parties, share content with your followers, enable interaction between users, and understand how often people return so we can improve the app. We do not sell your personal information. We advertise Danzo on Instagram and use Meta's SDK to measure whether those ads lead to installs and sign-ups. It sends Meta app events, such as app installs and opens, purchases and completed sign-ups, along with technical information such as your device, app version and IP address. We also advertise Danzo on TikTok and, in the iPhone app, use TikTok's App Events SDK the same way: it sends TikTok app events, such as app installs and opens and completed sign-ups, with the same kind of technical information. We do not collect your device's advertising identifier (IDFA).
        </Text>

        <Text style={styles.heading}>3. Sharing Information</Text>
        <Text style={styles.body}>
          Your username, profile photo, bio and profile answers are visible to other members. Photos from public parties are visible to all attendees. Feed photos are only visible to your accepted followers.
        </Text>

        <Text style={styles.heading}>4. Storage and Security</Text>
        <Text style={styles.body}>
          Your information is stored securely on Supabase servers. Photos and videos posted in an event are automatically deleted shortly after the event ends. Posts on your profile stay until you delete them. You can delete your account and your data at any time from settings. If a post was reported, we may keep its photo or video for up to 30 days for safety review, even if the post is deleted.
        </Text>

        <Text style={styles.heading}>5. Your Rights</Text>
        <Text style={styles.body}>
          You can edit or delete your profile, block users, and delete your entire account. When you delete your account, your data is permanently removed within 30 days. If you joined through a friend's invite that counted, we keep a one-way code of your phone, without your name or account, only so the same phone can't earn the same reward again. If you paid for Danzo+ through Apple, we keep the record of that payment (Apple's transaction number, the plan and its end date) without your name or account, so a payment is never lost. If you choose to tell us why you left, we keep your answer without linking it to you.
        </Text>

        <Text style={styles.heading}>6. Location</Text>
        <Text style={styles.body}>
          We use your location only to show you nearby parties on the map. We do not track your location in the background. You can revoke location permission at any time from your device settings.
        </Text>

        <Text style={styles.heading}>7. Users in the EEA, the UK and Switzerland</Text>
        <Text style={styles.body}>
          If you use Danzo from the European Economic Area, the United Kingdom or Switzerland, the GDPR (or the equivalent UK and Swiss laws) applies. The controller is the developer of Danzo, shown as the seller on Danzo's App Store page, reachable at the email below. We process your account, profile, content, location while the app is open, messages and Danzo+ status to provide the app you asked for; we rely on your consent for optional features you turn on (contacts sync, notifications, alerts about people you follow, the questions you choose to answer, including gender); and on our legitimate interests for safety, improving the app and measuring our own ads. You can withdraw consent at any time. You have the right to access, correct, delete, restrict, object to (including ad measurement) and receive a portable copy of your information: email us and we answer within one month. You can also complain to your local data protection authority. Your information is stored in the United States; transfers rely on the Standard Contractual Clauses (and UK and Swiss equivalents) offered by our providers. We make no decisions with legal or similarly significant effects based solely on automated processing. The full policy is on our website, linked from Danzo's App Store page.
        </Text>

        <Text style={styles.heading}>8. Contact</Text>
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
