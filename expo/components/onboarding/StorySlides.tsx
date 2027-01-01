import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Meter, ProgressRing } from "@/components/native";
import { Chip, DomainArt, PrimaryButton } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { T } from "@/components/T";
import { Week } from "@/components/Week";
import { planMinutes } from "@/lib/engine";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import {
  buildSampleWeekStats,
  filterStoryExplore,
  formatDemoClock,
  GOAL_PRESETS,
  type GoalPreset,
  PAGE1_EXPLANATION,
  STORY_FILTERS,
  type StoryFilter,
  type StoryGoalId,
  type StoryProgress,
  TYPEWRITER_GOALS,
} from "@/lib/onboarding-story";
import { domainOf } from "@/lib/store";
import { ONBOARDING_BURNT, useThemeColors } from "@/lib/theme";
import type { Activity, Profile } from "@/lib/types";
import { minutesText } from "@/lib/words";

import { HandDrawnArrow, StoryBurst } from "./HandDrawnArrow";
import { BlinkingCursor, DarkCard, PressScale, WordByWordText } from "./StoryPrimitives";

const softTap = () => {
  if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
};
const celebrateTap = () => {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

function SlideShell({
  top,
  bottom,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  top: number;
  bottom: number;
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        readable,
        {
          paddingHorizontal: 20,
          paddingTop: top,
          paddingBottom: bottom,
          gap: 16,
          flexGrow: 1,
        },
      ]}
    >
      <View style={{ gap: 6 }}>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#FFB37A" }} />
          <T
            size={12}
            weight="700"
            style={{
              letterSpacing: 1.6,
              color: ONBOARDING_BURNT,
              textShadowColor: "rgba(0,0,0,0.4)",
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 3,
            }}
          >
            {eyebrow}
          </T>
        </View>
        <T
          size={32}
          display
          accessibilityRole="header"
          style={{
            color: "#FFFBF7",
            letterSpacing: -0.6,
            textShadowColor: "rgba(0,0,0,0.38)",
            textShadowOffset: { width: 0, height: 2 },
            textShadowRadius: 8,
          }}
        >
          {title}
        </T>
        <T
          size={16}
          style={{
            color: "rgba(255, 245, 234, 0.90)",
            textShadowColor: "rgba(0,0,0,0.35)",
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 4,
          }}
        >
          {subtitle}
        </T>
      </View>
      {children}
    </ScrollView>
  );
}

/**
 * Page 1: Starts with "Revise for exams", deletes & types supported real goals automatically
 * while showing "Just watch, no need to tap". After one cycle, reveals "Now choose one"
 * and enables tapping. Explanation reveals word by word below the card and above the dock.
 */
