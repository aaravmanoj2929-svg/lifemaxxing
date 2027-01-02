import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { T } from "@/components/T";
import { useReduceMotion } from "@/lib/motion";
import type { GoalPreset } from "@/lib/onboarding-story";
import { symbolProps } from "@/lib/symbols";

export type DemoSceneId = "goal" | "today" | "start" | "progress";

const SCENES: { id: DemoSceneId; label: string; caption: string }[] = [
  { id: "goal", label: "Goal", caption: "Write a goal. Watch it break into calm steps." },
  { id: "today", label: "Today", caption: "One clear next step fits the time you have." },
  { id: "start", label: "Start", caption: "Begin immediately or just try 2 minutes." },
  { id: "progress", label: "Progress", caption: "Every small step fills your chapter and week." },
];

// Authentic LifeMaxxing Daylight mini-palette so users glimpse the real app inside the phone.
const MINI = {
  bg: "#F7F1E6",
  card: "#FFFAF2",
  ink: "#2A2522",
  muted: "#6B5F54",
  burnt: "#8F3A0B",
  primary: "#934313",
  secondary: "#EFE5D3",
  border: "#E4D8C4",
  softTint: "rgba(147, 67, 19, 0.10)",
  success: "#2E6A46",
};

type ScenePresetData = {
  step1: string;
  step1Min: string;
  step2: string;
  step2Min: string;
  step3: string;
  step3Min: string;
  domainLabel: string;
  weekBars: number[];
};

const PRESET_DATA: Record<string, ScenePresetData> = {
  exams: {
    step1: "Review 10 flashcards",
    step1Min: "10 min",
    step2: "Quick recall quiz",
    step2Min: "12 min",
    step3: "Plan tomorrow's topic",
    step3Min: "5 min",
    domainLabel: "Study",
    weekBars: [0.52, 0.36, 0.7, 0.45, 0.85, 0.3, 0.1],
  },
  fitness: {
    step1: "Morning mobility flow",
    step1Min: "8 min",
    step2: "Brisk 15-min walk",
    step2Min: "15 min",
    step3: "Basic strength set",
    step3Min: "12 min",
    domainLabel: "Movement",
    weekBars: [0.65, 0.45, 0.2, 0.75, 0.6, 0.88, 0.12],
  },
  sleep: {
    step1: "Brain dump before bed",
    step1Min: "5 min",
    step2: "Dim lights & screens",
    step2Min: "10 min",
    step3: "Set steady wake time",
    step3Min: "3 min",
    domainLabel: "Rest",
    weekBars: [0.6, 0.66, 0.52, 0.72, 0.78, 0.64, 0.12],
  },
  finance: {
    step1: "Log today's spending",
    step1Min: "5 min",
    step2: "Check one subscription",
    step2Min: "8 min",
    step3: "Update savings target",
    step3Min: "6 min",
    domainLabel: "Money",
    weekBars: [0.4, 0.58, 0.3, 0.62, 0.76, 0.42, 0.1],
  },
  focus: {
    step1: "Pick your top 3 today",
    step1Min: "5 min",
    step2: "2-min tidy to start",
    step2Min: "2 min",
    step3: "One distraction block",
    step3Min: "15 min",
    domainLabel: "Focus",
    weekBars: [0.48, 0.72, 0.58, 0.4, 0.82, 0.55, 0.12],
  },
  general: {
    step1: "Write your first goal",
    step1Min: "5 min",
    step2: "2-min easy starter",
    step2Min: "2 min",
    step3: "Take a short walk",
    step3Min: "10 min",
    domainLabel: "Growth",
    weekBars: [0.45, 0.62, 0.38, 0.7, 0.78, 0.48, 0.1],
  },
};

const PHONE_W = 248;
const PHONE_SCREEN_H = 382;

/**
 * Simulated animated pointer cursor with smooth curved glide and crisp tap ripple.
 * Hidden automatically under Reduce Motion.
 */
