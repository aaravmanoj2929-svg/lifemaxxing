import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { Glass } from "@/components/Glass";
import { GoogleButton } from "@/components/GoogleButton";
import { HandDrawnArrow } from "@/components/onboarding/HandDrawnArrow";
import { renderStorySlide } from "@/components/onboarding/StorySlides";
import { PrimaryButton } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { Field } from "@/components/Screen";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { Wash } from "@/components/Wash";
import { library } from "@/lib/activities";
import { signInWithGoogle, useAccount } from "@/lib/auth";
import { planMinutes, rank } from "@/lib/engine";
import { readable } from "@/lib/layout";
import { project, rubberband, tempo, useReduceMotion } from "@/lib/motion";
import {
  getStorySampleActivities,
  INITIAL_STORY_PROGRESS,
  isStorySlideUnlocked,
  STORY_SLIDES,
  type StoryFilter,
  type StoryProgress,
} from "@/lib/onboarding-story";
import { ctxFor, planDefaults } from "@/lib/samples";
import {
  activitiesOf,
  applySimpleOnboarding,
  beginOnboarding,
  domainOf,
  finishOnboarding,
  replaceInPlan,
  restoreInPlan,
  skipOnboarding,
  useAppState,
  useProfile,
  useToday,
} from "@/lib/store";
import { useBurnt, useThemeColors, useWash } from "@/lib/theme";
import { minutesText } from "@/lib/words";

const LAST_INDEX = STORY_SLIDES.length - 1;

