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
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { T } from "@/components/T";
import { useReduceMotion } from "@/lib/motion";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Atmospheric concentric horizon arcs with subtle radial warmth and compass ticks. */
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
    opacity: 0.28 + pulse.value * 0.12,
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
          <RadialGradient id="horizonGlow" cx="50%" cy="54%" r="48%">
            <Stop offset="0" stopColor="#FFD2A3" stopOpacity="0.32" />
            <Stop offset="0.55" stopColor="#F28C38" stopOpacity="0.08" />
            <Stop offset="1" stopColor="#120B0C" stopOpacity="0" />
          </RadialGradient>
          <SvgLinearGradient id="ringFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFE4C7" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#FFE4C7" stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>
        <Circle cx="220" cy="184" r="190" fill="url(#horizonGlow)" />
        <Circle cx="220" cy="184" r="108" stroke="url(#ringFade)" strokeWidth="1" fill="none" />
        <Circle cx="220" cy="184" r="146" stroke="url(#ringFade)" strokeWidth="0.9" fill="none" strokeDasharray="3 8" />
        <Circle cx="220" cy="184" r="186" stroke="url(#ringFade)" strokeWidth="0.8" fill="none" />
        {/* Delicate cardinal tick marks */}
        {[0, 45, 90, 135, 180].map((deg) => {
          const rad = ((deg - 180) * Math.PI) / 180;
          const x1 = 220 + Math.cos(rad) * 141;
          const y1 = 184 + Math.sin(rad) * 141;
          const x2 = 220 + Math.cos(rad) * 151;
          const y2 = 184 + Math.sin(rad) * 151;
          return <Line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFE4C7" strokeWidth={1} opacity={0.45} />;
        })}
      </Svg>
    </Animated.View>
  );
}

