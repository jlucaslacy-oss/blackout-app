import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  PixelRatio,
  StyleSheet,
  Text as RNText,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { captureRef } from "react-native-view-shot";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./ui/Text";
import { colors, spacing, type } from "./theme";
import { a11y } from "../lib/a11y";
import { defineStrings } from "../lib/i18n";

// A text instead of a photo in an event (1.0.20). It is drawn as a 4:5 picture
// and uploaded like any photo, so older versions show it and sparks, likes and
// reports work the same.

const t = defineStrings({
  en: { post: "Post", placeholder: "Say something", ivory: "Ivory", black: "Black" },
  es: { post: "Publicar", placeholder: "Escribe algo", ivory: "Marfil", black: "Negro" },
  de: { post: "Posten", placeholder: "Sag etwas", ivory: "Elfenbein", black: "Schwarz" },
  fr: { post: "Publier", placeholder: "Dis quelque chose", ivory: "Ivoire", black: "Noir" },
  it: { post: "Pubblica", placeholder: "Scrivi qualcosa", ivory: "Avorio", black: "Nero" },
  pt: { post: "Publicar", placeholder: "Escreve algo", ivory: "Marfim", black: "Preto" },
});

export const TEXT_MIN = 2;
export const TEXT_MAX = 140;
const MAX_LINES = 6;

// Design size of the card; everything else is a scale of it
const W = 393;
const H = 491;
const PAD = 34;
const OUT_W = 1080;
const OUT_H = 1350;
const LINE = 1.06;
const INK = "#0F0F0D";
const IVORY = "#F1EBDD";
const SIZES = [84, 72, 64, 58, 53, 49, 46, 43, 40, 37, 34, 31, 28, 25, 22];

const count = (s: string) => [...s].length;

function limit(raw: string) {
  const lines = raw.replace(/\r/g, "").split("\n");
  const s = lines.length > MAX_LINES ? lines.slice(0, MAX_LINES).join("\n") + " " + lines.slice(MAX_LINES).join(" ") : lines.join("\n");
  return [...s].slice(0, TEXT_MAX).join("");
}

type Look = "ivory" | "black";
const LOOKS: Record<Look, { bg: string; fg: string }> = {
  ivory: { bg: IVORY, fg: INK },
  black: { bg: INK, fg: IVORY },
};

// The biggest size where everything fits and no word is cut in two
function useFitSize(text: string) {
  const sizes = useMemo(() => SIZES.filter((s) => s <= (count(text.trim()) <= 12 ? 84 : 64)), [text]);
  const results = useRef<{ text: string; ok: Map<number, { ok: boolean; lines: number }> }>({ text: "", ok: new Map() });
  const [fit, setFit] = useState({ size: 64, lines: 1 });
  if (results.current.text !== text) results.current = { text, ok: new Map() };

  const onLines = useCallback(
    (s: number, forText: string, lines: { text: string }[]) => {
      if (results.current.text !== forText) return;
      const tall = lines.length * s * LINE <= H - PAD * 2;
      const cut = lines.some((l, i) => i < lines.length - 1 && !/[\s\-–—]$/.test(l.text));
      results.current.ok.set(s, { ok: tall && (!cut || s <= 34), lines: lines.length });
      for (const c of sizes) {
        const m = results.current.ok.get(c);
        if (!m) return;
        if (m.ok || c === sizes[sizes.length - 1]) {
          setFit({ size: c, lines: Math.max(1, m.lines) });
          return;
        }
      }
    },
    [sizes]
  );

  const measure = (
    <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sizes.map((s) => (
        <RNText
          key={`${s}`}
          allowFontScaling={false}
          style={[styles.serif, { position: "absolute", width: W - PAD * 2, fontSize: s, lineHeight: s * LINE }]}
          onTextLayout={(e) => onLines(s, text, e.nativeEvent.lines)}
        >
          {text || " "}
        </RNText>
      ))}
    </View>
  );
  return { ...fit, measure };
}

