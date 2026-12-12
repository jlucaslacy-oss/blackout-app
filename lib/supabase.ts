import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Who's signed in comes from the saved session (no network call per action, and
// it works with bad signal). The server checks the token on every request anyway.
const auth = supabase.auth as any;
auth.getUser = async () => {
  const { data, error } = await supabase.auth.getSession();
  const user = data.session?.user ?? null;
  return user ? { data: { user }, error: null } : { data: { user: null }, error: error ?? new Error("no_session") };
};

// iOS pauses timers in the background: refresh the session while the app is open
AppState.addEventListener("change", (s) => {
  if (s === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
