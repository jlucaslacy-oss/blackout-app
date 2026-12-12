import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text, TextInput } from "../components/ui/Text";
import { Image } from "expo-image";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../components/Button";
import { colors, fonts, radii, spacing, type } from "../components/theme";
import { defineStrings } from "../lib/i18n";
import { PLACE_IDS, placeLabel, useMembership } from "../lib/membership";
import { useProfile } from "../lib/ProfileContext";
import { uploadProfilePhoto } from "../lib/profilePhotos";
import { supabase } from "../lib/supabase";

const BUCKET = "member-applications";

const t = defineStrings({
  en: {
    title: "Apply to Danzo",
    subtitle: "Danzo is a private club for meeting people in person. A real person reviews every application.",
    code: "Invite code (optional)",
    codeHint: "A code moves you up in the line. Everyone is still reviewed.",
    codePlaceholder: "CODE",
    instagram: "Your Instagram",
    instagramPlaceholder: "username",
    screenshot: "Screenshot of your Instagram profile",
    screenshotHint: "Open your own profile so the Edit profile button shows. It works with private accounts too.",
    addScreenshot: "Add screenshot",
    selfie: "Take a selfie",
    selfieHint: "Taken now with your camera, so we can match it to your profile.",
    takeSelfie: "Open camera",
    retake: "Change",
    profilePhoto: "Profile photo",
    profilePhotoHint: "A clear photo of you.",
    addProfilePhoto: "Add profile photo",
    demoBack: "App Review: back to member view",
    photos: "2 more photos of you",
    photosHint: "Your hobbies, your people, places you love. If you're approved, they show on your profile.",
    addPhoto: "Add photo",
    removePhoto: "Remove photo",
    places: "Where do you go out?",
    placesHint: "Pick up to 5.",
    privacy:
      "Your screenshot and selfie are private. Only the person reviewing sees them, compared by eye with no face recognition. They're deleted when your application is decided. If you aren't approved, your 2 extra photos are deleted too.",
    privacyLink: "Privacy Policy",
    submit: "Send application",
    sending: "Sending...",
    account: "Account and delete account",
    oops: "Oops",
    cameraTitle: "Camera access needed",
    cameraBody: "Turn on camera access in Settings to take your selfie.",
    settings: "Settings",
    cancel: "Cancel",
    uploadFailed: "Couldn't upload your photos. Check your connection and try again.",
    invalid_code: "That code doesn't work. Fix it or leave it empty.",
    code_limit: "Too many code tries. Leave it empty to continue.",
    bad_instagram: "Check your Instagram username.",
    missing_files: "Add your screenshot, selfie and 2 photos.",
    missing_avatar: "Add a profile photo first.",
    bad_places: "Pick at least one place.",
    wait: "You can't apply again yet.",
    not_allowed: "You don't need to apply.",
    error: "Couldn't send it. Try again.",
  },
  es: {
    title: "Aplica a Danzo",
    subtitle: "Danzo es un club privado para conocer gente en persona. Una persona real revisa cada solicitud.",
    code: "Código de invitación (opcional)",
    codeHint: "Un código te adelanta en la fila. Todos pasan por revisión.",
    codePlaceholder: "CÓDIGO",
    instagram: "Tu Instagram",
    instagramPlaceholder: "usuario",
    screenshot: "Captura de tu perfil de Instagram",
    screenshotHint: "Abre tu propio perfil para que se vea el botón Editar perfil. También funciona con cuentas privadas.",
    addScreenshot: "Agregar captura",
    selfie: "Tómate una selfie",
    selfieHint: "Tomada ahora con tu cámara, para compararla con tu perfil.",
    takeSelfie: "Abrir cámara",
    retake: "Cambiar",
    profilePhoto: "Foto de perfil",
    profilePhotoHint: "Una foto clara de ti.",
    addProfilePhoto: "Agregar foto de perfil",
    demoBack: "App Review: volver a la vista de miembro",
    photos: "2 fotos más de ti",
    photosHint: "Tus hobbies, tu gente, los lugares que te gustan. Si te aprueban, se ven en tu perfil.",
    addPhoto: "Agregar foto",
    removePhoto: "Quitar foto",
    places: "¿A dónde sales?",
    placesHint: "Elige hasta 5.",
    privacy:
      "Tu captura y tu selfie son privadas. Solo las ve quien revisa, a ojo y sin reconocimiento facial. Se borran cuando se decide tu solicitud. Si no te aprueban, también se borran tus 2 fotos extra.",
    privacyLink: "Política de privacidad",
    submit: "Enviar solicitud",
    sending: "Enviando...",
    account: "Cuenta y borrar cuenta",
    oops: "Ups",
    cameraTitle: "Necesitamos tu cámara",
    cameraBody: "Activa el acceso a la cámara en Ajustes para tomar tu selfie.",
    settings: "Ajustes",
    cancel: "Cancelar",
    uploadFailed: "No pudimos subir tus fotos. Revisa tu conexión e inténtalo de nuevo.",
    invalid_code: "Ese código no funciona. Corrígelo o déjalo vacío.",
    code_limit: "Demasiados intentos con el código. Déjalo vacío para continuar.",
    bad_instagram: "Revisa tu usuario de Instagram.",
    missing_files: "Agrega tu captura, tu selfie y 2 fotos.",
    missing_avatar: "Primero agrega una foto de perfil.",
    bad_places: "Elige al menos un lugar.",
    wait: "Todavía no puedes volver a aplicar.",
    not_allowed: "No necesitas aplicar.",
    error: "No se pudo enviar. Inténtalo de nuevo.",
  },
  de: {
    title: "Bei Danzo bewerben",
    subtitle: "Danzo ist ein privater Club, um Leute persönlich kennenzulernen. Ein echter Mensch prüft jede Bewerbung.",
    code: "Einladungscode (optional)",
    codeHint: "Mit einem Code rückst du in der Warteschlange vor. Geprüft wird trotzdem jeder.",
    codePlaceholder: "CODE",
    instagram: "Dein Instagram",
    instagramPlaceholder: "Benutzername",
    screenshot: "Screenshot deines Instagram-Profils",
    screenshotHint: "Öffne dein eigenes Profil, damit der Button „Profil bearbeiten“ zu sehen ist. Funktioniert auch mit privaten Konten.",
    addScreenshot: "Screenshot hinzufügen",
    selfie: "Mach ein Selfie",
    selfieHint: "Jetzt mit deiner Kamera aufgenommen, damit wir es mit deinem Profil abgleichen können.",
    takeSelfie: "Kamera öffnen",
    retake: "Ändern",
    profilePhoto: "Profilfoto",
    profilePhotoHint: "Ein klares Foto von dir.",
    addProfilePhoto: "Profilfoto hinzufügen",
    demoBack: "App Review: zurück zur Mitgliederansicht",
    photos: "2 weitere Fotos von dir",
    photosHint: "Deine Hobbys, deine Leute, Orte, die du liebst. Wenn du angenommen wirst, erscheinen sie auf deinem Profil.",
    addPhoto: "Foto hinzufügen",
    removePhoto: "Foto entfernen",
    places: "Wo gehst du aus?",
    placesHint: "Wähle bis zu 5.",
    privacy:
      "Dein Screenshot und dein Selfie sind privat. Nur die prüfende Person sieht sie und vergleicht sie mit bloßem Auge, ohne Gesichtserkennung. Sie werden gelöscht, sobald über deine Bewerbung entschieden ist. Wirst du nicht angenommen, werden auch deine 2 zusätzlichen Fotos gelöscht.",
    privacyLink: "Datenschutzerklärung",
    submit: "Bewerbung senden",
    sending: "Wird gesendet...",
    account: "Konto und Konto löschen",
    oops: "Hoppla",
    cameraTitle: "Kamerazugriff nötig",
    cameraBody: "Aktiviere den Kamerazugriff in den Einstellungen, um dein Selfie zu machen.",
    settings: "Einstellungen",
    cancel: "Abbrechen",
    uploadFailed: "Deine Fotos konnten nicht hochgeladen werden. Prüf deine Verbindung und versuch es nochmal.",
    invalid_code: "Dieser Code funktioniert nicht. Korrigier ihn oder lass das Feld leer.",
    code_limit: "Zu viele Code-Versuche. Lass das Feld leer, um weiterzumachen.",
    bad_instagram: "Prüf deinen Instagram-Benutzernamen.",
    missing_files: "Füg deinen Screenshot, dein Selfie und 2 Fotos hinzu.",
    missing_avatar: "Füg zuerst ein Profilfoto hinzu.",
    bad_places: "Wähle mindestens einen Ort.",
    wait: "Du kannst dich noch nicht erneut bewerben.",
    not_allowed: "Du musst dich nicht bewerben.",
    error: "Konnte nicht gesendet werden. Versuch es nochmal.",
  },
  fr: {
    title: "Postuler à Danzo",
    subtitle: "Danzo est un club privé pour rencontrer des gens en vrai. Une vraie personne examine chaque candidature.",
    code: "Code d'invitation (facultatif)",
    codeHint: "Un code te fait avancer dans la file. Tout le monde est quand même examiné.",
    codePlaceholder: "CODE",
    instagram: "Ton Instagram",
    instagramPlaceholder: "nom d'utilisateur",
    screenshot: "Capture d'écran de ton profil Instagram",
    screenshotHint: "Ouvre ton propre profil pour que le bouton « Modifier le profil » soit visible. Ça marche aussi avec les comptes privés.",
    addScreenshot: "Ajouter une capture",
    selfie: "Prends un selfie",
    selfieHint: "Pris maintenant avec ton appareil photo, pour qu'on puisse le comparer à ton profil.",
    takeSelfie: "Ouvrir l'appareil photo",
    retake: "Changer",
    profilePhoto: "Photo de profil",
    profilePhotoHint: "Une photo nette de toi.",
    addProfilePhoto: "Ajouter une photo de profil",
    demoBack: "App Review : retour à la vue membre",
    photos: "2 autres photos de toi",
    photosHint: "Tes passions, tes proches, les lieux que tu aimes. Si tu es accepté, elles apparaissent sur ton profil.",
    addPhoto: "Ajouter une photo",
    removePhoto: "Retirer la photo",
    places: "Où sors-tu ?",
    placesHint: "Choisis-en jusqu'à 5.",
    privacy:
      "Ta capture et ton selfie sont privés. Seule la personne qui examine ta candidature les voit, à l'œil nu, sans reconnaissance faciale. Ils sont supprimés dès qu'une décision est prise. Si tu n'es pas accepté, tes 2 photos supplémentaires sont aussi supprimées.",
    privacyLink: "Politique de confidentialité",
    submit: "Envoyer ma candidature",
    sending: "Envoi...",
    account: "Compte et suppression du compte",
    oops: "Oups",
    cameraTitle: "Accès à l'appareil photo requis",
    cameraBody: "Active l'accès à l'appareil photo dans Réglages pour prendre ton selfie.",
    settings: "Réglages",
    cancel: "Annuler",
    uploadFailed: "Impossible d'envoyer tes photos. Vérifie ta connexion et réessaie.",
    invalid_code: "Ce code ne marche pas. Corrige-le ou laisse le champ vide.",
    code_limit: "Trop d'essais avec le code. Laisse le champ vide pour continuer.",
    bad_instagram: "Vérifie ton nom d'utilisateur Instagram.",
    missing_files: "Ajoute ta capture, ton selfie et 2 photos.",
    missing_avatar: "Ajoute d'abord une photo de profil.",
    bad_places: "Choisis au moins un lieu.",
    wait: "Tu ne peux pas encore postuler à nouveau.",
    not_allowed: "Tu n'as pas besoin de postuler.",
    error: "Envoi impossible. Réessaie.",
  },
  it: {
    title: "Candidati a Danzo",
    subtitle: "Danzo è un club privato per conoscere persone dal vivo. Una persona reale esamina ogni candidatura.",
    code: "Codice invito (facoltativo)",
    codeHint: "Un codice ti fa avanzare in coda. Tutti vengono comunque esaminati.",
    codePlaceholder: "CODICE",
    instagram: "Il tuo Instagram",
    instagramPlaceholder: "nome utente",
    screenshot: "Screenshot del tuo profilo Instagram",
    screenshotHint: "Apri il tuo profilo in modo che si veda il pulsante Modifica profilo. Funziona anche con gli account privati.",
    addScreenshot: "Aggiungi screenshot",
    selfie: "Scatta un selfie",
    selfieHint: "Scattato ora con la fotocamera, così possiamo confrontarlo con il tuo profilo.",
    takeSelfie: "Apri fotocamera",
    retake: "Cambia",
    profilePhoto: "Foto profilo",
    profilePhotoHint: "Una foto chiara di te.",
    addProfilePhoto: "Aggiungi foto profilo",
    demoBack: "App Review: torna alla vista membro",
    photos: "Altre 2 foto di te",
    photosHint: "I tuoi hobby, la tua gente, i posti che ami. Se vieni approvato, compaiono sul tuo profilo.",
    addPhoto: "Aggiungi foto",
    removePhoto: "Rimuovi foto",
    places: "Dove esci?",
    placesHint: "Scegline fino a 5.",
    privacy:
      "Il tuo screenshot e il tuo selfie sono privati. Li vede solo chi esamina la candidatura, a occhio e senza riconoscimento facciale. Vengono eliminati quando la candidatura viene decisa. Se non vieni approvato, vengono eliminate anche le tue 2 foto extra.",
    privacyLink: "Informativa sulla privacy",
    submit: "Invia candidatura",
    sending: "Invio...",
    account: "Account ed eliminazione account",
    oops: "Ops",
    cameraTitle: "Serve l'accesso alla fotocamera",
    cameraBody: "Attiva l'accesso alla fotocamera in Impostazioni per scattare il selfie.",
    settings: "Impostazioni",
    cancel: "Annulla",
    uploadFailed: "Impossibile caricare le tue foto. Controlla la connessione e riprova.",
    invalid_code: "Questo codice non funziona. Correggilo o lascia il campo vuoto.",
    code_limit: "Troppi tentativi con il codice. Lascia il campo vuoto per continuare.",
    bad_instagram: "Controlla il tuo nome utente Instagram.",
    missing_files: "Aggiungi screenshot, selfie e 2 foto.",
    missing_avatar: "Aggiungi prima una foto profilo.",
    bad_places: "Scegli almeno un posto.",
    wait: "Non puoi ancora candidarti di nuovo.",
    not_allowed: "Non hai bisogno di candidarti.",
    error: "Invio non riuscito. Riprova.",
  },
  pt: {
    title: "Candidata-te ao Danzo",
    subtitle: "O Danzo é um clube privado para conhecer pessoas ao vivo. Uma pessoa real analisa cada candidatura.",
    code: "Código de convite (opcional)",
    codeHint: "Um código faz-te avançar na fila. Todos são analisados na mesma.",
    codePlaceholder: "CÓDIGO",
    instagram: "O teu Instagram",
    instagramPlaceholder: "utilizador",
    screenshot: "Captura de ecrã do teu perfil de Instagram",
    screenshotHint: "Abre o teu próprio perfil para se ver o botão Editar perfil. Também funciona com contas privadas.",
    addScreenshot: "Adicionar captura",
    selfie: "Tira uma selfie",
    selfieHint: "Tirada agora com a tua câmara, para a compararmos com o teu perfil.",
    takeSelfie: "Abrir câmara",
    retake: "Mudar",
    profilePhoto: "Foto de perfil",
    profilePhotoHint: "Uma foto nítida tua.",
    addProfilePhoto: "Adicionar foto de perfil",
    demoBack: "App Review: voltar à vista de membro",
    photos: "Mais 2 fotos tuas",
    photosHint: "Os teus hobbies, a tua gente, os sítios de que gostas. Se fores aprovado, aparecem no teu perfil.",
    addPhoto: "Adicionar foto",
    removePhoto: "Remover foto",
    places: "Onde costumas sair?",
    placesHint: "Escolhe até 5.",
    privacy:
      "A tua captura e a tua selfie são privadas. Só quem analisa as vê, a olho e sem reconhecimento facial. São apagadas quando a tua candidatura é decidida. Se não fores aprovado, as tuas 2 fotos extra também são apagadas.",
    privacyLink: "Política de privacidade",
    submit: "Enviar candidatura",
    sending: "A enviar...",
    account: "Conta e apagar conta",
    oops: "Ups",
    cameraTitle: "Precisamos da tua câmara",
    cameraBody: "Ativa o acesso à câmara nas Definições para tirares a tua selfie.",
    settings: "Definições",
    cancel: "Cancelar",
    uploadFailed: "Não conseguimos carregar as tuas fotos. Verifica a ligação e tenta outra vez.",
    invalid_code: "Esse código não funciona. Corrige-o ou deixa-o vazio.",
    code_limit: "Demasiadas tentativas com o código. Deixa-o vazio para continuar.",
    bad_instagram: "Verifica o teu utilizador de Instagram.",
    missing_files: "Adiciona a tua captura, a tua selfie e 2 fotos.",
    missing_avatar: "Primeiro adiciona uma foto de perfil.",
    bad_places: "Escolhe pelo menos um sítio.",
    wait: "Ainda não podes candidatar-te outra vez.",
    not_allowed: "Não precisas de te candidatar.",
    error: "Não foi possível enviar. Tenta outra vez.",
  },
});