export default function TextPost({
  busy,
  onClose,
  onPost,
  modes,
}: {
  busy: boolean;
  onClose: () => void;
  // The picture of the text, ready to upload
  onPost: (uri: string) => void;
  // Optional row under the note (none since 1.0.25)
  modes?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [look, setLook] = useState<Look>("ivory");
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [drawing, setDrawing] = useState(false);
  const shot = useRef<View>(null);
  const input = useRef<TextInput>(null);
  const { size, lines, measure } = useFitSize(text);
  const { bg, fg } = LOOKS[look];

  const n = count(text);
  const ready = count(text.trim()) >= TEXT_MIN && !busy && !drawing;
  const k = box.w && box.h ? Math.min(box.w / W, box.h / H) : 0;

  const [kb, setKb] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener("keyboardWillShow", () => setKb(true));
    const b = Keyboard.addListener("keyboardWillHide", () => setKb(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, []);

  async function post() {
    if (!ready) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDrawing(true);
    try {
      const s = PixelRatio.get();
      // width/height are in points: exactly 1080 x 1350 px
      const uri = await captureRef(shot, { format: "png", quality: 1, width: OUT_W / s, height: OUT_H / s, result: "tmpfile" });
      onPost(uri);
    } catch {
      onPost("");
    } finally {
      setDrawing(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.top}>
        <TouchableOpacity onPress={onClose} disabled={busy} hitSlop={12} accessibilityRole="button" accessibilityLabel={a11y("close")}>
          <Ionicons name="close" size={28} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.post, !ready && styles.postOff]}
          onPress={post}
          disabled={!ready}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
        >
          {busy || drawing ? <ActivityIndicator color={INK} /> : <Text style={styles.postText}>{t("post")}</Text>}
        </TouchableOpacity>
      </View>

      <View
        style={styles.stage}
        onLayout={(e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {k > 0 && (
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => input.current?.focus()}
            accessible={false}
            style={[styles.card, look === "black" && styles.cardLine, { width: W * k, height: H * k, padding: PAD * k, backgroundColor: bg }]}
          >
            <TextInput
              ref={input}
              value={text}
              onChangeText={(v) => setText(limit(v))}
              multiline
              scrollEnabled={false}
              editable={!busy}
              allowFontScaling={false}
              placeholder={t("placeholder")}
              placeholderTextColor={look === "ivory" ? "rgba(15,15,13,0.35)" : "rgba(241,235,221,0.4)"}
              selectionColor={look === "ivory" ? INK : IVORY}
              style={[styles.serif, styles.input, { color: fg, fontSize: (text ? size : 46) * k, lineHeight: (text ? size : 46) * LINE * k, letterSpacing: -0.5 * k, height: ((text ? lines : 1) + 0.3) * (text ? size : 46) * LINE * k }]}
            />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.row}>
        {(["ivory", "black"] as Look[]).map((l) => (
          <TouchableOpacity
            key={l}
            onPress={() => {
              Haptics.selectionAsync();
              setLook(l);
            }}
            hitSlop={8}
            accessibilityRole="radio"
            accessibilityLabel={t(l)}
            accessibilityState={{ selected: look === l }}
            style={[styles.swatchRing, look === l && styles.swatchOn]}
          >
            <View style={[styles.swatch, { backgroundColor: LOOKS[l].bg }]} />
          </TouchableOpacity>
        ))}
        <Text style={[styles.count, n >= TEXT_MAX && styles.countFull]}>
          {n} / {TEXT_MAX}
        </Text>
      </View>
      <View style={{ paddingBottom: kb ? 0 : Math.max(insets.bottom, spacing.sm) }}>{modes}</View>

      {measure}
      <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View ref={shot} collapsable={false} style={[styles.card, look === "black" && styles.cardLine, { width: W, height: H, padding: PAD, backgroundColor: bg }]}>
          <RNText allowFontScaling={false} style={[styles.serif, { color: fg, fontSize: size, lineHeight: size * LINE, width: W - PAD * 2, transform: [{ translateY: size * 0.06 }] }]}>
            {text.trim()}
          </RNText>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  post: { minWidth: 84, height: 40, paddingHorizontal: spacing.lg, borderRadius: 4, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  postOff: { opacity: 0.4 },
  postText: { color: INK, fontSize: 16, fontFamily: type.sansSemi },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  card: { justifyContent: "center", overflow: "hidden" },
  cardLine: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#33302A" },
  serif: { fontFamily: type.serif, letterSpacing: -0.5 },
  input: { padding: 0, paddingTop: 0, margin: 0, textAlignVertical: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  swatchRing: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  swatchOn: { borderColor: colors.text },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: "#7A756B" },
  count: { marginLeft: "auto", color: colors.textDim, fontSize: 14 },
  countFull: { color: colors.text, fontFamily: type.sansSemi },
  offscreen: { position: "absolute", left: -2000, top: 0, width: W, height: H },
});
