import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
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

const cacheKey = (id: string) => `danzo.profile.${id}`;

export function ProfileProvider({
  session,
  children,
}: {
  session: Session | null;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(undefined);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const userId = session?.user?.id ?? null;
  const current = useRef(userId);
  current.current = userId;

  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setLoadedFor(null);
      return;
    }
    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .maybeSingle();
    if (current.current !== userId) return;
    if (error) {
      // No signal is not "no profile": use the last one saved on this phone and
      // keep trying (below). With nothing saved, wait instead of onboarding.
      const saved = await AsyncStorage.getItem(cacheKey(userId)).catch(() => null);
      if (current.current !== userId) return;
      if (saved) {
        setProfile((cur) => cur ?? (JSON.parse(saved) as Profile));
        setLoadedFor(userId);
      }
      setFailedFor(userId);
      return;
    }
    setFailedFor(null);
    setProfile(data as Profile | null);
    setLoadedFor(userId);
    if (data) AsyncStorage.setItem(cacheKey(userId), JSON.stringify(data)).catch(() => {});
  }, [userId]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    if (!failedFor || failedFor !== userId) return;
    const timer = setInterval(refreshProfile, 4000);
    return () => clearInterval(timer);
  }, [failedFor, userId, refreshProfile]);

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
