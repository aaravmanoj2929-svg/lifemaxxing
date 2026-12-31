import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { cssInterop } from "nativewind";

import { tempo, useReduceMotion } from "@/lib/motion";

type Props = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

const AnimatedPressable = cssInterop(Animated.createAnimatedComponent(Pressable), { className: "style" });

/** A short, accessible spring response shared by tappable rows, buttons, and cards. */
export function PressScale({ style, onPressIn, onPressOut, scaleTo = 0.97, ...props }: Props) {
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        onPressIn?.(event);
        scale.value = reduceMotion ? 1 : withSpring(scaleTo, { dampingRatio: 0.82, duration: tempo.press });
      }}
      onPressOut={(event) => {
        onPressOut?.(event);
        scale.value = reduceMotion ? 1 : withSpring(1, { dampingRatio: 0.82, duration: tempo.press });
      }}
      style={[style, animatedStyle]}
    />
  );
}
