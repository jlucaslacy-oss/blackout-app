import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Region } from "react-native-maps";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { customAlphabet } from "nanoid/non-secure";
import { supabase } from "../lib/supabase";
import Button from "../components/Button";
import Input from "../components/Input";
import { colors, spacing, fonts, radii, layout } from "../components/theme";
import { defineStrings, DEFAULT_COORDS } from "../lib/i18n";
import { announceParty } from "../lib/partyAlerts";
import { markEventActivity } from "../lib/mapPrompt";
import { EVENT_KINDS, EventKind, kindIcon, kindLabel } from "../lib/eventTypes";
import DateTimePicker from "@react-native-community/datetimepicker";
import { createSeries, fetchMyHost } from "../lib/hosts";

import { goBack } from "../lib/nav";
const t = defineStrings({
  en: {
    oops: "Oops",
    nameRequired: "Give your event a name",
    emojiRequired: "Pick an emoji for your event",
    createFailed: "Couldn't create the event. Try again.",
    close: "Close",
    headerTitle: "New event",
    kind: "What is it?",
    nameLabel: "Event name",
    namePlaceholder: "e.g. Jake's birthday",
    emoji: "Emoji (optional)",
    chooseEmoji: "Choose",
    location: "Location",
    mapHint: "Move the map to place the pin",
    duration: "Duration",
    privateLabel: "Private event",
    privateDesc: "Only invited guests can see what's posted",
    inviteCode: "Invite code",
    inviteCodeHint: "Share this code with your friends",
    create: "Create event",
    when: "When",
    now: "Now",
    later: "Pick a time",
    repeat: "Every week",
    repeatDesc: "We post it again every {day} at this time",
    hostOnly: "Hosts can schedule ahead",
    pastTime: "Pick a time in the future (up to 2 weeks).",
  },
  es: {
    oops: "Ups",
    nameRequired: "Ponle nombre a tu evento",
    emojiRequired: "Elige un emoji para tu evento",
    createFailed: "No se pudo crear el evento. Inténtalo de nuevo.",
    close: "Cerrar",
    headerTitle: "Nuevo evento",
    kind: "¿Qué es?",
    nameLabel: "Nombre del evento",
    namePlaceholder: "Ej: Carne asada en casa de Juan",
    emoji: "Emoji (opcional)",
    chooseEmoji: "Elegir",
    location: "Ubicación",
    mapHint: "Mueve el mapa para ajustar el pin",
    duration: "Duración",
    privateLabel: "Evento privado",
    privateDesc: "Solo los invitados pueden ver el contenido",
    inviteCode: "Código de invitación",
    inviteCodeHint: "Comparte este código con tus amigos",
    create: "Crear evento",
    when: "Cuándo",
    now: "Ahora",
    later: "Elegir hora",
    repeat: "Cada semana",
    repeatDesc: "Lo publicamos otra vez cada {day} a esta hora",
    hostOnly: "Los hosts pueden programar",
    pastTime: "Elige una hora en el futuro (máximo 2 semanas).",
  },
});

const generateCode = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);

const EMOJI_OPTIONS = [
  "🎉", "🔥", "🍻", "🎶", "🪩", "💀", "👻", "🌙",
  "🏃", "🎤", "🍾", "🥂", "🎊", "💃", "🕺", "🌮",
  "🎸", "🏖️", "🌴", "🎯", "🪅", "🍺", "🎭", "🤙",
];

// Used when you don't pick an emoji (never the bolt emoji: that's the spark)
const DEFAULT_EMOJI: Record<EventKind, string> = {
  party: "🎉",
  bar: "🍸",
  run: "🏃",
  sports: "🎾",
  coffee: "☕",
  concert: "🎤",
};

const DURATION_OPTIONS = [
  { label: "6h", hours: 6 },
  { label: "12h", hours: 12 },
  { label: "24h", hours: 24 },
  { label: "48h", hours: 48 },
];