type Result =
  | "invalid_code"
  | "code_limit"
  | "bad_instagram"
  | "missing_files"
  | "missing_avatar"
  | "bad_places"
  | "wait"
  | "not_allowed";

// Re-encoded so the private file carries no GPS or other photo metadata
async function uploadPrivate(uri: string, userId: string, name: string, token: string) {
  const clean = await manipulateAsync(uri, [{ resize: { width: 1280 } }], {
    compress: 0.8,
    format: SaveFormat.JPEG,
  });
  const path = `${userId}/${Date.now()}-${name}.jpg`;
  const res = await FileSystem.uploadAsync(
    `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`,
    clean.uri,
    {
      httpMethod: "POST",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg", "x-upsert": "false" },
    }
  );
  if (res.status < 200 || res.status >= 300) throw new Error("upload_failed");
  return path;
}

export default function ApplyScreen() {
  const router = useRouter();
  const member = useMembership();
  const { profile, refreshProfile } = useProfile();
  const needsAvatar = !profile?.avatar_url;
  const [avatar, setAvatar] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [instagram, setInstagram] = useState("");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  // Already uploaded, so a retry doesn't send the same file twice
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  const [places, setPlaces] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  const ready =
    (!needsAvatar || !!avatar) &&
    instagram.trim().length > 0 &&
    !!screenshot &&
    !!selfie &&
    photos.length === 2 &&
    places.length > 0;

  useEffect(() => {
    supabase.rpc("mark_application_started").then(() => {}, () => {});
  }, []);

  async function pickAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) setAvatar(result.assets[0].uri);
  }

  async function pickPhotos() {
    const remaining = 2 - photos.length;
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      orderedSelection: true,
      quality: 0.85,
    });
    if (result.canceled) return;
    setPhotos((cur) => [...new Set([...cur, ...result.assets.map((a) => a.uri)])].slice(0, 2));
  }

  async function pickScreenshot() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
    if (!result.canceled && result.assets[0]) setScreenshot(result.assets[0].uri);
  }

  async function takeSelfie() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("cameraTitle"), t("cameraBody"), [
        { text: t("cancel"), style: "cancel" },
        { text: t("settings"), onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      cameraType: ImagePicker.CameraType.front,
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) setSelfie(result.assets[0].uri);
  }

  function togglePlace(id: string) {
    setPlaces((cur) =>
      cur.includes(id) ? cur.filter((p) => p !== id) : cur.length >= 5 ? cur : [...cur, id]
    );
  }

  async function submit() {
    if (!ready || sending || !screenshot || !selfie) return;
    setSending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("no_session");
      const userId = session.user.id;
      const paths = { ...uploaded };
      try {
        if (needsAvatar && avatar) {
          await uploadProfilePhoto(avatar);
          await refreshProfile();
        }
        if (!paths[screenshot]) paths[screenshot] = await uploadPrivate(screenshot, userId, "screenshot", session.access_token);
        if (!paths[selfie]) paths[selfie] = await uploadPrivate(selfie, userId, "selfie", session.access_token);
        for (let i = 0; i < photos.length; i++) {
          if (!paths[photos[i]]) paths[photos[i]] = await uploadPrivate(photos[i], userId, `photo-${i + 1}`, session.access_token);
        }
        setUploaded(paths);
      } catch {
        setUploaded(paths);
        Alert.alert(t("oops"), t("uploadFailed"));
        return;
      }
      const { data, error } = await supabase.rpc("submit_member_application", {
        p_instagram: instagram,
        p_screenshot_path: paths[screenshot],
        p_selfie_path: paths[selfie],
        p_photo_paths: photos.map((uri) => paths[uri]),
        p_places: places,
        p_code: code.trim() || null,
      });
      if (error) {
        Alert.alert(t("oops"), t("error"));
        return;
      }
      if (data !== "ok") {
        Alert.alert(t("oops"), t(data as Result));
        return;
      }
      await member.refresh();
    } catch {
      Alert.alert(t("oops"), t("error"));
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title} accessibilityRole="header">{t("title")}</Text>
          <Text style={styles.subtitle}>{t("subtitle")}</Text>

          {needsAvatar && (
            <>
              <Text style={styles.label}>{t("profilePhoto")}</Text>
              <Text style={styles.hint}>{t("profilePhotoHint")}</Text>
              <TouchableOpacity style={styles.avatarBox} onPress={pickAvatar} accessibilityRole="button" accessibilityLabel={t("addProfilePhoto")}>
                {avatar ? (
                  <Image source={{ uri: avatar }} style={styles.photo} contentFit="cover" />
                ) : (
                  <Ionicons name="person-add-outline" size={28} color={colors.textMuted} />
                )}
              </TouchableOpacity>
            </>
          )}

          <Text style={styles.label}>{t("instagram")}</Text>
          <View style={styles.inputRow}>
            <Text style={styles.at}>@</Text>
            <TextInput
              style={styles.input}
              value={instagram}
              onChangeText={setInstagram}
              placeholder={t("instagramPlaceholder")}
              placeholderTextColor={colors.textDim}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={60}
              accessibilityLabel={t("instagram")}
            />
          </View>

          <Text style={styles.label}>{t("screenshot")}</Text>
          <Text style={styles.hint}>{t("screenshotHint")}</Text>
          <TouchableOpacity style={styles.photoBox} onPress={pickScreenshot} accessibilityRole="button" accessibilityLabel={t("addScreenshot")}>
            {screenshot ? (
              <>
                <Image source={{ uri: screenshot }} style={styles.photo} contentFit="cover" />
                <Text style={styles.change}>{t("retake")}</Text>
              </>
            ) : (
              <>
                <Ionicons name="image-outline" size={26} color={colors.textMuted} />
                <Text style={styles.photoText}>{t("addScreenshot")}</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.label}>{t("selfie")}</Text>
          <Text style={styles.hint}>{t("selfieHint")}</Text>
          <TouchableOpacity style={styles.photoBox} onPress={takeSelfie} accessibilityRole="button" accessibilityLabel={t("takeSelfie")}>
            {selfie ? (
              <>
                <Image source={{ uri: selfie }} style={styles.photo} contentFit="cover" />
                <Text style={styles.change}>{t("retake")}</Text>
              </>
            ) : (
              <>
                <Ionicons name="camera-outline" size={26} color={colors.textMuted} />
                <Text style={styles.photoText}>{t("takeSelfie")}</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.label}>{t("photos")}</Text>
          <Text style={styles.hint}>{t("photosHint")}</Text>
          <View style={styles.photoRow}>
            {[0, 1].map((i) => {
              const uri = photos[i];
              return uri ? (
                <View key={uri} style={styles.smallPhoto}>
                  <Image source={{ uri }} style={styles.photo} contentFit="cover" />
                  <TouchableOpacity
                    style={styles.remove}
                    onPress={() => setPhotos((cur) => cur.filter((p) => p !== uri))}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t("removePhoto")}
                  >
                    <Ionicons name="close" size={14} color={colors.text} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  key={`empty-${i}`}
                  style={[styles.smallPhoto, styles.smallEmpty]}
                  onPress={pickPhotos}
                  accessibilityRole="button"
                  accessibilityLabel={t("addPhoto")}
                >
                  <Ionicons name="add" size={26} color={colors.textMuted} />
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>{t("places")}</Text>
          <Text style={styles.hint}>{t("placesHint")}</Text>
          <View style={styles.chips}>
            {PLACE_IDS.map((id) => {
              const on = places.includes(id);
              return (
                <TouchableOpacity
                  key={id}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => togglePlace(id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{placeLabel(id)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>{t("code")}</Text>
          <Text style={styles.hint}>{t("codeHint")}</Text>
          <TextInput
            style={styles.codeInput}
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            placeholder={t("codePlaceholder")}
            placeholderTextColor={colors.textDim}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            accessibilityLabel={t("code")}
          />

          <Text style={styles.privacy}>{t("privacy")}</Text>
          <TouchableOpacity onPress={() => router.push("/privacy")} style={styles.linkBtn} accessibilityRole="link">
            <Text style={styles.link}>{t("privacyLink")}</Text>
          </TouchableOpacity>

          {sending ? (
            <View style={styles.sending}>
              <ActivityIndicator color={colors.text} />
              <Text style={styles.hint}>{t("sending")}</Text>
            </View>
          ) : (
            <Button title={t("submit")} onPress={submit} disabled={!ready} />
          )}

          <TouchableOpacity onPress={() => router.push("/account")} style={styles.linkBtn} accessibilityRole="button">
            <Text style={styles.account}>{t("account")}</Text>
          </TouchableOpacity>
          {member.isDemo && (
            <TouchableOpacity onPress={() => member.setDemoApplicant(false)} style={styles.linkBtn} accessibilityRole="button">
              <Text style={styles.account}>{t("demoBack")}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  title: { color: colors.text, fontSize: 34, fontFamily: type.serif, },
  subtitle: { color: colors.textSecondary, fontSize: fonts.body, lineHeight: 22, marginTop: spacing.sm },
  label: { color: colors.text, fontSize: fonts.body, fontWeight: "700", marginTop: spacing.xxl },
  hint: { color: colors.textMuted, fontSize: fonts.small, lineHeight: 20, marginTop: spacing.xs },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
  },
  at: { color: colors.textMuted, fontSize: fonts.body, fontWeight: "700", marginRight: spacing.xs },
  input: { flex: 1, color: colors.text, fontSize: fonts.body, minHeight: 50 },
  photoBox: {
    height: 170,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
    marginTop: spacing.md,
  },
  photo: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  photoText: { color: colors.textSecondary, fontSize: fonts.small, fontWeight: "600" },
  change: {
    position: "absolute",
    right: spacing.sm,
    bottom: spacing.sm,
    color: colors.text,
    fontSize: fonts.caption,
    fontWeight: "700",
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    overflow: "hidden",
  },
  avatarBox: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    marginTop: spacing.md,
  },
  photoRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  smallPhoto: {
    flex: 1,
    aspectRatio: 4 / 5,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  smallEmpty: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  remove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { color: colors.text, fontSize: fonts.small, fontWeight: "600" },
  chipTextOn: { color: colors.background },
  codeInput: {
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  privacy: { color: colors.textMuted, fontSize: fonts.caption, lineHeight: 18, marginTop: spacing.xxl },
  linkBtn: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.text, fontSize: fonts.caption, fontWeight: "600", textDecorationLine: "underline" },
  account: { color: colors.textMuted, fontSize: fonts.small, fontWeight: "600" },
  sending: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
});
