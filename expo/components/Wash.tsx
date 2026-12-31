import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { useReduceMotion } from "@/lib/motion";
import { useWash } from "@/lib/theme";

/**
 * The full-bleed ground behind a screen: a cool sky settling into warm paper, with a soft ginger light from the
 * top corner. Pass the screen's scroll offset and the light drifts as the page moves. High Contrast draws it flat.
 */
export function Wash({ offset }: { offset?: SharedValue<number> }) {
  const wash = useWash();
  const reduceMotion = useReduceMotion();

  const drift = useAnimatedStyle(() => {
    const y = offset && !reduceMotion ? offset.value : 0;
    return { transform: [{ translateY: -y * 0.25 }, { scale: 1 + Math.min(Math.max(y, 0), 600) / 2400 }] };
  }, [reduceMotion]);
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}>
      <LinearGradient colors={wash.colors} locations={[0, 0.42, 1]} style={StyleSheet.absoluteFill} />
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
