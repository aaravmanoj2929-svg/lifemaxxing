import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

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
  primaryBright: "#C96A2E",
  secondary: "#EFE5D3",
  border: "#E4D8C4",
  park: "#DCE4D2",
  water: "#D7E2E8",
  tint: "rgba(147, 67, 19, 0.12)",
};

const TIME_FILTERS = [5, 15, 30] as const;

function ToolMiniVisual({ id }: { id: ToolId }) {
  switch (id) {
    case "run":
      return (
        <View style={styles.visualBox}>
          <Svg width="100%" height={86} viewBox="0 0 240 86" preserveAspectRatio="xMidYMid slice">
            <Defs>
              <ClipPath id="demoRunClip">
                <Rect x={0} y={0} width={240} height={86} rx={10} />
              </ClipPath>
              <LinearGradient id="demoMapBg" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#F2EBDC" />
                <Stop offset="100%" stopColor="#E9DEC8" />
              </LinearGradient>
              <LinearGradient id="demoRouteGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor={MINI.primary} />
                <Stop offset="100%" stopColor={MINI.primaryBright} />
              </LinearGradient>
            </Defs>
            <G clipPath="url(#demoRunClip)">
              {/* Paper map base */}
              <Rect x={0} y={0} width={240} height={86} fill="url(#demoMapBg)" />
              {/* Park green area & gentle stream */}
              <Path
                d="M 122 0 L 240 0 L 240 52 C 204 48, 178 60, 146 42 C 128 32, 126 14, 122 0 Z"
                fill={MINI.park}
                opacity={0.72}
              />
              <Path
                d="M -6 72 C 42 56, 86 78, 134 62 C 178 48, 212 64, 248 52"
                stroke={MINI.water}
                strokeWidth={9}
                strokeLinecap="round"
                fill="none"
                opacity={0.75}
              />
              {/* Subtle street grid */}
              <Path
                d="M 38 0 L 28 86 M 92 0 L 106 86 M 164 0 L 154 86 M 208 0 L 218 86 M 0 26 L 240 20 M 0 54 L 240 48"
                stroke="#FFFBF4"
                strokeWidth={1.6}
                opacity={0.7}
              />
              {/* Topographic contour lines */}
              <Path
                d="M 150 18 C 170 6, 198 12, 218 28 C 204 40, 170 36, 150 18 Z"
                stroke="#8D9E81"
                strokeWidth={0.8}
                fill="none"
                opacity={0.45}
              />
              <Path
                d="M 164 20 C 178 13, 194 17, 204 26 C 194 33, 176 30, 164 20 Z"
                stroke="#8D9E81"
                strokeWidth={0.8}
                fill="none"
                opacity={0.45}
              />
              {/* Remaining route (muted casing + dash) */}
              <Path
                d="M 28 60 C 56 22, 92 66, 126 36 C 154 12, 184 52, 210 24"
                stroke="#FFFFFF"
                strokeWidth={7}
                strokeLinecap="round"
                fill="none"
                opacity={0.75}
              />
              <Path
                d="M 28 60 C 56 22, 92 66, 126 36 C 154 12, 184 52, 210 24"
                stroke={MINI.muted}
                strokeWidth={2.5}
                strokeDasharray="3.5 4.5"
                strokeLinecap="round"
                fill="none"
                opacity={0.45}
              />
              {/* Completed route glow + casing + gradient path */}
              <Path
                d="M 28 60 C 56 22, 92 66, 126 36 C 146 18, 164 34, 178 36"
                stroke={MINI.primary}
                strokeWidth={9}
                strokeLinecap="round"
                fill="none"
                opacity={0.18}
              />
              <Path
                d="M 28 60 C 56 22, 92 66, 126 36 C 146 18, 164 34, 178 36"
                stroke="#FFFDF9"
                strokeWidth={5.5}
                strokeLinecap="round"
                fill="none"
              />
              <Path
                d="M 28 60 C 56 22, 92 66, 126 36 C 146 18, 164 34, 178 36"
                stroke="url(#demoRouteGrad)"
                strokeWidth={3.4}
                strokeLinecap="round"
                fill="none"
              />
              {/* Finish flag dot */}
              <Circle cx={210} cy={24} r={3.5} fill="#FFF" stroke={MINI.muted} strokeWidth={1.6} />
              {/* Start pin */}
              <Circle cx={28} cy={60} r={7.5} fill={MINI.primary} opacity={0.16} />
              <Circle cx={28} cy={60} r={4.5} fill={MINI.card} stroke={MINI.primary} strokeWidth={2.2} />
              {/* Live position beacon */}
              <Circle cx={178} cy={36} r={10} fill={MINI.primary} opacity={0.2} />
              <Circle cx={178} cy={36} r={5.5} fill={MINI.primary} stroke="#FFFFFF" strokeWidth={2} />
              <Circle cx={178} cy={36} r={1.8} fill="#FFFFFF" />
            </G>
            {/* Subtle recessed border */}
            <Rect
              x={0.5}
              y={0.5}
              width={239}
              height={85}
              rx={9.5}
              stroke={MINI.border}
              strokeWidth={1}
              fill="none"
            />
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
    case "study": {
      const ticks = Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 - 90) * (Math.PI / 180);
        const major = i % 3 === 0;
        const r1 = major ? 21 : 22.5;
        const r2 = 25;
        return {
          x1: 35 + Math.cos(a) * r1,
          y1: 35 + Math.sin(a) * r1,
          x2: 35 + Math.cos(a) * r2,
          y2: 35 + Math.sin(a) * r2,
          major,
        };
      });
      // Progress bead at 73% around radius 29 (starting at -90 deg)
      const endAngle = (-90 + 0.73 * 360) * (Math.PI / 180);
      const bx = 35 + Math.cos(endAngle) * 29;
      const by = 35 + Math.sin(endAngle) * 29;
      const circ = 2 * Math.PI * 29;
      return (
        <View style={styles.visualBox}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Svg width={70} height={70} viewBox="0 0 70 70">
              <Defs>
                <LinearGradient id="demoDialFace" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" />
                  <Stop offset="100%" stopColor="#EFE5D4" />
                </LinearGradient>
                <LinearGradient id="demoDialArc" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor={MINI.primaryBright} />
                  <Stop offset="100%" stopColor={MINI.primary} />
                </LinearGradient>
              </Defs>
              {/* Soft outer drop shadow & recessed ring */}
              <Circle cx={35} cy={36.5} r={30} fill="#000000" opacity={0.08} />
              <Circle cx={35} cy={35} r={29} stroke={MINI.border} strokeWidth={5} fill="url(#demoDialFace)" />
              <Circle cx={35} cy={35} r={25.5} stroke={MINI.border} strokeWidth={0.75} fill="none" opacity={0.7} />
              {/* Minute ticks */}
              {ticks.map((t, i) => (
                <Line
                  key={i}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.major ? MINI.burnt : MINI.muted}
                  strokeWidth={t.major ? 1.5 : 0.9}
                  strokeLinecap="round"
                  opacity={t.major ? 0.8 : 0.45}
                />
              ))}
              {/* Subtle clock hands */}
              <Line x1={35} y1={35} x2={35} y2={22} stroke={MINI.burnt} strokeWidth={1.8} strokeLinecap="round" />
              <Line x1={35} y1={35} x2={27} y2={39} stroke={MINI.muted} strokeWidth={1.3} strokeLinecap="round" />
              <Circle cx={35} cy={35} r={2.2} fill={MINI.primary} />
              {/* Progress arc */}
              <Circle
                cx={35}
                cy={35}
                r={29}
                stroke="url(#demoDialArc)"
                strokeWidth={4.8}
                strokeDasharray={`${circ}`}
                strokeDashoffset={`${circ * (1 - 0.73)}`}
                strokeLinecap="round"
                fill="none"
                transform="rotate(-90 35 35)"
              />
              {/* Glowing endpoint bead */}
              <Circle cx={bx} cy={by} r={5.5} fill={MINI.primary} opacity={0.22} />
              <Circle cx={bx} cy={by} r={3.2} fill="#FFFFFF" stroke={MINI.primary} strokeWidth={1.8} />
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
    }
    case "wind-down":
      return (
        <View style={styles.visualBox}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Svg width={44} height={44} viewBox="0 0 44 44">
              <Defs>
                <LinearGradient id="demoNightSky" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#3B3345" />
                  <Stop offset="100%" stopColor="#262030" />
                </LinearGradient>
              </Defs>
              <Circle cx={22} cy={22} r={20} fill="url(#demoNightSky)" />
              <Path
                d="M 26 13.5 A 9.5 9.5 0 1 0 30.5 27.5 A 7.5 7.5 0 1 1 26 13.5 Z"
                fill="#F7E3BE"
              />
              <Circle cx={15} cy={14} r={1.2} fill="#F7E3BE" opacity={0.9} />
              <Circle cx={28} cy={12} r={0.9} fill="#F7E3BE" opacity={0.7} />
              <Circle cx={31} cy={20} r={1} fill="#F7E3BE" opacity={0.6} />
            </Svg>
            <View style={{ flex: 1, gap: 5 }}>
              {[
                { label: "Dim lights & silence alerts", done: true },
                { label: "Write tomorrow's first step", done: true },
                { label: "Log bedtime & wake time", done: false },
              ].map((item) => (
                <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <View
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: item.done ? MINI.primary : "transparent",
                      borderWidth: item.done ? 0 : 1.4,
                      borderColor: MINI.muted,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {item.done ? <SymbolView {...symbolProps("checkmark")} size={8.5} tintColor="#FFF" /> : null}
                  </View>
                  <T
                    size={10.5}
                    style={{
                      color: item.done ? MINI.muted : MINI.ink,
                      textDecorationLine: item.done ? "line-through" : "none",
                    }}
                    allowFontScaling={false}
                    numberOfLines={1}
                  >
                    {item.label}
                  </T>
                </View>
              ))}
            </View>
          </View>
        </View>
      );
    case "money":
      return (
        <View style={styles.visualBox}>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <T size={11} weight="700" style={{ color: MINI.ink }} allowFontScaling={false}>
                Savings goal example
              </T>
              <T size={11} weight="700" tabular style={{ color: MINI.primary }} allowFontScaling={false}>
                $320 / $500
              </T>
            </View>
            <Svg width="100%" height={20} viewBox="0 0 220 20" preserveAspectRatio="xMidYMid meet">
              <Defs>
                <LinearGradient id="demoMoneyTrack" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#E1D5C1" />
                  <Stop offset="100%" stopColor="#EFE5D3" />
                </LinearGradient>
                <LinearGradient id="demoMoneyFill" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0%" stopColor={MINI.primary} />
                  <Stop offset="100%" stopColor={MINI.primaryBright} />
                </LinearGradient>
              </Defs>
              {/* Recessed track */}
              <Rect x={0} y={5} width={220} height={10} rx={5} fill="url(#demoMoneyTrack)" />
              {/* Quarter ticks */}
              {[55, 110, 165].map((tx) => (
                <Line key={tx} x1={tx} y1={5} x2={tx} y2={15} stroke="#FFF" strokeWidth={1} opacity={0.65} />
              ))}
              {/* Active fill + sheen */}
              <Rect x={0} y={5} width={140.8} height={10} rx={5} fill="url(#demoMoneyFill)" />
              <Rect x={4} y={6.5} width={132.8} height={2.5} rx={1.25} fill="#FFFFFF" opacity={0.28} />
              {/* Milestone thumb */}
              <Circle cx={140.8} cy={10} r={6.5} fill="#FFFFFF" stroke={MINI.primary} strokeWidth={2} />
            </Svg>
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
            <Svg width={66} height={66} viewBox="0 0 66 66">
              <Defs>
                <LinearGradient id="demoBreathCore" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor={MINI.primaryBright} />
                  <Stop offset="100%" stopColor={MINI.primary} />
                </LinearGradient>
              </Defs>
              <Circle cx={33} cy={33} r={30} fill={MINI.primary} opacity={0.07} />
              <Circle cx={33} cy={33} r={24} fill={MINI.primary} opacity={0.11} stroke={MINI.primary} strokeWidth={0.8} strokeOpacity={0.22} />
              <Circle cx={33} cy={33} r={18} fill={MINI.primary} opacity={0.18} />
              <Circle cx={33} cy={34.2} r={13} fill="#000" opacity={0.1} />
              <Circle cx={33} cy={33} r={13} fill="url(#demoBreathCore)" />
              {/* Subtle curved exhale wave */}
              <Path
                d="M 25.5 32 C 28 29, 31 29, 33 32 C 35 35, 38 35, 40.5 32"
                stroke="#FFFFFF"
                strokeWidth={1.8}
                strokeLinecap="round"
                fill="none"
              />
              <Path
                d="M 27.5 36.2 C 29.8 34.4, 31.8 34.4, 33.4 36.2 C 35 38, 36.8 38, 38.6 36.2"
                stroke="#FFFFFF"
                strokeWidth={1.3}
                strokeLinecap="round"
                fill="none"
                opacity={0.78}
              />
            </Svg>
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