export function ProblemSlide({
  active,
  top,
  bottom,
  cycleDone,
  selectedGoalId,
  onCycleDone,
  onSelectGoal,
}: {
  active: boolean;
  top: number;
  bottom: number;
  cycleDone: boolean;
  selectedGoalId: StoryGoalId | null;
  onCycleDone: () => void;
  onSelectGoal: (id: StoryGoalId) => void;
}) {
  const still = useReduceMotion();
  const [displayText, setDisplayText] = useState(TYPEWRITER_GOALS[0]);
  const completedRef = useRef(cycleDone);
  completedRef.current = cycleDone;

  // One calm automatic typewriter cycle across supported goals, skipped immediately under Reduce Motion.
  useEffect(() => {
    if (!active) return;
    if (cycleDone) return;
    if (still) {
      setDisplayText(TYPEWRITER_GOALS[0]);
      onCycleDone();
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let phraseIdx = 0;
    let charIdx = TYPEWRITER_GOALS[0].length;
    let deleting = true;

    const tick = () => {
      if (cancelled || completedRef.current) return;
      const target = TYPEWRITER_GOALS[phraseIdx];

      if (deleting) {
        if (charIdx > 0) {
          charIdx -= 1;
          setDisplayText(target.slice(0, charIdx));
          timer = setTimeout(tick, 26);
        } else {
          deleting = false;
          phraseIdx = (phraseIdx + 1) % TYPEWRITER_GOALS.length;
          charIdx = 0;
          timer = setTimeout(tick, 180);
        }
      } else {
        const nextPhrase = TYPEWRITER_GOALS[phraseIdx];
        if (charIdx < nextPhrase.length) {
          charIdx += 1;
          setDisplayText(nextPhrase.slice(0, charIdx));
          timer = setTimeout(tick, 38);
        } else if (phraseIdx === 0) {
          // One full cycle finished back on "Revise for exams" — enable choices now.
          completedRef.current = true;
          onCycleDone();
        } else {
          deleting = true;
          timer = setTimeout(tick, 760);
        }
      }
    };

    setDisplayText(TYPEWRITER_GOALS[0]);
    timer = setTimeout(tick, 900);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [active, cycleDone, onCycleDone, still]);

  const activeGoalLabel = selectedGoalId
    ? GOAL_PRESETS.find((g) => g.id === selectedGoalId)?.goalText ?? displayText
    : displayText;

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="ONE APP, ANY GOAL"
      title="Start with what matters."
      subtitle="Whatever you want to change, LifeMaxxing turns it into real steps that fit today."
    >
      <View style={{ justifyContent: "space-between", flexGrow: 1, gap: 20 }}>
        <View style={{ gap: 14 }}>
          <DarkCard highlighted={cycleDone} strong style={{ paddingVertical: 24, paddingHorizontal: 20, gap: 14 }}>
            <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
              <T size={12} weight="700" style={{ letterSpacing: 1.5, color: "#FFB37A" }}>
                {cycleDone ? "NOW CHOOSE ONE" : "JUST WATCH, NO NEED TO TAP"}
              </T>
              {cycleDone && selectedGoalId ? (
                <T size={12} weight="600" style={{ color: ONBOARDING_BURNT }}>
                  Selected
                </T>
              ) : null}
            </View>

            <View
              style={{
                minHeight: 82,
                flexDirection: "row",
                alignItems: "center",
                borderRadius: 16,
                backgroundColor: "rgba(255,255,255,0.06)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.14)",
                paddingHorizontal: 16,
                paddingVertical: 14,
              }}
            >
              <T size={26} display style={{ color: "#FFFBF7", flexShrink: 1 }}>
                {activeGoalLabel || " "}
              </T>
              {!selectedGoalId && !cycleDone ? <BlinkingCursor active={active} /> : null}
            </View>

            <View style={{ gap: 10 }}>
              <T size={13} style={{ color: "rgba(255, 240, 224, 0.78)" }}>
                {cycleDone
                  ? "Pick one to preview real tasks next, or tap Next for a general example."
                  : "Examples of goals LifeMaxxing already supports:"}
              </T>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {GOAL_PRESETS.map((preset) => {
                  const selected = selectedGoalId === preset.id;
                  return (
                    <PressScale
                      key={preset.id}
                      disabled={!cycleDone}
                      accessibilityLabel={preset.label}
                      accessibilityState={{ disabled: !cycleDone, selected }}
                      onPress={() => {
                        if (!cycleDone) return;
                        softTap();
                        onSelectGoal(preset.id as StoryGoalId);
                      }}
                    >
                      <View
                        style={{
                          minHeight: 42,
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          borderRadius: 999,
                          justifyContent: "center",
                          opacity: cycleDone ? 1 : 0.45,
                          backgroundColor: selected
                            ? "#F28C38"
                            : "rgba(255, 255, 255, 0.10)",
                          borderWidth: 1,
                          borderColor: selected
                            ? "#FFE0C2"
                            : "rgba(255, 255, 255, 0.18)",
                        }}
                      >
                        <T
                          size={14}
                          weight={selected ? "700" : "500"}
                          style={{ color: selected ? "#1A0D0A" : "#FFF7F0" }}
                        >
                          {preset.label}
                        </T>
                      </View>
                    </PressScale>
                  );
                })}
              </View>
            </View>
          </DarkCard>
        </View>

        {/* Word-by-word explanation below the card and above the dock */}
        <View style={{ paddingHorizontal: 8, paddingTop: 4, paddingBottom: 8 }}>
          <WordByWordText
            text={PAGE1_EXPLANATION}
            active={active}
            delay={320}
            stepMs={95}
            size={18}
          />
        </View>
      </View>
    </SlideShell>
  );
}

/**
 * Page 2: Real library tasks AND real starter steps for the goal chosen on Page 1
 * (or a real general example if none was chosen).
 */
export function BreakdownSlide({
  active,
  top,
  bottom,
  preset,
  steps,
  splitDone,
  onSplit,
}: {
  active: boolean;
  top: number;
  bottom: number;
  preset: GoalPreset;
  steps: Activity[];
  splitDone: boolean;
  onSplit: () => void;
}) {
  const still = useReduceMotion();
  const total = planMinutes(steps.map((s) => s.id), steps);

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="SMALL STEPS"
      title={preset.id === "general" ? "Here is a real example." : "Real tasks, real steps."}
      subtitle={
        preset.id === "general"
          ? "No goal picked yet, so here are three real starter activities and how each one begins."
          : `Matched directly from the library for "${preset.goalText}" — no fake AI splitting.`
      }
    >
      <DarkCard highlighted={splitDone} strong style={{ gap: 10 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: "#FFB37A" }}>
            {preset.id === "general" ? "GENERAL EXAMPLE" : "YOUR CHOSEN GOAL"}
          </T>
          <T size={13} tabular style={{ color: "rgba(255, 240, 224, 0.78)" }}>
            {splitDone ? `${steps.length} real tasks · ${minutesText(total)}` : "Ready to reveal"}
          </T>
        </View>
        <T size={22} display style={{ color: "#FFFBF7" }}>
          {preset.goalText}
        </T>
        {!splitDone ? (
          <View style={{ marginTop: 4 }}>
            <PrimaryButton
              label="Show real tasks & steps"
              icon="sparkles"
              onPress={() => {
                celebrateTap();
                onSplit();
              }}
            />
          </View>
        ) : null}
      </DarkCard>

      <HandDrawnArrow
        label="Big task, small steps."
        direction="down"
        active={active && splitDone}
        align="center"
      />

      {splitDone ? (
        <View style={{ gap: 12 }}>
          {steps.map((a, i) => (
            <RealTaskStepCard key={a.id} activity={a} index={i} total={steps.length} still={still} />
          ))}
        </View>
      ) : (
        <DarkCard style={{ paddingVertical: 22, alignItems: "center", borderStyle: "dashed" }}>
          <T size={15} style={{ color: "rgba(255, 240, 224, 0.76)", textAlign: "center" }}>
            Tap the button above to reveal real library tasks and concrete starter steps.
          </T>
        </DarkCard>
      )}
    </SlideShell>
  );
}

