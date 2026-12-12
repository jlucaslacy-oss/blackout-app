import { useEffect, useRef, useState } from "react";
import { PixelRatio, StyleSheet, Text as RNText, TextProps, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { type } from "./theme";
import type { ShareCardData } from "../lib/shareCard";

// "I'm going" card for Instagram Stories, 1080 x 1920.
// Measurements: marketing/brand/share-card/medidas.md (Creador, 2026-11-25).
// Laid out in points at 1:1 with the spec, off screen, then captured as a PNG.

const W = 1080;
const H = 1920;
const X0 = 72;
const X1 = 1008;
const NAME_TOP = 600;
const NAME_SIZES = [96, 88, 80, 72, 64];
const ROW_GAP = 56; // name bottom → first row line
const ROW_H = 78;
const COUNT_GAP = 36;
const CLOSE_TOP = 1300;
const MIN_BAND = 140; // empty band for Instagram's link sticker
// iOS draws Instrument Serif higher in its line box than the browser mockups
// do (measured against a_ink_old_monk.png): push serif text down ~10% of size
const nudge = (size: number) => Math.round(size * 0.1);

// Fixed pixel sizes: the card must not follow the phone's text size setting
function Text(props: TextProps) {
  return <RNText allowFontScaling={false} {...props} />;
}

const INK = "#0F0F0D";
const IVORY = "#F0EADF";

function contentEnd(lines: number, size: number, rows: number, hasCount: boolean) {
  const rowsBottom = NAME_TOP + lines * size + ROW_GAP + rows * ROW_H;
  return hasCount ? rowsBottom + COUNT_GAP + 36 : rowsBottom;
}

export default function ShareCard({
  data,
  onCaptured,
}: {
  data: ShareCardData;
  onCaptured: (uri: string | null) => void;
}) {
  const ref = useRef<View>(null);
  const [sizeIdx, setSizeIdx] = useState(0);
  const [lines, setLines] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const done = useRef(false);

  const fg = data.look === "ink" ? IVORY : INK;
  const bg = data.look === "ink" ? INK : IVORY;
  const size = NAME_SIZES[sizeIdx];
  const rows = data.rows.length;
  const last = sizeIdx === NAME_SIZES.length - 1;

  // Step the name down until it fits in 3 lines and leaves the sticker band
  function onNameLayout(n: number) {
    if (settled) return;
    const fits = n <= 3 && CLOSE_TOP - contentEnd(n, size, rows, data.count != null) >= MIN_BAND;
    if (fits || last) {
      setLines(Math.min(n, 3));
      setSettled(true);
    } else {
      setSizeIdx((i) => i + 1);
    }
  }

  useEffect(() => {
    if (!settled || done.current) return;
    done.current = true;
    // One frame for the final layout to reach the screen
    const timer = setTimeout(async () => {
      try {
        // width/height are in points: divide so the PNG is exactly 1080 x 1920 px
        const scale = PixelRatio.get();
        const uri = await captureRef(ref, { format: "png", quality: 1, width: W / scale, height: H / scale, result: "tmpfile" });
        onCaptured(uri);
      } catch {
        onCaptured(null);
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [settled, onCaptured]);

  const nameLines = lines ?? 3;
  const rowsTop = NAME_TOP + nameLines * size + ROW_GAP;
  const rowsBottom = rowsTop + rows * ROW_H;

  return (
    <View pointerEvents="none" style={styles.offscreen}>
      <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: bg }]}>
        {/* Header */}
        <View style={[styles.header]}>
          <Text style={[styles.headerName, { color: fg }]}>Danzo</Text>
        </View>
        <View style={[styles.rule, { top: 312, backgroundColor: fg }]} />

        {/* Big line */}
        <Text style={[styles.big, { color: fg }]} numberOfLines={1}>
          {data.live ? "I'm here." : "I'm going."}
        </Text>

        {/* Event name: measured with no line cap, shown with 3 lines max */}
        <Text
          style={[styles.name, { color: fg, top: NAME_TOP + nudge(size), fontSize: size, lineHeight: size, letterSpacing: -0.01 * size }]}
          numberOfLines={settled ? 3 : undefined}
          ellipsizeMode="tail"
          lineBreakStrategyIOS="push-out"
          onTextLayout={(e) => onNameLayout(e.nativeEvent.lines.length)}
        >
          {data.name}
        </Text>

        {/* Rows */}
        {settled &&
          data.rows.map((r, i) => (
            <View key={r.label} style={[styles.row, { top: rowsTop + i * ROW_H }]}>
              <View style={[styles.rowLine, { backgroundColor: fg }]} />
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: fg }]}>{r.label}</Text>
                <Text style={[styles.rowValue, { color: fg }]} numberOfLines={1}>
                  {r.value}
                </Text>
              </View>
            </View>
          ))}
        {settled && <View style={[styles.rowLine, styles.rowLineAbs, { top: rowsBottom, backgroundColor: fg }]} />}

        {settled && data.count != null && (
          <Text style={[styles.count, { color: fg, top: rowsBottom + COUNT_GAP }]}>
            {data.count} members going
          </Text>
        )}

        {/* Close, brand, handle, venue note */}
        <Text style={[styles.close, { color: fg }]} numberOfLines={1}>
          See who's going.
        </Text>
        <Text style={[styles.brand, { color: fg }]}>Danzo</Text>
        <Text style={[styles.handle, { color: fg }]}>@danzotoday · on the App Store</Text>
        {data.venueNote && (
          <Text style={[styles.note, { color: fg }]}>
            {data.danzoNight ? "A Danzo night" : "Listed by Danzo"} · Not hosted or sponsored by the venue.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Off screen but still laid out and drawn, so the capture has pixels
  offscreen: { position: "absolute", left: -W - 200, top: 0, width: W, height: H },
  card: { width: W, height: H, overflow: "hidden" },
  header: {
    position: "absolute",
    left: X0,
    width: X1 - X0,
    top: 250 + nudge(44),
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  headerName: { fontFamily: type.serif, fontSize: 44, lineHeight: 44 },
  headerCity: { fontFamily: type.sansMedium, fontSize: 26, lineHeight: 30 },
  rule: { position: "absolute", left: X0, width: X1 - X0, height: 1.5 },
  big: {
    position: "absolute",
    left: 84,
    top: 380 + nudge(150),
    width: X1 - 84,
    fontFamily: type.serifItalic,
    fontSize: 150,
    lineHeight: 150,
    letterSpacing: -3,
  },
  name: { position: "absolute", left: X0, top: NAME_TOP, width: X1 - X0, fontFamily: type.serif },
  row: { position: "absolute", left: X0, width: X1 - X0, height: ROW_H },
  rowLine: { height: 1.5, width: X1 - X0, opacity: 0.3 },
  rowLineAbs: { position: "absolute", left: X0 },
  rowText: {
    position: "absolute",
    top: 22,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 24,
  },
  rowLabel: { fontFamily: type.sans, fontSize: 30, lineHeight: 36, opacity: 0.6 },
  rowValue: { flexShrink: 1, textAlign: "right", fontFamily: type.sansMedium, fontSize: 30, lineHeight: 36 },
  count: { position: "absolute", left: X0, fontFamily: type.sansMedium, fontSize: 30, lineHeight: 36 },
  close: {
    position: "absolute",
    left: 76,
    top: CLOSE_TOP + nudge(72),
    width: X1 - 76,
    fontFamily: type.serifItalic,
    fontSize: 72,
    lineHeight: 72,
    letterSpacing: -0.72,
  },
  brand: {
    position: "absolute",
    left: X0,
    top: 1404 + nudge(64),
    fontFamily: type.serif,
    fontSize: 64,
    lineHeight: 64,
    letterSpacing: -0.96,
  },
  handle: { position: "absolute", left: X0, top: 1476, fontFamily: type.sansMedium, fontSize: 30, lineHeight: 36 },
  note: {
    position: "absolute",
    left: X0,
    top: 1540,
    width: X1 - X0,
    fontFamily: type.sans,
    fontSize: 22,
    lineHeight: 28,
    opacity: 0.6,
  },
});
