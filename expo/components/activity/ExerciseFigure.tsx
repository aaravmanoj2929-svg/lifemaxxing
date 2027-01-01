import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Path } from "react-native-svg";

import type { FigureKind } from "@/lib/activity-guide-types";
import { useReduceMotion } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";

type Props = {
  kind: FigureKind;
  size?: number;
  active?: boolean;
};

/** Simple, calm geometric exercise figure with gentle Reanimated motion. Static under Reduce Motion. */
export function ExerciseFigure({ kind, size = 104, active = true }: Props) {
  const c = useThemeColors();
  const still = useReduceMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (still || !active) {
      cancelAnimation(t);
      t.value = 0;
      return;
    }
    const dur = kind === "run" ? 450 : kind === "walk" ? 700 : kind === "plank" ? 1800 : 1200;
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: dur, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: dur, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(t);
  }, [active, kind, still, t]);

  const animStyle = useAnimatedStyle(() => {
    switch (kind) {
      case "squat":
        return { transform: [{ translateY: t.value * 9 }, { scaleY: 1 - t.value * 0.08 }] };
      case "pushup":
        return { transform: [{ translateY: t.value * 8 }] };
      case "plank":
        return { transform: [{ scale: 1 + t.value * 0.02 }] };
      case "walk":
        return { transform: [{ translateX: (t.value - 0.5) * 8 }, { translateY: -Math.abs(t.value - 0.5) * 4 }] };
      case "run":
        return { transform: [{ translateX: (t.value - 0.5) * 12 }, { translateY: -Math.abs(t.value - 0.5) * 7 }] };
      case "catcow":
        return { transform: [{ scaleY: 0.96 + t.value * 0.08 }, { translateY: (0.5 - t.value) * 3 }] };
      case "reach":
        return { transform: [{ translateY: -t.value * 7 }] };
      case "balance":
        return { transform: [{ rotate: `${(t.value - 0.5) * 6}deg` }] };
      case "stretch":
        return { transform: [{ translateX: (t.value - 0.5) * 5 }] };
      case "armcircle":
        return { transform: [{ rotate: `${(t.value - 0.5) * 12}deg` }] };
      case "toss":
        return { transform: [{ translateY: -t.value * 6 }] };
      default:
        return {};
    }
  });

  const stroke = c.primary;
  const muted = c.mutedForeground;
  const sw = 4;

  const drawFigure = () => {
    switch (kind) {
      case "squat":
        return (
          <>
            <Line x1={16} y1={88} x2={84} y2={88} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={50} cy={28} r={7.5} fill={stroke} />
            <Line x1={50} y1={36} x2={44} y2={58} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={48} y1={42} x2={68} y2={48} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={44} y1={58} x2={60} y2={66} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={60} y1={66} x2={52} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={44} y1={58} x2={34} y2={70} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.6} />
            <Line x1={34} y1={70} x2={40} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.6} />
          </>
        );
      case "pushup":
        return (
          <>
            <Line x1={12} y1={78} x2={88} y2={78} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={28} cy={46} r={6.5} fill={stroke} />
            <Line x1={33} y1={51} x2={80} y2={74} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={38} y1={54} x2={34} y2={76} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={38} y1={54} x2={45} y2={76} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.55} />
          </>
        );
      case "plank":
        return (
          <>
            <Line x1={12} y1={76} x2={88} y2={76} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={24} cy={52} r={6.5} fill={stroke} />
            <Line x1={30} y1={55} x2={82} y2={70} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={34} y1={57} x2={34} y2={74} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={26} y1={74} x2={38} y2={74} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          </>
        );
      case "catcow":
        return (
          <>
            <Line x1={14} y1={80} x2={86} y2={80} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={26} cy={46} r={6.5} fill={stroke} />
            <Path d="M 32 50 Q 52 34 70 54" stroke={stroke} strokeWidth={sw} fill="none" strokeLinecap="round" />
            <Line x1={34} y1={52} x2={32} y2={78} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={70} y1={54} x2={72} y2={78} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          </>
        );
      case "balance":
        return (
          <>
            <Line x1={20} y1={88} x2={80} y2={88} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={50} cy={22} r={7.5} fill={stroke} />
            <Line x1={50} y1={30} x2={50} y2={58} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={30} y1={40} x2={70} y2={40} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={58} x2={50} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={58} x2={64} y2={66} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.75} />
            <Line x1={64} y1={66} x2={55} y2={74} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.75} />
          </>
        );
      case "reach":
        return (
          <>
            <Line x1={20} y1={88} x2={80} y2={88} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={50} cy={30} r={7.5} fill={stroke} />
            <Line x1={50} y1={38} x2={50} y2={64} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={44} x2={38} y2={16} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={44} x2={62} y2={16} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={64} x2={42} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={64} x2={58} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          </>
        );
      case "armcircle":
        return (
          <>
            <Circle cx={50} cy={50} r={28} stroke={muted} strokeWidth={1.75} strokeDasharray="5 5" fill="none" opacity={0.55} />
            <Circle cx={50} cy={28} r={7.5} fill={stroke} />
            <Line x1={50} y1={36} x2={50} y2={64} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={26} y1={44} x2={74} y2={44} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={64} x2={42} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={50} y1={64} x2={58} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          </>
        );
      case "stretch":
        return (
          <>
            <Line x1={16} y1={88} x2={84} y2={88} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={44} cy={26} r={7.5} fill={stroke} />
            <Line x1={46} y1={34} x2={52} y2={60} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={48} y1={42} x2={68} y2={38} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={52} y1={60} x2={34} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={52} y1={60} x2={68} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          </>
        );
      case "toss":
        return (
          <>
            <Line x1={18} y1={88} x2={82} y2={88} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Path d="M 64 42 Q 72 16 80 34" stroke={muted} strokeWidth={1.75} strokeDasharray="3 4" fill="none" />
            <Circle cx={74} cy={20} r={4.5} fill={stroke} opacity={0.85} />
            <Circle cx={44} cy={30} r={7.5} fill={stroke} />
            <Line x1={44} y1={38} x2={44} y2={64} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={44} y1={46} x2={64} y2={42} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={44} y1={46} x2={30} y2={58} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.65} />
            <Line x1={44} y1={64} x2={36} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={44} y1={64} x2={52} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          </>
        );
      case "run":
        return (
          <>
            <Line x1={14} y1={88} x2={86} y2={88} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={56} cy={24} r={7.5} fill={stroke} />
            <Line x1={54} y1={32} x2={46} y2={56} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={51} y1={40} x2={70} y2={42} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={51} y1={40} x2={32} y2={48} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.65} />
            <Line x1={46} y1={56} x2={64} y2={68} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={64} y1={68} x2={58} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={46} y1={56} x2={26} y2={76} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.65} />
          </>
        );
      case "walk":
      default:
        return (
          <>
            <Line x1={16} y1={88} x2={84} y2={88} stroke={muted} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
            <Circle cx={50} cy={24} r={7.5} fill={stroke} />
            <Line x1={50} y1={32} x2={49} y2={58} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={49} y1={40} x2={64} y2={52} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={49} y1={40} x2={36} y2={52} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.65} />
            <Line x1={49} y1={58} x2={60} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <Line x1={49} y1={58} x2={36} y2={86} stroke={stroke} strokeWidth={sw} strokeLinecap="round" opacity={0.65} />
          </>
        );
    }
  };

  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: 20,
        backgroundColor: c.secondary,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Animated.View style={animStyle}>
        <Svg width={size * 0.88} height={size * 0.88} viewBox="0 0 100 100">
          {drawFigure()}
        </Svg>
      </Animated.View>
    </View>
  );
}
