import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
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
  SAMPLE_GOAL_TITLE,
  SAMPLE_TASK_TITLE,
  STORY_FILTERS,
  type StoryFilter,
  type StoryProgress,
} from "@/lib/onboarding-story";
import { domainOf } from "@/lib/store";
import { useBurnt, useThemeColors } from "@/lib/theme";
import type { Activity, Profile } from "@/lib/types";
import { minutesText } from "@/lib/words";

import { HandDrawnArrow, StoryBurst } from "./HandDrawnArrow";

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
  const c = useThemeColors();
  const burnt = useBurnt();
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
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary }} />
          <T size={13} weight="700" tone="primary" style={{ letterSpacing: 1.5 }}>
            {eyebrow}
          </T>
        </View>
        <T size={32} display style={{ color: burnt, letterSpacing: -0.6 }} accessibilityRole="header">
          {title}
        </T>
        <T size={16} tone="muted">
          {subtitle}
        </T>
      </View>
      {children}
    </ScrollView>
  );
}

/** Slide 1: Oversized wobbling "Revise for exams" card. */
export function ProblemSlide({
  active,
  top,
  bottom,
  tapped,
  onTap,
}: {
  active: boolean;
  top: number;
  bottom: number;
  tapped: boolean;
  onTap: () => void;
}) {
  const c = useThemeColors();
  const still = useReduceMotion();
  const tilt = useSharedValue(0);
  const shift = useSharedValue(0);

  useEffect(() => {
    if (!active || still) {
      tilt.value = withTiming(0, { duration: 150 });
      shift.value = withTiming(0, { duration: 150 });
      return;
    }
    tilt.value = withRepeat(
      withSequence(
        withTiming(-1.8, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        withTiming(1.8, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
    shift.value = withRepeat(
      withSequence(
        withTiming(-3, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        withTiming(3, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [active, shift, still, tilt]);

  const wobble = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.value}deg` }, { translateX: shift.value }],
  }));

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="THE PROBLEM"
      title="Big goals freeze you."
      subtitle="Most to-do lists hand you a giant vague task and leave you staring at it."
    >
      <View style={{ marginTop: 4 }}>
        <HandDrawnArrow label="Not sure where to start?" direction="down-right" active={active} align="left" />

        <Animated.View style={wobble}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${SAMPLE_TASK_TITLE}. Tap to see how LifeMaxxing starts smaller.`}
            onPress={() => {
              softTap();
              onTap();
            }}
            className="rounded-card bg-card p-inset active:opacity-85"
            style={{
              borderWidth: 1.5,
              borderColor: tapped ? c.primary : c.border,
              paddingVertical: 28,
              paddingHorizontal: 22,
              gap: 12,
              shadowColor: "#000",
              shadowOpacity: 0.08,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
            }}
          >
            <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
              <T size={12} weight="700" tone="muted" style={{ letterSpacing: 1.4 }}>
                OVERDUE · VAGUE
              </T>
              <T size={13} tone="muted" tabular>
                3+ hours?
              </T>
            </View>
            <T size={30} display>
              {SAMPLE_TASK_TITLE}
            </T>
            <T size={15} tone="muted">
              Read everything… maybe make notes… finish chapters 1–9…
            </T>
            <View className="self-start rounded-full bg-secondary px-3 py-2" style={{ marginTop: 4 }}>
              <T size={13} weight="600" tone={tapped ? "primary" : "default"}>
                {tapped ? "Ready — swipe or tap Next" : "Tap this task"}
              </T>
            </View>
          </Pressable>
        </Animated.View>
      </View>
    </SlideShell>
  );
}

/** Slide 2: Tap to match "Revise for exams" to 3 real small activities from the library. */
export function BreakdownSlide({
  active,
  top,
  bottom,
  steps,
  splitDone,
  onSplit,
}: {
  active: boolean;
  top: number;
  bottom: number;
  steps: Activity[];
  splitDone: boolean;
  onSplit: () => void;
}) {
  const c = useThemeColors();
  const still = useReduceMotion();
  const total = planMinutes(steps.map((s) => s.id), steps);

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="SMALL STEPS"
      title="Start with real wins."
      subtitle="Instead of pretending to split text magically, LifeMaxxing matches your goal to short, proven activities from its library."
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Match Revise for exams to three small library activities"
        onPress={() => {
          celebrateTap();
          onSplit();
        }}
        className="rounded-card bg-card p-inset active:opacity-85"
        style={{ borderWidth: 1, borderColor: splitDone ? c.primary : c.border, gap: 6 }}
      >
        <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
          <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1.4 }}>
            YOUR GOAL
          </T>
          <T size={13} tone="muted" tabular>
            {splitDone ? `${steps.length} matched · ${minutesText(total)}` : "Tap to match"}
          </T>
        </View>
        <T size={22} display>
          {SAMPLE_TASK_TITLE}
        </T>
        {!splitDone ? (
          <View style={{ marginTop: 6 }}>
            <PrimaryButton
              label="Match 3 small activities"
              icon="sparkles"
              onPress={() => {
                celebrateTap();
                onSplit();
              }}
            />
          </View>
        ) : null}
      </Pressable>

      <HandDrawnArrow
        label="Big task, small steps."
        direction="down"
        active={active && splitDone}
        align="center"
      />

      {splitDone ? (
        <View className="rounded-card bg-card px-inset py-stack" style={{ borderWidth: 1, borderColor: c.border }}>
          {steps.map((a, i) => (
            <SplitRow key={a.id} activity={a} index={i} total={steps.length} still={still} />
          ))}
        </View>
      ) : (
        <View
          className="rounded-card border border-dashed bg-secondary/40 p-inset"
          style={{ borderColor: c.border, paddingVertical: 24, alignItems: "center" }}
        >
          <T size={15} tone="muted" style={{ textAlign: "center" }}>
            Tap above to reveal three real study activities from the library.
          </T>
        </View>
      )}
    </SlideShell>
  );
}

function SplitRow({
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
  const y = useSharedValue(still ? 0 : -14);

  useEffect(() => {
    if (still) {
      opacity.value = 1;
      y.value = 0;
      return;
    }
    opacity.value = withDelay(index * 110, withTiming(1, { duration: 240 }));
    y.value = withDelay(index * 110, withSpring(0, { dampingRatio: 0.85, duration: 360 }));
  }, [index, opacity, still, y]);

  const anim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }],
  }));

  return (
    <Animated.View style={anim}>
      {index > 0 ? <View className="h-hairline bg-border" /> : null}
      <QuestRow
        activity={activity}
        strong={index === 0}
        note={`Step ${index + 1} of ${total} · from the library`}
        onPress={() => {}}
      />
    </Animated.View>
  );
}

