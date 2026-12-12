import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";
import { colors } from "./theme";

// 1.0.29 launch animation (James, Dec 8: "Agrégalo, está increíble").
// Prototype: Drink score/engenire/splash-mapa/index.html.
// The D. sits exactly where the launch screen left it; the letter fades, its
// dot stays and becomes the first pin, a city map draws in, pins with open
// conversations ripple out from it, the camera moves into the dot's block,
// and it all darkens into the app. The map is drawn, not a real city, and
// shows no numbers. Everything runs on the native driver from one clock.

const DUR = 3600;
const ZOOM = 3.3;
const LOGO = 120;
// Center of the "." inside splash-d.png, as a share of the image
const DOT_X = 0.701;
const DOT_Y = 0.758;

const PAPER = "#F1EBDD";
const INK = "#0F0F0D";

// Same map on every phone and every launch
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const pop = (x: number) => (x <= 0 ? 0 : 1 + 2.9 * Math.pow(x - 1, 3) + 1.9 * Math.pow(x - 1, 2));

// Sample times: dense where things move, so the native interpolation follows the curves
const TIMES = (() => {
  const out = new Set<number>([0, DUR]);
  for (let ms = 0; ms <= DUR; ms += 50) out.add(ms);
  return [...out].sort((a, b) => a - b);
})();

