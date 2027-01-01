import { useEffect, useRef } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { T } from "@/components/T";
import { useReduceMotion } from "@/lib/motion";
import { useBurnt, useThemeColors } from "@/lib/theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type ArrowDirection = "down-left" | "down-right" | "up-left" | "up-right" | "down" | "up";

type ArrowGeometry = {
  width: number;
  height: number;
  shaft: string;
  head: string;
  length: number;
};

const GEOMETRY: Record<ArrowDirection, ArrowGeometry> = {
  "down-right": {
    width: 68,
    height: 44,
    shaft: "M 6 6 C 24 6, 40 16, 56 35",
    head: "M 45 34 L 57 37 L 55 24",
    length: 78,
  },
  "down-left": {
    width: 68,
    height: 44,
    shaft: "M 62 6 C 44 6, 28 16, 12 35",
    head: "M 23 34 L 11 37 L 13 24",
    length: 78,
  },
  "up-right": {
    width: 68,
    height: 44,
    shaft: "M 6 38 C 24 38, 40 28, 56 9",
    head: "M 45 10 L 57 7 L 55 20",
    length: 78,
  },
  "up-left": {
    width: 68,
    height: 44,
    shaft: "M 62 38 C 44 38, 28 28, 12 9",
    head: "M 23 10 L 11 7 L 13 20",
    length: 78,
  },
  down: {
    width: 34,
    height: 44,
    shaft: "M 18 4 C 13 16, 21 26, 17 37",
    head: "M 9 29 L 17 39 L 25 29",
    length: 48,
  },
  up: {
    width: 34,
    height: 44,
    shaft: "M 18 40 C 13 28, 21 18, 17 7",
    head: "M 9 15 L 17 5 L 25 15",
    length: 48,
  },
};

type Props = {
  label: string;
  direction?: ArrowDirection;
  /** Whether this annotation should be visible and drawn. */
  active: boolean;
  /** Delay before drawing starts, in ms (used so sequential labels appear one at a time). */
  delay?: number;
  /** Alignment within its dedicated annotation band so labels stay clear of cards on iPhone and iPad. */
  align?: "left" | "center" | "right";
  /** Optional tone override. */
  tone?: "primary" | "muted" | "default";
  /** Called once the arrow & label finish drawing (skipped immediately when Reduce Motion is on). */
  onDrawn?: () => void;
};

/**
 * Hand-drawn-style SVG arrow + short editorial note placed in its own annotation slot
 * above or below a card so it never collides with text or interactive controls on any screen width.
 */
