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
import Svg, { Circle, Ellipse, G, Line, Path } from "react-native-svg";

import type { FigureKind } from "@/lib/activity-guide-types";
import { useReduceMotion } from "@/lib/motion";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

type Props = {
  kind: FigureKind;
  size?: number;
  active?: boolean;
};

type Pt = [number, number];

/** Tapered athletic limb polygon so figures read as realistic silhouettes instead of sticks. */
function limb(a: Pt, b: Pt, r1: number, r2: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const p1x = a[0] + nx * r1;
  const p1y = a[1] + ny * r1;
  const p2x = b[0] + nx * r2;
  const p2y = b[1] + ny * r2;
  const p3x = b[0] - nx * r2;
  const p3y = b[1] - ny * r2;
  const p4x = a[0] - nx * r1;
  const p4y = a[1] - ny * r1;
  return `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} A ${r2} ${r2} 0 0 0 ${p3x.toFixed(1)} ${p3y.toFixed(1)} L ${p4x.toFixed(1)} ${p4y.toFixed(1)} A ${r1} ${r1} 0 0 0 ${p1x.toFixed(1)} ${p1y.toFixed(1)} Z`;
}

/** Realistic athletic silhouette illustrations with grounded shadows, depth-shaded rear limbs, and calm Reanimated motion. */
export function ExerciseFigure({ kind, size = 104, active = true }: Props) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const still = useReduceMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (still || !active) {
      cancelAnimation(t);
      t.value = 0;
      return;
    }
    const dur = kind === "run" ? 460 : kind === "walk" ? 720 : kind === "plank" ? 1800 : 1250;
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
        return { transform: [{ translateY: t.value * 5 }] };
      case "pushup":
        return { transform: [{ translateY: t.value * 4 }] };
      case "plank":
        return { transform: [{ scale: 1 + t.value * 0.015 }] };
      case "walk":
        return { transform: [{ translateX: (t.value - 0.5) * 5 }, { translateY: -Math.abs(t.value - 0.5) * 2.5 }] };
      case "run":
        return { transform: [{ translateX: (t.value - 0.5) * 7 }, { translateY: -Math.abs(t.value - 0.5) * 4 }] };
      case "catcow":
        return { transform: [{ scaleY: 0.97 + t.value * 0.05 }, { translateY: (0.5 - t.value) * 2 }] };
      case "reach":
        return { transform: [{ translateY: -t.value * 4 }] };
      case "balance":
        return { transform: [{ rotate: `${(t.value - 0.5) * 4}deg` }] };
      case "stretch":
        return { transform: [{ translateX: (t.value - 0.5) * 3 }] };
      case "armcircle":
        return { transform: [{ rotate: `${(t.value - 0.5) * 8}deg` }] };
      case "toss":
        return { transform: [{ translateY: -t.value * 4 }] };
      default:
        return {};
    }
  });

  const body = dark ? "#EFE5DC" : "#2D2520";
  const back = dark ? "#8A7D73" : "#8A7D73";
  const accent = c.primary;
  const muted = c.mutedForeground;
  const shadow = dark ? "rgba(0,0,0,0.34)" : "rgba(0,0,0,0.12)";

  const drawFigure = () => {
    switch (kind) {
      case "squat":
        return (
          <>
            <Ellipse cx={50} cy={88} rx={22} ry={3.5} fill={shadow} />
            <G opacity={0.48}>
              <Path d={limb([43, 56], [56, 65], 5.5, 3.8)} fill={back} />
              <Path d={limb([56, 65], [51, 86], 3.8, 2.8)} fill={back} />
              <Path d={limb([47, 40], [67, 44], 3.4, 2.4)} fill={back} />
            </G>
            <Path d={limb([40, 56], [58, 65], 6.4, 4.4)} fill={body} />
            <Path d={limb([58, 65], [50, 86], 4.4, 3)} fill={body} />
            <Path d="M 46 85 L 59 85 L 59 88 L 46 88 Z" fill={body} />
            <Path d={limb([49, 36], [40, 56], 6.8, 6)} fill={accent} />
            <Path d={limb([49, 38], [71, 44], 3.8, 2.6)} fill={body} />
            <Circle cx={53} cy={24} r={6.8} fill={body} />
          </>
        );
      case "pushup":
        return (
          <>
            <Ellipse cx={50} cy={79} rx={34} ry={3.5} fill={shadow} />
            <G opacity={0.48}>
              <Path d={limb([37, 50], [34, 77], 3.4, 2.4)} fill={back} />
            </G>
            <Path d={limb([56, 61], [82, 74], 5.4, 3.2)} fill={body} />
            <Path d={limb([33, 50], [56, 61], 6.2, 5.2)} fill={accent} />
            <Path d={limb([35, 51], [31, 77], 3.6, 2.6)} fill={body} />
            <Circle cx={24} cy={43} r={6} fill={body} />
          </>
        );
      case "plank":
        return (
          <>
            <Ellipse cx={50} cy={77} rx={35} ry={3.5} fill={shadow} />
            <Path d={limb([55, 62], [82, 71], 5, 3)} fill={body} />
            <Path d={limb([30, 54], [55, 62], 6, 5)} fill={accent} />
            <Path d={limb([32, 56], [30, 74], 3.6, 2.8)} fill={body} />
            <Path d={limb([24, 74], [36, 74], 2.8, 2.4)} fill={body} />
            <Circle cx={22} cy={48} r={6} fill={body} />
          </>
        );
      case "catcow":
        return (
          <>
            <Ellipse cx={50} cy={80} rx={29} ry={3.5} fill={shadow} />
            <Path d={limb([32, 53], [30, 77], 3.5, 2.5)} fill={body} />
            <Path d={limb([68, 56], [66, 77], 4.8, 3.4)} fill={body} />
            <Path d={limb([66, 77], [78, 77], 3, 2.3)} fill={body} />
            <Path d="M 32 51 Q 50 37 68 55" stroke={accent} strokeWidth={11} fill="none" strokeLinecap="round" />
            <Circle cx={23} cy={46} r={5.8} fill={body} />
          </>
        );
      case "balance":
        return (
          <>
            <Ellipse cx={50} cy={88} rx={16} ry={3.2} fill={shadow} />
            <Path d={limb([50, 57], [50, 86], 5.6, 3.2)} fill={body} />
            <Path d={limb([50, 57], [65, 63], 5, 3.5)} fill={back} />
            <Path d={limb([65, 63], [55, 75], 3.5, 2.6)} fill={back} />
            <Path d={limb([50, 34], [50, 57], 7, 5.8)} fill={accent} />
            <Path d={limb([29, 39], [71, 39], 3.4, 2.4)} fill={body} />
            <Circle cx={50} cy={22} r={6.6} fill={body} />
          </>
        );
      case "reach":
        return (
          <>
            <Ellipse cx={50} cy={88} rx={18} ry={3.2} fill={shadow} />
            <Path d={limb([47, 61], [43, 86], 5, 3)} fill={body} />
            <Path d={limb([53, 61], [57, 86], 5, 3)} fill={body} />
            <Path d={limb([50, 38], [50, 61], 7, 5.8)} fill={accent} />
            <Path d={limb([45, 42], [38, 17], 3.6, 2.4)} fill={body} />
            <Path d={limb([55, 42], [62, 17], 3.6, 2.4)} fill={body} />
            <Circle cx={50} cy={27} r={6.5} fill={body} />
          </>
        );
      case "armcircle":
        return (
          <>
            <Ellipse cx={50} cy={88} rx={18} ry={3.2} fill={shadow} />
            <Circle cx={50} cy={46} r={26} stroke={muted} strokeWidth={1.3} strokeDasharray="4 5" fill="none" opacity={0.45} />
            <Path d={limb([47, 61], [43, 86], 5, 3)} fill={body} />
            <Path d={limb([53, 61], [57, 86], 5, 3)} fill={body} />
            <Path d={limb([50, 38], [50, 61], 7, 5.8)} fill={accent} />
            <Path d={limb([26, 43], [74, 43], 3.4, 2.4)} fill={body} />
            <Circle cx={50} cy={27} r={6.5} fill={body} />
          </>
        );
      case "stretch":
        return (
          <>
            <Ellipse cx={50} cy={88} rx={22} ry={3.2} fill={shadow} />
            <Path d={limb([50, 58], [35, 86], 5, 3)} fill={back} />
            <Path d={limb([50, 58], [67, 86], 5.2, 3.2)} fill={body} />
            <Path d={limb([46, 35], [51, 58], 6.8, 5.8)} fill={accent} />
            <Path d={limb([47, 40], [68, 36], 3.5, 2.5)} fill={body} />
            <Circle cx={44} cy={24} r={6.6} fill={body} />
          </>
        );
      case "toss":
        return (
          <>
            <Ellipse cx={46} cy={88} rx={18} ry={3.2} fill={shadow} />
            <Path d="M 65 40 Q 74 16 82 32" stroke={muted} strokeWidth={1.4} strokeDasharray="3 4" fill="none" opacity={0.7} />
            <Circle cx={75} cy={19} r={4.5} fill={accent} />
            <Path d={limb([43, 61], [37, 86], 5, 3)} fill={back} />
            <Path d={limb([46, 61], [53, 86], 5.2, 3)} fill={body} />
            <Path d={limb([44, 38], [45, 61], 6.8, 5.8)} fill={accent} />
            <Path d={limb([45, 44], [65, 40], 3.4, 2.4)} fill={body} />
            <Path d={limb([43, 44], [31, 58], 3.2, 2.3)} fill={back} />
            <Circle cx={44} cy={27} r={6.5} fill={body} />
          </>
        );
      case "run":
        return (
          <>
            <Ellipse cx={48} cy={88} rx={24} ry={3.2} fill={shadow} />
            <G opacity={0.5}>
              <Path d={limb([45, 56], [28, 72], 5.2, 3.6)} fill={back} />
              <Path d={limb([28, 72], [20, 79], 3.6, 2.4)} fill={back} />
              <Path d={limb([50, 39], [31, 46], 3.4, 2.4)} fill={back} />
            </G>
            <Path d={limb([47, 56], [66, 65], 5.8, 4)} fill={body} />
            <Path d={limb([66, 65], [58, 86], 4, 2.8)} fill={body} />
            <Path d="M 56 85 L 67 85 L 67 88 L 56 88 Z" fill={body} />
            <Path d={limb([53, 33], [46, 56], 6.8, 5.6)} fill={accent} />
            <Path d={limb([51, 39], [70, 42], 3.6, 2.5)} fill={body} />
            <Circle cx={57} cy={21} r={6.6} fill={body} />
          </>
        );
      case "walk":
      default:
        return (
          <>
            <Ellipse cx={50} cy={88} rx={21} ry={3.2} fill={shadow} />
            <G opacity={0.5}>
              <Path d={limb([48, 57], [37, 86], 5, 3)} fill={back} />
              <Path d={limb([49, 39], [36, 51], 3.2, 2.3)} fill={back} />
            </G>
            <Path d={limb([50, 57], [60, 86], 5.4, 3.2)} fill={body} />
            <Path d="M 58 85 L 68 85 L 68 88 L 58 88 Z" fill={body} />
            <Path d={limb([50, 35], [49, 57], 6.8, 5.8)} fill={accent} />
            <Path d={limb([50, 39], [64, 52], 3.5, 2.5)} fill={body} />
            <Circle cx={51} cy={23} r={6.6} fill={body} />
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
        <Svg width={size * 0.9} height={size * 0.9} viewBox="0 0 100 100">
          <Line x1={12} y1={88} x2={88} y2={88} stroke={c.border} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
          {drawFigure()}
        </Svg>
      </Animated.View>
    </View>
  );
}