// play=false: only the D., exactly like the launch screen. The same D. stays
// mounted when play turns on, so there's never a blank frame in between.
export default function MapSplash({ play, onDone }: { play: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const clock = useRef(new Animated.Value(0)).current;
  const loop = useRef(new Animated.Value(0)).current;

  const C = { x: W / 2, y: H / 2 };
  const F = { x: C.x + (DOT_X - 0.5) * LOGO, y: C.y + (DOT_Y - 0.5) * LOGO };

  // Camera: scale around the dot, then bring the dot to the middle
  const zoomAt = (t: number) => inOut(seg(t, 2150, 3200));
  const scaleAt = (t: number) => (0.94 + 0.06 * inOut(seg(t, 750, 1800))) * (1 + (ZOOM - 1) * zoomAt(t));
  const curve = (fn: (t: number) => number) =>
    clock.interpolate({ inputRange: TIMES, outputRange: TIMES.map(fn), extrapolate: "clamp" });

  const spots = useMemo(() => {
    const rnd = seeded(7);
    const list: { x: number; y: number; bubble: boolean; phase: number }[] = [];
    // The block we end on: the dot and its neighbours
    [[0, 0, true], [-34, -30, true], [30, -46, true], [26, 26, false], [-30, 30, true]].forEach(([dx, dy, b]) =>
      list.push({ x: F.x + (dx as number), y: F.y + (dy as number), bubble: b as boolean, phase: rnd() })
    );
    while (list.length < 39) {
      const x = -40 + rnd() * (W + 80);
      const y = 40 + rnd() * (H - 60);
      if (Math.hypot(x - F.x, y - F.y) < 70) continue;
      list.push({ x, y, bubble: rnd() < 0.45, phase: rnd() });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  // Streets in a slightly turned grid, wider than the screen so the zoom never runs out
  const streets = useMemo(() => {
    const rnd = seeded(11);
    const span = Math.max(W, H) * 2.2;
    const lines: { v: boolean; at: number; major: boolean }[] = [];
    for (let i = -Math.ceil(span / 68); i <= Math.ceil(span / 68); i++) {
      const at = i * 34 + (rnd() - 0.5) * 8;
      lines.push({ v: true, at, major: i % 4 === 0 }, { v: false, at, major: i % 4 === 0 });
    }
    return { span, lines };
  }, [W, H]);

  // The clock starts once the D. is on screen (never a blank frame first)
  const started = useRef(false);
  const loaded = useRef(false);
  const playRef = useRef(play);
  playRef.current = play;
  const start = () => {
    if (started.current || !playRef.current) return;
    started.current = true;
    Animated.loop(Animated.timing(loop, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true })).start();
    Animated.timing(clock, { toValue: DUR, duration: DUR, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
      if (finished) onDone();
    });
  };
  useEffect(() => {
    if (!play) return;
    if (loaded.current) start();
    const fallback = setTimeout(start, 600);
    return () => clearTimeout(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);
  useEffect(
    () => () => {
      clock.stopAnimation();
      loop.stopAnimation();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const mapOpacity = curve((t) => inOut(seg(t, 750, 1650)));
  const worldScale = curve(scaleAt);
  const worldX = curve((t) => (C.x - F.x) * zoomAt(t));
  const worldY = curve((t) => (C.y - F.y) * zoomAt(t));
  const logoOpacity = clock.interpolate({ inputRange: [0, 650, 1000, DUR], outputRange: [1, 1, 0, 0] });
  const shade = curve((t) => inOut(seg(t, 3250, DUR)));
  const typing = (j: number) =>
    loop.interpolate({ inputRange: [0, 0.15 + j * 0.1, 0.3 + j * 0.1, 1], outputRange: [0, -2.2, 0, 0], extrapolate: "clamp" });

  const { span } = streets;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: PAPER }]} pointerEvents="none">
      {play ? (
      <View key="map" style={StyleSheet.absoluteFill}>
      {/* The map, centred on the dot so scaling happens around it */}
      <Animated.View
        style={{
          position: "absolute",
          left: F.x - span / 2,
          top: F.y - span / 2,
          width: span,
          height: span,
          opacity: mapOpacity,
          transform: [{ translateX: worldX }, { translateY: worldY }, { scale: worldScale }],
        }}
      >
        <View style={[styles.river, { left: span / 2 - 360, top: span / 2 - 190, width: 900 }]} />
        {[[-180, 110, 70, 52], [70, -280, 58, 74], [30, 190, 46, 40], [-280, -120, 80, 60], [200, -70, 70, 60]].map(([x, y, w, h], i) => (
          <View key={i} style={[styles.park, { left: span / 2 + x, top: span / 2 + y, width: w, height: h }]} />
        ))}
        <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: "-16deg" }] }]}>
          {streets.lines.map((l, i) =>
            l.v ? (
              <View key={i} style={[styles.street, l.major && styles.major, { left: span / 2 + l.at, top: 0, bottom: 0, width: l.major ? 1.2 : 0.6 }]} />
            ) : (
              <View key={i} style={[styles.street, l.major && styles.major, { top: span / 2 + l.at, left: 0, right: 0, height: l.major ? 1.2 : 0.6 }]} />
            )
          )}
        </View>
        <View style={[styles.avenue, { left: 0, right: 0, top: span / 2 + 40, transform: [{ rotate: "47deg" }] }]} />
        <View style={[styles.avenue, { left: 0, right: 0, top: span / 2 - 60, transform: [{ rotate: "-48deg" }] }]} />
      </Animated.View>

      {/* Pins and their conversations: same size on screen, positions follow the camera */}
      {spots.map((p, i) => {
        const d = Math.hypot(p.x - F.x, p.y - F.y);
        const appear = i === 0 ? 700 : 950 + d * 2.4;
        const cluster = i < 5;
        const X = (t: number) => {
          const z = zoomAt(t);
          return F.x + (C.x - F.x) * z + (p.x - F.x) * scaleAt(t);
        };
        const Y = (t: number) => {
          const z = zoomAt(t);
          return F.y + (C.y - F.y) * z + (p.y - F.y) * scaleAt(t);
        };
        const tx = curve((t) => X(t) - 6);
        const ty = curve((t) => Y(t) - 6);
        const dim = (t: number) => (cluster ? 1 : 1 - 0.55 * zoomAt(t));
        const pinScale = curve((t) => (i === 0 && t < 1000 ? 1 : pop(seg(t, appear, appear + 380)) * (cluster ? 1 + 0.35 * zoomAt(t) : 1)));
        const pinOpacity = curve((t) => (i === 0 ? 1 : clamp(seg(t, appear, appear + 380) * 3)) * dim(t));
        const ringOpacity = curve((t) => (seg(t, appear, appear + 380) >= 1 ? 0.35 * dim(t) : 0));
        const ph = p.phase;
        const ringGrow = loop.interpolate({ inputRange: [0, 1 - ph, Math.min(1, 1 - ph + 0.001), 1], outputRange: [1 + ph * 2.6, 3.6, 1, 1 + ph * 2.6] });
        const ringFade = loop.interpolate({ inputRange: [0, 1 - ph, Math.min(1, 1 - ph + 0.001), 1], outputRange: [1 - ph, 0, 1, 1 - ph] });
        return (
          <View key={i} style={StyleSheet.absoluteFill}>
            <Animated.View style={[styles.ringWrap, { opacity: ringOpacity, transform: [{ translateX: tx }, { translateY: ty }] }]}>
              <Animated.View style={[styles.ring, { opacity: ringFade, transform: [{ scale: ringGrow }] }]} />
            </Animated.View>
            <Animated.View style={[styles.pin, { opacity: pinOpacity, transform: [{ translateX: tx }, { translateY: ty }, { scale: pinScale }] }]} />
            {p.bubble ? (
              <Animated.View
                style={[
                  styles.bubble,
                  {
                    opacity: curve((t) => clamp(seg(t, appear + 200, appear + 560) * 3) * dim(t)),
                    transform: [
                      { translateX: curve((t) => X(t) + 7) },
                      { translateY: curve((t) => Y(t) - 30 - (cluster ? 8 * zoomAt(t) : 0)) },
                      { scale: curve((t) => pop(seg(t, appear + 200, appear + 560)) * (cluster ? 1 + 0.45 * zoomAt(t) : 1)) },
                    ],
                  },
                ]}
              >
                {[0, 1, 2].map((j) => (
                  <Animated.View key={j} style={[styles.dot, { transform: [{ translateY: typing(j) }] }]} />
                ))}
                <View style={styles.tail} />
              </Animated.View>
            ) : null}
          </View>
        );
      })}

      </View>
      ) : null}

      <Animated.Image
        key="logo"
        source={require("../assets/splash-d.png")}
        // iOS shows defaultSource synchronously: no blank frame before the D.
        defaultSource={require("../assets/splash-d.png")}
        style={{ position: "absolute", left: C.x - LOGO / 2, top: C.y - LOGO / 2, width: LOGO, height: LOGO, opacity: logoOpacity }}
        resizeMode="contain"
        onLoad={() => {
          loaded.current = true;
          start();
        }}
      />
      {play ? <Animated.View key="shade" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: shade }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  street: { position: "absolute", backgroundColor: INK, opacity: 0.09 },
  major: { opacity: 0.22 },
  avenue: { position: "absolute", height: 2, backgroundColor: INK, opacity: 0.28 },
  river: { position: "absolute", height: 26, borderRadius: 13, backgroundColor: "#E2DACA", transform: [{ rotate: "38deg" }] },
  park: { position: "absolute", borderRadius: 3, backgroundColor: "#E7E0D0" },
  pin: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: INK,
    borderWidth: 2.5,
    borderColor: PAPER,
  },
  ringWrap: { position: "absolute", left: 0, top: 0, width: 12, height: 12 },
  ring: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: INK },
  bubble: {
    position: "absolute",
    left: 0,
    top: 0,
    height: 20,
    paddingHorizontal: 7,
    borderRadius: 10,
    backgroundColor: INK,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: PAPER },
  tail: {
    position: "absolute",
    left: 4,
    bottom: -4,
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderTopColor: INK,
    borderRightWidth: 6,
    borderRightColor: "transparent",
  },
});
