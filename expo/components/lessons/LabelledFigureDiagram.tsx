import { View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Line,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { T } from "@/components/T";
import { computeSquatPose, type Point2D } from "@/lib/lessons/math";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

export type LabelledFigureDiagramProps = {
  depth: number; // 0 (standing) to 100 (bottom)
  highlightCue?: "all" | "stance" | "hinge" | "knees" | "depth";
  showSafetyLine?: boolean;
};

/** Builds a smooth tapered anatomical limb capsule between two joints. */
function limbPath(a: Point2D, b: Point2D, rStart: number, rEnd: number): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const x1 = a.x + nx * rStart;
  const y1 = a.y + ny * rStart;
  const x2 = b.x + nx * rEnd;
  const y2 = b.y + ny * rEnd;
  const x3 = b.x - nx * rEnd;
  const y3 = b.y - ny * rEnd;
  const x4 = a.x - nx * rStart;
  const y4 = a.y - ny * rStart;
  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    `A ${rEnd.toFixed(1)} ${rEnd.toFixed(1)} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)}`,
    `L ${x4.toFixed(1)} ${y4.toFixed(1)}`,
    `A ${rStart.toFixed(1)} ${rStart.toFixed(1)} 0 0 0 ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    "Z",
  ].join(" ");
}

/** Realistic athletic shoe silhouette planted firmly on the floor line. */
function shoePath(heel: Point2D, ankle: Point2D, toe: Point2D, floorY: number): string {
  return [
    `M ${(heel.x - 1).toFixed(1)} ${(floorY - 1).toFixed(1)}`,
    `L ${(toe.x + 2).toFixed(1)} ${(floorY - 1).toFixed(1)}`,
    `Q ${(toe.x + 4).toFixed(1)} ${(floorY - 6).toFixed(1)} ${(toe.x - 3).toFixed(1)} ${(floorY - 8).toFixed(1)}`,
    `L ${(ankle.x + 6).toFixed(1)} ${(ankle.y - 1).toFixed(1)}`,
    `L ${(ankle.x - 7).toFixed(1)} ${(ankle.y + 1).toFixed(1)}`,
    `Q ${(heel.x - 4).toFixed(1)} ${(floorY - 6).toFixed(1)} ${(heel.x - 1).toFixed(1)} ${(floorY - 1).toFixed(1)}`,
    "Z",
  ].join(" ");
}

/**
 * Realistic side-view articulated human figure showing bodyweight squat biomechanics.
 * Sculpted limbs, shaded rear leg/arm for depth, studio floor shadow, chair reference,
 * and collision-free leader-line posture callouts.
 */
export function LabelledFigureDiagram({
  depth,
  highlightCue = "all",
  showSafetyLine = true,
}: LabelledFigureDiagramProps) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const pose = computeSquatPose(depth);
  const a11y = `${pose.phaseLabel} (${Math.round(pose.depth)}% depth). ${pose.activeCue}`;

  const stanceOn = highlightCue === "all" || highlightCue === "stance";
  const hingeOn = highlightCue === "all" || highlightCue === "hinge";
  const kneesOn = highlightCue === "all" || highlightCue === "knees";

  const midFootX = (pose.heel.x + pose.toe.x) / 2;
  const shadowScale = 1 + (pose.depth / 100) * 0.28;
  const bodyTone = dark ? "#F0E6DC" : "#2D2520";
  const backLimb = dark ? "#8F8278" : "#7D6F64";
  const shortsTone = dark ? "#3A312C" : "#443A34";
  const shirtTone = c.primary;
  const shoeSole = dark ? "#D6CAC0" : "#ECE4DA";

  // Subtle horizontal orientation for head/nose profile
  const headLeanDeg = pose.torsoAngleDeg * 0.35;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={a11y}
      className="rounded-card bg-card p-inset"
      style={{ gap: 8, borderWidth: 0.5, borderColor: c.border }}
    >
      <View className="flex-row items-baseline justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
        <T size={12.5} weight="700" tone="primary" style={{ letterSpacing: 1 }}>
          SIDE VIEW · {pose.phaseLabel.toUpperCase()}
        </T>
        <T size={12.5} tone="muted" tabular>
          Knee {pose.kneeAngleDeg}°
        </T>
      </View>

      <Svg width="100%" height={238} viewBox="0 0 288 232">
        <Defs>
          <SvgLinearGradient id="squatFloor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.secondary} stopOpacity="0.95" />
            <Stop offset="1" stopColor={c.card} stopOpacity="0" />
          </SvgLinearGradient>
          <SvgLinearGradient id="squatBackdrop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.secondary} stopOpacity="0.45" />
            <Stop offset="1" stopColor={c.secondary} stopOpacity="0.06" />
          </SvgLinearGradient>
          <SvgLinearGradient id="shirtGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={shirtTone} stopOpacity="1" />
            <Stop offset="1" stopColor={shirtTone} stopOpacity="0.82" />
          </SvgLinearGradient>
        </Defs>

        {/* Subtle studio wall backdrop panel */}
        <Rect x={8} y={6} width={272} height={pose.floorY - 6} rx={14} fill="url(#squatBackdrop)" />

        {/* Subtle floor surface band */}
        <Rect x={8} y={pose.floorY} width={272} height={30} rx={4} fill="url(#squatFloor)" />
        <Line x1={16} y1={pose.floorY} x2={272} y2={pose.floorY} stroke={c.border} strokeWidth={1.5} strokeLinecap="round" />

        {/* Faint chair reference outline behind hips ("sit back toward a chair") */}
        <G opacity={0.18 + (pose.depth / 100) * 0.28}>
          <Path
            d={`M 66 108 L 66 ${pose.floorY} M 66 152 L 96 152 L 96 ${pose.floorY}`}
            stroke={c.mutedForeground}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="3 4"
            fill="none"
          />
        </G>

        {/* Vertical mid-foot balance plumb line */}
        {showSafetyLine ? (
          <Line
            x1={midFootX}
            y1={18}
            x2={midFootX}
            y2={pose.floorY}
            stroke={c.primary}
            strokeWidth={1.2}
            strokeDasharray="3 5"
            opacity={0.35}
          />
        ) : null}

        {/* Grounded contact shadow expanding smoothly as hips lower */}
        <Ellipse
          cx={midFootX - 6 * (pose.depth / 100)}
          cy={pose.floorY + 1}
          rx={28 * shadowScale}
          ry={5}
          fill="#000000"
          opacity={dark ? 0.36 : 0.14}
        />

        {/* BACK ARM (offset slightly forward/behind for subtle depth) */}
        <G opacity={0.5}>
          <Path d={limbPath({ x: pose.shoulder.x + 5, y: pose.shoulder.y + 4 }, { x: pose.elbow.x + 6, y: pose.elbow.y - 3 }, 5.5, 4.5)} fill={backLimb} />
          <Path d={limbPath({ x: pose.elbow.x + 6, y: pose.elbow.y - 3 }, { x: pose.hand.x + 6, y: pose.hand.y - 3 }, 4.5, 3.4)} fill={backLimb} />
        </G>

        {/* BACK LEG (shaded for authentic 3D side-view separation) */}
        <G opacity={0.55}>
          <Path d={limbPath({ x: pose.hip.x + 6, y: pose.hip.y - 2 }, pose.backKnee, 9.5, 6.5)} fill={backLimb} />
          <Path d={limbPath(pose.backKnee, pose.backAnkle, 6.5, 4.4)} fill={backLimb} />
          <Path d={shoePath({ x: pose.backAnkle.x - 10, y: pose.floorY - 2 }, pose.backAnkle, pose.backToe, pose.floorY)} fill={backLimb} />
        </G>

        {/* FRONT LEG: sculpted calf/shin + athletic shoe + thigh/quad */}
        <Path d={limbPath(pose.knee, pose.ankle, 7.6, 4.9)} fill={bodyTone} />
        <Path d={limbPath(pose.hip, pose.knee, 11.4, 7.6)} fill={bodyTone} />
        {/* Athletic shorts overlapping hip to mid-thigh */}
        <Path
          d={limbPath(
            pose.hip,
            { x: pose.hip.x + (pose.knee.x - pose.hip.x) * 0.56, y: pose.hip.y + (pose.knee.y - pose.hip.y) * 0.56 },
            11.8,
            9.2,
          )}
          fill={shortsTone}
        />
        {/* Front sneaker + bright midsole */}
        <Path d={shoePath(pose.heel, pose.ankle, pose.toe, pose.floorY)} fill={bodyTone} />
        <Line
          x1={pose.heel.x - 1}
          y1={pose.floorY - 2}
          x2={pose.toe.x + 1}
          y2={pose.floorY - 2}
          stroke={shoeSole}
          strokeWidth={2.5}
          strokeLinecap="round"
        />

        {/* TORSO: sculpted athletic jersey/shirt tapering naturally shoulder -> waist */}
        <Path d={limbPath(pose.shoulder, pose.hip, 11.5, 10.2)} fill="url(#shirtGrad)" />

        {/* Subtle neutral-spine indicator running along the back edge */}
        <Line
          x1={pose.hip.x - 11}
          y1={pose.hip.y - 3}
          x2={pose.shoulder.x - 11}
          y2={pose.shoulder.y + 4}
          stroke={hingeOn ? c.primary : c.mutedForeground}
          strokeWidth={hingeOn ? 2.2 : 1.2}
          strokeDasharray="3 3"
          opacity={hingeOn ? 0.8 : 0.3}
        />

        {/* NECK & SIDE-PROFILE HEAD */}
        <Path d={limbPath(pose.shoulder, pose.neck, 5.2, 4.4)} fill={bodyTone} />
        <G transform={`rotate(${headLeanDeg.toFixed(1)} ${pose.head.x.toFixed(1)} ${pose.head.y.toFixed(1)})`}>
          {/* Cranium */}
          <Circle cx={pose.head.x} cy={pose.head.y} r={10.5} fill={bodyTone} />
          {/* Subtle nose/brow profile facing forward */}
          <Path
            d={`M ${(pose.head.x + 8.5).toFixed(1)} ${(pose.head.y - 2).toFixed(1)} L ${(pose.head.x + 12.2).toFixed(1)} ${(pose.head.y + 1.5).toFixed(1)} L ${(pose.head.x + 8.2).toFixed(1)} ${(pose.head.y + 4).toFixed(1)} Z`}
            fill={bodyTone}
          />
          {/* Subtle eye dot reinforcing neutral forward gaze */}
          <Circle cx={pose.head.x + 6} cy={pose.head.y - 1.5} r={1.3} fill={c.card} />
          {/* Subtle hair cap */}
          <Path
            d={`M ${(pose.head.x - 9.5).toFixed(1)} ${(pose.head.y - 1).toFixed(1)} A 10 10 0 0 1 ${(pose.head.x + 6).toFixed(1)} ${(pose.head.y - 8).toFixed(1)} Q ${(pose.head.x - 2).toFixed(1)} ${(pose.head.y - 10).toFixed(1)} ${(pose.head.x - 9.5).toFixed(1)} ${(pose.head.y - 1).toFixed(1)} Z`}
            fill={shortsTone}
          />
        </G>

        {/* FRONT ARM: shoulder -> elbow -> forearm -> hand */}
        <Path d={limbPath({ x: pose.shoulder.x + 1, y: pose.shoulder.y + 4 }, pose.elbow, 6.2, 4.9)} fill={bodyTone} />
        <Path d={limbPath(pose.elbow, pose.hand, 4.9, 3.6)} fill={bodyTone} />
        <Circle cx={pose.hand.x + 1.5} cy={pose.hand.y} r={4} fill={bodyTone} />
        {/* Short sleeve cuff */}
        <Path
          d={limbPath(
            { x: pose.shoulder.x + 1, y: pose.shoulder.y + 4 },
            { x: pose.shoulder.x + (pose.elbow.x - pose.shoulder.x) * 0.44, y: pose.shoulder.y + 4 + (pose.elbow.y - (pose.shoulder.y + 4)) * 0.44 },
            7,
            6,
          )}
          fill={shirtTone}
        />

        {/* Delicate joint anchor markers for anatomical readability */}
        <Circle cx={pose.hip.x} cy={pose.hip.y} r={3.5} fill={c.card} stroke={hingeOn ? c.primary : c.mutedForeground} strokeWidth={1.8} />
        <Circle cx={pose.knee.x} cy={pose.knee.y} r={3.5} fill={c.card} stroke={kneesOn ? c.primary : c.mutedForeground} strokeWidth={1.8} />
        <Circle cx={pose.ankle.x} cy={pose.ankle.y} r={3} fill={c.card} stroke={stanceOn ? c.primary : c.mutedForeground} strokeWidth={1.6} />

        {/* Clean leader-line posture callouts placed in quiet outer margins (zero overlaps!) */}
        {/* 1. Flat back (upper-left) */}
        <Line
          x1={72}
          y1={Math.max(36, pose.shoulder.y + 10)}
          x2={pose.shoulder.x - 14}
          y2={pose.shoulder.y + 16}
          stroke={hingeOn ? c.primary : c.border}
          strokeWidth={1}
        />
        <Circle cx={pose.shoulder.x - 14} cy={pose.shoulder.y + 16} r={2} fill={hingeOn ? c.primary : c.mutedForeground} />
        <Rect x={14} y={Math.max(24, pose.shoulder.y - 1)} width={62} height={21} rx={6} fill={c.card} stroke={hingeOn ? c.primary : c.border} strokeWidth={0.8} />
        <SvgText x={45} y={Math.max(24, pose.shoulder.y - 1) + 14} textAnchor="middle" fontSize={10} fontWeight="600" fill={hingeOn ? c.primary : c.mutedForeground}>
          Flat back
        </SvgText>

        {/* 2. Hips back (lower-left) */}
        <Line
          x1={66}
          y1={Math.min(168, Math.max(106, pose.hip.y))}
          x2={pose.hip.x - 11}
          y2={pose.hip.y}
          stroke={hingeOn ? c.primary : c.border}
          strokeWidth={1}
        />
        <Circle cx={pose.hip.x - 11} cy={pose.hip.y} r={2} fill={hingeOn ? c.primary : c.mutedForeground} />
        <Rect x={12} y={Math.min(156, Math.max(96, pose.hip.y - 11))} width={60} height={21} rx={6} fill={c.card} stroke={hingeOn ? c.primary : c.border} strokeWidth={0.8} />
        <SvgText x={42} y={Math.min(156, Math.max(96, pose.hip.y - 11)) + 14} textAnchor="middle" fontSize={10} fontWeight="600" fill={hingeOn ? c.primary : c.mutedForeground}>
          Hips back
        </SvgText>

        {/* 3. Knees track over toes (mid-right) */}
        <Line
          x1={pose.knee.x + 8}
          y1={pose.knee.y}
          x2={200}
          y2={pose.knee.y}
          stroke={kneesOn ? c.primary : c.border}
          strokeWidth={1}
        />
        <Circle cx={pose.knee.x + 8} cy={pose.knee.y} r={2} fill={kneesOn ? c.primary : c.mutedForeground} />
        <Rect x={200} y={pose.knee.y - 11} width={74} height={21} rx={6} fill={c.card} stroke={kneesOn ? c.primary : c.border} strokeWidth={0.8} />
        <SvgText x={237} y={pose.knee.y + 3} textAnchor="middle" fontSize={10} fontWeight="600" fill={kneesOn ? c.primary : c.mutedForeground}>
          Over toes
        </SvgText>

        {/* 4. Neutral forward gaze (upper-right) */}
        <Line
          x1={pose.head.x + 15}
          y1={pose.head.y + 1}
          x2={pose.head.x + 38}
          y2={pose.head.y + 1}
          stroke={c.mutedForeground}
          strokeWidth={1}
          strokeDasharray="2 3"
          opacity={0.7}
        />
        <SvgText x={pose.head.x + 42} y={pose.head.y + 4} fontSize={9.5} fontWeight="500" fill={c.mutedForeground}>
          Eyes forward
        </SvgText>

        {/* 5. Heels flat (centered beneath grounded shoe) */}
        <SvgText x={midFootX} y={pose.floorY + 20} textAnchor="middle" fontSize={10.5} fontWeight="700" fill={stanceOn ? c.primary : c.mutedForeground}>
          Heels planted flat
        </SvgText>
      </Svg>

      <T size={13.5} tone="muted">
        {pose.activeCue}
      </T>
    </View>
  );
}
