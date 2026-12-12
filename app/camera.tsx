import { logFunnel } from "../lib/funnel";
import { useState, useRef, useEffect } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Text, TextInput } from "../components/ui/Text";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as FileSystem from "expo-file-system/legacy";
import * as VideoThumbnails from "expo-video-thumbnails";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { decode } from "base64-arraybuffer";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { supabase } from "../lib/supabase";
import Button from "../components/Button";
import { colors, spacing, fonts } from "../components/theme";
import { defineStrings } from "../lib/i18n";
import { hereRadiusMiles, isHereNow } from "../lib/here";
import { usePlus } from "../lib/plus";
import { markEventActivity } from "../lib/mapPrompt";

import TextPost from "../components/TextPost";

const PHOTO_MAX_WIDTH = 1440;
import { a11y } from "../lib/a11y";
const t = defineStrings({
  en: {
    oops: "Oops",
    videoTooLong: "Videos can be 15 seconds max",
    error: "Oops",
    fileNotFound: "Couldn't find the file",
    uploadFailed: "Couldn't upload",
    permText: "Danzo needs access to your camera",
    allowCamera: "Allow camera",
    permHint: "Turn on camera access in your phone's settings",
    openSettings: "Open Settings",
    close: "Close",
    video: "Video",
    photo: "Photo",
    text: "Text",
    writeInstead: "Write a text instead",
    uploading: "Uploading...",
    captionPlaceholder: "Write a caption...",
    notHereTitle: "You're not at the event",
    notHere: "You can post to an event when you're there (within {n} miles).",
    chooseAnother: "Choose another",
    retake: "Retake",
    post: "Post",
  },
  es: {
    oops: "Ups",
    videoTooLong: "El video debe durar máximo 15 segundos",
    error: "Ups",
    fileNotFound: "No se encontró el archivo",
    uploadFailed: "No se pudo subir",
    permText: "Danzo necesita acceso a tu cámara",
    allowCamera: "Permitir cámara",
    permHint: "Activa el permiso de cámara en los ajustes de tu teléfono",
    openSettings: "Abrir Ajustes",
    close: "Cerrar",
    video: "Video",
    photo: "Foto",
    text: "Texto",
    writeInstead: "Mejor escribir un texto",
    uploading: "Subiendo...",
    captionPlaceholder: "Escribe algo...",
    notHereTitle: "No estás en el evento",
    notHere: "Puedes subir fotos a un evento cuando estés ahí (a menos de {n} millas).",
    chooseAnother: "Elegir otra",
    retake: "Repetir",
    post: "Publicar",
  },
  de: {
    oops: "Hoppla",
    videoTooLong: "Videos dürfen maximal 15 Sekunden lang sein",
    error: "Hoppla",
    fileNotFound: "Datei nicht gefunden",
    uploadFailed: "Hochladen fehlgeschlagen",
    permText: "Danzo braucht Zugriff auf deine Kamera",
    allowCamera: "Kamera erlauben",
    permHint: "Aktiviere den Kamerazugriff in den Einstellungen deines Handys",
    openSettings: "Einstellungen öffnen",
    close: "Schließen",
    video: "Video",
    photo: "Foto",
    text: "Text",
    writeInstead: "Lieber einen Text schreiben",
    uploading: "Wird hochgeladen...",
    captionPlaceholder: "Schreib eine Bildunterschrift...",
    notHereTitle: "Du bist nicht beim Event",
    // n arrives in miles; Europe reads km
    notHere: (p) => `Du kannst in einem Event posten, wenn du dort bist (im Umkreis von ${Math.round(p.n * 1.609)} km).`,
    chooseAnother: "Andere wählen",
    retake: "Neu aufnehmen",
    post: "Posten",
  },
  fr: {
    oops: "Oups",
    videoTooLong: "Les vidéos durent 15 secondes maximum",
    error: "Oups",
    fileNotFound: "Fichier introuvable",
    uploadFailed: "Échec de l'envoi",
    permText: "Danzo a besoin d'accéder à ton appareil photo",
    allowCamera: "Autoriser l'appareil photo",
    permHint: "Active l'accès à l'appareil photo dans les réglages de ton téléphone",
    openSettings: "Ouvrir les Réglages",
    close: "Fermer",
    video: "Vidéo",
    photo: "Photo",
    text: "Texte",
    writeInstead: "Écrire un texte plutôt",
    uploading: "Envoi en cours...",
    captionPlaceholder: "Écris une légende...",
    notHereTitle: "Tu n'es pas à l'événement",
    notHere: (p) => `Tu peux publier dans un événement quand tu y es (à moins de ${Math.round(p.n * 1.609)} km).`,
    chooseAnother: "En choisir une autre",
    retake: "Reprendre",
    post: "Publier",
  },
  it: {
    oops: "Ops",
    videoTooLong: "I video possono durare al massimo 15 secondi",
    error: "Ops",
    fileNotFound: "File non trovato",
    uploadFailed: "Caricamento non riuscito",
    permText: "Danzo ha bisogno di accedere alla tua fotocamera",
    allowCamera: "Consenti fotocamera",
    permHint: "Attiva l'accesso alla fotocamera nelle impostazioni del telefono",
    openSettings: "Apri Impostazioni",
    close: "Chiudi",
    video: "Video",
    photo: "Foto",
    text: "Testo",
    writeInstead: "Scrivi un testo invece",
    uploading: "Caricamento...",
    captionPlaceholder: "Scrivi una didascalia...",
    notHereTitle: "Non sei all'evento",
    notHere: (p) => `Puoi pubblicare in un evento quando ci sei (entro ${Math.round(p.n * 1.609)} km).`,
    chooseAnother: "Scegline un'altra",
    retake: "Rifai",
    post: "Pubblica",
  },
  pt: {
    oops: "Ups",
    videoTooLong: "Os vídeos podem ter no máximo 15 segundos",
    error: "Ups",
    fileNotFound: "Não foi possível encontrar o ficheiro",
    uploadFailed: "Não foi possível carregar",
    permText: "O Danzo precisa de acesso à tua câmara",
    allowCamera: "Permitir câmara",
    permHint: "Ativa o acesso à câmara nas definições do telemóvel",
    openSettings: "Abrir Definições",
    close: "Fechar",
    video: "Vídeo",
    photo: "Foto",
    text: "Texto",
    writeInstead: "Escrever um texto em vez disso",
    uploading: "A carregar...",
    captionPlaceholder: "Escreve uma legenda...",
    notHereTitle: "Não estás no evento",
    notHere: (p) => `Podes publicar num evento quando lá estiveres (a menos de ${Math.round(p.n * 1.609)} km).`,
    chooseAnother: "Escolher outra",
    retake: "Repetir",
    post: "Publicar",
  },
});