/**
 * Editorial SVG arc charting the narrative:
 * Stuck -> Clarity -> One step -> Momentum, with shaded area fill and aligned labels.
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
    { x: 26, y: 50, label: "Stuck" },
    { x: 114, y: 39, label: "Clarity" },
    { x: 204, y: 25, label: "One step" },
    { x: 294, y: 12, label: "Momentum" },
  ];

  const mainPath = "M 26 50 C 72 48, 86 43, 114 39 C 148 34, 174 29, 204 25 C 238 20, 266 15, 294 12";
  const areaPath = `${mainPath} L 294 60 L 26 60 Z`;

  return (
    <View style={{ gap: 6 }}>
      <Svg width="100%" height={66} viewBox="0 0 320 66" preserveAspectRatio="xMidYMid meet">
        <Defs>
          <SvgLinearGradient id="momentumGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="rgba(255, 224, 194, 0.4)" />
            <Stop offset="0.45" stopColor="#F29A44" />
            <Stop offset="1" stopColor="#FFE4C7" />
          </SvgLinearGradient>
          <SvgLinearGradient id="momentumArea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFB37A" stopOpacity="0.24" />
            <Stop offset="1" stopColor="#FFB37A" stopOpacity="0.01" />
          </SvgLinearGradient>
        </Defs>

        {/* Subtle horizon baseline */}
        <Line x1={16} y1={60} x2={304} y2={60} stroke="rgba(255, 232, 212, 0.16)" strokeWidth={1} />
        {/* Soft area wash under curve */}
        <Path d={areaPath} fill="url(#momentumArea)" />

        {/* Vertical guide pins for each milestone */}
        {nodes.map((node, idx) => (
          <Line
            key={"pin-" + node.label}
            x1={node.x}
            y1={node.y + 4}
            x2={node.x}
            y2={60}
            stroke="rgba(255, 232, 212, 0.16)"
            strokeWidth={1}
            strokeDasharray="2 3"
            opacity={idx <= activeStep ? 1 : 0.4}
          />
        ))}

        {/* Crisp drawn progress arc */}
        <AnimatedPath
          d={mainPath}
          stroke="url(#momentumGrad)"
          strokeWidth={2.75}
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
                <>
                  <Circle cx={node.x} cy={node.y} r={11} fill="#FFB37A" opacity={0.22} />
                  <Circle cx={node.x} cy={node.y} r={7.5} fill="#F28C38" opacity={0.35} />
                </>
              ) : null}
              <AnimatedCircle
                cx={node.x}
                cy={node.y}
                r={isCurrent ? 5.2 : 4.2}
                fill={lit ? "#FFE4C7" : "rgba(255, 232, 212, 0.25)"}
                stroke={lit ? "#F28C38" : "rgba(255, 232, 212, 0.35)"}
                strokeWidth={lit ? 2 : 1}
              />
            </G>
          );
        })}
      </Svg>

      {/* Aligned text labels */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 2 }}>
        {nodes.map((node, idx) => (
          <T
            key={node.label}
            size={11}
            weight={idx === activeStep ? "700" : "500"}
            style={{
              width: idx === 0 ? 52 : idx === nodes.length - 1 ? 74 : 62,
              textAlign: idx === 0 ? "left" : idx === nodes.length - 1 ? "right" : "center",
              color: idx <= activeStep ? "#FFE4C7" : "rgba(255, 232, 212, 0.45)",
              letterSpacing: 0.3,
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
 * Refined 3D-layered transformation diagram:
 * Stacked messy goal cards resolve smoothly into 3 ascending perspective stepping-stone discs.
 */
export function OverwhelmToClaritySvg({ compact = false }: { compact?: boolean }) {
  const height = compact ? 78 : 98;
  return (
    <Svg width="100%" height={height} viewBox="0 0 320 98" preserveAspectRatio="xMidYMid meet">
      <Defs>
        <SvgLinearGradient id="arrowWarm" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="rgba(255, 198, 148, 0.25)" />
          <Stop offset="1" stopColor="#FFB37A" />
        </SvgLinearGradient>
        <SvgLinearGradient id="stoneTop1" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFB37A" />
          <Stop offset="1" stopColor="#F28C38" />
        </SvgLinearGradient>
        <SvgLinearGradient id="stoneTop2" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="rgba(255, 214, 178, 0.72)" />
          <Stop offset="1" stopColor="rgba(242, 140, 56, 0.45)" />
        </SvgLinearGradient>
      </Defs>

      {/* Left: overlapping tilted stack of unfinished "big goal" thoughts */}
      <G>
        <Ellipse cx={58} cy={78} rx={36} ry={5} fill="rgba(0,0,0,0.28)" />
        <G transform="rotate(-11 54 48)">
          <Rect x={24} y={32} width={60} height={32} rx={8} fill="rgba(255, 224, 194, 0.12)" stroke="rgba(255, 224, 194, 0.24)" strokeWidth={1} />
        </G>
        <G transform="rotate(8 60 44)">
          <Rect x={30} y={26} width={60} height={32} rx={8} fill="rgba(255, 200, 154, 0.16)" stroke="rgba(255, 224, 194, 0.3)" strokeWidth={1} />
        </G>
        <Rect x={28} y={33} width={60} height={32} rx={8} fill="rgba(34, 20, 20, 0.85)" stroke="rgba(255, 224, 194, 0.45)" strokeWidth={1.1} />
        <Rect x={36} y={42} width={30} height={3.5} rx={1.75} fill="rgba(255, 224, 194, 0.65)" />
        <Rect x={36} y={49} width={44} height={3} rx={1.5} fill="rgba(255, 224, 194, 0.35)" />
        <Rect x={36} y={55} width={22} height={3} rx={1.5} fill="rgba(255, 224, 194, 0.25)" />
      </G>

      {/* Center: clean tapered connector arrow */}
      <Path d="M 106 49 L 146 49" stroke="url(#arrowWarm)" strokeWidth={2.2} strokeLinecap="round" />
      <Path
        d="M 140 42 L 148 49 L 140 56"
        stroke="#FFB37A"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Right: 3 ascending 3D perspective stepping stones */}
      <Path
        d="M 184 68 C 206 68, 214 54, 236 54 C 258 54, 266 36, 288 36"
        stroke="rgba(255, 198, 148, 0.45)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="4 4"
        fill="none"
      />

      {/* Stone 1 (today — active glow) */}
      <Ellipse cx={184} cy={76} rx={16} ry={5} fill="rgba(0,0,0,0.3)" />
      <Path d="M 166 68 A 18 7 0 0 0 202 68 L 202 72 A 18 7 0 0 1 166 72 Z" fill="#B85D1A" />
      <Ellipse cx={184} cy={68} rx={18} ry={7} fill="url(#stoneTop1)" />
      <Circle cx={184} cy={68} r={3.5} fill="#FFF7F0" />

      {/* Stone 2 */}
      <Ellipse cx={236} cy={62} rx={15} ry={4.5} fill="rgba(0,0,0,0.25)" />
      <Path d="M 220 54 A 16 6.5 0 0 0 252 54 L 252 58 A 16 6.5 0 0 1 220 58 Z" fill="rgba(184, 93, 26, 0.55)" />
      <Ellipse cx={236} cy={54} rx={16} ry={6.5} fill="url(#stoneTop2)" stroke="rgba(255, 224, 194, 0.5)" strokeWidth={1} />

      {/* Stone 3 */}
      <Ellipse cx={288} cy={44} rx={14} ry={4} fill="rgba(0,0,0,0.2)" />
      <Path d="M 273 36 A 15 6 0 0 0 303 36 L 303 40 A 15 6 0 0 1 273 40 Z" fill="rgba(255, 224, 194, 0.14)" />
      <Ellipse cx={288} cy={36} rx={15} ry={6} fill="rgba(255, 224, 194, 0.22)" stroke="rgba(255, 224, 194, 0.55)" strokeWidth={1} />
    </Svg>
  );
}