export function HandDrawnArrow({
  label,
  direction = "down-right",
  active,
  delay = 0,
  align = "center",
  tone = "primary",
  onDrawn,
}: Props) {
  const still = useReduceMotion();
  const c = useThemeColors();
  const burnt = useBurnt();
  const stroke = tone === "muted" ? c.mutedForeground : tone === "default" ? c.foreground : burnt;
  const g = GEOMETRY[direction];

  const shaftProgress = useSharedValue(active && still ? 1 : 0);
  const headOpacity = useSharedValue(active && still ? 1 : 0);
  const labelOpacity = useSharedValue(active && still ? 1 : 0);
  const labelShift = useSharedValue(active && still ? 0 : direction.startsWith("up") ? 6 : -6);
  const notified = useRef(false);

  useEffect(() => {
    if (!active) {
      notified.current = false;
      shaftProgress.value = 0;
      headOpacity.value = 0;
      labelOpacity.value = 0;
      labelShift.value = direction.startsWith("up") ? 6 : -6;
      return;
    }
    if (still) {
      shaftProgress.value = 1;
      headOpacity.value = 1;
      labelOpacity.value = 1;
      labelShift.value = 0;
      if (onDrawn && !notified.current) {
        notified.current = true;
        onDrawn();
      }
      return;
    }
    labelOpacity.value = withDelay(delay, withTiming(1, { duration: 240, easing: Easing.out(Easing.quad) }));
    labelShift.value = withDelay(delay, withSpring(0, { dampingRatio: 1, duration: 320 }));
    shaftProgress.value = withDelay(
      delay + 120,
      withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }),
    );
    headOpacity.value = withDelay(delay + 460, withTiming(1, { duration: 160 }));
    if (onDrawn && !notified.current) {
      const t = setTimeout(() => {
        if (!notified.current) {
          notified.current = true;
          onDrawn();
        }
      }, delay + 580);
      return () => clearTimeout(t);
    }
  }, [active, delay, direction, headOpacity, labelOpacity, labelShift, onDrawn, shaftProgress, still]);

  const shaftProps = useAnimatedProps(() => ({
    strokeDashoffset: g.length * (1 - shaftProgress.value),
    opacity: shaftProgress.value > 0.01 ? 1 : 0,
  }));
  const headProps = useAnimatedProps(() => ({
    opacity: headOpacity.value,
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: labelOpacity.value,
    transform: [{ translateY: labelShift.value }],
  }));

  const isUp = direction.startsWith("up");
  const isRightText = align === "right" || direction === "down-left" || direction === "up-left";
  const justify = align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center";

  const note = (
    <Animated.View style={[{ flexShrink: 1, maxWidth: 260 }, labelStyle]}>
      <T
        size={17}
        serif
        italic
        style={{
          color: tone === "muted" ? c.mutedForeground : tone === "default" ? c.foreground : burnt,
          textAlign: align === "center" ? "center" : isRightText ? "right" : "left",
          textShadowColor: "rgba(0,0,0,0.45)",
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 4,
        }}
      >
        {label}
      </T>
    </Animated.View>
  );

  const svg = (
    <View style={{ width: g.width, height: g.height, flexShrink: 0 }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={g.width} height={g.height} viewBox={`0 0 ${g.width} ${g.height}`}>
        <AnimatedPath
          d={g.shaft}
          fill="none"
          stroke={stroke}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${g.length} ${g.length}`}
          animatedProps={shaftProps}
        />
        <AnimatedPath
          d={g.head}
          fill="none"
          stroke={stroke}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={headProps}
        />
      </Svg>
    </View>
  );

  if (direction === "down" || direction === "up") {
    return (
      <View
        style={{
          alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
          gap: 2,
          paddingVertical: 4,
          minHeight: 68,
        }}
      >
        {isUp ? (
          <>
            {svg}
            {note}
          </>
        ) : (
          <>
            {note}
            {svg}
          </>
        )}
      </View>
    );
  }

  return (
    <View
      style={{
        flexDirection: isRightText ? "row-reverse" : "row",
        alignItems: isUp ? "flex-end" : "center",
        justifyContent: justify,
        gap: 6,
        paddingVertical: 4,
        minHeight: 48,
      }}
    >
      {note}
      {svg}
    </View>
  );
}

const BURST_DOTS = [
  { angle: -90, dist: 34, r: 4 },
  { angle: -42, dist: 40, r: 3.2 },
  { angle: 8, dist: 36, r: 3.6 },
  { angle: 54, dist: 32, r: 2.8 },
  { angle: 122, dist: 34, r: 3 },
  { angle: 170, dist: 38, r: 3.6 },
  { angle: -138, dist: 36, r: 3.2 },
];

/** Gentle, restrained celebratory burst when the user ticks off the sample step on Slide 4. */
export function StoryBurst({ trigger }: { trigger: number }) {
  const still = useReduceMotion();
  const c = useThemeColors();
  const burnt = useBurnt();
  const p = useSharedValue(0);

  useEffect(() => {
    if (!trigger || still) {
      p.value = 0;
      return;
    }
    p.value = 0;
    p.value = withSequence(
      withTiming(1, { duration: 540, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 1 }),
    );
  }, [p, still, trigger]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: p.value > 0 ? (p.value < 0.72 ? 1 : (1 - p.value) / 0.28) : 0,
  }));

  if (still) return null;

  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: "absolute",
          top: -26,
          left: -26,
          width: 96,
          height: 96,
          zIndex: 5,
        },
        containerStyle,
      ]}
    >
      <Svg width={96} height={96} viewBox="0 0 96 96">
        {BURST_DOTS.map((d, i) => (
          <BurstDot key={i} angle={d.angle} dist={d.dist} radius={d.r} progress={p} color={i % 2 === 0 ? c.primary : burnt} />
        ))}
      </Svg>
    </Animated.View>
  );
}

function BurstDot({
  angle,
  dist,
  radius,
  progress,
  color,
}: {
  angle: number;
  dist: number;
  radius: number;
  progress: ReturnType<typeof useSharedValue<number>>;
  color: string;
}) {
  const rad = (angle * Math.PI) / 180;
  const props = useAnimatedProps(() => ({
    cx: 48 + Math.cos(rad) * dist * progress.value,
    cy: 48 + Math.sin(rad) * dist * progress.value,
    r: radius * (1 - progress.value * 0.45),
    opacity: progress.value > 0 ? 1 - progress.value * 0.7 : 0,
  }));
  return <AnimatedCircle fill={color} animatedProps={props} />;
}
