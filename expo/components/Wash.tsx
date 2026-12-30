import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { useEffect } from "react";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { useWash } from "@/lib/theme";

/**
 * The full-bleed ground behind a screen: a cool sky settling into warm paper, with a soft ginger light from the
 * top corner. Pass the screen's scroll offset and the light drifts as the page moves. High Contrast draws it flat.
 */
export function Wash({ offset }: { offset?: SharedValue<number> }) {
  const wash = useWash();
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 5200 }), -1, true);
  }, [pulse]);

  const brandMotion = useAnimatedStyle(() => ({
    opacity: 0.62 + pulse.value * 0.14,
    transform: [{ translateX: pulse.value * 18 - 9 }, { translateY: pulse.value * -14 + 7 }, { scale: 1 + pulse.value * 0.08 }],
  }));

  const drift = useAnimatedStyle(() => {
    const y = offset ? offset.value : 0;
    return { transform: [{ translateY: -y * 0.25 }, { scale: 1 + Math.min(Math.max(y, 0), 600) / 2400 }] };
  });
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}>
      <LinearGradient colors={wash.colors} locations={[0, 0.42, 1]} style={StyleSheet.absoluteFill} />
      {wash.flat ? null : (
        <>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, brandMotion]}>
            <LinearGradient
              colors={["#05030288", "#0b060322", "#e66d1f55"]}
              locations={[0, 0.5, 1]}
              start={{ x: 0.05, y: 0 }}
              end={{ x: 0.95, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, drift]}>
          <LinearGradient
            colors={[`${wash.glow}d9`, `${wash.glow}40`, `${wash.glow}00`]}
            locations={[0, 0.45, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.15, y: 0.62 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        </>
      )}
    </View>
  );
}
