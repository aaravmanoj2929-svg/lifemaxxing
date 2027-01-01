import { useEffect, useMemo } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, G, Path, Text as SvgText } from "react-native-svg";

import { T } from "@/components/T";
import { formatChapterLabel } from "@/lib/chapters";
import { useReduceMotion } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";
import type { ChapterLength } from "@/lib/types";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Point = { x: number; y: number };

const WIDTH = 320;
const PAD_X = 28;
const PER_ROW = 5;

function buildNodes(total: number, rowHeight: number, topPad: number): Point[] {
  const usableW = WIDTH - PAD_X * 2;
  const colStep = PER_ROW > 1 ? usableW / (PER_ROW - 1) : 0;
  const nodes: Point[] = [];
  for (let i = 0; i < total; i++) {
    const row = Math.floor(i / PER_ROW);
    const colInRow = i % PER_ROW;
    const col = row % 2 === 0 ? colInRow : PER_ROW - 1 - colInRow;
    // Gentle vertical wave along each row so even 5-step maps wind organically.
    const wave = total <= 5 ? (i % 2 === 0 ? -7 : 7) : colInRow % 2 === 0 ? -3 : 3;
    nodes.push({
      x: PAD_X + col * colStep,
      y: topPad + row * rowHeight + wave,
    });
  }
  return nodes;
}

function buildWindingPath(points: Point[]): string {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (Math.abs(curr.y - prev.y) > 20) {
      // Smooth rounded turn between winding rows.
      const bulge = prev.x > WIDTH / 2 ? 22 : -22;
      const cx = Math.max(8, Math.min(WIDTH - 8, prev.x + bulge));
      d += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    } else {
      const mx = (prev.x + curr.x) / 2;
      d += ` C ${mx.toFixed(1)} ${prev.y.toFixed(1)}, ${mx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
  }
  return d;
}

type ChapterMapSvgProps = {
  chapterNumber: number;
  stepInChapter: number;
  chapterLength: ChapterLength;
  compact?: boolean;
  showLabel?: boolean;
};

/**
 * Winding SVG chapter path for 5, 10, or 20 steps.
 * Softly highlights the next step (static under Reduce Motion) with full accessibility labelling.
 */
export function ChapterMapSvg({
  chapterNumber,
  stepInChapter,
  chapterLength,
  compact = false,
  showLabel = false,
}: ChapterMapSvgProps) {
  const c = useThemeColors();
  const still = useReduceMotion();
  const halo = useSharedValue(0);

  useEffect(() => {
    if (still) {
      cancelAnimation(halo);
      halo.value = 0.35;
      return;
    }
    halo.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(halo);
  }, [halo, still]);

  const rows = Math.ceil(chapterLength / PER_ROW);
  const rowHeight = compact ? 34 : 46;
  const topPad = compact ? 18 : 24;
  const bottomPad = compact ? 18 : 24;
  const height = topPad + (rows - 1) * rowHeight + bottomPad;

  const { nodes, fullPath, donePath } = useMemo(() => {
    const pts = buildNodes(chapterLength, rowHeight, topPad);
    const full = buildWindingPath(pts);
    const clampedDone = Math.max(0, Math.min(stepInChapter, chapterLength));
    const done = clampedDone >= 2 ? buildWindingPath(pts.slice(0, clampedDone)) : "";
    return { nodes: pts, fullPath: full, donePath: done };
  }, [chapterLength, rowHeight, stepInChapter, topPad]);

  const label = formatChapterLabel({ chapterNumber, stepInChapter, chapterLength });
  const nodeR = compact ? (chapterLength === 20 ? 7 : 8.5) : chapterLength === 20 ? 10 : 12;

  const haloProps = useAnimatedProps(() => ({
    opacity: 0.14 + halo.value * 0.2,
    r: nodeR + 5 + halo.value * 2.5,
  }));

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ gap: 6 }}>
      {showLabel ? (
        <T size={13} tone="muted" weight="600" tabular>
          {label}
        </T>
      ) : null}
      <Svg
        width="100%"
        height={height}
        viewBox={`0 0 ${WIDTH} ${height}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <Path
          d={fullPath}
          stroke={c.border}
          strokeWidth={compact ? 2.5 : 3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="4 6"
          fill="none"
          opacity={0.85}
        />
        {donePath ? (
          <Path
            d={donePath}
            stroke={c.primary}
            strokeWidth={compact ? 3.5 : 4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ) : null}
        {nodes.map((pt, idx) => {
          const step = idx + 1;
          const completed = step <= stepInChapter;
          const isNext = step === stepInChapter + 1;
          return (
            <G key={step}>
              {isNext ? (
                <AnimatedCircle
                  cx={pt.x}
                  cy={pt.y}
                  fill={c.primary}
                  animatedProps={haloProps}
                />
              ) : null}
              <Circle
                cx={pt.x}
                cy={pt.y}
                r={isNext ? nodeR + 1.5 : nodeR}
                fill={completed ? c.primary : c.card}
                stroke={completed || isNext ? c.primary : c.border}
                strokeWidth={isNext ? 2.5 : completed ? 0 : 1.5}
              />
            </G>
          );
        })}
        {!compact
          ? nodes.map((pt, idx) => {
              const step = idx + 1;
              const completed = step <= stepInChapter;
              return (
                <SvgText
                  key={`t-${step}`}
                  x={pt.x}
                  y={pt.y + 3.8}
                  fontSize={chapterLength === 20 ? 9 : 10.5}
                  fontWeight="700"
                  fill={completed ? c.primaryForeground : c.mutedForeground}
                  textAnchor="middle"
                >
                  {step}
                </SvgText>
              );
            })
          : null}
      </Svg>
    </View>
  );
}
