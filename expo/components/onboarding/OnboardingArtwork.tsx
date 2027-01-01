import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from "react-native-svg";

import { T } from "@/components/T";
import { useReduceMotion } from "@/lib/motion";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Delicate concentric horizon arcs layered gently behind the onboarding hero. */
export function AmbientRingsSvg() {
  const still = useReduceMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (still) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 7000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [pulse, still]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.22 + pulse.value * 0.1,
    transform: [{ scale: 1 + pulse.value * 0.03 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top: -40,
          left: 0,
          right: 0,
          alignItems: "center",
        },
        style,
      ]}
    >
      <Svg width={440} height={340} viewBox="0 0 440 340">
        <Defs>
          <SvgLinearGradient id="ringFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFE4C7" stopOpacity="0.45" />
            <Stop offset="1" stopColor="#FFE4C7" stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>
        <Circle cx="220" cy="180" r="108" stroke="url(#ringFade)" strokeWidth="1" fill="none" />
        <Circle cx="220" cy="180" r="146" stroke="url(#ringFade)" strokeWidth="0.9" fill="none" strokeDasharray="3 8" />
        <Circle cx="220" cy="180" r="186" stroke="url(#ringFade)" strokeWidth="0.8" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/**
 * Editorial SVG arc charting the emotional narrative:
 * Overwhelmed -> Clarity -> Action -> Progress.
 */
export function MomentumCurveSvg({ activeStep = 3 }: { activeStep?: number }) {
  const still = useReduceMotion();
  const draw = useSharedValue(still ? 1 : 0);

  useEffect(() => {
    if (still) {
      draw.value = 1;
      return;
    }
    draw.value = 0;
    draw.value = withDelay(
      260,
      withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }),
    );
  }, [draw, still]);

  const pathLen = 320;
  const animatedPathProps = useAnimatedProps(() => ({
    strokeDashoffset: pathLen * (1 - draw.value),
  }));

  const nodes = [
    { x: 26, y: 48, label: "Stuck" },
    { x: 114, y: 38, label: "Clarity" },
    { x: 204, y: 24, label: "One step" },
    { x: 294, y: 12, label: "Momentum" },
  ];

  return (
    <View style={{ gap: 6 }}>
      <Svg width="100%" height={60} viewBox="0 0 320 60" preserveAspectRatio="xMidYMid meet">
        <Defs>
          <SvgLinearGradient id="momentumGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="rgba(255, 224, 194, 0.35)" />
            <Stop offset="0.45" stopColor="#F29A44" />
            <Stop offset="1" stopColor="#FFE4C7" />
          </SvgLinearGradient>
        </Defs>
        {/* Subtle tangled-to-straight backdrop guide */}
        <Path
          d="M 10 46 C 18 32, 22 58, 30 48 C 40 36, 48 54, 62 45 C 88 40, 148 34, 204 24 C 248 16, 274 14, 304 12"
          stroke="rgba(255, 232, 212, 0.14)"
          strokeWidth={1.5}
          fill="none"
          strokeDasharray="3 5"
        />
        {/* Crisp drawn progress arc */}
        <AnimatedPath
          d="M 26 48 C 72 48, 86 42, 114 38 C 148 33, 174 28, 204 24 C 238 20, 266 15, 294 12"
          stroke="url(#momentumGrad)"
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={pathLen}
          animatedProps={animatedPathProps}
        />
        {nodes.map((node, idx) => {
          const lit = idx <= activeStep;
          const isCurrent = idx === activeStep;
          return (
            <G key={node.label}>
              {isCurrent ? (
                <Circle
                  cx={node.x}
                  cy={node.y}
                  r={10}
                  fill="#FFB37A"
                  opacity={0.22}
                />
              ) : null}
              <AnimatedCircle
                cx={node.x}
                cy={node.y}
                r={isCurrent ? 5 : 4}
                fill={lit ? "#FFE4C7" : "rgba(255, 232, 212, 0.25)"}
                stroke={lit ? "#F28C38" : "rgba(255, 232, 212, 0.3)"}
                strokeWidth={lit ? 2 : 1}
              />
            </G>
          );
        })}
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 }}>
        {nodes.map((node, idx) => (
          <T
            key={node.label}
            size={11}
            weight={idx === activeStep ? "700" : "500"}
            style={{
              color: idx <= activeStep ? "#FFE4C7" : "rgba(255, 232, 212, 0.45)",
              letterSpacing: 0.4,
            }}
          >
            {node.label}
          </T>
        ))}
      </View>
    </View>
  );
}

/**
 * Custom SVG transformation diagram:
 * A heavy tangled goal cloud unfolds cleanly into small ordered stepping stones.
 */
export function OverwhelmToClaritySvg({ compact = false }: { compact?: boolean }) {
  const height = compact ? 74 : 92;
  return (
    <Svg width="100%" height={height} viewBox="0 0 320 92" preserveAspectRatio="xMidYMid meet">
      <Defs>
        <SvgLinearGradient id="arrowWarm" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="rgba(255, 198, 148, 0.3)" />
          <Stop offset="1" stopColor="#FFB37A" />
        </SvgLinearGradient>
      </Defs>

      {/* Left: tangled "big goal" knot */}
      <G opacity={0.9}>
        <Circle cx={58} cy={46} r={30} fill="rgba(255, 179, 122, 0.08)" stroke="rgba(255, 224, 194, 0.2)" strokeWidth={1} strokeDasharray="3 4" />
        <Path
          d="M 40 48 C 36 30, 62 24, 70 40 C 78 56, 48 68, 42 52 C 36 36, 74 34, 74 48 C 74 62, 46 60, 48 42 C 50 28, 72 32, 66 50"
          stroke="#FFE0C2"
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
          opacity={0.78}
        />
      </G>

      {/* Center: clean unfolding arrow */}
      <Path
        d="M 102 46 L 146 46"
        stroke="url(#arrowWarm)"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M 140 40 L 148 46 L 140 52"
        stroke="#FFB37A"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Right: 3 calm stepping stones ascending smoothly */}
      <Path
        d="M 176 58 C 204 58, 208 46, 232 46 C 256 46, 260 32, 286 32"
        stroke="rgba(255, 179, 122, 0.45)"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
        strokeDasharray="4 4"
      />
      <Circle cx={176} cy={58} r={10} fill="#F28C38" />
      <Circle cx={176} cy={58} r={4} fill="#FFF7F0" />

      <Circle cx={232} cy={46} r={9} fill="rgba(242, 140, 56, 0.35)" stroke="#FFB37A" strokeWidth={1.5} />
      <Circle cx={286} cy={32} r={9} fill="rgba(255, 224, 194, 0.14)" stroke="rgba(255, 224, 194, 0.5)" strokeWidth={1.5} />
    </Svg>
  );
}