const hapticSelect = () => {
  if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
};
const hapticImpact = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};
const hapticSuccess = () => {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

export default function Onboarding() {
  const state = useAppState();
  const p = useProfile();
  const today = useToday();
  const c = useThemeColors();
  const burnt = useBurnt();
  const wash = useWash();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const still = useReduceMotion();
  const account = useAccount();
  const { width: winWidth } = useWindowDimensions();
  const pageWidth = Math.max(300, winWidth);

  const [index, setIndex] = useState(0);
  const [storyProgress, setStoryProgress] = useState<StoryProgress>(INITIAL_STORY_PROGRESS);
  const [demoFilter, setDemoFilter] = useState<StoryFilter>("all");

  // Slide 9 ("Make it yours") real setup state
  const [name, setName] = useState(p.id === "me" ? p.prefs.name : "");
  const [goal, setGoal] = useState(p.id === "me" ? (p.goals.find((g) => g.status === "active")?.title ?? "") : "");
  const [availableMinutes, setAvailableMinutes] = useState(
    p.id === "me" ? p.prefs.dailyMinutes : planDefaults.dailyMinutes,
  );
  const [goalError, setGoalError] = useState("");
  const [planRevealed, setPlanRevealed] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [swappedHistory, setSwappedHistory] = useState<string[]>([]);

  const personalizeScrollRef = useRef<ScrollView>(null);
  const revealAnchorY = useRef(0);

  const translateX = useSharedValue(0);
  const dragStartX = useSharedValue(0);
  const nudgeX = useSharedValue(0);
  const indexSV = useSharedValue(0);
  const pageWidthSV = useSharedValue(pageWidth);
  const unlockedSV = useSharedValue(false);

  const allActivities = useMemo(() => (p.id === "me" ? activitiesOf(p) : library), [p]);
  const { steps: sampleSteps, swapCandidate } = useMemo(
    () => getStorySampleActivities(allActivities),
    [allActivities],
  );

  useEffect(() => {
    beginOnboarding();
  }, []);

  // Preserve saved user fields if onboarding is reopened after setup.
  useEffect(() => {
    if (p.id !== "me") return;
    if (!name && p.prefs.name) setName(p.prefs.name);
    if (!goal) {
      const existing = p.goals.find((g) => g.status === "active")?.title;
      if (existing) setGoal(existing);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);

  // Keep slide position aligned whenever width changes (e.g. iPad rotation / web resize).
  useEffect(() => {
    translateX.value = still
      ? -index * pageWidth
      : withSpring(-index * pageWidth, { dampingRatio: 1, duration: tempo.card });
  }, [index, pageWidth, still, translateX]);

  const unlocked = isStorySlideUnlocked(index, storyProgress);
  const isFinal = index === LAST_INDEX;

  // Keep gesture worklet inputs fresh without re-reading stale closures.
  useEffect(() => {
    indexSV.value = index;
    pageWidthSV.value = pageWidth;
    unlockedSV.value = unlocked;
  }, [index, indexSV, pageWidth, pageWidthSV, unlocked, unlockedSV]);

  const goTo = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(LAST_INDEX, nextIndex));
      setIndex(clamped);
    },
    [],
  );

  const nudgeLocked = useCallback(() => {
    hapticSelect();
    if (still) return;
    nudgeX.value = withSequence(
      withTiming(-10, { duration: 70 }),
      withTiming(8, { duration: 80 }),
      withTiming(-4, { duration: 70 }),
      withTiming(0, { duration: 80 }),
    );
  }, [nudgeX, still]);

  const goNext = useCallback(() => {
    if (isFinal) return;
    if (!unlocked) {
      nudgeLocked();
      return;
    }
    hapticImpact();
    goTo(index + 1);
  }, [goTo, index, isFinal, nudgeLocked, unlocked]);

  const goBack = useCallback(() => {
    if (index <= 0) return;
    hapticImpact();
    goTo(index - 1);
  }, [goTo, index]);

  const leave = useCallback(() => {
    hapticImpact();
    skipOnboarding();
    router.replace("/today");
  }, []);

  const handleHeaderSkip = useCallback(() => {
    hapticImpact();
    if (state.onboarded) {
      leave();
      return;
    }
    if (!isFinal) {
      goTo(LAST_INDEX);
      return;
    }
    leave();
  }, [goTo, isFinal, leave, state.onboarded]);

  // Android hardware back button walks backwards through the story before exiting.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (index > 0) {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [goBack, index]);

  const updateStory = useCallback((patch: Partial<StoryProgress>) => {
    setStoryProgress((prev) => ({ ...prev, ...patch }));
  }, []);

  // Horizontal swipe gesture: back swipe is always smooth; forward swipe rubber-bands while locked.
  const pan = usePanGesture({
    activeOffsetX: [-18, 18],
    failOffsetY: [-14, 14],
    onBegin: () => {
      "worklet";
      cancelAnimation(translateX);
      dragStartX.value = translateX.value;
    },
    onUpdate: (e) => {
      "worklet";
      const curIndex = indexSV.value;
      const w = pageWidthSV.value;
      const canAdvance = unlockedSV.value;
      const minAllowed = canAdvance ? -Math.min(LAST_INDEX, curIndex + 1) * w : -curIndex * w;
      const maxAllowed = -Math.max(0, curIndex - 1) * w;
      const raw = dragStartX.value + e.translationX;
      if (raw < minAllowed) {
        translateX.value = minAllowed + rubberband(raw - minAllowed, w * 0.65);
      } else if (raw > maxAllowed) {
        translateX.value = maxAllowed + rubberband(raw - maxAllowed, w * 0.65);
      } else {
        translateX.value = raw;
      }
    },
    onDeactivate: (e) => {
      "worklet";
      const curIndex = indexSV.value;
      const w = pageWidthSV.value;
      const canAdvance = unlockedSV.value;
      const projected = translateX.value + project(e.velocityX, 0.992);
      const currentX = -curIndex * w;
      const threshold = w * 0.22;
      if (projected > currentX + threshold && curIndex > 0) {
        scheduleOnRN(goBack);
      } else if (projected < currentX - threshold && curIndex < LAST_INDEX) {
        if (canAdvance) {
          scheduleOnRN(goNext);
        } else {
          translateX.value = withSpring(currentX, { dampingRatio: 0.9, duration: 280 });
          scheduleOnRN(nudgeLocked);
        }
      } else {
        translateX.value = withSpring(currentX, { dampingRatio: 1, duration: 280 });
      }
    },
  });

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value + nudgeX.value }],
  }));

  // Slide 9: Build real first day using existing rule engine & preserve existing user data.
  const revealFirstDay = useCallback(() => {
    const trimmed = goal.trim();
    if (!trimmed) {
      setGoalError("Write one short goal so we can tailor your first day.");
      hapticSelect();
      return;
    }
    setGoalError("");
    hapticSuccess();
    applySimpleOnboarding({ name, goal: trimmed, dailyMinutes: availableMinutes });
    setSwappedHistory([]);
    setPlanRevealed(true);
    setTimeout(() => {
      if (revealAnchorY.current > 0) {
        personalizeScrollRef.current?.scrollTo({ y: Math.max(0, revealAnchorY.current - 16), animated: !still });
      }
    }, 120);
  }, [availableMinutes, goal, name, still]);

  const enterToday = useCallback(() => {
    hapticSuccess();
    finishOnboarding();
    router.replace("/today");
  }, []);

  const firstDay = useMemo(() => {
    if (!planRevealed || p.id !== "me") {
      return { items: [], reasons: new Map<string, string>(), total: 0 };
    }
    const all = activitiesOf(p);
    const byId = new Map(all.map((a) => [a.id, a]));
    const planIds = p.plan[today] ?? [];
    const ranked = rank(all, ctxFor(p, today));
    const reasons = new Map(ranked.map((r) => [r.activity.id, r.reason]));
    const items = planIds
      .map((id) => byId.get(id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
    return { items, reasons, total: planMinutes(planIds, all) };
  }, [p, planRevealed, today]);

  const swapRealTask = (oldId: string) => {
    hapticSelect();
    const next = replaceInPlan(oldId, swappedHistory);
    if (!next) {
      toast.show({ message: "No other suggestion fits right now" });
      return;
    }
    setSwappedHistory((prev) => [...prev.slice(-6), oldId]);
    toast.show({
      message: `Swapped for ${next.title}`,
      action: { label: "Undo", onPress: () => restoreInPlan(oldId, next.id) },
    });
  };

  const google = () => {
    setAuthError("");
    setAuthBusy(true);
    signInWithGoogle()
      .then(setAuthError)
      .catch(() => setAuthError("Google sign-in did not finish. Try again."))
      .finally(() => setAuthBusy(false));
  };

  if (p.id !== "me") return <View className="flex-1 bg-background" />;

  const topPad = insets.top + 8 + 44 + 12;
  const bottomPad = insets.bottom + 120;
  const currentMeta = STORY_SLIDES[index];
  const focusName = p.prefs.primary ? domainOf(p, p.prefs.primary).short : "Growth";

  const personalizeSlide = (
    <ScrollView
      ref={personalizeScrollRef}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        readable,
        {
          paddingHorizontal: 20,
          paddingTop: topPad,
          paddingBottom: bottomPad,
          gap: 18,
        },
      ]}
    >
      <View style={{ gap: 6 }}>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary }} />
          <T size={13} weight="700" tone="primary" style={{ letterSpacing: 1.5 }}>
            MAKE IT YOURS
          </T>
        </View>
        <T size={32} display style={{ color: burnt, letterSpacing: -0.6 }} accessibilityRole="header">
          Build your real first day.
        </T>
        <T size={16} tone="muted">
          Three quick details. Suggestions follow simple rules, not an AI model, and existing progress stays safe.
        </T>
      </View>

      <View className="rounded-card bg-card p-inset" style={{ gap: 20, borderWidth: 1, borderColor: c.border }}>
        <Field
          label="Your name (optional)"
          value={name}
          onChangeText={setName}
          placeholder="What should we call you?"
        />

        <View style={{ gap: 6 }}>
          <Field
            label="One goal in your own words"
            value={goal}
            onChangeText={(text) => {
              setGoal(text);
              if (goalError && text.trim()) setGoalError("");
            }}
            multiline
            placeholder="e.g. Feel ready for my exams without burning out"
          />
          {goalError ? (
            <T size={13} tone="destructive" accessibilityLiveRegion="polite">
              {goalError}
            </T>
          ) : null}
        </View>

        <Slider
          label="Time available today"
          value={availableMinutes}
          min={10}
          max={120}
          step={5}
          exact
          defaultValue={planDefaults.dailyMinutes}
          format={(v) => minutesText(v)}
          minLabel="10 min"
          maxLabel="2 h"
          detail="Be realistic rather than ambitious. You can adjust this any day."
          onChange={setAvailableMinutes}
        />

        <PrimaryButton
          label={planRevealed ? "Update my first day" : "See my first day"}
          onPress={revealFirstDay}
        />
      </View>

      {planRevealed ? (
        <View
          onLayout={(e) => {
            revealAnchorY.current = e.nativeEvent.layout.y;
          }}
          style={{ gap: 12 }}
        >
          <HandDrawnArrow
            label="Your first step is ready."
            direction="down-right"
            active={isFinal && planRevealed}
            align="left"
          />

          <View className="rounded-card bg-card p-inset" style={{ gap: 6, borderWidth: 1, borderColor: c.primary }}>
            <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1.4 }}>
              YOUR NEXT CHAPTER
            </T>
            <T size={22} display>
              {goal.trim()}
            </T>
            <T size={14} tone="muted">
              Starting with {focusName} · {minutesText(firstDay.total)} of {minutesText(availableMinutes)} planned
            </T>
          </View>

          <View className="rounded-card bg-card px-inset py-stack" style={{ borderWidth: 1, borderColor: c.border }}>
            {firstDay.items.length ? (
              firstDay.items.map((a, i) => (
                <View key={a.id}>
                  {i > 0 ? <View className="h-hairline bg-border" /> : null}
                  <QuestRow
                    activity={a}
                    strong={i === 0}
                    note={firstDay.reasons.get(a.id)}
                    onSwap={() => swapRealTask(a.id)}
                    onPress={() => {}}
                  />
                </View>
              ))
            ) : (
              <View style={{ paddingVertical: 14 }}>
                <T tone="muted">No activity matched that time budget yet. Try raising your minutes above.</T>
              </View>
            )}
          </View>
        </View>
      ) : null}

      <View className="rounded-card bg-card p-inset" style={{ gap: 12, borderWidth: 1, borderColor: c.border }}>
        {account.status === "signedIn" ? (
          <>
            <T size={18} display style={{ color: burnt }}>
              Signed in
            </T>
            <T size={15} tone="muted">
              {account.email || "Your account"}
            </T>
          </>
        ) : (
          <>
            <T size={18} display style={{ color: burnt }}>
              Sign in, if you like
            </T>
            <T size={14} tone="muted">
              Optional. Your plan and progress stay on this phone either way.
            </T>
            <GoogleButton onPress={google} disabled={authBusy} />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/sign-in")}
              className="min-h-[48px] items-center justify-center rounded-control bg-secondary px-inset active:opacity-70"
            >
              <T size={15} weight="600">
                Continue with email
              </T>
            </Pressable>
            {authError ? (
              <T size={14} tone="destructive">
                {authError}
              </T>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={planRevealed ? enterToday : leave}
              className="min-h-[44px] items-center justify-center active:opacity-60"
            >
              <T size={15} tone="primary" weight="600">
                Skip for now
              </T>
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Wash />

      <GestureDetector gesture={pan}>
        <View style={{ flex: 1, overflow: "hidden" }}>
          <Animated.View
            style={[
              {
                flex: 1,
                flexDirection: "row",
                width: pageWidth * STORY_SLIDES.length,
              },
              trackStyle,
            ]}
          >
            {STORY_SLIDES.map((meta, i) => (
              <View key={meta.id} style={{ width: pageWidth, flex: 1 }}>
                {i === LAST_INDEX
                  ? personalizeSlide
                  : renderStorySlide({
                      index: i,
                      active: i === index,
                      top: topPad,
                      bottom: bottomPad,
                      profile: p,
                      all: allActivities,
                      today,
                      sampleSteps,
                      swapCandidate: swapCandidate ?? sampleSteps[0],
                      progress: storyProgress,
                      filter: demoFilter,
                      onAction: updateStory,
                      onFilterChange: setDemoFilter,
                    })}
              </View>
            ))}
          </Animated.View>
        </View>
      </GestureDetector>

      {/* Top progress header */}
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 12,
        }}
      >
        <LinearGradient
          colors={[wash.colors[0], wash.colors[0], `${wash.colors[0]}00`]}
          locations={[0, 0.7, 1]}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none" }}
        />
        <View style={[readable, { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }]}>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={`Step ${index + 1} of ${STORY_SLIDES.length}`}
            accessibilityValue={{ min: 1, max: STORY_SLIDES.length, now: index + 1 }}
            style={{ flex: 1, flexDirection: "row", gap: 4 }}
          >
            {STORY_SLIDES.map((s, i) => (
              <View
                key={s.id}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: i <= index ? burnt : c.secondary,
                }}
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={handleHeaderSkip}
            hitSlop={8}
            style={{ flexShrink: 0 }}
            className="min-h-[44px] justify-center active:opacity-60"
          >
            <T size={15} tone="primary" weight="600">
              {state.onboarded ? "Close" : isFinal ? "Look around first" : "Skip"}
            </T>
          </Pressable>
        </View>
      </View>

      {/* Bottom floating Glass bar */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 12,
          right: 12,
          bottom: insets.bottom + 12,
          alignItems: "center",
        }}
      >
        <Glass
          style={[
            readable,
            {
              borderRadius: 28,
              padding: 8,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            },
          ]}
        >
          {index > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={goBack}
              className="min-h-[52px] justify-center px-3 active:opacity-60"
            >
              <T weight="600">Back</T>
            </Pressable>
          ) : null}

          {!isFinal ? (
            <>
              <View style={{ flex: 1, minWidth: 0, paddingHorizontal: 4 }}>
                <T size={13} tone="muted" numberOfLines={2}>
                  {unlocked ? `${index + 1} of ${STORY_SLIDES.length} · Ready` : currentMeta.hint}
                </T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !unlocked }}
                onPress={goNext}
                className={`min-h-[52px] min-w-[92px] items-center justify-center rounded-control px-4 active:opacity-80 ${
                  unlocked ? "bg-primary" : "bg-secondary"
                }`}
              >
                <T weight="600" tone={unlocked ? "onPrimary" : "muted"}>
                  Next
                </T>
              </Pressable>
            </>
          ) : (
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={planRevealed ? "Open my Today" : "See my first day"}
                onPress={planRevealed ? enterToday : revealFirstDay}
              />
            </View>
          )}
        </Glass>
      </View>
    </KeyboardAvoidingView>
  );
}