function RealTaskStepCard({
  activity,
  index,
  total,
  still,
}: {
  activity: Activity;
  index: number;
  total: number;
  still: boolean;
}) {
  const opacity = useSharedValue(still ? 1 : 0);
  const y = useSharedValue(still ? 0 : 12);

  useEffect(() => {
    if (still) {
      opacity.value = 1;
      y.value = 0;
      return;
    }
    opacity.value = withDelay(index * 160, withTiming(1, { duration: 260 }));
    y.value = withDelay(index * 160, withSpring(0, { dampingRatio: 0.9, duration: 360 }));
  }, [index, opacity, still, y]);

  const anim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }],
  }));

  const previewSteps = activity.steps.slice(0, 2);

  return (
    <Animated.View style={anim}>
      <DarkCard style={{ padding: 14, gap: 8 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
          <T size={12} weight="700" style={{ letterSpacing: 1.2, color: "#FFB37A" }}>
            TASK {index + 1} OF {total}
          </T>
          <T size={13} tabular style={{ color: "rgba(255, 240, 224, 0.78)" }}>
            {minutesText(activity.minutes)}
          </T>
        </View>
        <T size={18} weight="600" style={{ color: "#FFFBF7" }}>
          {activity.title}
        </T>
        <View style={{ gap: 4, paddingLeft: 2 }}>
          {previewSteps.map((stepText, sIdx) => (
            <View key={sIdx} className="flex-row" style={{ gap: 8 }}>
              <T size={13} weight="700" tabular style={{ color: "#FFB37A", width: 14 }}>
                {sIdx + 1}.
              </T>
              <T size={14} style={{ color: "rgba(255, 240, 224, 0.85)", flex: 1 }}>
                {stepText}
              </T>
            </View>
          ))}
        </View>
      </DarkCard>
    </Animated.View>
  );
}

/** Page 3: Steps settle into a calm Today plan with two sequential arrows. */
export function TodaySlide({
  active,
  top,
  bottom,
  steps,
  confirmed,
  onConfirm,
}: {
  active: boolean;
  top: number;
  bottom: number;
  steps: Activity[];
  confirmed: boolean;
  onConfirm: () => void;
}) {
  const c = useThemeColors();
  const [firstArrowDone, setFirstArrowDone] = useState(false);
  const total = planMinutes(steps.map((s) => s.id), steps);

  useEffect(() => {
    if (!active) setFirstArrowDone(false);
  }, [active]);

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="TODAY"
      title="Everything fits your time."
      subtitle="LifeMaxxing turns those steps into a realistic plan inside the minutes you have today."
    >
      <HandDrawnArrow
        label="Fits your time"
        direction="down-right"
        active={active}
        align="left"
        onDrawn={() => setFirstArrowDone(true)}
      />

      <DarkCard strong style={{ gap: 12 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: "#FFB37A" }}>
            SAMPLE DAY
          </T>
          <T size={13} tabular style={{ color: "rgba(255, 240, 224, 0.78)" }}>
            {minutesText(total)} of {Math.max(45, total + 10)} min
          </T>
        </View>
        <Meter
          label={`0 of ${steps.length} done today`}
          value={0}
          max={steps.length}
          valueText={`0 min / ${minutesText(total)}`}
        />
        <View>
          {steps.map((a, i) => (
            <View key={a.id}>
              {i > 0 ? <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.10)" }} /> : null}
              <View
                style={
                  i === 0
                    ? {
                        borderRadius: 12,
                        borderWidth: confirmed ? 1.5 : 1,
                        borderColor: c.primary,
                        backgroundColor: "rgba(242, 140, 56, 0.14)",
                        paddingHorizontal: 8,
                        marginHorizontal: -8,
                      }
                    : undefined
                }
              >
                <QuestRow
                  activity={a}
                  strong={i === 0}
                  note={i === 0 ? "Tap to start here" : undefined}
                  onPress={() => {
                    softTap();
                    onConfirm();
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      </DarkCard>

      <HandDrawnArrow
        label="Start here."
        direction="up-left"
        active={active && firstArrowDone}
        align="right"
      />
    </SlideShell>
  );
}

/** Page 4: Tick off one step with a gentle celebration. Zero writes to real progress. */
export function TryItSlide({
  active,
  top,
  bottom,
  steps,
  checkedId,
  onToggle,
}: {
  active: boolean;
  top: number;
  bottom: number;
  steps: Activity[];
  checkedId: string | null;
  onToggle: (id: string) => void;
}) {
  const [burstCount, setBurstCount] = useState(0);
  const doneCount = checkedId ? 1 : 0;
  const doneMins = checkedId ? (steps.find((s) => s.id === checkedId)?.minutes ?? 0) : 0;
  const totalMins = planMinutes(steps.map((s) => s.id), steps);

  const handleToggle = (id: string) => {
    const turningOn = checkedId !== id;
    if (turningOn) {
      celebrateTap();
      setBurstCount((n) => n + 1);
    } else softTap();
    onToggle(id);
  };

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="TRY IT"
      title="Feel one small win."
      subtitle="Tick the circle next to any step below. This is a safe sample — nothing touches your real history."
    >
      <DarkCard highlighted={Boolean(checkedId)} strong style={{ gap: 12 }}>
        <Meter
          label={checkedId ? `1 of ${steps.length} done today` : `0 of ${steps.length} done today`}
          value={doneCount}
          max={steps.length}
          valueText={`${minutesText(doneMins)} / ${minutesText(totalMins)}`}
        />
        <View>
          {steps.map((a, i) => {
            const isDone = checkedId === a.id;
            return (
              <View key={a.id} style={{ position: "relative" }}>
                {i > 0 ? <View style={{ marginLeft: 44, height: 1, backgroundColor: "rgba(255,255,255,0.10)" }} /> : null}
                {i === 0 ? <StoryBurst trigger={burstCount} /> : null}
                <QuestRow
                  activity={a}
                  done={isDone}
                  strong={i === 0}
                  onToggle={() => handleToggle(a.id)}
                  onPress={() => handleToggle(a.id)}
                />
              </View>
            );
          })}
        </View>
      </DarkCard>

      <HandDrawnArrow
        label="That's one step closer."
        direction="up"
        active={active && Boolean(checkedId)}
        align="center"
      />
    </SlideShell>
  );
}

/** Page 5: Real task swap + guilt-free return preview. */
export function SwapReturnSlide({
  active,
  top,
  bottom,
  primary,
  swapCandidate,
  swapped,
  onSwap,
}: {
  active: boolean;
  top: number;
  bottom: number;
  primary: Activity;
  swapCandidate: Activity;
  swapped: boolean;
  onSwap: () => void;
}) {
  const [firstArrowDone, setFirstArrowDone] = useState(false);
  const shown = swapped ? swapCandidate : primary;

  useEffect(() => {
    if (!active) setFirstArrowDone(false);
  }, [active]);

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="SWAP & RETURN"
      title="Plans bend to your day."
      subtitle="Swap anything that does not fit right now, and come back cleanly after missed days."
    >
      <HandDrawnArrow
        label="Not feeling it? Swap it."
        direction="down-right"
        active={active}
        align="left"
        onDrawn={() => setFirstArrowDone(true)}
      />

      <DarkCard highlighted={swapped} strong style={{ paddingVertical: 8, paddingHorizontal: 14 }}>
        <QuestRow
          activity={shown}
          strong
          note={swapped ? "Swapped in from the library" : "Tap the swap arrows on the right"}
          onPress={() => {
            softTap();
            onSwap();
          }}
          onSwap={() => {
            celebrateTap();
            onSwap();
          }}
        />
      </DarkCard>

      <HandDrawnArrow
        label="Missed a few days? Start light."
        direction="down-left"
        active={active && firstArrowDone}
        align="right"
      />

      <DarkCard style={{ gap: 8 }}>
        <T size={12} weight="700" style={{ letterSpacing: 1.5, color: "#FFB37A" }}>
          WELCOME BACK
        </T>
        <T size={20} display style={{ color: "#FFFBF7" }}>
          Good to have you back.
        </T>
        <T size={14} style={{ color: "rgba(255, 240, 224, 0.82)" }}>
          You were away for 4 days. Nothing you earned was lost, and you owe nothing to yesterday.
        </T>
        <View
          style={{
            alignSelf: "flex-start",
            marginTop: 4,
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 8,
            backgroundColor: "rgba(255,255,255,0.12)",
          }}
        >
          <T size={13} weight="600" style={{ color: "#FFF7F0" }}>
            Start light today
          </T>
        </View>
      </DarkCard>
    </SlideShell>
  );
}

/** Page 6: Your next chapter — progress moves toward the matching goal. */
export function ChapterSlide({
  active,
  top,
  bottom,
  profile,
  goalTitle,
  nextStep,
  revealed,
  onReveal,
}: {
  active: boolean;
  top: number;
  bottom: number;
  profile: Profile;
  goalTitle: string;
  nextStep: Activity;
  revealed: boolean;
  onReveal: () => void;
}) {
  const still = useReduceMotion();
  const progressValue = revealed ? 1 : 0;
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!revealed || still) {
      scale.value = 1;
      return;
    }
    scale.value = withSpring(1.015, { dampingRatio: 0.7, duration: 240 }, () => {
      scale.value = withSpring(1, { dampingRatio: 0.9, duration: 280 });
    });
  }, [revealed, scale, still]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="YOUR NEXT CHAPTER"
      title="See why today matters."
      subtitle="Every completed step moves the needle on your main goal — right at the top of Today."
    >
      <Animated.View style={pulseStyle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview progress moving toward the goal"
          onPress={() => {
            celebrateTap();
            onReveal();
          }}
        >
          <DarkCard highlighted={revealed} strong style={{ gap: 14 }}>
            <View style={{ gap: 4 }}>
              <View className="flex-row items-center" style={{ gap: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#FFB37A" }} />
                <T size={12} weight="700" style={{ letterSpacing: 1.5, color: "#FFB37A" }}>
                  YOUR NEXT CHAPTER
                </T>
              </View>
              <T size={24} display style={{ color: "#FFFBF7" }}>
                {goalTitle}
              </T>
              <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
                {revealed ? "1 of 3 sessions this week toward this goal." : "0 of 3 sessions this week toward this goal."}
              </T>
            </View>

            <View
              className="flex-row items-center gap-item rounded-control p-item"
              style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
            >
              <DomainArt domain={domainOf(profile, nextStep.domain)} rounded={12} style={{ width: 52, height: 52 }} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T size={11} weight="700" style={{ letterSpacing: 1.1, color: "#FFB37A" }}>
                  ONE NEXT ACTION
                </T>
                <T weight="600" style={{ color: "#FFFBF7" }}>
                  {nextStep.title}
                </T>
                <T size={13} style={{ color: "rgba(255, 240, 224, 0.78)" }}>
                  {domainOf(profile, nextStep.domain).short} · {minutesText(nextStep.minutes)}
                </T>
              </View>
            </View>

            <Meter
              label={revealed ? "1 of 3 this week" : "0 of 3 this week"}
              value={progressValue}
              max={3}
              valueText={revealed ? "33%" : "0%"}
            />

            {!revealed ? (
              <PrimaryButton
                label="See progress move"
                icon="arrow.right"
                onPress={() => {
                  celebrateTap();
                  onReveal();
                }}
              />
            ) : null}
          </DarkCard>
        </Pressable>
      </Animated.View>

      <HandDrawnArrow
        label="See why today matters."
        direction="up"
        active={active && revealed}
        align="center"
      />
    </SlideShell>
  );
}

/** Page 7: Explore library and quick filters. Always unlocked — users can tap Next without selecting anything. */
export function ExploreSlide({
  active,
  top,
  bottom,
  profile,
  all,
  filter,
  onSelectFilter,
}: {
  active: boolean;
  top: number;
  bottom: number;
  profile: Profile;
  all: Activity[];
  filter: StoryFilter;
  onSelectFilter: (f: StoryFilter) => void;
}) {
  const filtered = filterStoryExplore(all, filter, 3);
  const sampleDomains = ["academics", "focus", "fitness"];

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="EXPLORE"
      title="Explore what fits."
      subtitle="Browse 15 life areas, search in seconds, or tap Next anytime — no selection needed here."
    >
      <View className="flex-row" style={{ gap: 10 }}>
        {sampleDomains.map((id) => {
          const dom = domainOf(profile, id);
          return (
            <View key={id} style={{ flex: 1, gap: 6 }}>
              <DomainArt domain={dom} rounded={14} style={{ width: "100%", aspectRatio: 1.05 }} />
              <T size={13} weight="600" numberOfLines={1} style={{ color: "#FFFBF7" }}>
                {dom.short}
              </T>
            </View>
          );
        })}
      </View>

      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
        {STORY_FILTERS.map((f) => (
          <Chip
            key={f.id}
            label={f.label}
            selected={filter === f.id}
            onPress={() => {
              softTap();
              onSelectFilter(f.id);
            }}
          />
        ))}
      </View>

      <DarkCard strong style={{ paddingVertical: 6, paddingHorizontal: 14 }}>
        {filtered.map((a, i) => (
          <View key={a.id}>
            {i > 0 ? <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.10)" }} /> : null}
            <QuestRow activity={a} onPress={() => {}} />
          </View>
        ))}
      </DarkCard>

      <HandDrawnArrow
        label="15 areas and quick wins."
        direction="up-left"
        active={active}
        align="right"
      />
    </SlideShell>
  );
}

/** Page 8: Forgiving week view (rest days included) and interactive Pomodoro focus block. */
export function ProgressSlide({
  active,
  top,
  bottom,
  today,
  profile,
  onInteracted,
}: {
  active: boolean;
  top: number;
  bottom: number;
  today: string;
  profile: Profile;
  onInteracted: () => void;
}) {
  const c = useThemeColors();
  const [firstArrowDone, setFirstArrowDone] = useState(false);
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const sampleStats = buildSampleWeekStats(today);

  useEffect(() => {
    if (!active) {
      setFirstArrowDone(false);
      setRunning(false);
    }
  }, [active]);

  useEffect(() => {
    if (!running || !active) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [active, running]);

  const toggleTimer = () => {
    softTap();
    setRunning((r) => !r);
    onInteracted();
  };

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="PROGRESS & FOCUS"
      title="Steady beats perfect."
      subtitle="Track progress, active days, and forgiving streaks — plus a built-in focus timer in the Study room."
    >
      <DarkCard strong style={{ gap: 12 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: "#FFB37A" }}>
            SAMPLE WEEK
          </T>
          <T size={13} style={{ color: "rgba(255, 240, 224, 0.78)" }}>
            Rest day included
          </T>
        </View>
        <Week stats={sampleStats} today={today} target={4} density={profile.prefs.density} height={64} />
      </DarkCard>

      <HandDrawnArrow
        label="Rest days never break your run."
        direction="up-right"
        active={active}
        align="left"
        onDrawn={() => setFirstArrowDone(true)}
      />

      <DarkCard highlighted={running} strong style={{ gap: 12 }}>
        <View className="flex-row items-center" style={{ gap: 16 }}>
          <ProgressRing
            progress={secondsLeft / (25 * 60)}
            size={92}
            label={formatDemoClock(secondsLeft)}
            caption="focus"
            color={c.primary}
          />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <T weight="600" style={{ color: "#FFFBF7" }}>
              Focus timer
            </T>
            <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
              A calm 25-minute block whenever you need one. Preview here without logging XP.
            </T>
            <View className="flex-row" style={{ gap: 8, flexWrap: "wrap" }}>
              <Pressable
                accessibilityRole="button"
                onPress={toggleTimer}
                className="min-h-[44px] justify-center rounded-control bg-primary px-4 active:opacity-80"
              >
                <T size={15} weight="600" tone="onPrimary">
                  {running ? "Pause" : "Start"}
                </T>
              </Pressable>
              {secondsLeft < 25 * 60 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    softTap();
                    setRunning(false);
                    setSecondsLeft(25 * 60);
                  }}
                  className="min-h-[44px] justify-center rounded-control bg-secondary px-4 active:opacity-70"
                >
                  <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                    Reset
                  </T>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </DarkCard>

      <HandDrawnArrow
        label="Focus in calm blocks."
        direction="up-left"
        active={active && firstArrowDone}
        align="right"
      />
    </SlideShell>
  );
}

export type StorySlideProps = {
  index: number;
  active: boolean;
  top: number;
  bottom: number;
  profile: Profile;
  all: Activity[];
  today: string;
  preset: GoalPreset;
  sampleSteps: Activity[];
  swapCandidate: Activity;
  progress: StoryProgress;
  filter: StoryFilter;
  onAction: (patch: Partial<StoryProgress>) => void;
  onFilterChange: (filter: StoryFilter) => void;
  onSelectGoal: (id: StoryGoalId) => void;
};

export function renderStorySlide(props: StorySlideProps) {
  switch (props.index) {
    case 0:
      return (
        <ProblemSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          cycleDone={props.progress.typewriterDone}
          selectedGoalId={props.progress.selectedGoalId}
          onCycleDone={() => props.onAction({ typewriterDone: true })}
          onSelectGoal={props.onSelectGoal}
        />
      );
    case 1:
      return (
        <BreakdownSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          preset={props.preset}
          steps={props.sampleSteps}
          splitDone={props.progress.splitDone}
          onSplit={() => props.onAction({ splitDone: true })}
        />
      );
    case 2:
      return (
        <TodaySlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          steps={props.sampleSteps}
          confirmed={props.progress.todayConfirmed}
          onConfirm={() => props.onAction({ todayConfirmed: true })}
        />
      );
    case 3:
      return (
        <TryItSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          steps={props.sampleSteps}
          checkedId={props.progress.demoCheckedId}
          onToggle={(id) =>
            props.onAction({ demoCheckedId: props.progress.demoCheckedId === id ? null : id })
          }
        />
      );
    case 4:
      return (
        <SwapReturnSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          primary={props.sampleSteps[0]}
          swapCandidate={props.swapCandidate}
          swapped={props.progress.demoSwapped}
          onSwap={() => props.onAction({ demoSwapped: !props.progress.demoSwapped })}
        />
      );
    case 5:
      return (
        <ChapterSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          profile={props.profile}
          goalTitle={props.preset.goalText}
          nextStep={props.sampleSteps[0]}
          revealed={props.progress.chapterRevealed}
          onReveal={() => props.onAction({ chapterRevealed: true })}
        />
      );
    case 6:
      return (
        <ExploreSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          profile={props.profile}
          all={props.all}
          filter={props.filter}
          onSelectFilter={(f) => {
            props.onFilterChange(f);
            props.onAction({ exploreFilterTapped: true });
          }}
        />
      );
    case 7:
      return (
        <ProgressSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          today={props.today}
          profile={props.profile}
          onInteracted={() => props.onAction({ pomodoroTapped: true })}
        />
      );
    default:
      return null;
  }
}
