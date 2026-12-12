import { Platform } from "react-native";

// "Continue with Google": Android (Dec 7) and, from 1.0.29, iPhone too (James,
// Dec 8: Apple, Google, then email). iPhone uses its own iOS OAuth client
// "Danzo iOS" (bundle com.jlucaslacy.blackout) in the same Google Cloud project,
// plus the app.json plugin with its iosUrlScheme. Supabase's Google provider
// must list this client ID too (and skip the nonce check: iOS tokens carry one).
// Web client "Danzo Supabase (web)" in Google Cloud project danzo-b17c0: the ID
// token is issued for it, and Supabase's Google provider lists it. The Android
// client (com.danzo.app + signing SHA-1) only has to exist in the same project.
const WEB_CLIENT_ID = "461195837027-u837rsn74ijjm8mekhib76cu76vlkmjv.apps.googleusercontent.com";

// iOS client for com.jlucaslacy.blackout (Google Cloud project danzo-b17c0)
const IOS_CLIENT_ID = "461195837027-qevpqci16aj54i0fp53hh3a2f3rtf6bq.apps.googleusercontent.com";

export const googleAvailable = Platform.OS === "android" || (Platform.OS === "ios" && IOS_CLIENT_ID.length > 0);

let configured = false;

// Google's account picker. Resolves the ID token, or null if the person backed out.
export async function googleIdToken(): Promise<string | null> {
  const { GoogleSignin, isSuccessResponse } = require("@react-native-google-signin/google-signin");
  if (!configured) {
    GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, ...(IOS_CLIENT_ID ? { iosClientId: IOS_CLIENT_ID } : {}) });
    configured = true;
  }
  if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  // Always show the picker, so someone who logged out can choose another account
  try {
    await GoogleSignin.signOut();
  } catch {}
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null;
  return res.data.idToken ?? null;
}
