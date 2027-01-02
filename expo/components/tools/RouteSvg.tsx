import { View } from "react-native";
import Svg, { Circle, G, Line, Polyline } from "react-native-svg";

import { T } from "@/components/T";
import { type Point, projectRouteToSvg } from "@/lib/run-math";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

/** Draws GPS route segments in react-native-svg preserving geographic proportions. Zero map tiles. */
export function RouteSvg({
  segments,
  height = 180,
  width = 320,
}: {
  segments: Point[][];
  height?: number;
  width?: number;
}) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const projected = projectRouteToSvg(segments, width, height, 18);

  if (projected.pointCount === 0) {
    return (
      <View
        accessible
        accessibilityLabel="No route points recorded yet"
        style={{
          height,
          borderRadius: 16,
          backgroundColor: c.secondary,
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <T size={14} tone="muted" style={{ textAlign: "center" }}>
          Route appears here once GPS locks and you move at least 3 m.
        </T>
      </View>
    );
  }

  const gridStroke = dark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.65)";
  const casing = dark ? "#1C1917" : "#FFFFFF";

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Recorded route with ${projected.pointCount} GPS points`}
      style={{
        height,
        borderRadius: 16,
        backgroundColor: c.secondary,
        borderWidth: 1,
        borderColor: c.border,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Subtle reference grid */}
        <G>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line
              key={`h-${f}`}
              x1={0}
              y1={height * f}
              x2={width}
              y2={height * f}
              stroke={gridStroke}
              strokeWidth={1.2}
            />
          ))}
          {[0.2, 0.4, 0.6, 0.8].map((f) => (
            <Line
              key={`v-${f}`}
              x1={width * f}
              y1={0}
              x2={width * f}
              y2={height}
              stroke={gridStroke}
              strokeWidth={1.2}
            />
          ))}
        </G>
        {/* Route glow, white casing, and crisp foreground path */}
        {projected.polylines.map((pts, i) => (
          <G key={i}>
            <Polyline
              points={pts}
              fill="none"
              stroke={c.primary}
              strokeWidth={10}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.14}
            />
            <Polyline
              points={pts}
              fill="none"
              stroke={casing}
              strokeWidth={6.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.9}
            />
            <Polyline
              points={pts}
              fill="none"
              stroke={c.primary}
              strokeWidth={3.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        ))}
        {projected.start ? (
          <G>
            <Circle cx={projected.start.x} cy={projected.start.y} r={8.5} fill={c.foreground} opacity={0.14} />
            <Circle cx={projected.start.x} cy={projected.start.y} r={5} fill={c.card} stroke={c.foreground} strokeWidth={2.2} />
          </G>
        ) : null}
        {projected.end && projected.pointCount > 1 ? (
          <G>
            <Circle cx={projected.end.x} cy={projected.end.y} r={11} fill={c.primary} opacity={0.22} />
            <Circle cx={projected.end.x} cy={projected.end.y} r={6} fill={c.primary} stroke={casing} strokeWidth={2.2} />
            <Circle cx={projected.end.x} cy={projected.end.y} r={2} fill={casing} />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