type CameraMode = "picture" | "video" | "text";

const ICON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

export default function CameraScreen() {
  // open=1: James opened this event to any distance (1.0.19)
  // start=text: "Write something" on the event's "+" (opens straight on the note)
  const { pedaId, open, start } = useLocalSearchParams<{ pedaId?: string; open?: string; start?: string }>();
  const plus = usePlus();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<"front" | "back">("back");
  const [flash, setFlash] = useState<"off" | "on">("off");
  const [mode, setMode] = useState<CameraMode>(start === "text" && pedaId ? "text" : "picture");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [capturedType, setCapturedType] = useState<"photo" | "video">("photo");
  const [previewThumb, setPreviewThumb] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [fromGallery, setFromGallery] = useState(false);
  const [uploading, setUploading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const capturingRef = useRef(false);
  const flashOpacity = useSharedValue(0);

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function takePicture() {
    if (!cameraRef.current || capturingRef.current) return;
    capturingRef.current = true;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      flashOpacity.value = 0.9;
      flashOpacity.value = withTiming(0, { duration: 280 });
      // Full quality here: the only compression is the one before upload
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      if (photo) {
        setCapturedUri(photo.uri);
        setCapturedType("photo");
        setFromGallery(false);
      }
    } catch (e) {
      console.error("[camera] takePicture failed:", e);
    } finally {
      capturingRef.current = false;
    }
  }

  async function startRecording() {
    if (!cameraRef.current || capturingRef.current) return;
    capturingRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setRecording(true);
    setRecordSeconds(0);

    timerRef.current = setInterval(() => {
      setRecordSeconds((prev) => {
        if (prev >= 14) {
          stopRecording();
          return 15;
        }
        return prev + 1;
      });
    }, 1000);

    try {
      const video = await cameraRef.current.recordAsync({ maxDuration: 15 });
      if (video) {
        setCapturedUri(video.uri);
        setCapturedType("video");
        setFromGallery(false);
        try {
          const thumb = await VideoThumbnails.getThumbnailAsync(video.uri, { time: 0 });
          setPreviewThumb(thumb.uri);
        } catch {}
      }
    } catch (e) {
      console.error("[camera] recording failed:", e);
    } finally {
      // Also when iOS stops it on its own (15 s, a call, no microphone)
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      setRecording(false);
      capturingRef.current = false;
    }
  }

  async function stopRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setRecording(false);
    cameraRef.current?.stopRecording();
  }

  function switchMode(next: CameraMode) {
    if (next === mode) return;
    Haptics.selectionAsync();
    setMode(next);
  }

  async function pickFromGallery() {
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        quality: 1,
        videoMaxDuration: 15,
      });
    } catch {
      // e.g. a photo still in iCloud with no signal
      Alert.alert(t("oops"), t("fileNotFound"));
      return;
    }
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.type === "video" && (asset.duration ?? 0) > 15500) {
      Alert.alert(t("oops"), t("videoTooLong"));
      return;
    }
    setPreviewThumb(null);
    setCapturedUri(asset.uri);
    setCapturedType(asset.type === "video" ? "video" : "photo");
    setFromGallery(true);
    if (asset.type === "video") {
      try {
        const thumb = await VideoThumbnails.getThumbnailAsync(asset.uri, { time: 0 });
        setPreviewThumb(thumb.uri);
      } catch {}
    } else {
      setPreviewThumb(null);
    }
  }

  // Set before the first await: a second tap on Post can't post twice
  const uploadingRef = useRef(false);
  async function upload() {
    if (capturedUri) await send(capturedUri, capturedType, caption);
  }

  // A text goes up as a picture (components/TextPost)
  async function uploadText(uri: string) {
    if (uri) await send(uri, "photo", "");
    else Alert.alert(t("error"), t("uploadFailed"));
  }

  async function send(uri: string, kind: "photo" | "video", note: string) {
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    setUploading(true);
    logFunnel("post_start", pedaId, mode === "text" ? "text" : kind);
    try {
      const ok = await uploadNow(uri, kind, note);
      logFunnel(ok ? "post_done" : "post_error", pedaId, mode === "text" ? "text" : kind);
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  }

  async function uploadNow(capturedUri: string, capturedType: "photo" | "video", caption: string): Promise<boolean | void> {
    // Event photos can only be posted from the event (lib/here.ts radius). Only people
    // who paid before this rule changed keep it until their period ends.
    if (pedaId && open !== "1" && !plus.info.anywhere && !(await isHereNow(pedaId))) {
      Alert.alert(t("notHereTitle"), t("notHere", { n: hereRadiusMiles() }));
      return;
    }
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert(t("error"), t("uploadFailed"));
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        Alert.alert(t("error"), t("uploadFailed"));
        return;
      }

      const isFeedPost = !pedaId;
      const bucket = isFeedPost ? "feed-media" : "peda-media";
      const ext = capturedType === "photo" ? "jpg" : "mp4";
      const fileName = `${user.id}/${Date.now()}.${ext}`;
      const contentType =
        capturedType === "photo" ? "image/jpeg" : "video/mp4";

      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";

      let uploadUri = capturedUri;
      if (capturedType === "photo") {
        // Phones show photos about 1,200–1,320 px wide: 1440 keeps them sharp.
        // Never upscale (text posts and small gallery photos stay as they are)
        const w = await new Promise<number>((res) => Image.getSize(capturedUri, (iw) => res(iw), () => res(0)));
        const compressed = await manipulateAsync(
          capturedUri,
          !w || w > PHOTO_MAX_WIDTH ? [{ resize: { width: PHOTO_MAX_WIDTH } }] : [],
          { compress: 0.88, format: SaveFormat.JPEG }
        );
        uploadUri = compressed.uri;
      }

      const fileInfo = await FileSystem.getInfoAsync(uploadUri);
      if (!fileInfo.exists) {
        Alert.alert(t("error"), t("fileNotFound"));
        setUploading(false);
        return;
      }

      const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${fileName}`;

      const response = await FileSystem.uploadAsync(uploadUrl, uploadUri, {
        httpMethod: "POST",
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": contentType,
          "x-upsert": "false",
        },
      });

      if (response.status < 200 || response.status >= 300) {
        let msg = t("uploadFailed");
        try {
          const body = JSON.parse(response.body || "{}");
          msg = body.message || body.error || msg;
        } catch {}
        Alert.alert(t("error"), `${msg} (${response.status})`);
        setUploading(false);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from(bucket).getPublicUrl(fileName);

      let thumbnailUrl: string | null =
        capturedType === "photo" ? publicUrl : null;

      if (capturedType === "video") {
        try {
          const thumb = await VideoThumbnails.getThumbnailAsync(capturedUri, {
            time: 0,
          });
          const thumbName = `${user.id}/${Date.now()}_thumb.jpg`;
          const thumbBase64 = await FileSystem.readAsStringAsync(thumb.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const { error: thumbError } = await supabase.storage
            .from(bucket)
            .upload(thumbName, decode(thumbBase64), {
              contentType: "image/jpeg",
            });
          if (!thumbError) {
            const {
              data: { publicUrl: thumbPublic },
            } = supabase.storage.from(bucket).getPublicUrl(thumbName);
            thumbnailUrl = thumbPublic;
          }
        } catch {}
      }

      let blurData: string | null = null;
      try {
        const blurSource =
          capturedType === "video" && thumbnailUrl
            ? (await VideoThumbnails.getThumbnailAsync(capturedUri, { time: 0 })).uri
            : capturedUri;
        const tiny = await manipulateAsync(
          blurSource,
          [{ resize: { width: 32 } }],
          { compress: 0.3, format: SaveFormat.JPEG }
        );
        const b64 = await FileSystem.readAsStringAsync(tiny.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        blurData = `data:image/jpeg;base64,${b64}`;
      } catch {}

      const postData: any = {
        user_id: user.id,
        media_url: publicUrl,
        media_type: capturedType,
        thumbnail_url: thumbnailUrl,
        blur_data: blurData,
        caption: caption.trim() || null,
      };
      if (pedaId) postData.peda_id = pedaId;

      const { error: postError } = await supabase
        .from("posts")
        .insert(postData);

      setUploading(false);

      if (postError) {
        Alert.alert(t("error"), postError.message);
        return;
      }

      if (pedaId) markEventActivity(user.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(tabs)/feed");
      }
      return true;
    } catch (e: any) {
      console.error("[upload] error:", e);
      setUploading(false);
      Alert.alert(t("error"), e.message || t("uploadFailed"));
    }
  }

  // Photo · Video. A written note is its own choice on the event's "+"
  const modeRow = (
    <View style={styles.modeRow}>
      <TouchableOpacity
        onPress={() => switchMode("picture")}
        disabled={recording || uploading}
        hitSlop={ICON_HIT_SLOP}
        accessibilityRole="tab"
        accessibilityState={{ selected: mode === "picture" }}
      >
        <Text style={[styles.modeText, mode === "picture" && styles.modeTextActive]}>{t("photo")}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => switchMode("video")}
        disabled={recording || uploading}
        hitSlop={ICON_HIT_SLOP}
        accessibilityRole="tab"
        accessibilityState={{ selected: mode === "video" }}
      >
        <Text style={[styles.modeText, mode === "video" && styles.modeTextActive]}>{t("video")}</Text>
      </TouchableOpacity>
    </View>
  );

  if (mode === "text" && pedaId) {
    return (
      <TextPost
        busy={uploading}
        onClose={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(tabs)/feed");
        }}
        onPost={uploadText}
      />
    );
  }

  if (!permission?.granted) {
    const canAskAgain = permission?.canAskAgain !== false;
    return (
      <View style={styles.permContainer}>
        <TouchableOpacity
          style={[styles.permClose, { top: insets.top + spacing.sm }]}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/feed");
          }}
          hitSlop={ICON_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={a11y("close")}
        >
          <Ionicons name="close" size={28} color={colors.text} />
        </TouchableOpacity>
        <Ionicons name="camera-outline" size={48} color={colors.textDim} />
        <Text style={styles.permText}>
          {t("permText")}
        </Text>
        {canAskAgain ? (
          <Button title={t("allowCamera")} onPress={requestPermission} />
        ) : (
          <>
            <Text style={styles.permHint}>
              {t("permHint")}
            </Text>
            <Button
              title={t("openSettings")}
              onPress={() => Linking.openSettings()}
            />
          </>
        )}
        {pedaId ? (
          <TouchableOpacity onPress={() => switchMode("text")} hitSlop={ICON_HIT_SLOP} style={{ marginTop: spacing.lg }} accessibilityRole="button">
            <Text style={styles.permHint}>{t("writeInstead")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  if (capturedUri) {
    return (
      <View style={styles.previewContainer}>
        <Image
          source={{ uri: capturedType === "video" && previewThumb ? previewThumb : capturedUri }}
          style={styles.preview}
          resizeMode="cover"
        />
        <TouchableOpacity
          style={[styles.previewClose, { top: insets.top + spacing.md }]}
          onPress={() => {
            if (uploading) return;
            setCapturedUri(null);
            setPreviewThumb(null);
            setCaption("");
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/feed");
          }}
          hitSlop={ICON_HIT_SLOP}
          accessibilityLabel={t("close")}
        >
          <Ionicons name="close" size={30} color={colors.text} />
        </TouchableOpacity>
        {capturedType === "video" && (
          <View style={[styles.videoPreviewBadge, { top: insets.top + spacing.md }]}>
            <Ionicons name="videocam" size={20} color={colors.text} />
            <Text style={styles.videoPreviewText}>{t("video")}</Text>
          </View>
        )}
        {uploading && (
          <View style={styles.uploadOverlay}>
            <ActivityIndicator size="large" color={colors.text} />
            <Text style={styles.uploadText}>{t("uploading")}</Text>
          </View>
        )}
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.previewBottom}
        >
          <View style={styles.captionRow}>
            <TextInput
              style={styles.captionInput}
              placeholder={t("captionPlaceholder")}
              placeholderTextColor={colors.textMuted}
              value={caption}
              onChangeText={setCaption}
              maxLength={200}
              multiline
              editable={!uploading}
              returnKeyType="done"
              blurOnSubmit
            />
          </View>
          <View
            style={[
              styles.previewActions,
              { paddingBottom: insets.bottom + spacing.xl },
            ]}
          >
            <Button
              title={fromGallery ? t("chooseAnother") : t("retake")}
              variant="outline"
              onPress={() => {
                if (fromGallery) {
                  // Keep the current preview under the picker sheet — no
                  // camera flash; cancel keeps the current selection.
                  pickFromGallery();
                } else {
                  setCapturedUri(null);
                  setPreviewThumb(null);
                  setCaption("");
                }
              }}
              style={styles.previewBtn}
              disabled={uploading}
            />
            <Button
              title={t("post")}
              onPress={upload}
              loading={uploading}
              style={styles.previewBtn}
            />
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        mode={mode === "video" ? "video" : "picture"}
        // Without this iOS shoots photos from the video stream (1440×1080,
        // soft and noisy). "Photo" uses the real photo camera (James, Dec 6)
        pictureSize="Photo"
        flash={flash}
      />

      {/* Photo capture flash */}
      <Animated.View
        pointerEvents="none"
        style={[styles.captureFlash, flashStyle]}
      />

      {/* Top bar */}
      <View style={[styles.topBar, { top: insets.top + spacing.sm }]}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/feed");
          }}
          hitSlop={ICON_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={a11y("close")}
        >
          <Ionicons name="close" size={28} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setFlash((f) => (f === "off" ? "on" : "off"))}
          hitSlop={ICON_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Flash"
          accessibilityState={{ selected: flash === "on" }}
          style={[styles.flashBtn, flash === "on" && styles.flashBtnOn]}
        >
          <Ionicons
            name={flash === "on" ? "flash" : "flash-off-outline"}
            size={20}
            color={flash === "on" ? colors.background : colors.text}
          />
        </TouchableOpacity>
      </View>

      {/* Recording timer */}
      {recording && (
        <View style={[styles.timerBadge, { top: insets.top + spacing.sm }]}>
          <View style={styles.timerDot} />
          <Text style={styles.timerText}>
            {String(Math.floor(recordSeconds / 60)).padStart(2, "0")}:
            {String(recordSeconds % 60).padStart(2, "0")}
          </Text>
        </View>
      )}

      {/* Bottom controls */}
      <View
        style={[styles.controls, { paddingBottom: insets.bottom + spacing.xl }]}
      >
        {modeRow}

        <View style={styles.captureRow}>
          {/* Gallery */}
          <TouchableOpacity
            style={styles.sideBtn}
            onPress={pickFromGallery}
            disabled={recording}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={a11y("gallery")}
          >
            <Ionicons name="images-outline" size={28} color={colors.text} />
          </TouchableOpacity>

          {/* Capture button */}
          <TouchableOpacity
            style={[
              styles.captureBtn,
              recording && styles.captureBtnRecording,
            ]}
            onPress={
              mode === "picture"
                ? takePicture
                : recording
                ? stopRecording
                : startRecording
            }
            activeOpacity={0.7}
          >
            {recording ? (
              <View style={styles.stopSquare} />
            ) : (
              <View
                style={[
                  styles.captureInner,
                  mode === "video" && styles.captureInnerVideo,
                ]}
              />
            )}
          </TouchableOpacity>

          {/* Flip camera */}
          <TouchableOpacity
            style={styles.sideBtn}
            onPress={() =>
              setFacing((f) => (f === "back" ? "front" : "back"))
            }
            disabled={recording}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={a11y("flip")}
          >
            <Ionicons name="camera-reverse" size={28} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  camera: { flex: 1 },
  captureFlash: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#FFFFFF",
    zIndex: 20,
  },
  permContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xxl,
    gap: spacing.lg,
  },
  permClose: {
    position: "absolute",
    left: spacing.xl,
    zIndex: 10,
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  permText: {
    color: colors.textSecondary,
    fontSize: fonts.body,
    textAlign: "center",
  },
  permHint: {
    color: colors.textMuted,
    fontSize: fonts.small,
    textAlign: "center",
  },
  topBar: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    zIndex: 10,
  },
  flashBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  flashBtnOn: {
    backgroundColor: colors.accent,
  },
  timerBadge: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "rgba(239,68,68,0.8)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  timerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.text,
  },
  timerText: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  controls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: spacing.xl,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modeRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.xxl,
    marginBottom: spacing.xl,
  },
  modeText: {
    color: colors.textMuted,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  modeTextActive: {
    color: colors.text,
  },
  captureRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 40,
  },
  sideBtn: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  captureBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: colors.text,
    justifyContent: "center",
    alignItems: "center",
  },
  captureBtnRecording: {
    borderColor: colors.error,
  },
  captureInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.text,
  },
  captureInnerVideo: {
    backgroundColor: colors.error,
  },
  stopSquare: {
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: colors.error,
  },
  previewContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  preview: {
    flex: 1,
  },
  uploadOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.md,
    zIndex: 10,
  },
  uploadText: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  previewClose: {
    position: "absolute",
    left: spacing.lg,
    zIndex: 5,
    padding: spacing.sm,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    // Visible over bright photos too
    backgroundColor: "rgba(15,15,13,0.55)",
  },
  previewBottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  captionRow: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  captionInput: {
    backgroundColor: "rgba(0,0,0,0.55)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.25)",
    borderRadius: 22,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: fonts.body,
    maxHeight: 90,
  },
  previewActions: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  previewBtn: {
    flex: 1,
  },
  videoPreviewBadge: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  videoPreviewText: {
    color: colors.text,
    fontSize: fonts.small,
    fontWeight: "600",
  },
});