function SimCursor({
  x,
  y,
  tapTick,
  visible,
}: {
  x: number;
  y: number;
  tapTick: number;
  visible: boolean;
}) {
  const still = useReduceMotion();
  const cx = useSharedValue(x);
  const cy = useSharedValue(y);
  const scale = useSharedValue(1);
  const rippleScale = useSharedValue(0.3);
  const rippleOpacity = useSharedValue(0);
  const opacity = useSharedValue(visible && !still ? 1 : 0);

  useEffect(() => {
    if (still || !visible) {
      cancelAnimation(cx);
      cancelAnimation(cy);
      opacity.value = 0;
      return;
    }
    opacity.value = withTiming(1, { duration: 220 });
    cx.value = withTiming(x, { duration: 540, easing: Easing.bezier(0.25, 0.1, 0.25, 1) });
    cy.value = withTiming(y, { duration: 540, easing: Easing.bezier(0.25, 0.1, 0.25, 1) });
  }, [cx, cy, opacity, still, visible, x, y]);

  useEffect(() => {
    if (still || !visible || tapTick === 0) return;
    scale.value = withSequence(
      withTiming(0.76, { duration: 110, easing: Easing.out(Easing.quad) }),
      withSpring(1, { dampingRatio: 0.72, duration: 220 }),
    );
    rippleScale.value = 0.45;
    rippleOpacity.value = 0.8;
    rippleScale.value = withTiming(2.1, { duration: 480, easing: Easing.out(Easing.cubic) });
    rippleOpacity.value = withTiming(0, { duration: 480, easing: Easing.out(Easing.cubic) });
  }, [rippleOpacity, rippleScale, scale, still, tapTick, visible]);

  const pointerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: cx.value - 13 }, { translateY: cy.value - 13 }, { scale: scale.value }],
  }));

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: rippleOpacity.value,
    transform: [{ scale: rippleScale.value }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.cursorWrap, pointerStyle]}>
      <Animated.View style={[styles.cursorRipple, rippleStyle]} />
      <View style={styles.cursorDot} />
    </Animated.View>
  );
}

/** Compact winding chapter path drawn natively for the miniature phone screen. */
function MiniChapterSvg({ filled }: { filled: number }) {
  const pts = [
    { x: 14, y: 15 },
    { x: 54, y: 7 },
    { x: 96, y: 17 },
    { x: 138, y: 8 },
    { x: 178, y: 16 },
  ];
  const d = `M 14 15 C 34 15, 34 7, 54 7 C 75 7, 75 17, 96 17 C 117 17, 117 8, 138 8 C 158 8, 158 16, 178 16`;
  const filledD =
    filled >= 4
      ? `M 14 15 C 34 15, 34 7, 54 7 C 75 7, 75 17, 96 17 C 117 17, 117 8, 138 8`
      : filled >= 3
        ? `M 14 15 C 34 15, 34 7, 54 7 C 75 7, 75 17, 96 17`
        : filled >= 2
          ? `M 14 15 C 34 15, 34 7, 54 7`
          : "";
  return (
    <Svg width="100%" height={28} viewBox="0 0 192 28" preserveAspectRatio="xMidYMid meet">
      {/* Recessed road trail bed */}
      <Path d={d} stroke={MINI.border} strokeWidth={6.5} strokeLinecap="round" fill="none" opacity={0.75} />
      <Path d={d} stroke={MINI.card} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.95} />
      <Path d={d} stroke={MINI.muted} strokeWidth={0.9} strokeDasharray="2.5 4" strokeLinecap="round" fill="none" opacity={0.35} />
      {filledD ? (
        <>
          <Path d={filledD} stroke={MINI.primary} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.16} />
          <Path d={filledD} stroke={MINI.primary} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <Path d={filledD} stroke="#FFFFFF" strokeWidth={0.85} strokeLinecap="round" fill="none" opacity={0.32} />
        </>
      ) : null}
      {pts.map((pt, i) => {
        const done = i < filled;
        const next = i === filled;
        const cy = pt.y + 2;
        return (
          <Circle
            key={`s-${i}`}
            cx={pt.x}
            cy={cy + 1}
            r={next ? 5.2 : 4.2}
            fill="#000"
            opacity={0.09}
          />
        );
      })}
      {pts.map((pt, i) => {
        const done = i < filled;
        const next = i === filled;
        const cy = pt.y + 2;
        return (
          <Circle
            key={`h-${i}`}
            cx={pt.x}
            cy={cy}
            r={next ? 8 : 0}
            fill={MINI.primary}
            opacity={next ? 0.16 : 0}
          />
        );
      })}
      {pts.map((pt, i) => {
        const done = i < filled;
        const next = i === filled;
        const cy = pt.y + 2;
        return (
          <Circle
            key={i}
            cx={pt.x}
            cy={cy}
            r={next ? 5.2 : 4.2}
            fill={done ? MINI.primary : MINI.card}
            stroke={done ? MINI.card : next ? MINI.primary : MINI.border}
            strokeWidth={next ? 2.1 : done ? 1.1 : 1.2}
          />
        );
      })}
      {pts.map((pt, i) => {
        const next = i === filled;
        return next ? <Circle key={`c-${i}`} cx={pt.x} cy={pt.y + 2} r={1.8} fill={MINI.primary} /> : null;
      })}
    </Svg>
  );
}

