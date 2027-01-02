import { Fragment } from "react";
import { View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Line,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { T } from "@/components/T";
import { useThemeColors } from "@/lib/theme";

export type BarComparisonItem = {
  label: string;
  value: number;
  valueText: string;
  highlight?: boolean;
};

export type CurveSeries = {
  label: string;
  points: number[]; // values in 0..1 across equal x steps
  dashed?: boolean;
  highlight?: boolean;
};

type BarProps = {
  mode: "bars";
  title: string;
  items: BarComparisonItem[];
  footnote?: string;
  accessibilityLabel: string;
};

type CurveProps = {
  mode: "curves";
  title: string;
  series: CurveSeries[];
  xLabels: string[];
  markerIndex?: number;
  footnote?: string;
  accessibilityLabel: string;
};

export type ComparisonDiagramProps = BarProps | CurveProps;

/** Smooth Catmull-Rom style cubic path generator for natural curves. */
function smoothCurvePath(pts: { x: number; y: number }[]): string {
  if (!pts.length) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Polished SVG comparison diagram with gradient bars, subtle gridlines,
 * smooth Bezier retention curves, shaded area fills, and haloed marker points.
 */
export function ComparisonDiagram(props: ComparisonDiagramProps) {
  const c = useThemeColors();

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={props.accessibilityLabel}
      className="rounded-card bg-card p-inset"
      style={{ gap: 10, borderWidth: 0.5, borderColor: c.border }}
    >
      <T size={12.5} weight="700" tone="primary" style={{ letterSpacing: 1 }}>
        {props.title.toUpperCase()}
      </T>

      {props.mode === "bars" ? (() => {
        const maxVal = Math.max(1, ...props.items.map((i) => i.value));
        const rowH = 44;
        const height = Math.max(92, props.items.length * rowH + 14);
        const gridRatios = [0.25, 0.5, 0.75, 1];
        return (
          <Svg width="100%" height={height} viewBox={`0 0 280 ${height}`}>
            <Defs>
              <SvgLinearGradient id="barHi" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={c.primary} stopOpacity="0.72" />
                <Stop offset="1" stopColor={c.primary} stopOpacity="1" />
              </SvgLinearGradient>
              <SvgLinearGradient id="barMuted" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={c.mutedForeground} stopOpacity="0.35" />
                <Stop offset="1" stopColor={c.mutedForeground} stopOpacity="0.6" />
              </SvgLinearGradient>
            </Defs>

            {/* Subtle vertical reference grid */}
            {gridRatios.map((r) => (
              <Line
                key={r}
                x1={10 + r * 260}
                y1={8}
                x2={10 + r * 260}
                y2={height - 6}
                stroke={c.border}
                strokeWidth={0.75}
                strokeDasharray="2 4"
                opacity={0.65}
              />
            ))}

            {props.items.map((item, idx) => {
              const y = 10 + idx * rowH;
              const barW = Math.max(14, (item.value / maxVal) * 260);
              return (
                <Fragment key={"row-" + idx}>
                  <SvgText x={10} y={y + 12} fontSize={11.5} fontWeight={item.highlight ? "700" : "500"} fill={c.foreground}>
                    {item.label}
                  </SvgText>
                  <SvgText
                    x={270}
                    y={y + 12}
                    textAnchor="end"
                    fontSize={12}
                    fontWeight="700"
                    fill={item.highlight ? c.primary : c.mutedForeground}
                  >
                    {item.valueText}
                  </SvgText>
                  <Rect x={10} y={y + 19} width={260} height={13} rx={6.5} fill={c.secondary} />
                  <Rect
                    x={10}
                    y={y + 19}
                    width={barW}
                    height={13}
                    rx={6.5}
                    fill={item.highlight ? "url(#barHi)" : "url(#barMuted)"}
                  />
                  {/* Tactile highlight sheen */}
                  <Rect x={14} y={y + 21} width={Math.max(6, barW - 8)} height={2.5} rx={1.25} fill="#FFFFFF" opacity={item.highlight ? 0.25 : 0.14} />
                  {item.highlight ? <Circle cx={Math.max(18, barW)} cy={y + 25.5} r={2.5} fill={c.card} opacity={0.9} /> : null}
                </Fragment>
              );
            })}
          </Svg>
        );
      })() : (() => {
        const left = 36;
        const right = 266;
        const top = 16;
        const bottom = 114;
        const w = right - left;
        const h = bottom - top;
        const count = Math.max(2, props.xLabels.length);
        const xFor = (i: number) => left + (i / (count - 1)) * w;
        const yFor = (v: number) => bottom - Math.max(0, Math.min(1, v)) * h;
        const markerX = props.markerIndex !== undefined ? xFor(Math.max(0, Math.min(count - 1, props.markerIndex))) : undefined;

        return (
          <>
            <Svg width="100%" height={140} viewBox="0 0 280 140">
              <Defs>
                <SvgLinearGradient id="areaHi" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.primary} stopOpacity="0.28" />
                  <Stop offset="1" stopColor={c.primary} stopOpacity="0.01" />
                </SvgLinearGradient>
                <SvgLinearGradient id="areaMuted" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.mutedForeground} stopOpacity="0.16" />
                  <Stop offset="1" stopColor={c.mutedForeground} stopOpacity="0.01" />
                </SvgLinearGradient>
              </Defs>

              {/* Horizontal gridlines with subtle Y axis anchors */}
              {[0.9, 0.5, 0.12].map((lvl, idx) => (
                <Fragment key={lvl}>
                  <Line
                    x1={left}
                    y1={yFor(lvl)}
                    x2={right}
                    y2={yFor(lvl)}
                    stroke={c.border}
                    strokeWidth={idx === 2 ? 1 : 0.75}
                    strokeDasharray={idx === 2 ? undefined : "3 4"}
                  />
                  {idx !== 1 ? (
                    <SvgText x={left - 6} y={yFor(lvl) + 3.5} textAnchor="end" fontSize={9.5} fill={c.mutedForeground}>
                      {idx === 0 ? "High" : "Low"}
                    </SvgText>
                  ) : null}
                </Fragment>
              ))}

              {/* Soft shaded area fills under smooth curves */}
              {props.series.map((s) => {
                const coords = s.points.map((v, i) => ({ x: xFor(i), y: yFor(v) }));
                if (coords.length < 2) return null;
                const curve = smoothCurvePath(coords);
                const area = `${curve} L ${coords[coords.length - 1].x.toFixed(1)} ${bottom} L ${coords[0].x.toFixed(1)} ${bottom} Z`;
                return <Path key={"area-" + s.label} d={area} fill={s.highlight ? "url(#areaHi)" : "url(#areaMuted)"} />;
              })}

              {/* Vertical day marker hairline + connecting gap band */}
              {markerX !== undefined ? (
                <Line
                  x1={markerX}
                  y1={top}
                  x2={markerX}
                  y2={bottom}
                  stroke={c.primary}
                  strokeWidth={1.3}
                  strokeDasharray="3 3"
                  opacity={0.48}
                />
              ) : null}

              {/* Smooth curve strokes */}
              {props.series.map((s) => {
                const coords = s.points.map((v, i) => ({ x: xFor(i), y: yFor(v) }));
                const curve = smoothCurvePath(coords);
                return (
                  <Path
                    key={s.label}
                    d={curve}
                    fill="none"
                    stroke={s.highlight ? c.primary : c.mutedForeground}
                    strokeWidth={s.highlight ? 3 : 2}
                    strokeDasharray={s.dashed ? "5 4" : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={s.highlight ? 1 : 0.8}
                  />
                );
              })}

              {/* Haloed marker dots on active day */}
              {props.markerIndex !== undefined
                ? props.series.map((s) => {
                    const idx = Math.max(0, Math.min(s.points.length - 1, props.markerIndex!));
                    const cx = xFor(idx);
                    const cy = yFor(s.points[idx]);
                    return (
                      <Fragment key={"pt-" + s.label}>
                        {s.highlight ? <Circle cx={cx} cy={cy} r={9} fill={c.primary} opacity={0.18} /> : null}
                        <Circle
                          cx={cx}
                          cy={cy}
                          r={s.highlight ? 5 : 4}
                          fill={s.highlight ? c.primary : c.mutedForeground}
                          stroke={c.card}
                          strokeWidth={1.8}
                        />
                      </Fragment>
                    );
                  })
                : null}

              {props.xLabels.map((lbl, i) => {
                const show = i === 0 || i === props.xLabels.length - 1 || props.xLabels.length <= 5 || i === Math.floor(props.xLabels.length / 2);
                if (!show) return null;
                return (
                  <SvgText
                    key={lbl + i}
                    x={xFor(i)}
                    y={131}
                    textAnchor={i === 0 ? "start" : i === props.xLabels.length - 1 ? "end" : "middle"}
                    fontSize={10}
                    fontWeight={props.markerIndex === i ? "700" : "400"}
                    fill={props.markerIndex === i ? c.primary : c.mutedForeground}
                  >
                    {lbl}
                  </SvgText>
                );
              })}
            </Svg>

            <View className="flex-row flex-wrap" style={{ gap: 16 }}>
              {props.series.map((s) => (
                <View key={s.label} className="flex-row items-center" style={{ gap: 7 }}>
                  <View
                    style={{
                      width: 18,
                      height: 3.5,
                      borderRadius: 2,
                      backgroundColor: s.highlight ? c.primary : c.mutedForeground,
                      opacity: s.highlight ? 1 : 0.72,
                    }}
                  />
                  <T size={12.5} tone={s.highlight ? "default" : "muted"} weight={s.highlight ? "600" : "400"}>
                    {s.label}
                  </T>
                </View>
              ))}
            </View>
          </>
        );
      })()}

      {props.footnote ? (
        <T size={12.5} tone="muted">
          {props.footnote}
        </T>
      ) : null}
    </View>
  );
}