/** Slide 3: Steps settle into a real Today card with two sequential arrows. */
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
      subtitle="LifeMaxxing builds a calm plan inside the minutes you actually have today."
    >
      <HandDrawnArrow
        label="Fits your time"
        direction="down-right"
        active={active}
        align="left"
        onDrawn={() => setFirstArrowDone(true)}
      />

      <View className="rounded-card bg-card p-inset" style={{ gap: 12, borderWidth: 1, borderColor: c.border }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
          <T size={13} weight="700" tone="primary" style={{ letterSpacing: 1.4 }}>
            SAMPLE DAY
          </T>
          <T size={13} tone="muted" tabular>
            {minutesText(total)} of 45 min
          </T>
        </View>
        <Meter
          label="0 of 3 done today"
          value={0}
          max={steps.length}
          valueText={`0 min / ${minutesText(total)}`}
        />
        <View>
          {steps.map((a, i) => (
            <View key={a.id}>
              {i > 0 ? <View className="h-hairline bg-border" /> : null}
              <View
                style={
                  i === 0
                    ? {
                        borderRadius: 12,
                        borderWidth: confirmed ? 1.5 : 1,
                        borderColor: c.primary,
                        backgroundColor: c.secondary,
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
      </View>

      <HandDrawnArrow
        label="Start here."
        direction="up-left"
        active={active && firstArrowDone}
        align="right"
      />

      {confirmed ? (
        <T size={14} tone="primary" weight="600" style={{ textAlign: "center" }}>
          Nice. Now let's try finishing one.
        </T>
      ) : null}
    </SlideShell>
  );
}

/** Slide 4: Tick off one step with a gentle celebration. Zero writes to real progress. */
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
  const c = useThemeColors();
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
      subtitle="Tick the circle next to any step below. This is a safe sample — nothing is added to your real history."
    >
      <View className="rounded-card bg-card p-inset" style={{ gap: 12, borderWidth: 1, borderColor: checkedId ? c.primary : c.border }}>
        <Meter
          label={checkedId ? "1 of 3 done today" : "0 of 3 done today"}
          value={doneCount}
          max={steps.length}
          valueText={`${minutesText(doneMins)} / ${minutesText(totalMins)}`}
        />
        <View>
          {steps.map((a, i) => {
            const isDone = checkedId === a.id;
            return (
              <View key={a.id} style={{ position: "relative" }}>
                {i > 0 ? <View className="ml-[44px] h-hairline bg-border" /> : null}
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
      </View>

      <HandDrawnArrow
        label="That's one step closer."
        direction="up"
        active={active && Boolean(checkedId)}
        align="center"
      />
    </SlideShell>
  );
}

/** Slide 5: Real task swap + guilt-free return preview. */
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
  const c = useThemeColors();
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
      subtitle="Swap any suggestion that does not fit right now, and come back cleanly whenever life gets busy."
    >
      <HandDrawnArrow
        label="Not feeling it? Swap it."
        direction="down-right"
        active={active}
        align="left"
        onDrawn={() => setFirstArrowDone(true)}
      />

      <View className="rounded-card bg-card px-inset py-stack" style={{ borderWidth: 1, borderColor: swapped ? c.primary : c.border }}>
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
      </View>

      <HandDrawnArrow
        label="Missed a few days? Start light."
        direction="down-left"
        active={active && firstArrowDone}
        align="right"
      />

      <View className="rounded-card bg-card p-inset" style={{ gap: 8, borderWidth: 1, borderColor: c.border }}>
        <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1.5 }}>
          WELCOME BACK
        </T>
        <T size={20} display>
          Good to have you back.
        </T>
        <T size={14} tone="muted">
          You were away for 4 days. Nothing you earned was lost, and you owe nothing to yesterday.
        </T>
        <View className="self-start rounded-control bg-secondary px-3 py-2" style={{ marginTop: 2 }}>
          <T size={13} weight="600">
            Start light today
          </T>
        </View>
      </View>
    </SlideShell>
  );
}

/** Slide 6: Your next chapter — progress moves toward the sample goal. */
export function ChapterSlide({
  active,
  top,
  bottom,
  profile,
  nextStep,
  revealed,
  onReveal,
}: {
  active: boolean;
  top: number;
  bottom: number;
  profile: Profile;
  nextStep: Activity;
  revealed: boolean;
  onReveal: () => void;
}) {
  const c = useThemeColors();
  const still = useReduceMotion();
  const progressValue = revealed ? 1 : 0;
  const barWidth = useSharedValue(0);

  useEffect(() => {
    if (!revealed) {
      barWidth.value = 0;
      return;
    }
    barWidth.value = still ? 1 : withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [barWidth, revealed, still]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: barWidth.value > 0 && barWidth.value < 1 ? 1 + (1 - barWidth.value) * 0.015 : 1 }],
  }));

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="YOUR NEXT CHAPTER"
      title="See why today matters."
      subtitle="Every finished step moves the needle on the goal you actually care about — right at the top of Today."
    >
      <Animated.View style={pulseStyle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview progress moving toward the sample goal"
          onPress={() => {
            celebrateTap();
            onReveal();
          }}
          className="rounded-card bg-card p-inset active:opacity-90"
          style={{ gap: 14, borderWidth: 1, borderColor: revealed ? c.primary : c.border }}
        >
          <View style={{ gap: 4 }}>
            <View className="flex-row items-center" style={{ gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary }} />
              <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1.5 }}>
                YOUR NEXT CHAPTER
              </T>
            </View>
            <T size={26} display>
              {SAMPLE_GOAL_TITLE}
            </T>
            <T size={14} tone="muted">
              {revealed ? "1 of 3 sessions this week toward this goal." : "0 of 3 sessions this week toward this goal."}
            </T>
          </View>

          <View className="flex-row items-center gap-item rounded-control bg-secondary p-item">
            <DomainArt domain={domainOf(profile, nextStep.domain)} rounded={12} style={{ width: 52, height: 52 }} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T size={11} weight="700" tone="primary" style={{ letterSpacing: 1.1 }}>
                ONE NEXT ACTION
              </T>
              <T weight="600">{nextStep.title}</T>
              <T size={13} tone="muted">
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

