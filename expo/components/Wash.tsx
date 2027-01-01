import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { useReduceMotion } from "@/lib/motion";
import { useWash } from "@/lib/theme";

/**
 * The full-bleed ground behind a screen: a cool sky settling into warm paper, with a soft light from the top
 * corner in the theme's own glow. Pass the screen's scroll offset and the light drifts as the page moves; it holds
 * still under Reduce Motion. High Contrast draws it flat. `behind` lets it follow the scroll view in the tree, so
 * the native bar still finds the scroll view first.
 */
export function Wash({ offset, behind }: { offset?: SharedValue<number>; behind?: boolean }) {
  const wash = useWash();
  const still = useReduceMotion();

  const drift = useAnimatedStyle(() => {
    const y = offset && !still ? offset.value : 0;
    return { transform: [{ translateY: -y * 0.25 }, { scale: 1 + Math.min(Math.max(y, 0), 600) / 2400 }] };
  });
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: "none" }, behind ? { zIndex: -1 } : null]}>
      <LinearGradient colors={wash.colors as [string, string, ...string[]]} locations={wash.locations as [number, number, ...number[]]} style={StyleSheet.absoluteFill} />
      {wash.flat ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, drift]}>
          <LinearGradient
            colors={[`${wash.glow}d9`, `${wash.glow}40`, `${wash.glow}00`]}
            locations={[0, 0.45, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.15, y: 0.62 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}
