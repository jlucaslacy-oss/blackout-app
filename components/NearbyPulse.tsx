import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { Image } from "expo-image";

// Onboarding location step (1.0.29, James Dec 8): a real frame of the Danzo
// map from the demo recording (Irving, with its "Example map" line, the same
// picture as the Places v2 ad), with a pulse on the blue "you are here" dot.
// James rejected a drawn map ("se ve hecho con inteligencia artificial").
const MAP = require("../assets/onboarding/location-map.jpg");
const RATIO = 990 / 1073;
// Blue dot position in the picture (fraction of width / height)
const DOT_X = 0.485;
const DOT_Y = 0.77;

export default function NearbyPulse() {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!alive || still) return;
        loop = Animated.loop(
          Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true })
        );
        loop.start();
      });
    return () => {
      alive = false;
      loop?.stop();
    };
  }, [pulse]);

  return (
    <View style={styles.card} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Image source={MAP} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[styles.center, { left: `${DOT_X * 100}%`, top: `${DOT_Y * 100}%` }]}>
        {[0, 0.5].map((offset) => {
          const t = Animated.modulo(Animated.add(pulse, offset), 1);
          return (
            <Animated.View
              key={offset}
              style={[
                styles.ring,
                {
                  opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                  transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 4.5] }) }],
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const DOT = 18;
const styles = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    marginTop: 8,
    aspectRatio: RATIO,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#33302A",
    overflow: "hidden",
    backgroundColor: "#1A1916",
  },
  center: {
    position: "absolute",
    width: DOT,
    height: DOT,
    marginLeft: -DOT / 2,
    marginTop: -DOT / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    borderColor: "#0A84FF",
    backgroundColor: "rgba(10,132,255,0.25)",
  },
});
