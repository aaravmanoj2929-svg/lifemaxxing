import { View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";

import { T } from "@/components/T";
import { type Point, projectRouteToSvg } from "@/lib/run-math";
import { useThemeColors } from "@/lib/theme";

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

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Recorded route with ${projected.pointCount} GPS points`}
      style={{
        height,
        borderRadius: 16,
        backgroundColor: c.secondary,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {projected.polylines.map((pts, i) => (
          <Polyline
            key={i}
            points={pts}
            fill="none"
            stroke={c.primary}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {projected.start ? (
          <Circle cx={projected.start.x} cy={projected.start.y} r={5} fill={c.foreground} />
        ) : null}
        {projected.end && projected.pointCount > 1 ? (
          <Circle cx={projected.end.x} cy={projected.end.y} r={6} fill={c.primary} stroke={c.card} strokeWidth={2} />
        ) : null}
      </Svg>
    </View>
  );
}
