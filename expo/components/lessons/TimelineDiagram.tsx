import { Fragment } from "react";
import { View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Line,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { T } from "@/components/T";
import { useThemeColors } from "@/lib/theme";

export type TimelineMilestone = {
  label: string;
  week: number;
  ratio: number;
};

export type TimelineDiagramProps = {
  title: string;
  summary: string;
  milestones: TimelineMilestone[];
  /** Highlight ratio from 0 to 1 for step-by-step build-up. */
  progressRatio?: number;
  /** Optional second option marker shown as a pinned flag along the same scale. */
  compareRatio?: number;
  compareLabel?: string;
  accessibilityLabel: string;
};

/** Polished SVG horizontal timeline with gradient track, week ticks, pin markers, and comparison flag. */
export function TimelineDiagram({
  title,
  summary,
  milestones,
  progressRatio = 1,
  compareRatio,
  compareLabel,
  accessibilityLabel,
}: TimelineDiagramProps) {
  const c = useThemeColors();
  const trackLeft = 24;
  const trackRight = 256;
  const trackWidth = trackRight - trackLeft;
  const trackY = 62;
  const clampedFill = Math.max(0, Math.min(1, progressRatio));
  const clampedCompare = compareRatio !== undefined ? Math.max(0, Math.min(1, compareRatio)) : undefined;
  const fillWidth = Math.max(10, trackWidth * clampedFill);
  const subTicks = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      className="rounded-card bg-card p-inset"
      style={{ gap: 8, borderWidth: 0.5, borderColor: c.border }}
    >
      <View className="flex-row items-baseline justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
        <T size={12.5} weight="700" tone="primary" style={{ letterSpacing: 1 }}>
          {title.toUpperCase()}
        </T>
        <T size={15} weight="700" tabular>
          {summary}
        </T>
      </View>

      <Svg width="100%" height={114} viewBox="0 0 280 114">
        <Defs>
          <SvgLinearGradient id="tlFill" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={c.primary} stopOpacity="0.65" />
            <Stop offset="1" stopColor={c.primary} stopOpacity="1" />
          </SvgLinearGradient>
          <SvgLinearGradient id="tlTrack" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.border} stopOpacity="0.55" />
            <Stop offset="1" stopColor={c.secondary} stopOpacity="1" />
          </SvgLinearGradient>
        </Defs>

        {/* Subtle calendar baseline tick marks */}
        {subTicks.map((r) => (
          <Line
            key={r}
            x1={trackLeft + trackWidth * r}
            y1={trackY + 9}
            x2={trackLeft + trackWidth * r}
            y2={trackY + 15}
            stroke={c.border}
            strokeWidth={1}
            opacity={0.7}
          />
        ))}

        {/* Shaded saved-time range when comparing a faster option */}
        {clampedCompare !== undefined && clampedCompare < clampedFill ? (
          <Rect
            x={trackLeft + trackWidth * clampedCompare}
            y={trackY - 12}
            width={Math.max(4, trackWidth * (clampedFill - clampedCompare))}
            height={24}
            rx={6}
            fill={c.primary}
            opacity={0.1}
          />
        ) : null}

        {/* Recessed track bar */}
        <Rect x={trackLeft} y={trackY - 5} width={trackWidth} height={10} rx={5} fill="url(#tlTrack)" />

        {/* Gradient progress fill */}
        <Rect x={trackLeft} y={trackY - 5} width={fillWidth} height={10} rx={5} fill="url(#tlFill)" />
        {/* Crisp top highlight sheen along filled bar */}
        <Rect x={trackLeft + 4} y={trackY - 3.5} width={Math.max(4, fillWidth - 8)} height={2} rx={1} fill="#FFFFFF" opacity={0.28} />

        {/* Optional comparison flag pin */}
        {clampedCompare !== undefined ? (() => {
          const cx = trackLeft + trackWidth * clampedCompare;
          const badgeX = Math.min(208, Math.max(12, cx - 34));
          return (
            <>
              <Line
                x1={cx}
                y1={28}
                x2={cx}
                y2={trackY + 12}
                stroke={c.foreground}
                strokeWidth={1.6}
                strokeDasharray="3 3"
                opacity={0.75}
              />
              {compareLabel ? (
                <>
                  <Rect x={badgeX} y={8} width={68} height={21} rx={10.5} fill={c.foreground} />
                  <SvgText x={badgeX + 34} y={22} textAnchor="middle" fontSize={10} fontWeight="700" fill={c.card}>
                    {compareLabel}
                  </SvgText>
                </>
              ) : null}
              <Circle cx={cx} cy={trackY} r={4.5} fill={c.foreground} stroke={c.card} strokeWidth={1.5} />
            </>
          );
        })() : null}

        {/* Milestone node discs with layered glow and pill labels */}
        {milestones.map((m, idx) => {
          const cx = trackLeft + trackWidth * m.ratio;
          const active = m.ratio <= clampedFill + 0.01;
          const isEnd = idx === milestones.length - 1;
          const pillW = m.label.length > 4 ? 46 : 38;
          const pillX = idx === 0 ? cx - 6 : isEnd ? cx - pillW + 6 : cx - pillW / 2;
          return (
            <Fragment key={m.label + idx}>
              {active && isEnd ? <Circle cx={cx} cy={trackY} r={12} fill={c.primary} opacity={0.18} /> : null}
              <Circle
                cx={cx}
                cy={trackY}
                r={isEnd ? 8 : 6.5}
                fill={active ? c.primary : c.card}
                stroke={active ? c.card : c.border}
                strokeWidth={2}
              />
              {active ? <Circle cx={cx} cy={trackY} r={2.4} fill={c.card} opacity={0.95} /> : null}
              <Rect
                x={Math.max(6, Math.min(274 - pillW, pillX))}
                y={trackY + 21}
                width={pillW}
                height={20}
                rx={6}
                fill={active ? c.secondary : "transparent"}
              />
              <SvgText
                x={Math.max(6, Math.min(274 - pillW, pillX)) + pillW / 2}
                y={trackY + 34.5}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={active ? "700" : "500"}
                fill={active ? c.foreground : c.mutedForeground}
              >
                {m.label}
              </SvgText>
            </Fragment>
          );
        })}
      </Svg>
    </View>
  );
}