/** Slide 7: Explore library and quick filters. */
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
  const c = useThemeColors();
  const filtered = filterStoryExplore(all, filter, 3);
  const sampleDomains = ["academics", "focus", "fitness"];

  return (
    <SlideShell
      top={top}
      bottom={bottom}
      eyebrow="EXPLORE"
      title="Explore what fits."
      subtitle="Browse 15 life areas, search in seconds, or tap a filter when you want a quick win."
    >
      <View className="flex-row" style={{ gap: 10 }}>
        {sampleDomains.map((id) => {
          const dom = domainOf(profile, id);
          return (
            <View key={id} style={{ flex: 1, gap: 6 }}>
              <DomainArt domain={dom} rounded={14} style={{ width: "100%", aspectRatio: 1.05 }} />
              <T size={13} weight="600" numberOfLines={1}>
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

      <View className="rounded-card bg-card px-inset py-stack" style={{ borderWidth: 1, borderColor: c.border }}>
        {filtered.map((a, i) => (
          <View key={a.id}>
            {i > 0 ? <View className="h-hairline bg-border" /> : null}
            <QuestRow activity={a} onPress={() => {}} />
          </View>
        ))}
      </View>

      <HandDrawnArrow
        label="15 areas and quick wins."
        direction="up-left"
        active={active}
        align="right"
      />
    </SlideShell>
  );
}

/** Slide 8: Progress ring, forgiving week view (rest days included), and Pomodoro focus block. */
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
      subtitle="Track XP, active days, and forgiving runs — plus a built-in Pomodoro timer when you want a calm focus block."
    >
      <View className="rounded-card bg-card p-inset" style={{ gap: 12, borderWidth: 1, borderColor: c.border }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
          <T size={13} weight="700" tone="primary" style={{ letterSpacing: 1.4 }}>
            SAMPLE WEEK
          </T>
          <T size={13} tone="muted">
            Rest day included
          </T>
        </View>
        <Week stats={sampleStats} today={today} target={4} density={profile.prefs.density} height={64} />
      </View>

      <HandDrawnArrow
        label="Rest days never break your run."
        direction="up-right"
        active={active}
        align="left"
        onDrawn={() => setFirstArrowDone(true)}
      />

      <View className="rounded-card bg-card p-inset" style={{ gap: 12, borderWidth: 1, borderColor: running ? c.primary : c.border }}>
        <View className="flex-row items-center" style={{ gap: 16 }}>
          <ProgressRing
            progress={secondsLeft / (25 * 60)}
            size={92}
            label={formatDemoClock(secondsLeft)}
            caption="focus"
            color={c.primary}
          />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <T weight="600">Pomodoro focus</T>
            <T size={14} tone="muted">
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
                  <T size={15} weight="600">
                    Reset
                  </T>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>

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
  sampleSteps: Activity[];
  swapCandidate: Activity;
  progress: StoryProgress;
  filter: StoryFilter;
  onAction: (patch: Partial<StoryProgress>) => void;
  onFilterChange: (filter: StoryFilter) => void;
};

export function renderStorySlide(props: StorySlideProps) {
  switch (props.index) {
    case 0:
      return (
        <ProblemSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
          tapped={props.progress.problemTapped}
          onTap={() => props.onAction({ problemTapped: true })}
        />
      );
    case 1:
      return (
        <BreakdownSlide
          active={props.active}
          top={props.top}
          bottom={props.bottom}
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
