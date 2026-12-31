import { useEffect } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";

import { ProgressRing } from "@/components/native";
import { keyToDate, type DayStat } from "@/lib/engine";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { tempo, useReduceMotion } from "@/lib/motion";
import { useThemeColors, useThemeStyle } from "@/lib/theme";
import type { Density } from "@/lib/types";

import { T } from "./T";

const letters = ["M", "T", "W", "T", "F", "S", "S"];
const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type Props = { stats: DayStat[]; today: string; target: number; density: Density; height?: number };

function AnimatedHeight({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const value = useSharedValue(0);
  useEffect(() => {
    value.value = reduce ? height : withSpring(height, { dampingRatio: 1, duration: tempo.card });
  }, [height, reduce, value]);
  const moving = useAnimatedStyle(() => ({ height: value.value }));
  return <Animated.View style={[style, moving]} />;
}

/**
 * The week, drawn the way the chosen theme draws it: ruled bars, a ring, a mosaic, steps or stones.
 * Same real numbers every time; only the drawing belongs to the theme.
 */
export function Week({ stats, today, target, density, height = 96 }: Props) {
  const c = useThemeColors();
  const { week } = useThemeStyle();
  const peak = Math.max(30, ...stats.map((s) => s.minutes));
  const active = stats.filter((s) => s.count > 0).length;
  const sessions = stats.reduce((s, d) => s + d.count, 0);
  const minutes = stats.reduce((s, d) => s + d.minutes, 0);
  const summary = `${sessions} of ${target} sessions this week, ${minutes} minutes across ${active} days.`;
  const label = (i: number, s: DayStat) => (
    <T size={13} tone={s.key === today ? "default" : "muted"} weight={s.key === today ? "700" : "400"} style={{ textAlign: "center" }}>
      {letters[i]}
    </T>
  );
  const number = (s: DayStat) =>
    density === "data" ? (
      <T size={13} tone="muted" tabular style={{ textAlign: "center" }}>{s.minutes || ""}</T>
    ) : null;
  const future = (s: DayStat) => keyToDate(s.key) > keyToDate(today);

  let drawing;
  if (week === "ring") {
    drawing = (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
        <ProgressRing progress={sessions / Math.max(1, target)} size={height + 24} label={String(sessions)} caption={`of ${target}`} color={c.primary} next="Start" />
        <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-between" }}>
          {stats.map((s, i) => (
            <View key={s.key} style={{ alignItems: "center", gap: 6 }}>
              {number(s)}
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: s.count ? c.primary : c.secondary, opacity: future(s) ? 0.5 : 1 }} />
              {label(i, s)}
            </View>
          ))}
        </View>
      </View>
    );
  } else if (week === "mosaic") {
    drawing = (
      <View style={{ flexDirection: "row", gap: 6 }}>
        {stats.map((s, i) => (
          <View key={s.key} style={{ flex: 1, gap: 6 }}>
            <View style={{ aspectRatio: 1, borderRadius: 6, backgroundColor: c.secondary, overflow: "hidden" }}>
              <View style={{ flex: 1, backgroundColor: c.primary, opacity: s.minutes ? 0.25 + 0.75 * Math.min(1, s.minutes / peak) : 0 }} />
            </View>
            {number(s)}
            {label(i, s)}
          </View>
        ))}
      </View>
    );
  } else if (week === "steps") {
    let run = 0;
    const total = Math.max(1, minutes);
    drawing = (
      <View style={{ flexDirection: "row", gap: 3, alignItems: "flex-end" }}>
        {stats.map((s, i) => {
          run += s.minutes;
          const h = future(s) ? 3 : Math.max(3, (run / total) * height);
          return (
            <View key={s.key} style={{ flex: 1, gap: 6 }}>
              {number(s)}
              <View style={{ height, justifyContent: "flex-end" }}>
                <AnimatedHeight height={h} style={{ borderRadius: 2, backgroundColor: s.count ? c.primary : c.secondary }} />
              </View>
              {label(i, s)}
            </View>
          );
        })}
      </View>
    );
  } else if (week === "stones") {
    drawing = (
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        {stats.map((s, i) => {
          const d = s.minutes ? 16 + 26 * Math.min(1, s.minutes / peak) : 10;
          return (
            <View key={s.key} style={{ flex: 1, alignItems: "center", gap: 6 }}>
              {number(s)}
              <View style={{ height: 44, justifyContent: "flex-end" }}>
                <AnimatedHeight height={d * 0.82} style={{ width: d, borderRadius: d, backgroundColor: s.minutes ? c.primary : c.secondary }} />
              </View>
              {label(i, s)}
            </View>
          );
        })}
      </View>
    );
  } else {
    drawing = (
      <View style={{ flexDirection: "row", gap: 10 }}>
        {stats.map((s, i) => (
          <View key={s.key} style={{ flex: 1, gap: 6 }}>
            {number(s)}
            <View style={{ height, justifyContent: "flex-end", borderBottomWidth: 0.5, borderColor: c.border }}>
              <AnimatedHeight height={s.minutes ? Math.max(4, (s.minutes / peak) * height) : 0} style={{ borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: c.primary }} />
            </View>
            {label(i, s)}
          </View>
        ))}
      </View>
    );
  }

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${summary} ${stats.map((s, i) => `${names[i]} ${s.minutes} minutes`).join(", ")}`} style={{ gap: 12 }}>
      {drawing}
      {density !== "minimal" && week !== "ring" ? (
        <T size={15} tone="muted">{sessions} of {target} sessions, {minutes} min</T>
      ) : null}
      {density !== "minimal" && week === "ring" ? <T size={15} tone="muted">{minutes} min across {active} days</T> : null}
    </View>
  );
}