export default function CreatePedaScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pin, setPin] = useState(DEFAULT_COORDS);
  const [address, setAddress] = useState("");
  const [durationHours, setDurationHours] = useState(6);
  const [kind, setKind] = useState<EventKind>("party");
  const [pickedEmoji, setEmoji] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [inviteCode, setInviteCode] = useState(generateCode());
  const [loading, setLoading] = useState(false);
  // Hosts (supabase-hosts.sql) can schedule up to 14 days ahead and repeat weekly
  const [isHost, setIsHost] = useState(false);
  const [later, setLater] = useState(false);
  const [startAt, setStartAt] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600_000);
    d.setMinutes(0, 0, 0);
    return d;
  });
  const [weekly, setWeekly] = useState(false);
  useEffect(() => {
    fetchMyHost().then((h) => setIsHost(h?.status === "approved"));
  }, []);
  const mapRef = useRef<MapView>(null);
  const userMovedMap = useRef(false);
  const geocodeSeq = useRef(0);
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The map is only mounted once we know where to start it, so it opens on
  // the user's location instead of jumping there from the default city.
  const [startRegion, setStartRegion] = useState<Region | null>(null);

  useEffect(() => {
    let cancelled = false;
    const regionFor = (c: { latitude: number; longitude: number }): Region => ({
      ...c,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
    const startAt = (c: { latitude: number; longitude: number }) => {
      if (cancelled) return;
      setPin(c);
      setStartRegion((prev) => prev ?? regionFor(c));
      reverseGeocode(c.latitude, c.longitude);
    };

    // Never leave the map unmounted for long if GPS is slow or unavailable
    const fallback = setTimeout(() => startAt(DEFAULT_COORDS), 4000);

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        clearTimeout(fallback);
        startAt(DEFAULT_COORDS);
        return;
      }
      // Last known fix is instant: open the map there right away
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      if (last) {
        clearTimeout(fallback);
        startAt({ latitude: last.coords.latitude, longitude: last.coords.longitude });
      }
      // Then refine with a fresh fix, unless the user already placed the pin
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }).catch(() => null);
      clearTimeout(fallback);
      if (!loc || cancelled) {
        if (!last) startAt(DEFAULT_COORDS);
        return;
      }
      const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      if (userMovedMap.current) return;
      if (!last) {
        startAt(coords);
        return;
      }
      setPin(coords);
      mapRef.current?.animateToRegion(regionFor(coords), 400);
      reverseGeocode(coords.latitude, coords.longitude);
    })();

    return () => {
      cancelled = true;
      clearTimeout(fallback);
    };
  }, []);

  function reverseGeocode(lat: number, lng: number) {
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    geocodeTimer.current = setTimeout(async () => {
      const seq = ++geocodeSeq.current;
      try {
        const results = await Location.reverseGeocodeAsync({
          latitude: lat,
          longitude: lng,
        });
        // Ignore out-of-order responses from older pin positions
        if (seq !== geocodeSeq.current) return;
        if (results.length > 0) {
          const r = results[0];
          // Skip repeats ("University Park, University Park")
          const parts = [r.street, r.district, r.city].filter(
            (p, i, all): p is string => !!p && all.indexOf(p) === i
          );
          setAddress(parts.join(", "));
        }
      } catch {
        // Keep the last good address instead of blanking it
      }
    }, 400);
  }

  async function handleCreate() {
    if (!name.trim()) {
      Alert.alert(t("oops"), t("nameRequired"));
      return;
    }
    // Emoji is optional: the type picks one if you don't
    const emoji = pickedEmoji ?? DEFAULT_EMOJI[kind];

    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const scheduled = isHost && later;
    const now = scheduled ? startAt : new Date();
    if (scheduled && (startAt.getTime() < Date.now() - 60_000 || startAt.getTime() > Date.now() + 14 * 86_400_000)) {
      setLoading(false);
      Alert.alert(t("oops"), t("pastTime"));
      return;
    }
    const expiresAt = new Date(now.getTime() + durationHours * 3600_000);

    // Weekly: the server creates this week's event and the next ones
    if (scheduled && weekly && !isPrivate) {
      const hh = String(startAt.getHours()).padStart(2, "0");
      const mm = String(startAt.getMinutes()).padStart(2, "0");
      const sid = await createSeries({
        name: name.trim(),
        kind,
        emoji,
        lat: pin.latitude,
        lng: pin.longitude,
        address: address || null,
        weekday: startAt.getDay(),
        startTime: `${hh}:${mm}`,
        durationHours,
      });
      setLoading(false);
      if (!sid) {
        Alert.alert(t("oops"), t("createFailed"));
        return;
      }
      router.replace("/host");
      return;
    }

    // invite_code is unique in the database: if the random code collides
    // with an existing party, draw a new one and try again.
    let code = inviteCode;
    let data: any = null;
    let error: any = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const row: Record<string, unknown> = {
        name: name.trim(),
        location: `POINT(${pin.longitude} ${pin.latitude})`,
        address: address || null,
        starts_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        emoji,
        kind,
        is_private: isPrivate,
        invite_code: isPrivate ? code : null,
        created_by: user.id,
      };
      ({ data, error } = await supabase.from("pedas").insert(row).select().single());
      // supabase-event-types.sql not run yet: create it without a type
      if (error && /kind/.test(error.message ?? "")) {
        delete row.kind;
        ({ data, error } = await supabase.from("pedas").insert(row).select().single());
      }
      if (!(isPrivate && error?.code === "23505")) break;
      code = generateCode();
      setInviteCode(code);
    }

    if (error) {
      Alert.alert(t("oops"), t("createFailed"));
      setLoading(false);
      return;
    }

    await supabase
      .from("peda_attendees")
      .insert({ peda_id: data.id, user_id: user.id });

    setLoading(false);
    markEventActivity(user.id);
    announceParty({ ...data, lat: pin.latitude, lng: pin.longitude }, "created");
    router.replace(`/peda/${data.id}`);
  }


  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBack(router)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityLabel={t("close")}
        >
          <Ionicons name="close" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("headerTitle")}</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView style={styles.form} keyboardShouldPersistTaps="handled">
        <Input
          label={t("nameLabel")}
          placeholder={t("namePlaceholder")}
          value={name}
          onChangeText={(value) => setName(value.slice(0, 60))}
          maxLength={60}
        />

        <Text style={styles.sectionLabel}>{t("kind")}</Text>
        <View style={styles.kindGrid}>
          {EVENT_KINDS.map((k) => {
            const on = kind === k;
            return (
              <TouchableOpacity
                key={k}
                style={[styles.kindChip, on && styles.kindChipActive]}
                onPress={() => setKind(k)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={kindIcon(k)} size={18} color={on ? colors.background : colors.text} />
                <Text style={[styles.kindText, on && styles.kindTextActive]}>{kindLabel(k)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.emojiToggle}
          onPress={() => setEmojiOpen((o) => !o)}
          activeOpacity={0.7}
        >
          <Text style={styles.sectionLabel}>{t("emoji")}</Text>
          <View style={styles.emojiToggleRight}>
            {pickedEmoji ? (
              <Text style={styles.emojiSelected}>{pickedEmoji}</Text>
            ) : (
              <Text style={styles.emojiSelected}>{DEFAULT_EMOJI[kind]}</Text>
            )}
            <Ionicons
              name={emojiOpen ? "chevron-up" : "chevron-down"}
              size={18}
              color={colors.textDim}
            />
          </View>
        </TouchableOpacity>
        {emojiOpen && (
          <View style={styles.emojiGrid}>
            {EMOJI_OPTIONS.map((e) => (
              <TouchableOpacity
                key={e}
                style={[
                  styles.emojiChip,
                  pickedEmoji === e && styles.emojiChipActive,
                ]}
                onPress={() => {
                  setEmoji(e);
                  setEmojiOpen(false);
                }}
              >
                <Text style={styles.emojiText}>{e}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.sectionLabel}>{t("location")}</Text>
        <Text style={styles.mapHint}>{t("mapHint")}</Text>
        <View style={styles.mapContainer}>
          {startRegion ? (
            // Uncontrolled (initialRegion + ref): a controlled `region` with
            // fixed deltas snaps the zoom back after every pinch.
            <MapView
              ref={mapRef}
              style={styles.miniMap}
              initialRegion={startRegion}
              showsUserLocation
              showsMyLocationButton={false}
              userInterfaceStyle="dark"
              scrollEnabled
              zoomEnabled
              // A real touch is the only reliable signal that the user is
              // placing the pin (isGesture isn't reported by Apple Maps).
              onTouchStart={() => {
                userMovedMap.current = true;
              }}
              onRegionChangeComplete={(region) => {
                setPin({
                  latitude: region.latitude,
                  longitude: region.longitude,
                });
                reverseGeocode(region.latitude, region.longitude);
              }}
            />
          ) : (
            <View style={[styles.miniMap, styles.mapLoading]}>
              <ActivityIndicator color={colors.textDim} />
            </View>
          )}
          {/* Fixed center pin: the map moves underneath, the pin stays put */}
          {startRegion && (
            <View style={styles.centerPin} pointerEvents="none">
              <Ionicons name="location-sharp" size={36} color={colors.accent} />
            </View>
          )}
        </View>
        {address ? (
          <Text style={styles.addressText}>{address}</Text>
        ) : null}

        {isHost && (
          <>
            <Text style={styles.sectionLabel}>{t("when")}</Text>
            <View style={styles.durationRow}>
              {[false, true].map((v) => (
                <TouchableOpacity
                  key={String(v)}
                  style={[styles.durationChip, later === v && styles.durationChipActive]}
                  onPress={() => setLater(v)}
                >
                  <Text style={[styles.durationText, later === v && styles.durationTextActive]}>
                    {v ? t("later") : t("now")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {later && (
              <>
                <DateTimePicker
                  value={startAt}
                  mode="datetime"
                  display="spinner"
                  minuteInterval={15}
                  minimumDate={new Date()}
                  maximumDate={new Date(Date.now() + 14 * 86_400_000)}
                  onChange={(_, d) => d && setStartAt(d)}
                  textColor={colors.text}
                  themeVariant="dark"
                />
                {!isPrivate && (
                  <View style={styles.privateRow}>
                    <View style={styles.privateInfo}>
                      <Text style={styles.privateLabel}>{t("repeat")}</Text>
                      <Text style={styles.privateDesc}>
                        {t("repeatDesc", { day: startAt.toLocaleDateString(undefined, { weekday: "long" }) })}
                      </Text>
                    </View>
                    <Switch
                      value={weekly}
                      onValueChange={setWeekly}
                      trackColor={{ false: colors.border, true: colors.accent }}
                      thumbColor={weekly ? colors.background : colors.text}
                      ios_backgroundColor={colors.border}
                    />
                  </View>
                )}
              </>
            )}
          </>
        )}

        <Text style={styles.sectionLabel}>{t("duration")}</Text>
        <View style={styles.durationRow}>
          {DURATION_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.hours}
              style={[
                styles.durationChip,
                durationHours === opt.hours && styles.durationChipActive,
              ]}
              onPress={() => setDurationHours(opt.hours)}
            >
              <Text
                style={[
                  styles.durationText,
                  durationHours === opt.hours && styles.durationTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.privateRow}>
          <View style={styles.privateInfo}>
            <Text style={styles.privateLabel}>{t("privateLabel")}</Text>
            <Text style={styles.privateDesc}>{t("privateDesc")}</Text>
          </View>
          <Switch
            value={isPrivate}
            onValueChange={setIsPrivate}
            trackColor={{ false: colors.border, true: colors.accent }}
            thumbColor={isPrivate ? colors.background : colors.text}
            ios_backgroundColor={colors.border}
          />
        </View>

        {isPrivate && (
          <View style={styles.codeBox}>
            <Text style={styles.codeLabel}>{t("inviteCode")}</Text>
            <Text style={styles.code}>{inviteCode}</Text>
            <Text style={styles.codeHint}>{t("inviteCodeHint")}</Text>
          </View>
        )}

        <Button
          title={t("create")}
          onPress={handleCreate}
          loading={loading}
          disabled={!name.trim()}
          style={styles.createBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontSize: fonts.title,
    fontWeight: "800",
    color: colors.text,
  },
  form: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  sectionLabel: {
    color: colors.textSecondary,
    fontSize: fonts.small,
    fontWeight: "600",
    marginTop: spacing.xxl,
    marginBottom: spacing.sm,
  },
  kindGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  kindChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kindChipActive: { backgroundColor: colors.text, borderColor: colors.text },
  kindText: { color: colors.text, fontSize: fonts.small, fontWeight: "600" },
  kindTextActive: { color: colors.background },
  emojiToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  emojiToggleRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  emojiSelected: {
    fontSize: 24,
  },
  emojiPlaceholder: {
    color: colors.textDim,
    fontSize: fonts.body,
  },
  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  emojiChip: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  emojiChipActive: {
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  emojiText: {
    fontSize: 22,
  },
  mapContainer: {
    height: 200,
    borderRadius: radii.md,
    overflow: "hidden",
  },
  miniMap: {
    flex: 1,
  },
  mapLoading: {
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  mapHint: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginBottom: spacing.sm,
  },
  centerPin: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    // Lift the icon so its tip sits on the map center
    paddingBottom: 32,
  },
  addressText: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: spacing.sm,
  },
  durationRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  durationChip: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  durationChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  durationText: {
    color: colors.textSecondary,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  durationTextActive: {
    color: colors.background,
  },
  privateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xxl,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radii.md,
  },
  privateInfo: { flex: 1, marginRight: spacing.lg },
  privateLabel: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  privateDesc: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: spacing.xs,
  },
  codeBox: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    padding: spacing.xl,
    borderRadius: radii.md,
    alignItems: "center",
  },
  codeLabel: {
    color: colors.textSecondary,
    fontSize: fonts.caption,
    marginBottom: spacing.sm,
  },
  code: {
    fontSize: 32,
    fontWeight: "800",
    color: colors.accent,
    letterSpacing: 6,
  },
  codeHint: {
    color: colors.textDim,
    fontSize: fonts.caption,
    marginTop: spacing.sm,
  },
  createBtn: {
    marginTop: spacing.xxxl,
    marginBottom: spacing.xxxl,
  },
});
