import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { PROFILE_COLUMNS } from "./profilePrivacy";
import { Profile } from "./types";

interface ProfileContextValue {
  profile: Profile | null;
  // False while the profile for the current session is still being fetched
  loaded: boolean;
  refreshProfile: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue>({
  profile: null,
  loaded: false,
  refreshProfile: async () => {},
});

export function useProfile() {
  return useContext(ProfileContext);
}

export function ProfileProvider({
  session,
  children,
}: {
  session: Session | null;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(undefined);
  const userId = session?.user?.id ?? null;

  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setLoadedFor(null);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .maybeSingle();
    setProfile(data as Profile | null);
    setLoadedFor(userId);
  }, [userId]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    if (!session) setProfile(null);
  }, [session]);

  // Loaded only once the fetch for *this* user finished, so switching
  // accounts never reuses the previous user's state.
  const loaded = loadedFor === userId;

  return (
    <ProfileContext.Provider value={{ profile, loaded, refreshProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}
