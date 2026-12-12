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
import { colors, spacing, fonts } from "../components/theme";

import { a11y } from "../lib/a11y";
import { goBack } from "../lib/nav";
export default function TermsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Terms of Use (EULA)</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        <Text style={styles.updated}>Last updated: October 2026</Text>

        <Text style={styles.body}>
          These terms of use are the end user license agreement (EULA) for Danzo ("the app"). You must accept them before signing in. If you do not agree, do not use the app.
        </Text>

        <Text style={styles.heading}>1. Eligibility</Text>
        <Text style={styles.body}>
          You must be at least 18 years old to create an account and use Danzo. By signing up, you confirm that you meet this requirement.
        </Text>

        <Text style={styles.heading}>2. Your Account</Text>
        <Text style={styles.body}>
          You are responsible for maintaining the security of your account. Do not share your access with third parties. We reserve the right to suspend or delete accounts that violate these terms.
        </Text>

        <Text style={styles.heading}>3. User Content</Text>
        <Text style={styles.body}>
          You are responsible for the content you post. By posting content, you grant us a non-exclusive license to display it within the app. You retain all rights to your content. If you believe content on Danzo infringes your copyright, email jlucaslacy@gmail.com with a link or description of the content, the work you own, your contact details, and a statement that your complaint is accurate. We remove infringing content and may close the accounts of repeat infringers.
        </Text>

        <Text style={styles.heading}>4. Prohibited Conduct</Text>
        <Text style={styles.body}>
          You may not use Danzo to: post illegal, violent, pornographic, or hate-promoting content; harass or intimidate other users; impersonate another person; post copyrighted content; distribute spam or malware; use the app if you are under 18; or use bots or automated tools.
        </Text>

        <Text style={styles.heading}>5. Zero Tolerance for Objectionable Content and Abusive Users</Text>
        <Text style={styles.body}>
          Danzo has zero tolerance for objectionable content and abusive users. Objectionable content includes nudity or sexual content, violence or threats, hate speech, harassment or bullying, illegal activity and content involving minors. You can report any post, comment or user and block any user directly in the app. We review reports within 24 hours, remove content that violates these terms and permanently ban the accounts responsible.
        </Text>

        <Text style={styles.heading}>6. Parties and Location</Text>
        <Text style={styles.body}>
          Parties are ephemeral events created by users. Danzo does not organize, sponsor, or take responsibility for parties or what happens at them. You attend at your own risk.
        </Text>

        <Text style={styles.heading}>7. Account Deletion</Text>
        <Text style={styles.body}>
          You can delete your account at any time from the app settings. Your profile, photos, comments and other content will be permanently deleted within 30 days. If you joined through a friend's invite that counted, we keep a one-way code of your phone, and if you paid for Danzo+ through Apple, the record of that payment, both without your name or account, as described in our Privacy Policy.
        </Text>

        <Text style={styles.heading}>8. Danzo+ Subscription</Text>
        <Text style={styles.body}>
          Danzo+ is an auto-renewing subscription sold through Apple, by the week or by the month. The price for your country is shown in the app and by Apple before you pay. Payment is charged to your Apple ID. It renews automatically for the same period until you cancel, at least 24 hours before the period ends, in your Apple ID settings. Both plans include the same Danzo+. You can restore a purchase from the payment screen. Deleting your account doesn't cancel the subscription: cancel it with Apple.
        </Text>

        <Text style={styles.heading}>9. Limitation of Liability</Text>
        <Text style={styles.body}>
          Danzo is provided "as is" without warranties. We are not responsible for damages resulting from the use of the app.
        </Text>

        <Text style={styles.heading}>10. Contact</Text>
        <Text style={styles.body}>
          For questions about these terms, contact jlucaslacy@gmail.com.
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
