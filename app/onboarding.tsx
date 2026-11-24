import { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Notifications from "expo-notifications";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as Contacts from "expo-contacts";
import * as Haptics from "expo-haptics";
import { decode } from "base64-arraybuffer";
import { AppEventsLogger } from "react-native-fbsdk-next";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import Animated, {
  FadeInRight,
  FadeOut,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { supabase } from "../lib/supabase";
import { markAboutPhotosToAsk } from "../lib/profilePhotos";
import { notify, registerPushToken } from "../lib/notifications";
import { useProfile } from "../lib/ProfileContext";
import Avatar from "../components/Avatar";
import { colors, spacing, fonts, radii, layout } from "../components/theme";
import {
  defineStrings,
  PHONE_COUNTRIES,
  DEFAULT_PHONE_COUNTRY,
} from "../lib/i18n";

import { a11y } from "../lib/a11y";
const t = defineStrings({
  en: {
    oops: "Oops",
    error: "Oops",
    tooYoungTitle: "Not yet",
    tooYoungMsg: "Danzo is 18+ only. See you when you're old enough.",
    saveFailedConnection: "Couldn't save. Check your connection and try again.",
    noSession: "You're not signed in. Sign in again.",
    saveFailed: "Couldn't save. Try again.",
    photoUploadFailed: "Couldn't upload the photo. Try again.",
    photoSaveFailed: "Couldn't save the photo. Try again.",
    phoneSaveFailed: "Couldn't save your number. Try again or skip this step.",
    contactsFailed: "Couldn't read your contacts. Try again.",
    followFailed: "Couldn't send the request. Try again.",
    profileCreateFailed: "Couldn't create your profile. Try again.",
    profileUpdateFailed: "Couldn't update your profile. Try again.",
    skip: "Skip for now",
    continue: "Continue",
    checking: "Checking...",
    available: "Available",
    taken: "That username is taken",
    usernameRules:
      "3-20 characters: lowercase letters, numbers, periods or underscores",
    requested: "Requested",
    follow: "Follow",
    birthdayTitle: "When's your birthday?",
    birthdaySubtitle: "Danzo is 18+ only",
    termsTitle: "Terms of Use",
    scrollHint: "Scroll to the end to accept",
    accept: "Accept",
    usernameTitle: "Pick a username",
    usernameSubtitle: "It's how people find you on Danzo",
    usernamePlaceholder: "yourusername",
    profileTitle: "Show who you are",
    profileSubtitle: "Add a profile photo so people know who to say hi to.",
    profilePhotoLabel: "Profile photo",
    photosRequired: "Add your profile photo to continue",
    uploadingPhotos: "Uploading your photo...",
    bioLabel: "Bio",
    bioPlaceholder: "Tell us about yourself...",
    phoneTitle: "Add your number",
    phoneSubtitle: "So your friends can find you",
    optional: "Optional",
    changeCountryCode: "Change country code",
    friendsTitle: "Find your friends",
    friendsSubtitle: "People you might know on Danzo",
    syncContacts: "Sync contacts",
    noContactsAccess: "No access to contacts",
    findFriends: "Find your friends",
    connected: "Connected ✓",
    connect: "Connect",
    contactsConsentTitle: "Find friends from your contacts?",
    contactsConsentMsg: "To show you which of your contacts are already on Danzo, the app will send the phone numbers in your contacts to our server. They're used only to find those matches: they aren't saved, shown to anyone or used for anything else.",
    contactsConsentAllow: "Allow",
    contactsConsentDeny: "Not now",
    contactsNote: "Numbers are sent to our server only to find matches.",
    searchPlaceholder: "Search users...",
    fromContacts: "From your contacts",
    noSearchResults: "Nobody by that name",
    noSuggestions: "No suggestions yet",
    notifTitle: "Don't miss a spark",
    notifSubtitle: "Sparks, matches and who's out near you",
    mockLiked: "is out near you",
    mockFollowed: "sparked you back. Say hi!",
    mockNewParty: "Someone sent a spark to your photo",
    mock2m: "2m ago",
    mock5m: "5m ago",
    mockNow: "now",
    enableNotifications: "Turn on notifications",
  },
  es: {
    oops: "Ups",
    error: "Ups",
    tooYoungTitle: "Aún no",
    tooYoungMsg:
      "Danzo es solo para mayores de 18 años. Te esperamos cuando los cumplas.",
    saveFailedConnection:
      "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.",
    noSession: "No hay una sesión activa. Inicia sesión de nuevo.",
    saveFailed: "No se pudo guardar. Intenta de nuevo.",
    photoUploadFailed: "No se pudo subir la foto. Intenta de nuevo.",
    photoSaveFailed: "No se pudo guardar la foto. Intenta de nuevo.",
    phoneSaveFailed:
      "No se pudo guardar tu número. Inténtalo de nuevo u omite este paso.",
    contactsFailed: "No se pudieron leer tus contactos. Intenta de nuevo.",
    followFailed: "No se pudo enviar la solicitud. Intenta de nuevo.",
    profileCreateFailed: "No se pudo crear tu perfil. Inténtalo de nuevo.",
    profileUpdateFailed: "No se pudo actualizar tu perfil. Inténtalo de nuevo.",
    skip: "Omitir por ahora",
    continue: "Continuar",
    checking: "Comprobando...",
    available: "Disponible",
    taken: "Ese usuario ya está ocupado",
    usernameRules:
      "3-20 caracteres: letras minúsculas, números, puntos o guiones bajos",
    requested: "Solicitado",
    follow: "Seguir",
    birthdayTitle: "¿Cuándo naciste?",
    birthdaySubtitle: "Danzo es solo para mayores de 18 años",
    termsTitle: "Términos y condiciones",
    scrollHint: "Desliza hasta el final para aceptar",
    accept: "Aceptar",
    usernameTitle: "Elige tu nombre de usuario",
    usernameSubtitle: "Así te encontrará la gente en Danzo",
    usernamePlaceholder: "tuusuario",
    profileTitle: "Muestra quién eres",
    profileSubtitle: "Agrega una foto de perfil para que sepan a quién saludar.",
    profilePhotoLabel: "Foto de perfil",
    photosRequired: "Agrega tu foto de perfil para continuar",
    uploadingPhotos: "Subiendo tu foto...",
    bioLabel: "Bio",
    bioPlaceholder: "Cuéntanos de ti...",
    phoneTitle: "Añade tu número",
    phoneSubtitle: "Lo usamos para que tus amigos te encuentren",
    optional: "Opcional",
    changeCountryCode: "Cambiar código de país",
    friendsTitle: "Encuentra a tus amigos",
    friendsSubtitle: "Gente que podrías conocer en Danzo",
    syncContacts: "Sincronizar contactos",
    noContactsAccess: "Sin acceso a contactos",
    findFriends: "Encuentra a tus amigos",
    connected: "Conectado ✓",
    connect: "Conectar",
    contactsConsentTitle: "¿Buscar amigos en tus contactos?",
    contactsConsentMsg: "Para mostrarte cuáles de tus contactos ya están en Danzo, la app enviará los números de teléfono de tus contactos a nuestro servidor. Solo se usan para encontrar esas coincidencias: no se guardan, no se muestran a nadie y no se usan para nada más.",
    contactsConsentAllow: "Permitir",
    contactsConsentDeny: "Ahora no",
    contactsNote: "Los números se envían a nuestro servidor solo para buscar coincidencias.",
    searchPlaceholder: "Buscar usuarios...",
    fromContacts: "De tus contactos",
    noSearchResults: "No encontramos a nadie con ese nombre",
    noSuggestions: "Aún no hay sugerencias",
    notifTitle: "Que no se te pase un spark",
    notifSubtitle: "Sparks, matches y quién salió cerca de ti",
    mockLiked: "salió cerca de ti",
    mockFollowed: "te regresó el spark. ¡Salúdalo!",
    mockNewParty: "Alguien le mandó un spark a tu foto",
    mock2m: "hace 2m",
    mock5m: "hace 5m",
    mockNow: "ahora",
    enableNotifications: "Permitir notificaciones",
  },
});

// Example number shown in the phone field, per country code
const PHONE_PLACEHOLDERS: Record<string, string> = {
  "+1": "214 555 0123",
  "+52": "55 1234 5678",
};

const TOTAL_STEPS = 7;
const USERNAME_REGEX = /^[a-z0-9._]{3,20}$/;
const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

const EULA_TEXT = `TERMS AND CONDITIONS OF USE — Danzo

1. ACCEPTANCE
By using Danzo, you accept these terms. If you do not agree, do not use the app.

2. REQUIREMENTS
You must be 18 years or older. By signing up, you confirm that you meet this requirement.

3. CONTENT
Photos and videos posted inside a party are deleted automatically when the party ends. Posts on your profile stay until you delete them. You are responsible for the content you upload. The following is not permitted:
- Sexually explicit content or nudity
- Violence or threats
- Harassment or bullying
- Content involving minors
- Illegal content

4. ZERO TOLERANCE POLICY
Danzo has a zero tolerance policy toward objectionable or abusive content. Violations will result in immediate content removal and possible account suspension.

5. PRIVACY
Your location is used to show you nearby parties. If you add your phone number or sync your contacts, we use them only to help friends find each other on Danzo. We do not sell your data to third parties. See the Privacy Policy for details.

6. MODERATION
We reserve the right to remove content and suspend accounts that violate these terms. Reports are reviewed within 24 hours.

7. ACCOUNT DELETION
You can delete your account at any time from your profile settings. All your data will be permanently deleted.

8. CHANGES
We may modify these terms. We will notify you of significant changes.

9. LIMITATION OF LIABILITY
Danzo is not responsible for the actions of other users or the content they upload.

Last updated: October 2026`;

type UsernameStatus = "idle" | "invalid" | "checking" | "available" | "taken";
type ContactsState = "idle" | "loading" | "connected" | "denied";

interface SuggestedUser {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export default function OnboardingScreen() {
  const router = useRouter();
  const { refreshProfile } = useProfile();

  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [myId, setMyId] = useState<string | null>(null);

  // Step 1 — Age
  // Starts on today, not on an adult date, so everyone has to pick their own
  const [birthdate, setBirthdate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [birthdatePicked, setBirthdatePicked] = useState(false);

  // Step 2 — Terms
  const [eulaScrolled, setEulaScrolled] = useState(false);
  const [eulaContentHeight, setEulaContentHeight] = useState(0);
  const [eulaLayoutHeight, setEulaLayoutHeight] = useState(0);

  // Step 3 — Username
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const usernameSeq = useRef(0);

  // Step 4 — Name and photo
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  // Picked but not uploaded yet: everything uploads on Continue
  const [avatarLocal, setAvatarLocal] = useState<string | null>(null);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [bio, setBio] = useState("");

  // Step 5 — Phone
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState<string>(DEFAULT_PHONE_COUNTRY);

  // Step 6 — Friends
  const [contactsState, setContactsState] = useState<ContactsState>("idle");
  const [contactMatches, setContactMatches] = useState<SuggestedUser[]>([]);
  const [suggested, setSuggested] = useState<SuggestedUser[]>([]);
  const [suggestedLoaded, setSuggestedLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<SuggestedUser[]>([]);
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const searchSeq = useRef(0);

  // Progress bar
  // 6 visible steps: step index 1 (Terms) is skipped
  const visibleStep = (i: number) => (i <= 0 ? 1 : i);
  const progress = useSharedValue(1 / (TOTAL_STEPS - 1));
  useEffect(() => {
    progress.value = withTiming(visibleStep(stepIndex) / (TOTAL_STEPS - 1), {
      duration: 300,
    });
  }, [stepIndex, progress]);
  const progressStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setMyId(user.id);
    });
  }, []);

  // If the EULA fits without scrolling, enable the accept button right away —
  // otherwise the near-bottom scroll detection can never fire.
  useEffect(() => {
    if (
      eulaContentHeight > 0 &&
      eulaLayoutHeight > 0 &&
      eulaContentHeight <= eulaLayoutHeight + 50
    ) {
      setEulaScrolled(true);
    }
  }, [eulaContentHeight, eulaLayoutHeight]);

  // Debounced username availability check
  useEffect(() => {
    if (!username) {
      setUsernameStatus("idle");
      return;
    }
    if (!USERNAME_REGEX.test(username)) {
      setUsernameStatus("invalid");
      return;
    }
    setUsernameStatus("checking");
    const seq = ++usernameSeq.current;
    const timer = setTimeout(async () => {
      let query = supabase
        .from("profiles")
        .select("id")
        .eq("username", username);
      if (myId) query = query.neq("id", myId);
      const { data } = await query.maybeSingle();
      if (seq !== usernameSeq.current) return;
      setUsernameStatus(data ? "taken" : "available");
    }, 400);
    return () => clearTimeout(timer);
  }, [username, myId]);

  // Debounced user search (step 6)
  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const seq = ++searchSeq.current;
    const timer = setTimeout(async () => {
      let query = supabase
        .from("profiles")
        .select("id, username, avatar_url, bio")
        .ilike("username", `%${q}%`)
        .limit(20);
      if (myId) query = query.neq("id", myId);
      const { data } = await query;
      if (seq !== searchSeq.current) return;
      setSearchResults((data ?? []) as SuggestedUser[]);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, myId]);

  // Load suggested users when arriving at step 6
  useEffect(() => {
    if (stepIndex !== 5 || suggestedLoaded || !myId) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, avatar_url, bio")
        .neq("id", myId)
        .order("created_at", { ascending: false })
        .limit(15);
      setSuggested((data ?? []) as SuggestedUser[]);
      setSuggestedLoaded(true);
    })();
  }, [stepIndex, suggestedLoaded, myId]);

  function goBack() {
    // Step 1 (Terms) is skipped: it was accepted on the login screen
    if (stepIndex === 2) setStepIndex(0);
    else if (stepIndex > 0) setStepIndex(stepIndex - 1);
  }

  function getAge(date: Date): number {
    const today = new Date();
    let age = today.getFullYear() - date.getFullYear();
    const monthDiff = today.getMonth() - date.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
      age--;
    }
    return age;
  }

  // --- Step 1: Age ---
  async function handleAgeNext() {
    const age = getAge(birthdate);
    if (age < 18) {
      Alert.alert(t("tooYoungTitle"), t("tooYoungMsg"));
      return;
    }
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase
        .from("profiles")
        // The Terms were accepted on the login screen (required checkbox with
        // links), so record it here instead of a second scroll-to-accept step
        .update({ birthdate: birthdate.toISOString().split("T")[0], eula_accepted_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) {
        setLoading(false);
        Alert.alert(t("oops"), t("saveFailedConnection"));
        return;
      }
    }
    setLoading(false);
    setStepIndex(2);
  }

  // --- Step 2: Terms ---
  function handleEulaScroll(event: any) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const nearBottom =
      contentOffset.y + layoutMeasurement.height >= contentSize.height - 50;
    if (nearBottom) setEulaScrolled(true);
  }

  async function handleEulaAccept() {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase
        .from("profiles")
        .update({ eula_accepted_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) {
        setLoading(false);
        Alert.alert(t("oops"), t("saveFailedConnection"));
        return;
      }
    }
    setLoading(false);
    setStepIndex(2);
  }

  // --- Step 3: Username ---
  function onChangeUsername(value: string) {
    const clean = value
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, "")
      .slice(0, 20);
    setUsername(clean);
  }

  async function handleUsernameNext() {
    if (usernameStatus !== "available") return;
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      Alert.alert(t("oops"), t("noSession"));
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ username })
      .eq("id", user.id);
    setLoading(false);
    if (error) {
      if (error.code === "23505") {
        setUsernameStatus("taken");
      } else {
        Alert.alert(t("oops"), t("saveFailed"));
      }
      return;
    }
    setStepIndex(3);
  }

  // --- Step 4: Name and photo ---
  // Someone who left halfway keeps what they already uploaded
  useEffect(() => {
    if (stepIndex !== 3 || photosLoaded) return;
    let cancelled = false;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data: me } = await supabase
        .from("profiles")
        .select("avatar_url, bio")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (me?.avatar_url) setAvatarUrl(me.avatar_url);
      if (me?.bio) setBio((b) => b || me.bio);
      setPhotosLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [stepIndex, photosLoaded]);

  async function pickAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    setAvatarLocal(result.assets[0].uri);
  }

  async function uploadAvatar(uri: string, userId: string): Promise<string | null> {
    const fileName = `${userId}/avatar.jpg`;
    // Re-encoded so the public file never carries the photo's GPS metadata
    const clean = await manipulateAsync(uri, [{ resize: { width: 720 } }], {
      compress: 0.8,
      format: SaveFormat.JPEG,
    });
    const base64 = await FileSystem.readAsStringAsync(clean.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(fileName, decode(base64), {
        contentType: "image/jpeg",
        upsert: true,
      });
    if (uploadError) return null;
    const {
      data: { publicUrl },
    } = supabase.storage.from("avatars").getPublicUrl(fileName);
    const newAvatarUrl = `${publicUrl}?t=${Date.now()}`;
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: newAvatarUrl })
      .eq("id", userId);
    return updateError ? null : newAvatarUrl;
  }

  const photosReady = photosLoaded && !!(avatarLocal || avatarUrl);

  async function handleProfileNext() {
    if (!photosReady || loading) return;
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert(t("oops"), t("noSession"));
        return;
      }
      if (avatarLocal) {
        setUploadStatus(t("uploadingPhotos"));
        const url = await uploadAvatar(avatarLocal, user.id);
        if (!url) {
          Alert.alert(t("oops"), t("photoUploadFailed"));
          return;
        }
        setAvatarUrl(url);
        setAvatarLocal(null);
      }
      // The 3 "about you" photos are asked for after their first event
      await markAboutPhotosToAsk(user.id);
      if (bio.trim()) {
        await supabase.from("profiles").update({ bio: bio.trim() }).eq("id", user.id);
      }
      setStepIndex(4);
    } catch {
      Alert.alert(t("oops"), t("photoUploadFailed"));
    } finally {
      setUploadStatus(null);
      setLoading(false);
    }
  }

  // --- Step 5: Phone ---
  const phoneValid = phone.length === 0 || phone.length === 10;
  const countryFlag =
    PHONE_COUNTRIES.find((c) => c.code === countryCode)?.flag ?? "";

  function cycleCountry() {
    const i = PHONE_COUNTRIES.findIndex((c) => c.code === countryCode);
    setCountryCode(PHONE_COUNTRIES[(i + 1) % PHONE_COUNTRIES.length].code);
  }

  async function handlePhoneNext() {
    if (!phoneValid) return;
    if (phone.length === 10) {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from("profiles")
          .update({ phone: `${countryCode}${phone}` })
          .eq("id", user.id);
        if (error) {
          setLoading(false);
          Alert.alert(t("oops"), t("phoneSaveFailed"));
          return;
        }
      }
      setLoading(false);
    }
    setStepIndex(5);
  }

  // --- Step 6: Friends ---
  // App Store 5.1.2: explain the upload and get consent before reading contacts
  function askContactsConsent() {
    Alert.alert(t("contactsConsentTitle"), t("contactsConsentMsg"), [
      { text: t("contactsConsentDeny"), style: "cancel" },
      { text: t("contactsConsentAllow"), onPress: () => syncContacts() },
    ]);
  }

  async function syncContacts() {
    setContactsState("loading");
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== "granted") {
        setContactsState("denied");
        return;
      }
      const { data: deviceContacts } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
      });

      const phoneVariants = new Set<string>();
      for (const contact of deviceContacts ?? []) {
        for (const p of contact.phoneNumbers ?? []) {
          const digits = (p.number ?? "").replace(/\D/g, "");
          if (digits.length < 10) continue;
          const last10 = digits.slice(-10);
          phoneVariants.add(last10);
          // Match profiles saved under either supported country code
          for (const c of PHONE_COUNTRIES) {
            phoneVariants.add(`${c.code}${last10}`);
          }
        }
      }

      const matches: SuggestedUser[] = [];
      const seen = new Set<string>();
      for (const chunk of chunkArray([...phoneVariants], 200)) {
        let { data, error } = await supabase.rpc("match_contact_phones", { phones: chunk });
        if (error) {
          // Older backend without the RPC
          let query = supabase
            .from("profiles")
            .select("id, username, avatar_url, bio")
            .in("phone", chunk);
          if (myId) query = query.neq("id", myId);
          ({ data } = await query);
        }
        for (const row of (data ?? []) as SuggestedUser[]) {
          if (row.id === myId) continue;
          if (!seen.has(row.id)) {
            seen.add(row.id);
            matches.push(row);
          }
        }
      }
      setContactMatches(matches);
      setContactsState("connected");
    } catch {
      setContactsState("idle");
      Alert.alert(t("oops"), t("contactsFailed"));
    }
  }

  async function followUser(target: SuggestedUser) {
    if (!myId || followed[target.id]) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Optimistic: accounts are request-based, so the follow lands as pending
    setFollowed((prev) => ({ ...prev, [target.id]: true }));
    const { error } = await supabase.from("follows").insert({
      follower_id: myId,
      following_id: target.id,
    });
    if (error) {
      setFollowed((prev) => ({ ...prev, [target.id]: false }));
      Alert.alert(t("error"), t("followFailed"));
      return;
    }
    notify(target.id, "follow_request");
  }

  // --- Step 7: Notificaciones + finish ---
  const finishOnboarding = useCallback(
    async (requestNotifications: boolean) => {
      if (requestNotifications && Platform.OS !== "web") {
        try {
          const { status } = await Notifications.requestPermissionsAsync();
          if (status === "granted") await registerPushToken();
        } catch {
          // Permission errors shouldn't block finishing onboarding
        }
      }

      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert(t("oops"), t("noSession"));
        setLoading(false);
        return;
      }

      const { data: profileRow } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

      if (!profileRow) {
        const { error: insertErr } = await supabase.from("profiles").insert({
          id: user.id,
          username: username || `user_${user.id.slice(0, 8)}`,
          onboarding_completed: true,
          birthdate: birthdate.toISOString().split("T")[0],
          eula_accepted_at: new Date().toISOString(),
        });
        if (insertErr) {
          Alert.alert(t("oops"), t("profileCreateFailed"));
          setLoading(false);
          return;
        }
      } else {
        const { error: updateErr } = await supabase
          .from("profiles")
          .update({ onboarding_completed: true })
          .eq("id", user.id);
        if (updateErr) {
          Alert.alert(t("oops"), t("profileUpdateFailed"));
          setLoading(false);
          return;
        }
      }

      // Tells Meta ads a new account was created (aggregated measurement, no
      // tracking prompt, no advertising ID). Lets campaigns optimize for signups.
      try {
        AppEventsLogger.logEvent(AppEventsLogger.AppEvents.CompletedRegistration, {
          [AppEventsLogger.AppEventParams.RegistrationMethod]: "apple",
        });
      } catch {}

      await refreshProfile();
      setLoading(false);
      // New people follow nobody yet: start on the map, on their location,
      // zoomed to fit every event in their area
      // The map asks for a rating after its signup question, only if they
      // already sent a follow request here (otherwise their first follow asks)
      router.replace({
        pathname: "/(tabs)/map",
        params: { welcome: "1", ...(Object.values(followed).some(Boolean) ? { askReview: "1" } : {}) },
      });
    },
    [username, birthdate, refreshProfile, router, followed]
  );

  // --- Shared chrome ---
  function renderHeader() {
    return (
      <View style={styles.header}>
        {stepIndex > 0 ? (
          <TouchableOpacity onPress={goBack} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("back")}>
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backPlaceholder} />
        )}
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, progressStyle]} />
        </View>
        <View style={styles.backPlaceholder} />
      </View>
    );
  }

  function renderFooter(opts: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    onSkip?: () => void;
  }) {
    const isDisabled = opts.disabled || loading;
    return (
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.cta, isDisabled && styles.ctaDisabled]}
          onPress={opts.onPress}
          disabled={isDisabled}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color={colors.background} />
          ) : (
            <Text style={styles.ctaText}>{opts.title}</Text>
          )}
        </TouchableOpacity>
        {opts.onSkip ? (
          <TouchableOpacity
            onPress={opts.onSkip}
            disabled={loading}
            hitSlop={HIT_SLOP}
            style={styles.skipBtn}
          >
            <Text style={styles.skipText}>{t("skip")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  function renderTitle(title: string, subtitle?: string) {
    return (
      <View style={styles.titleBlock}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    );
  }

  function renderUsernameStatus() {
    switch (usernameStatus) {
      case "checking":
        return (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={colors.textMuted} />
            <Text style={styles.statusTextMuted}>{t("checking")}</Text>
          </View>
        );
      case "available":
        return (
          <View style={styles.statusRow}>
            <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
            <Text style={styles.statusTextOk}>{t("available")}</Text>
          </View>
        );
      case "taken":
        return (
          <View style={styles.statusRow}>
            <Ionicons name="close-circle" size={16} color={colors.error} />
            <Text style={styles.statusTextError}>{t("taken")}</Text>
          </View>
        );
      case "invalid":
        return (
          <View style={styles.statusRow}>
            <Text style={styles.statusTextMuted}>{t("usernameRules")}</Text>
          </View>
        );
      default:
        return <View style={styles.statusRow} />;
    }
  }

  function renderFollowRow({ item }: { item: SuggestedUser }) {
    const isFollowed = !!followed[item.id];
    return (
      <View style={styles.userRow}>
        <Avatar username={item.username} avatarUrl={item.avatar_url} size="md" />
        <View style={styles.userInfo}>
          <Text style={styles.userName} numberOfLines={1}>
            {item.username}
          </Text>
          {item.bio ? (
            <Text style={styles.userBio} numberOfLines={1}>
              {item.bio}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.followBtn, isFollowed && styles.followBtnDone]}
          onPress={() => followUser(item)}
          disabled={isFollowed}
          activeOpacity={0.8}
        >
          <Text
            style={[styles.followBtnText, isFollowed && styles.followBtnTextDone]}
          >
            {isFollowed ? t("requested") : t("follow")}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // --- Steps ---
  function renderStep() {
    switch (stepIndex) {
      case 0:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("birthdayTitle"), t("birthdaySubtitle"))}
            <View style={styles.centerFill}>
              <DateTimePicker
                value={birthdate}
                mode="date"
                display="spinner"
                onChange={(_, date) => {
                  if (!date) return;
                  setBirthdate(date);
                  setBirthdatePicked(true);
                }}
                maximumDate={new Date()}
                minimumDate={new Date(1940, 0, 1)}
                textColor={colors.text}
                themeVariant="dark"
              />
            </View>
            {renderFooter({ title: t("continue"), onPress: handleAgeNext, disabled: !birthdatePicked })}
          </View>
        );

      case 1:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("termsTitle"))}
            <ScrollView
              style={styles.eulaScroll}
              onScroll={handleEulaScroll}
              scrollEventThrottle={200}
              onContentSizeChange={(_, height) => setEulaContentHeight(height)}
              onLayout={(e) => setEulaLayoutHeight(e.nativeEvent.layout.height)}
            >
              <Text style={styles.eulaText}>{EULA_TEXT}</Text>
            </ScrollView>
            {!eulaScrolled && (
              <Text style={styles.scrollHint}>{t("scrollHint")}</Text>
            )}
            {renderFooter({
              title: t("accept"),
              onPress: handleEulaAccept,
              disabled: !eulaScrolled,
            })}
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("usernameTitle"), t("usernameSubtitle"))}
            <View style={styles.fieldWrap}>
              <View style={styles.inputPill}>
                <Text style={styles.atPrefix}>@</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={onChangeUsername}
                  placeholder={t("usernamePlaceholder")}
                  placeholderTextColor={colors.textDim}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={20}
                  autoFocus
                />
              </View>
              {renderUsernameStatus()}
            </View>
            <View style={styles.flexSpacer} />
            {renderFooter({
              title: t("continue"),
              onPress: handleUsernameNext,
              disabled: usernameStatus !== "available",
            })}
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("profileTitle"), t("profileSubtitle"))}
            <ScrollView
              style={styles.flex}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
            <View style={styles.avatarSection}>
              <TouchableOpacity
                onPress={pickAvatar}
                activeOpacity={0.8}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={t("profilePhotoLabel")}
              >
                <View style={styles.avatarCircle}>
                  {avatarLocal || avatarUrl ? (
                    <Image
                      source={{ uri: avatarLocal ?? avatarUrl! }}
                      style={styles.avatarImage}
                      transition={200}
                    />
                  ) : (
                    <Ionicons
                      name="person"
                      size={48}
                      color={colors.textDim}
                    />
                  )}
                </View>
                <View style={styles.avatarPlusChip}>
                  <Ionicons
                    name={avatarLocal || avatarUrl ? "pencil" : "add"}
                    size={avatarLocal || avatarUrl ? 13 : 16}
                    color={colors.background}
                  />
                </View>
              </TouchableOpacity>
              <Text style={styles.avatarCaption}>{t("profilePhotoLabel")}</Text>
            </View>
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>{t("bioLabel")}</Text>
              <View style={styles.inputPill}>
                <TextInput
                  style={styles.input}
                  value={bio}
                  onChangeText={setBio}
                  placeholder={t("bioPlaceholder")}
                  placeholderTextColor={colors.textDim}
                  maxLength={150}
                />
                {bio.trim().length > 0 && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={colors.accent}
                  />
                )}
              </View>
            </View>
            </ScrollView>
            <Text style={styles.photosNotice}>
              {uploadStatus ?? (photosReady ? " " : t("photosRequired"))}
            </Text>
            {renderFooter({
              title: t("continue"),
              onPress: handleProfileNext,
              disabled: !photosReady,
            })}
          </View>
        );

      case 4:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("phoneTitle"), t("phoneSubtitle"))}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>{t("optional")}</Text>
              <View style={styles.inputPill}>
                <TouchableOpacity
                  style={styles.countryChip}
                  onPress={cycleCountry}
                  hitSlop={HIT_SLOP}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={t("changeCountryCode")}
                >
                  <Text style={styles.countryChipText}>
                    {countryFlag} {countryCode}
                  </Text>
                </TouchableOpacity>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
                  placeholder={PHONE_PLACEHOLDERS[countryCode] ?? PHONE_PLACEHOLDERS["+1"]}
                  placeholderTextColor={colors.textDim}
                  keyboardType="number-pad"
                  maxLength={10}
                />
                {phone.length === 10 && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={colors.accent}
                  />
                )}
              </View>
            </View>
            <View style={styles.flexSpacer} />
            {renderFooter({
              title: t("continue"),
              onPress: handlePhoneNext,
              disabled: !phoneValid,
              onSkip: () => setStepIndex(5),
            })}
          </View>
        );

      case 5: {
        const matchIds = new Set(contactMatches.map((m) => m.id));
        const showingSearch = search.trim().length > 0;
        const listData = showingSearch
          ? searchResults
          : [...contactMatches, ...suggested.filter((s) => !matchIds.has(s.id))];
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("friendsTitle"), t("friendsSubtitle"))}

            <View style={styles.contactsCard}>
              <View style={styles.contactsIconWrap}>
                <Ionicons name="people" size={22} color={colors.text} />
              </View>
              <View style={styles.contactsInfo}>
                <Text style={styles.contactsTitle}>{t("syncContacts")}</Text>
                <Text style={styles.contactsSub}>
                  {contactsState === "denied"
                    ? t("noContactsAccess")
                    : t("findFriends")}
                </Text>
                {contactsState !== "connected" && (
                  <Text style={styles.contactsNote}>{t("contactsNote")}</Text>
                )}
              </View>
              {contactsState === "connected" ? (
                <View style={styles.connectedChip}>
                  <Text style={styles.connectedChipText}>{t("connected")}</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.connectBtn}
                  onPress={askContactsConsent}
                  disabled={contactsState === "loading"}
                  activeOpacity={0.8}
                >
                  {contactsState === "loading" ? (
                    <ActivityIndicator size="small" color={colors.background} />
                  ) : (
                    <Text style={styles.connectBtnText}>{t("connect")}</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>

            <View style={[styles.inputPill, styles.searchPill]}>
              <Ionicons name="search" size={18} color={colors.textDim} />
              <TextInput
                style={styles.input}
                value={search}
                onChangeText={setSearch}
                placeholder={t("searchPlaceholder")}
                placeholderTextColor={colors.textDim}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <FlatList
              data={listData}
              keyExtractor={(item) => item.id}
              renderItem={renderFollowRow}
              style={styles.userList}
              ListHeaderComponent={
                !showingSearch && contactMatches.length > 0 ? (
                  <Text style={styles.sectionLabel}>{t("fromContacts")}</Text>
                ) : null
              }
              ListEmptyComponent={
                <Text style={styles.emptyList}>
                  {showingSearch
                    ? t("noSearchResults")
                    : t("noSuggestions")}
                </Text>
              }
              keyboardShouldPersistTaps="handled"
            />

            {renderFooter({
              title: t("continue"),
              onPress: () => setStepIndex(6),
              onSkip: () => setStepIndex(6),
            })}
          </View>
        );
      }

      case 6:
        return (
          <View style={styles.stepContent}>
            {renderTitle(t("notifTitle"), t("notifSubtitle"))}
            <View style={styles.centerFill} pointerEvents="none">
              <View style={styles.mockStack}>
                <View style={[styles.mockCard, styles.mockCardBack]}>
                  <View style={styles.mockAvatar} />
                  <View style={styles.mockTextWrap}>
                    <Text style={styles.mockText} numberOfLines={1}>
                      <Text style={styles.mockBold}>leo</Text> {t("mockLiked")}
                    </Text>
                    <Text style={styles.mockTime}>{t("mock2m")}</Text>
                  </View>
                </View>
                <View style={[styles.mockCard, styles.mockCardMid]}>
                  <View style={styles.mockAvatar} />
                  <View style={styles.mockTextWrap}>
                    <Text style={styles.mockText} numberOfLines={1}>
                      <Text style={styles.mockBold}>sant</Text> {t("mockFollowed")}
                    </Text>
                    <Text style={styles.mockTime}>{t("mock5m")}</Text>
                  </View>
                </View>
                <View style={[styles.mockCard, styles.mockCardFront]}>
                  <View style={styles.mockAvatar}>
                    <Ionicons name="flash" size={16} color={colors.background} />
                  </View>
                  <View style={styles.mockTextWrap}>
                    <Text style={styles.mockText} numberOfLines={1}>
                      {t("mockNewParty")}
                    </Text>
                    <Text style={styles.mockTime}>{t("mockNow")}</Text>
                  </View>
                </View>
              </View>
            </View>
            {renderFooter({
              title: t("enableNotifications"),
              onPress: () => finishOnboarding(true),
              onSkip: () => finishOnboarding(false),
            })}
          </View>
        );

      default:
        return null;
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {renderHeader()}
        <Animated.View
          key={stepIndex}
          entering={FadeInRight.duration(250)}
          exiting={FadeOut.duration(120)}
          style={styles.flex}
        >
          {renderStep()}
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  backPlaceholder: { width: 26 },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  stepContent: {
    flex: 1,
    // Centered column on wide screens (unfolded iPhone Duo)
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxxl,
  },
  titleBlock: {
    marginBottom: spacing.xxxl,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: fonts.body,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  centerFill: {
    flex: 1,
    justifyContent: "center",
  },
  flexSpacer: { flex: 1 },
  footer: {
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
  },
  cta: {
    backgroundColor: colors.accent,
    height: 56,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaDisabled: {
    opacity: 0.4,
  },
  ctaText: {
    color: colors.background,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  skipBtn: {
    alignSelf: "center",
    marginTop: spacing.lg,
  },
  skipText: {
    color: colors.textMuted,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  // EULA
  eulaScroll: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  eulaText: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    lineHeight: 22,
    paddingBottom: spacing.lg,
  },
  scrollHint: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    textAlign: "center",
    marginTop: spacing.md,
  },
  // Inputs
  fieldWrap: {
    gap: spacing.sm,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginLeft: spacing.xs,
  },
  inputPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    height: 56,
    gap: spacing.sm,
  },
  atPrefix: {
    color: colors.textMuted,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: fonts.body,
    height: "100%",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: 20,
    marginLeft: spacing.xs,
  },
  statusTextMuted: {
    color: colors.textMuted,
    fontSize: fonts.caption,
  },
  statusTextOk: {
    color: colors.accent,
    fontSize: fonts.caption,
    fontWeight: "600",
  },
  statusTextError: {
    color: colors.error,
    fontSize: fonts.caption,
    fontWeight: "600",
  },
  // Avatar step
  avatarSection: {
    alignItems: "center",
    marginBottom: spacing.xxxl,
  },
  avatarCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarCaption: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  photosNotice: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    textAlign: "center",
    paddingTop: spacing.sm,
  },
  avatarPlusChip: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.background,
  },
  // Phone step
  countryChip: {
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  countryChipText: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "600",
  },
  // Friends step
  contactsCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  contactsIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
  },
  contactsInfo: { flex: 1 },
  contactsTitle: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  contactsSub: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: 2,
  },
  contactsNote: {
    color: colors.textDim,
    fontSize: 11,
    marginTop: 4,
  },
  connectBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.full,
    paddingHorizontal: spacing.lg,
    height: 34,
    minWidth: 88,
    alignItems: "center",
    justifyContent: "center",
  },
  connectBtnText: {
    color: colors.background,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  connectedChip: {
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  connectedChipText: {
    color: colors.textSecondary,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  searchPill: {
    height: 48,
    marginBottom: spacing.sm,
  },
  userList: { flex: 1 },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    paddingVertical: spacing.sm,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  userInfo: { flex: 1 },
  userName: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  userBio: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: 1,
  },
  followBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.full,
    paddingHorizontal: spacing.lg,
    height: 32,
    minWidth: 92,
    alignItems: "center",
    justifyContent: "center",
  },
  followBtnDone: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.border,
  },
  followBtnText: {
    color: colors.background,
    fontSize: fonts.caption,
    fontWeight: "700",
  },
  followBtnTextDone: {
    color: colors.textSecondary,
  },
  emptyList: {
    color: colors.textDim,
    fontSize: fonts.small,
    textAlign: "center",
    paddingVertical: spacing.xxl,
  },
  // Notifications mock
  mockStack: {
    gap: spacing.md,
  },
  mockCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  mockCardBack: {
    opacity: 0.5,
    transform: [{ scale: 0.94 }, { rotate: "-1.5deg" }],
    marginBottom: -spacing.sm,
  },
  mockCardMid: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }, { rotate: "1deg" }],
    marginBottom: -spacing.sm,
  },
  mockCardFront: {
    transform: [{ rotate: "-0.5deg" }],
  },
  mockAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  mockTextWrap: { flex: 1 },
  mockText: {
    color: colors.text,
    fontSize: fonts.small,
  },
  mockBold: {
    fontWeight: "800",
  },
  mockTime: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginTop: 2,
  },
});
