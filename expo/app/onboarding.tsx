import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { vars } from "nativewind";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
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

import { GoogleButton } from "@/components/GoogleButton";
import { HandDrawnArrow } from "@/components/onboarding/HandDrawnArrow";
import { DarkCard, OnboardingBackdrop, SoftGlassDock } from "@/components/onboarding/StoryPrimitives";
import { renderStorySlide } from "@/components/onboarding/StorySlides";
import { PrimaryButton } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { Field } from "@/components/Screen";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { library } from "@/lib/activities";
import { signInWithGoogle, useAccount } from "@/lib/auth";
import { planMinutes, rank } from "@/lib/engine";
import { readable } from "@/lib/layout";
import { project, rubberband, tempo, useReduceMotion } from "@/lib/motion";
import {
  getGoalPreset,
  getStorySampleActivities,
  GOAL_PRESETS,
  INITIAL_STORY_PROGRESS,
  isStorySlideUnlocked,
  STORY_SLIDES,
  type StoryFilter,
  type StoryGoalId,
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
import {
  ONBOARDING_BURNT,
  ONBOARDING_GRADIENT_COLORS,
  onboardingTokens,
  ThemeOverrideProvider,
} from "@/lib/theme";
import { tokenVars } from "@/lib/themes";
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
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const still = useReduceMotion();
  const account = useAccount();
  const { width: winWidth } = useWindowDimensions();
  const pageWidth = Math.max(300, winWidth);
  const onboardingVars = useMemo(() => vars(tokenVars(onboardingTokens)), []);

  const [index, setIndex] = useState(0);
  const [storyProgress, setStoryProgress] = useState<StoryProgress>(INITIAL_STORY_PROGRESS);
  const [demoFilter, setDemoFilter] = useState<StoryFilter>("all");

  // Last page ("Make it yours") real setup state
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
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);

  const personalizeScrollRef = useRef<ScrollView>(null);
  const revealAnchorY = useRef(0);
  const nameSectionY = useRef(0);

  const translateX = useSharedValue(0);
  const dragStartX = useSharedValue(0);
  const nudgeX = useSharedValue(0);
  const indexSV = useSharedValue(0);
  const pageWidthSV = useSharedValue(pageWidth);
  const unlockedSV = useSharedValue(false);

  const allActivities = useMemo(() => (p.id === "me" ? activitiesOf(p) : library), [p]);
  const { preset: activePreset, steps: sampleSteps, swapCandidate } = useMemo(
    () => getStorySampleActivities(allActivities, storyProgress.selectedGoalId),
    [allActivities, storyProgress.selectedGoalId],
  );

  useEffect(() => {
    beginOnboarding();
  }, []);

  // Track software keyboard visibility so the floating dock hides while typing on Page 9.
  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => {
      setKeyboardOpen(true);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardOpen(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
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

  // Keep gesture worklet inputs fresh without reading stale closures.
  useEffect(() => {
    indexSV.value = index;
    pageWidthSV.value = pageWidth;
    unlockedSV.value = unlocked;
  }, [index, indexSV, pageWidth, pageWidthSV, unlocked, unlockedSV]);

  const goTo = useCallback((nextIndex: number) => {
    const clamped = Math.max(0, Math.min(LAST_INDEX, nextIndex));
    setIndex(clamped);
  }, []);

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

  const handleSelectGoal = useCallback((id: StoryGoalId) => {
    setStoryProgress((prev) => ({ ...prev, selectedGoalId: id, splitDone: false, demoSwapped: false, demoCheckedId: null }));
    setGoal((current) => {
      const trimmed = current.trim();
      const isPresetText =
        trimmed === getGoalPreset(null).goalText || GOAL_PRESETS.some((preset) => preset.goalText === trimmed);
      // Pre-fill or switch the last page's goal input only if the user hasn't typed a custom one.
      if (!trimmed || isPresetText) {
        return getGoalPreset(id).goalText;
      }
      return current;
    });
  }, []);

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

  const revealFirstDay = useCallback(() => {
    const trimmed = goal.trim();
    if (!trimmed) {
      setGoalError("Write one short goal so we can tailor your first day.");
      hapticSelect();
      return;
    }
    setGoalError("");
    Keyboard.dismiss();
    hapticSuccess();
    applySimpleOnboarding({ name, goal: trimmed, dailyMinutes: availableMinutes });
    setSwappedHistory([]);
    setPlanRevealed(true);
    setTimeout(() => {
      if (revealAnchorY.current > 0) {
        personalizeScrollRef.current?.scrollTo({
          y: Math.max(0, revealAnchorY.current - 20),
          animated: !still,
        });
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
  const dockClearance = insets.bottom + 124;
  // KeyboardAvoidingView already shrinks the viewport above the keyboard, so only keep gentle bottom breathing room while typing.
  const lastPageBottom = keyboardOpen ? 36 : dockClearance;
  const currentMeta = STORY_SLIDES[index];
  const focusName = p.prefs.primary ? domainOf(p, p.prefs.primary).short : "Growth";

  const scrollNameIntoView = () => {
    setNameFocused(true);
    setTimeout(() => {
      personalizeScrollRef.current?.scrollTo({
        y: Math.max(0, nameSectionY.current - 12),
        animated: !still,
      });
    }, 180);
  };

  const dockHint =
    index === 0
      ? unlocked
        ? "Choose one or tap Next"
        : "Just watch, no need to tap"
      : unlocked
        ? `${index + 1} of ${STORY_SLIDES.length} · Ready`
        : currentMeta.hint;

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
          paddingBottom: lastPageBottom,
          gap: 18,
        },
      ]}
    >
      <View style={{ gap: 6 }}>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#FFB37A" }} />
          <T size={12} weight="700" style={{ letterSpacing: 1.6, color: ONBOARDING_BURNT }}>
            MAKE IT YOURS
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
          Build your real first day.
        </T>
        <T size={16} style={{ color: "rgba(255, 245, 234, 0.90)" }}>
          Suggestions follow simple rules, not an AI model, and any existing progress stays safe.
        </T>
      </View>

      <DarkCard strong style={{ gap: 20 }}>
        {/* Name input with crisp white border, kept fully visible above keyboard and dock */}
        <View
          onLayout={(e) => {
            nameSectionY.current = e.nativeEvent.layout.y;
          }}
          style={{ gap: 8 }}
        >
          <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
            Your name (optional)
          </T>
          <TextInput
            accessibilityLabel="What should we call you?"
            value={name}
            onChangeText={setName}
            placeholder="What should we call you?"
            placeholderTextColor="rgba(255, 240, 224, 0.65)"
            returnKeyType="next"
            onFocus={scrollNameIntoView}
            onBlur={() => setNameFocused(false)}
            style={{
              minHeight: 54,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 14,
              fontSize: 17,
              color: "#FFFFFF",
              backgroundColor: "rgba(18, 11, 12, 0.90)",
              borderWidth: nameFocused ? 2 : 1.5,
              borderColor: "#FFFFFF",
            }}
          />
        </View>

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
      </DarkCard>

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

          <DarkCard highlighted strong style={{ gap: 6 }}>
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: "#FFB37A" }}>
              YOUR NEXT CHAPTER
            </T>
            <T size={22} display style={{ color: "#FFFBF7" }}>
              {goal.trim()}
            </T>
            <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
              Starting with {focusName} · {minutesText(firstDay.total)} of {minutesText(availableMinutes)} planned
            </T>
          </DarkCard>

          <DarkCard strong style={{ paddingVertical: 6, paddingHorizontal: 14 }}>
            {firstDay.items.length ? (
              firstDay.items.map((a, i) => (
                <View key={a.id}>
                  {i > 0 ? <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.10)" }} /> : null}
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
                <T style={{ color: "rgba(255, 240, 224, 0.78)" }}>
                  No activity matched that time budget yet. Try raising your minutes above.
                </T>
              </View>
            )}
          </DarkCard>
        </View>
      ) : null}

      {/* Optional sign-in lives strictly on the last page, never on Page 1 */}
      <DarkCard strong style={{ gap: 12 }}>
        {account.status === "signedIn" ? (
          <>
            <T size={18} display style={{ color: ONBOARDING_BURNT }}>
              Signed in
            </T>
            <T size={15} style={{ color: "rgba(255, 240, 224, 0.82)" }}>
              {account.email || "Your account"}
            </T>
          </>
        ) : (
          <>
            <T size={18} display style={{ color: ONBOARDING_BURNT }}>
              Sign in, if you like
            </T>
            <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
              Optional. Your plan and progress stay on this phone either way.
            </T>
            <GoogleButton onPress={google} disabled={authBusy} />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/sign-in")}
              className="min-h-[48px] items-center justify-center rounded-control px-inset active:opacity-75"
              style={{
                backgroundColor: "rgba(255,255,255,0.10)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.20)",
              }}
            >
              <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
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
              <T size={15} weight="600" style={{ color: ONBOARDING_BURNT }}>
                Skip for now
              </T>
            </Pressable>
          </>
        )}
      </DarkCard>
    </ScrollView>
  );

  return (
    <ThemeOverrideProvider colors={onboardingTokens} scheme="dark" burntColor={ONBOARDING_BURNT}>
      <View style={[{ flex: 1, backgroundColor: "#120B0C" }, onboardingVars]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <OnboardingBackdrop />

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
                          bottom: dockClearance,
                          profile: p,
                          all: allActivities,
                          today,
                          preset: activePreset,
                          sampleSteps,
                          swapCandidate: swapCandidate ?? sampleSteps[0],
                          progress: storyProgress,
                          filter: demoFilter,
                          onAction: updateStory,
                          onFilterChange: setDemoFilter,
                          onSelectGoal: handleSelectGoal,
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
              paddingBottom: 14,
            }}
          >
            <LinearGradient
              colors={[ONBOARDING_GRADIENT_COLORS[0], `${ONBOARDING_GRADIENT_COLORS[0]}CC`, `${ONBOARDING_GRADIENT_COLORS[0]}00`]}
              locations={[0, 0.65, 1]}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none" }}
            />
            <View style={[readable, { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }]}>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={`Step ${index + 1} of ${STORY_SLIDES.length}`}
                accessibilityValue={{ min: 1, max: STORY_SLIDES.length, now: index + 1 }}
                style={{ flex: 1, flexDirection: "row", gap: 5 }}
              >
                {STORY_SLIDES.map((s, i) => (
                  <View
                    key={s.id}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor:
                        i <= index ? "#FFE0C2" : "rgba(255, 255, 255, 0.24)",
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
                <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                  {state.onboarded ? "Close" : isFinal ? "Look around first" : "Skip"}
                </T>
              </Pressable>
            </View>
          </View>

          {/* Hide floating dock only while software keyboard is open on the final form so inputs stay unobstructed */}
          {!(isFinal && keyboardOpen) ? (
            <SoftGlassDock
              bottomInset={insets.bottom}
              showBack={index > 0}
              onBack={goBack}
              isFinal={isFinal}
              unlocked={isFinal ? true : unlocked}
              hint={dockHint}
              nextLabel={isFinal ? (planRevealed ? "Open my Today" : "See my first day") : "Next"}
              onNext={isFinal ? (planRevealed ? enterToday : revealFirstDay) : goNext}
            />
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </ThemeOverrideProvider>
  );
}