/**
 * Interactive miniature iPhone displaying convincing, honest previews of the real LifeMaxxing app.
 * Automatically plays a 4-scene story with cursor movement, taps, typing, scrolling, and progress growth.
 * Users can tap any scene pill to jump straight to that moment. Static keyframes under Reduce Motion.
 */
export function MiniPhoneDemo({
  preset,
  sceneIndex,
  onSceneChange,
}: {
  preset: GoalPreset;
  sceneIndex: number;
  onSceneChange: (index: number) => void;
}) {
  const still = useReduceMotion();
  const data = PRESET_DATA[preset.id] ?? PRESET_DATA.general;
  const activeScene = SCENES[sceneIndex] ?? SCENES[0];

  // Animated intra-scene states
  const [typedCount, setTypedCount] = useState(still ? preset.goalText.length : 0);
  const [splitShown, setSplitShown] = useState(still);
  const [stepChecked, setStepChecked] = useState(still);
  const [timerSec, setTimerSec] = useState(still ? 18 : 0);
  const [progressFilled, setProgressFilled] = useState(still ? 4 : 2);
  const [cursor, setCursor] = useState({ x: 120, y: 120, tap: 0, visible: false });

  // Screen fade/lift transition on scene switch
  const sceneOpacity = useSharedValue(1);
  const sceneY = useSharedValue(0);
  const scrollOffset = useSharedValue(0);
  const barsGrow = useSharedValue(still ? 1 : 0.2);

  useEffect(() => {
    setTypedCount(still ? preset.goalText.length : 0);
    setSplitShown(still);
    setStepChecked(still);
    setTimerSec(still ? 18 : 0);
    setProgressFilled(still ? 4 : 2);
    scrollOffset.value = 0;

    if (still) {
      sceneOpacity.value = 1;
      sceneY.value = 0;
      barsGrow.value = 1;
      setCursor((c) => ({ ...c, visible: false }));
      return;
    }

    sceneOpacity.value = 0;
    sceneY.value = 8;
    sceneOpacity.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
    sceneY.value = withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) });

    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(setTimeout(fn, ms));
    };

    if (activeScene.id === "goal") {
      // Scene 0: Cursor taps goal field, types goal char-by-char, taps Break into steps
      setCursor({ x: 118, y: 98, tap: 0, visible: true });
      at(420, () => setCursor((c) => ({ ...c, tap: c.tap + 1 })));
      const goalLen = preset.goalText.length;
      const stepMs = Math.min(58, Math.max(28, Math.floor(1100 / Math.max(1, goalLen))));
      for (let i = 1; i <= goalLen; i++) {
        at(560 + i * stepMs, () => setTypedCount(i));
      }
      const afterType = 560 + goalLen * stepMs + 220;
      at(afterType, () => setCursor((c) => ({ ...c, x: 124, y: 158 })));
      at(afterType + 520, () => {
        setCursor((c) => ({ ...c, tap: c.tap + 1 }));
        setSplitShown(true);
      });
      at(afterType + 1350, () => setCursor((c) => ({ ...c, visible: false })));
      at(afterType + 2300, () => onSceneChange((sceneIndex + 1) % SCENES.length));
    } else if (activeScene.id === "today") {
      // Scene 1: Gently scrolls Today, moves cursor to Start button, taps it
      setCursor({ x: 124, y: 210, tap: 0, visible: true });
      at(650, () => {
        scrollOffset.value = withTiming(-24, { duration: 680, easing: Easing.inOut(Easing.cubic) });
      });
      at(1350, () => setCursor((c) => ({ ...c, x: 124, y: 222 })));
      at(1900, () => setCursor((c) => ({ ...c, tap: c.tap + 1 })));
      at(2600, () => {
        scrollOffset.value = withTiming(0, { duration: 400 });
        setCursor((c) => ({ ...c, visible: false }));
      });
      at(3100, () => onSceneChange((sceneIndex + 1) % SCENES.length));
    } else if (activeScene.id === "start") {
      // Scene 2: Timer ticks up, cursor checks off step, taps Finish
      setCursor({ x: 40, y: 196, tap: 0, visible: true });
      at(550, () => setTimerSec(1));
      at(1100, () => setTimerSec(2));
      at(1650, () => setTimerSec(3));
      at(1050, () => {
        setCursor((c) => ({ ...c, tap: c.tap + 1 }));
        setStepChecked(true);
      });
      at(1900, () => setCursor((c) => ({ ...c, x: 146, y: 288 })));
      at(2450, () => setCursor((c) => ({ ...c, tap: c.tap + 1 })));
      at(3150, () => setCursor((c) => ({ ...c, visible: false })));
      at(3700, () => onSceneChange((sceneIndex + 1) % SCENES.length));
    } else {
      // Scene 3: Progress bars rise smoothly and chapter path advances step 2 -> 3 -> 4
      barsGrow.value = 0.12;
      barsGrow.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
      setCursor({ x: 124, y: 164, tap: 0, visible: false });
      at(750, () => setProgressFilled(3));
      at(1550, () => setProgressFilled(4));
      at(3400, () => onSceneChange((sceneIndex + 1) % SCENES.length));
    }

    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScene.id, preset.id, still]);

  const sceneAnim = useAnimatedStyle(() => ({
    opacity: sceneOpacity.value,
    transform: [{ translateY: sceneY.value }],
  }));

  const scrollAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: scrollOffset.value }],
  }));

  const barsStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: barsGrow.value }],
  }));

  const typedGoal = preset.goalText.slice(0, typedCount);

  const tabIndex = activeScene.id === "progress" ? 2 : activeScene.id === "goal" ? 1 : 0;

  return (
    <View style={{ alignItems: "center", gap: 14 }}>
      {/* Realistic miniature iPhone hardware frame */}
      <View style={styles.phoneOuter}>
        {/* Subtle left/right metallic side buttons */}
        <View style={[styles.sideBtn, { left: -3, top: 76, height: 26 }]} />
        <View style={[styles.sideBtn, { left: -3, top: 112, height: 42 }]} />
        <View style={[styles.sideBtn, { right: -3, top: 96, height: 52 }]} />

        <View style={styles.phoneBezel}>
          {/* Screen */}
          <View style={styles.phoneScreen}>
            {/* Status bar & Dynamic Island */}
            <View style={styles.statusBar}>
              <T size={9} weight="700" style={{ color: MINI.ink }} allowFontScaling={false}>
                9:41
              </T>
              <View style={styles.island} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <View style={{ width: 9, height: 5.5, borderRadius: 1.5, borderWidth: 1, borderColor: MINI.ink }}>
                  <View style={{ flex: 1, margin: 0.7, backgroundColor: MINI.ink, borderRadius: 0.5 }} />
                </View>
              </View>
            </View>

            {/* Live animated app viewport */}
            <Animated.View style={[{ flex: 1, overflow: "hidden", paddingHorizontal: 13 }, sceneAnim]}>
              {activeScene.id === "goal" ? (
                <View style={{ flex: 1, paddingTop: 10, gap: 9 }}>
                  <T size={9} weight="700" style={{ letterSpacing: 1, color: MINI.burnt }} allowFontScaling={false}>
                    NEW GOAL
                  </T>
                  <T size={16} display style={{ color: MINI.burnt, lineHeight: 19 }} allowFontScaling={false}>
                    Turn a goal into steps
                  </T>

                  {/* Animated typed input */}
                  <View style={styles.miniInput}>
                    <T size={11} weight="500" style={{ color: MINI.ink, flex: 1 }} numberOfLines={2} allowFontScaling={false}>
                      {typedGoal || "Write a goal…"}
                      {!still && typedCount < preset.goalText.length ? (
                        <T size={11} weight="700" style={{ color: MINI.primary }} allowFontScaling={false}>
                          |
                        </T>
                      ) : null}
                    </T>
                  </View>

                  {/* Action button */}
                  <View
                    style={[
                      styles.miniPrimaryBtn,
                      splitShown && { opacity: 0.88 },
                    ]}
                  >
                    <T size={10} weight="700" style={{ color: "#FFFFFF" }} allowFontScaling={false}>
                      {splitShown ? "Steps ready" : "Break into steps"}
                    </T>
                  </View>

                  {/* Generated steps unfold */}
                  <View style={{ gap: 6, marginTop: 4 }}>
                    <T size={8.5} weight="700" style={{ letterSpacing: 0.9, color: MINI.muted }} allowFontScaling={false}>
                      {splitShown ? "YOUR SMALL STEPS" : "WAITING FOR YOUR GOAL"}
                    </T>
                    {[
                      { t: data.step1, m: data.step1Min },
                      { t: data.step2, m: data.step2Min },
                      { t: data.step3, m: data.step3Min },
                    ].map((s, idx) => (
                      <View
                        key={s.t}
                        style={[
                          styles.miniStepCard,
                          {
                            opacity: splitShown ? 1 : 0.25,
                            borderColor: idx === 0 && splitShown ? MINI.primary : MINI.border,
                          },
                        ]}
                      >
                        <View
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 7,
                            backgroundColor: idx === 0 && splitShown ? MINI.primary : MINI.secondary,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <T size={8} weight="700" style={{ color: idx === 0 && splitShown ? "#FFF" : MINI.muted }} allowFontScaling={false}>
                            {idx + 1}
                          </T>
                        </View>
                        <T size={10} weight="600" style={{ color: MINI.ink, flex: 1 }} numberOfLines={1} allowFontScaling={false}>
                          {s.t}
                        </T>
                        <T size={8.5} style={{ color: MINI.muted }} allowFontScaling={false}>
                          {s.m}
                        </T>
                      </View>
                    ))}
                  </View>
                </View>
              ) : activeScene.id === "today" ? (
                <Animated.View style={[{ flex: 1, paddingTop: 10, gap: 9 }, scrollAnim]}>
                  <T size={15} display style={{ color: MINI.burnt }} allowFontScaling={false}>
                    Good morning
                  </T>

                  {/* Hero goal + chapter + one next step */}
                  <View style={styles.miniHeroCard}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <T size={7.5} weight="700" style={{ letterSpacing: 1, color: MINI.burnt }} allowFontScaling={false}>
                        GOAL
                      </T>
                      <T size={7.5} weight="600" style={{ color: MINI.primary }} allowFontScaling={false}>
                        2 of 3 this week
                      </T>
                    </View>
                    <T size={13} display style={{ color: MINI.burnt, lineHeight: 16 }} numberOfLines={2} allowFontScaling={false}>
                      {preset.goalText}
                    </T>
                    <T size={8} weight="600" style={{ color: MINI.muted }} allowFontScaling={false}>
                      Chapter 1 · step 3 of 10
                    </T>
                    <MiniChapterSvg filled={2} />

                    <View style={styles.miniNextBox}>
                      <T size={7} weight="700" style={{ letterSpacing: 0.8, color: MINI.primary }} allowFontScaling={false}>
                        ONE NEXT STEP
                      </T>
                      <T size={11} weight="700" style={{ color: MINI.ink }} numberOfLines={1} allowFontScaling={false}>
                        {data.step1}
                      </T>
                      <T size={8.5} style={{ color: MINI.muted }} allowFontScaling={false}>
                        {data.domainLabel} · {data.step1Min}
                      </T>
                    </View>

                    <View style={styles.miniPrimaryBtn}>
                      <T size={10} weight="700" style={{ color: "#FFFFFF" }} allowFontScaling={false}>
                        Start
                      </T>
                    </View>

                    <View style={{ flexDirection: "row", gap: 5 }}>
                      <View style={styles.miniQuietBtn}>
                        <T size={8.5} weight="600" style={{ color: MINI.ink }} allowFontScaling={false}>
                          Just 2 min
                        </T>
                      </View>
                      <View style={styles.miniQuietBtn}>
                        <T size={8.5} weight="600" style={{ color: MINI.ink }} allowFontScaling={false}>
                          Mark done
                        </T>
                      </View>
                    </View>
                  </View>

                  <View style={styles.miniStepCard}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 1.2, borderColor: MINI.muted }} />
                    <T size={9.5} style={{ color: MINI.ink, flex: 1 }} numberOfLines={1} allowFontScaling={false}>
                      {data.step2}
                    </T>
                    <T size={8.5} style={{ color: MINI.muted }} allowFontScaling={false}>
                      {data.step2Min}
                    </T>
                  </View>
                </Animated.View>
              ) : activeScene.id === "start" ? (
                <View style={{ flex: 1, paddingTop: 12, gap: 10 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <T size={8.5} weight="700" style={{ letterSpacing: 1, color: MINI.burnt }} allowFontScaling={false}>
                      IN PROGRESS
                    </T>
                    <View style={styles.miniTimerPill}>
                      <T size={10} weight="700" tabular style={{ color: MINI.primary }} allowFontScaling={false}>
                        {`00:0${timerSec}`.slice(-5)}
                      </T>
                    </View>
                  </View>

                  <T size={16} display style={{ color: MINI.burnt, lineHeight: 19 }} numberOfLines={2} allowFontScaling={false}>
                    {data.step1}
                  </T>

                  <View style={styles.miniHeroCard}>
                    <T size={7.5} weight="700" style={{ letterSpacing: 0.9, color: MINI.muted }} allowFontScaling={false}>
                      DO THIS NOW
                    </T>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 }}>
                      <View
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 9,
                          backgroundColor: stepChecked ? MINI.primary : "transparent",
                          borderWidth: stepChecked ? 0 : 1.5,
                          borderColor: MINI.muted,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {stepChecked ? (
                          <SymbolView {...symbolProps("checkmark")} size={10} tintColor="#FFFFFF" />
                        ) : null}
                      </View>
                      <T
                        size={10.5}
                        weight="600"
                        style={{
                          color: stepChecked ? MINI.muted : MINI.ink,
                          textDecorationLine: stepChecked ? "line-through" : "none",
                          flex: 1,
                        }}
                        numberOfLines={2}
                        allowFontScaling={false}
                      >
                        Open it and start the easiest part first
                      </T>
                    </View>

                    <View style={{ height: 1, backgroundColor: MINI.border }} />

                    <T size={8.5} style={{ color: MINI.muted, lineHeight: 12 }} allowFontScaling={false}>
                      Tip: Stop after 2 minutes if energy is low. Starting counts.
                    </T>
                  </View>

                  {stepChecked ? (
                    <View style={styles.miniSuccessBanner}>
                      <SymbolView {...symbolProps("checkmark.circle.fill")} size={13} tintColor={MINI.success} />
                      <T size={9.5} weight="600" style={{ color: MINI.success }} allowFontScaling={false}>
                        Nice start · +1 step toward Chapter 1
                      </T>
                    </View>
                  ) : null}

                  <View style={{ flexDirection: "row", gap: 6, marginTop: "auto", marginBottom: 10 }}>
                    <View style={[styles.miniQuietBtn, { flex: 0.7 }]}>
                      <T size={9} weight="600" style={{ color: MINI.muted }} allowFontScaling={false}>
                        2 min
                      </T>
                    </View>
                    <View style={[styles.miniPrimaryBtn, { flex: 1.3 }]}>
                      <T size={10} weight="700" style={{ color: "#FFFFFF" }} allowFontScaling={false}>
                        Finish step
                      </T>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={{ flex: 1, paddingTop: 10, gap: 9 }}>
                  <T size={15} display style={{ color: MINI.burnt }} allowFontScaling={false}>
                    Progress
                  </T>

                  <View style={styles.miniHeroCard}>
                    <T size={7.5} weight="700" style={{ letterSpacing: 0.9, color: MINI.burnt }} allowFontScaling={false}>
                      THIS WEEK
                    </T>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                      <T size={14} display style={{ color: MINI.burnt }} allowFontScaling={false}>
                        {progressFilled + 2} steps · 48 min
                      </T>
                      <T size={8.5} weight="700" style={{ color: MINI.primary }} allowFontScaling={false}>
                        4-day streak
                      </T>
                    </View>

                    {/* Rising weekly bars */}
                    <View style={{ flexDirection: "row", alignItems: "flex-end", height: 52, gap: 6, paddingTop: 6 }}>
                      {data.weekBars.map((h, i) => (
                        <View key={i} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 3 }}>
                          <View style={{ flex: 1, width: "100%", justifyContent: "flex-end" }}>
                            <Animated.View
                              style={[
                                {
                                  width: "100%",
                                  height: Math.max(4, Math.round(h * 38)),
                                  borderRadius: 3,
                                  backgroundColor: i === 4 ? MINI.primary : "rgba(147, 67, 19, 0.42)",
                                },
                                barsStyle,
                              ]}
                            />
                          </View>
                          <T size={7.5} weight={i === 4 ? "700" : "500"} style={{ color: i === 4 ? MINI.ink : MINI.muted }} allowFontScaling={false}>
                            {["M", "T", "W", "T", "F", "S", "S"][i]}
                          </T>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.miniHeroCard}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <T size={7.5} weight="700" style={{ letterSpacing: 0.9, color: MINI.burnt }} allowFontScaling={false}>
                        YOUR GOAL
                      </T>
                      <T size={7.5} weight="600" style={{ color: MINI.primary }} allowFontScaling={false}>
                        Chapter 1
                      </T>
                    </View>
                    <T size={11} weight="700" style={{ color: MINI.ink }} numberOfLines={1} allowFontScaling={false}>
                      {preset.goalText}
                    </T>
                    <MiniChapterSvg filled={progressFilled} />
                    <T size={8.5} style={{ color: MINI.muted }} allowFontScaling={false}>
                      Step {progressFilled} of 5 milestones
                    </T>
                  </View>
                </View>
              )}

              {/* Animated pointer cursor */}
              <SimCursor
                x={cursor.x}
                y={cursor.y}
                tapTick={cursor.tap}
                visible={cursor.visible}
              />
            </Animated.View>

            {/* Miniature floating tab bar */}
            <View style={styles.miniTabBar}>
              {[
                { label: "Today", icon: "sun.max.fill" as const },
                { label: "Goals", icon: "flag.fill" as const },
                { label: "Progress", icon: "chart.bar.fill" as const },
              ].map((tab, i) => {
                const active = i === tabIndex;
                return (
                  <View key={tab.label} style={{ alignItems: "center", gap: 2, flex: 1 }}>
                    <SymbolView
                      {...symbolProps(tab.icon)}
                      size={11}
                      tintColor={active ? MINI.primary : MINI.muted}
                    />
                    <T
                      size={7.5}
                      weight={active ? "700" : "500"}
                      style={{ color: active ? MINI.primary : MINI.muted }}
                      allowFontScaling={false}
                    >
                      {tab.label}
                    </T>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </View>

      {/* Scene selector pills so users can actively jump to any moment */}
      <View style={{ alignItems: "center", gap: 8, width: "100%" }}>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
          {SCENES.map((s, idx) => {
            const active = idx === sceneIndex;
            return (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => onSceneChange(idx)}
                style={[
                  styles.scenePill,
                  active
                    ? { backgroundColor: "#FFE4C7", borderColor: "#FFE4C7" }
                    : { backgroundColor: "rgba(255,255,255,0.10)", borderColor: "rgba(255,232,212,0.22)" },
                ]}
              >
                <T
                  size={12}
                  weight="700"
                  style={{ color: active ? "#2B1505" : "#FFF3E8" }}
                >
                  {s.label}
                </T>
              </Pressable>
            );
          })}
        </View>
        <T
          size={13}
          style={{
            color: "rgba(255, 240, 224, 0.85)",
            textAlign: "center",
            maxWidth: 280,
          }}
        >
          {activeScene.caption}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phoneOuter: {
    width: PHONE_W + 14,
    padding: 7,
    borderRadius: 42,
    backgroundColor: "#241916",
    borderWidth: 1.5,
    borderColor: "rgba(255, 224, 194, 0.28)",
    shadowColor: "#000",
    shadowOpacity: 0.48,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
    elevation: 16,
  },
  sideBtn: {
    position: "absolute",
    width: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255, 224, 194, 0.28)",
  },
  phoneBezel: {
    borderRadius: 35,
    backgroundColor: "#140D0B",
    padding: 3,
    overflow: "hidden",
  },
  phoneScreen: {
    width: "100%",
    height: PHONE_SCREEN_H,
    borderRadius: 32,
    backgroundColor: MINI.bg,
    overflow: "hidden",
  },
  statusBar: {
    height: 24,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  island: {
    width: 54,
    height: 13,
    borderRadius: 7,
    backgroundColor: "#1A1412",
  },
  miniInput: {
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: MINI.card,
    borderWidth: 1.2,
    borderColor: MINI.primary,
    paddingHorizontal: 9,
    paddingVertical: 6,
    justifyContent: "center",
  },
  miniPrimaryBtn: {
    height: 29,
    borderRadius: 9,
    backgroundColor: MINI.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  miniQuietBtn: {
    flex: 1,
    height: 26,
    borderRadius: 8,
    backgroundColor: MINI.secondary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  miniStepCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: MINI.card,
    borderWidth: 0.8,
    borderColor: MINI.border,
  },
  miniHeroCard: {
    borderRadius: 14,
    backgroundColor: MINI.card,
    borderWidth: 0.8,
    borderColor: MINI.border,
    padding: 10,
    gap: 6,
  },
  miniNextBox: {
    borderRadius: 10,
    backgroundColor: MINI.softTint,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 1.5,
  },
  miniTimerPill: {
    borderRadius: 99,
    backgroundColor: MINI.softTint,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  miniSuccessBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    backgroundColor: "rgba(46, 106, 70, 0.12)",
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  miniTabBar: {
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 250, 242, 0.96)",
    borderTopWidth: 0.5,
    borderTopColor: MINI.border,
    paddingBottom: 2,
  },
  cursorWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  cursorRipple: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E06F2C",
    backgroundColor: "rgba(224, 111, 44, 0.18)",
  },
  cursorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderWidth: 2,
    borderColor: "#934313",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  scenePill: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

export const MINI_DEMO_SCENE_COUNT = SCENES.length;
