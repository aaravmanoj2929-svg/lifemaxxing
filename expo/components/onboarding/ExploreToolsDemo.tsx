import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { T } from "@/components/T";
import { library } from "@/lib/activities";
import { getActivityGuide } from "@/lib/activity-guide";
import { domains } from "@/lib/domains";
import { tick } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { TOOLS, type ToolId } from "@/lib/tools";
import { minutesText } from "@/lib/words";

const MINI = {
  bg: "#F7F1E6",
  card: "#FFFAF2",
  ink: "#2A2522",
  muted: "#6B5F54",
  burnt: "#8F3A0B",
  primary: "#934313",
  secondary: "#EFE5D3",
  border: "#E4D8C4",
  tint: "rgba(147, 67, 19, 0.12)",
};

const TIME_FILTERS = [5, 15, 30] as const;

function ToolMiniVisual({ id }: { id: ToolId }) {
  switch (id) {
    case "run":
      return (
        <View style={styles.visualBox}>
          <Svg width="100%" height={78} viewBox="0 0 220 78" preserveAspectRatio="xMidYMid meet">
            <Path
              d="M 22 58 C 50 18, 86 64, 118 32 C 148 6, 174 52, 198 24"
              stroke={MINI.border}
              strokeWidth={4}
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M 22 58 C 50 18, 86 64, 118 32 C 140 12, 158 32, 170 36"
              stroke={MINI.primary}
              strokeWidth={4}
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx={22} cy={58} r={5} fill={MINI.card} stroke={MINI.primary} strokeWidth={2.5} />
            <Circle cx={170} cy={36} r={6} fill={MINI.primary} />
          </Svg>
          <View style={styles.statRow}>
            <T size={11} weight="700" tabular style={{ color: MINI.burnt }} allowFontScaling={false}>
              Example: 2.4 km
            </T>
            <T size={10} tabular style={{ color: MINI.muted }} allowFontScaling={false}>
              5:42 /km · kept on device
            </T>
          </View>
        </View>
      );
    case "study":
      return (
        <View style={styles.visualBox}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Svg width={66} height={66} viewBox="0 0 66 66">
              <Circle cx={33} cy={33} r={26} stroke={MINI.border} strokeWidth={5} fill="none" />
              <Circle
                cx={33}
                cy={33}
                r={26}
                stroke={MINI.primary}
                strokeWidth={5}
                strokeDasharray="163"
                strokeDashoffset="44"
                strokeLinecap="round"
                fill="none"
                transform="rotate(-90 33 33)"
              />
            </Svg>
            <View style={{ flex: 1, gap: 4 }}>
              <T size={16} display tabular style={{ color: MINI.burnt }} allowFontScaling={false}>
                25:00 focus
              </T>
              <T size={10.5} style={{ color: MINI.muted }} allowFontScaling={false}>
                Exam dates, topic confidence & 5-min breaks.
              </T>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {["Not yet", "Shaky", "Solid"].map((lbl, idx) => (
                  <View
                    key={lbl}
                    style={{
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 99,
                      backgroundColor: idx === 1 ? MINI.primary : MINI.secondary,
                    }}
                  >
                    <T size={8.5} weight="700" style={{ color: idx === 1 ? "#FFF" : MINI.muted }} allowFontScaling={false}>
                      {lbl}
                    </T>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>
      );
    case "wind-down":
      return (
        <View style={styles.visualBox}>
          <View style={{ gap: 6 }}>
            {[
              { label: "Dim lights & silence alerts", done: true },
              { label: "Write tomorrow's first step", done: true },
              { label: "Log bedtime & wake time", done: false },
            ].map((item) => (
              <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View
                  style={{
                    width: 15,
                    height: 15,
                    borderRadius: 7.5,
                    backgroundColor: item.done ? MINI.primary : "transparent",
                    borderWidth: item.done ? 0 : 1.4,
                    borderColor: MINI.muted,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {item.done ? <SymbolView {...symbolProps("checkmark")} size={9} tintColor="#FFF" /> : null}
                </View>
                <T
                  size={11}
                  style={{
                    color: item.done ? MINI.muted : MINI.ink,
                    textDecorationLine: item.done ? "line-through" : "none",
                  }}
                  allowFontScaling={false}
                >
                  {item.label}
                </T>
              </View>
            ))}
          </View>
        </View>
      );
    case "money":
      return (
        <View style={styles.visualBox}>
          <View style={{ gap: 7 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <T size={11} weight="700" style={{ color: MINI.ink }} allowFontScaling={false}>
                Savings goal example
              </T>
              <T size={11} weight="700" tabular style={{ color: MINI.primary }} allowFontScaling={false}>
                $320 / $500
              </T>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: MINI.secondary, overflow: "hidden" }}>
              <View style={{ width: "64%", height: "100%", borderRadius: 4, backgroundColor: MINI.primary }} />
            </View>
            <T size={10} style={{ color: MINI.muted }} allowFontScaling={false}>
              Exact-cents tracking with monthly category totals.
            </T>
          </View>
        </View>
      );
    case "reset":
      return (
        <View style={styles.visualBox}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: MINI.tint,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: MINI.primary,
                  opacity: 0.85,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SymbolView {...symbolProps("wind")} size={16} tintColor="#FFF" />
              </View>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <T size={14} display style={{ color: MINI.burnt }} allowFontScaling={false}>
                1, 3 or 5 minutes
              </T>
              <T size={10.5} style={{ color: MINI.muted }} allowFontScaling={false}>
                Guided breathing pace plus a private note afterward.
              </T>
            </View>
          </View>
        </View>
      );
    case "project":
      return (
        <View style={styles.visualBox}>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <T size={11} weight="700" style={{ color: MINI.burnt }} allowFontScaling={false}>
                Active goal desk
              </T>
              <T size={9.5} weight="700" style={{ color: MINI.primary }} allowFontScaling={false}>
                20 min timer
              </T>
            </View>
            <View style={{ height: 1, backgroundColor: MINI.border }} />
            <T size={10.5} weight="600" style={{ color: MINI.ink }} allowFontScaling={false}>
              Outcome → Next action → Checklist
            </T>
            <T size={10} style={{ color: MINI.muted }} allowFontScaling={false}>
              Works for any personal goal or custom life area.
            </T>
          </View>
        </View>
      );
  }
}

/**
 * Interactive Screen 2 showcase combining Explore's time-filter demo
 * with a live switcher across all 6 real built-in LifeMaxxing tools.
 */
export function ExploreAndToolsDemo() {
  const still = useReduceMotion();
  const [minutes, setMinutes] = useState<(typeof TIME_FILTERS)[number]>(15);
  const [toolId, setToolId] = useState<ToolId>("study");

  const sampleSteps = useMemo(() => {
    return library
      .filter((a) => a.minutes <= minutes)
      .slice(0, 2)
      .map((a) => ({
        id: a.id,
        title: a.title,
        minutes: a.minutes,
        whatYouDo: getActivityGuide(a).whatYouDo,
      }));
  }, [minutes]);

  const activeTool = TOOLS.find((t) => t.id === toolId) ?? TOOLS[0];

  return (
    <View style={{ gap: 14 }}>
      {/* Part A: Explore miniature preview */}
      <View style={styles.previewCard}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <T size={11} weight="700" style={{ letterSpacing: 1.2, color: MINI.burnt }} allowFontScaling={false}>
            EXPLORE · {domains.length} LIFE AREAS
          </T>
          <T size={10} style={{ color: MINI.muted }} allowFontScaling={false}>
            + custom areas
          </T>
        </View>

        <T size={15} display style={{ color: MINI.burnt }} allowFontScaling={false}>
          Match steps to your time right now
        </T>

        <View style={{ flexDirection: "row", gap: 7 }}>
          {TIME_FILTERS.map((m) => {
            const active = m === minutes;
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  tick();
                  setMinutes(m);
                }}
                style={[
                  styles.miniPill,
                  active
                    ? { backgroundColor: MINI.primary, borderColor: MINI.primary }
                    : { backgroundColor: MINI.secondary, borderColor: MINI.border },
                ]}
              >
                <T size={12} weight="700" style={{ color: active ? "#FFF" : MINI.ink }} allowFontScaling={false}>
                  {m} min
                </T>
              </Pressable>
            );
          })}
        </View>

        <Animated.View key={minutes} entering={still ? undefined : FadeIn.duration(220)} style={{ gap: 6 }}>
          {sampleSteps.map((step) => (
            <View key={step.id} style={styles.stepRow}>
              <View style={{ flex: 1, gap: 1 }}>
                <T size={12} weight="700" style={{ color: MINI.ink }} numberOfLines={1} allowFontScaling={false}>
                  {step.title}
                </T>
                <T size={10.5} style={{ color: MINI.muted }} numberOfLines={1} allowFontScaling={false}>
                  {step.whatYouDo}
                </T>
              </View>
              <T size={11} weight="600" tabular style={{ color: MINI.primary }} allowFontScaling={false}>
                {minutesText(step.minutes)}
              </T>
            </View>
          ))}
        </Animated.View>
      </View>

      {/* Part B: 6 Built-in Tools switcher */}
      <View style={styles.previewCard}>
        <T size={11} weight="700" style={{ letterSpacing: 1.2, color: MINI.burnt }} allowFontScaling={false}>
          6 BUILT-IN TOOLS · NO SETUP NEEDED
        </T>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {TOOLS.map((t) => {
            const active = t.id === toolId;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  tick();
                  setToolId(t.id);
                }}
                style={[
                  styles.toolChip,
                  active
                    ? { backgroundColor: MINI.primary, borderColor: MINI.primary }
                    : { backgroundColor: MINI.secondary, borderColor: MINI.border },
                ]}
              >
                <SymbolView
                  {...symbolProps(t.symbol, { android: t.android as never })}
                  size={12}
                  tintColor={active ? "#FFFFFF" : MINI.primary}
                />
                <T size={11.5} weight="600" style={{ color: active ? "#FFF" : MINI.ink }} allowFontScaling={false}>
                  {t.name}
                </T>
              </Pressable>
            );
          })}
        </View>

        <Animated.View key={activeTool.id} entering={still ? undefined : FadeIn.duration(220)} style={{ gap: 8 }}>
          <ToolMiniVisual id={activeTool.id} />
          <T size={12} style={{ color: MINI.muted, lineHeight: 16 }} allowFontScaling={false}>
            {activeTool.purpose}
          </T>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  previewCard: {
    borderRadius: 20,
    backgroundColor: MINI.card,
    borderWidth: 1,
    borderColor: "rgba(255, 224, 194, 0.45)",
    padding: 15,
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  miniPill: {
    minHeight: 34,
    paddingHorizontal: 13,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: MINI.bg,
    borderWidth: 0.5,
    borderColor: MINI.border,
  },
  toolChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 99,
    borderWidth: 1,
  },
  visualBox: {
    borderRadius: 14,
    backgroundColor: MINI.bg,
    borderWidth: 0.5,
    borderColor: MINI.border,
    padding: 12,
    gap: 6,
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
