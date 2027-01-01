import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { vars } from "nativewind";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BackHandler, Platform, Pressable, useWindowDimensions, View } from "react-native";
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

import { OnboardingBackdrop, SoftGlassDock } from "@/components/onboarding/StoryPrimitives";
import { renderStorySlide } from "@/components/onboarding/StorySlides";
import { T } from "@/components/T";
import { library } from "@/lib/activities";
import { readable } from "@/lib/layout";
import { project, rubberband, tempo, useReduceMotion } from "@/lib/motion";
import {
  getStorySampleActivities,
  INITIAL_STORY_PROGRESS,
  isStorySlideUnlocked,
  STORY_SLIDES,
  type StoryFilter,
  type StoryGoalId,
  type StoryProgress,
} from "@/lib/onboarding-story";
import { activitiesOf, useProfile, useToday } from "@/lib/store";
import {
  ONBOARDING_BURNT,
  ONBOARDING_GRADIENT_COLORS,
  onboardingTokens,
  ThemeOverrideProvider,
} from "@/lib/theme";
import { tokenVars } from "@/lib/themes";

// The full interactive tour lives here under Profile -> "How it works" (the final setup slide is in /onboarding).
const TOUR_SLIDES = STORY_SLIDES.slice(0, -1);
const LAST_INDEX = TOUR_SLIDES.length - 1;

const hapticSelect = () => {
  if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
};
const hapticImpact = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export default function TourScreen() {
  const p = useProfile();
  const today = useToday();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const { width: winWidth } = useWindowDimensions();
  const pageWidth = Math.max(300, winWidth);
  const onboardingVars = useMemo(() => vars(tokenVars(onboardingTokens)), []);

  const [index, setIndex] = useState(0);
  const [storyProgress, setStoryProgress] = useState<StoryProgress>(INITIAL_STORY_PROGRESS);
  const [demoFilter, setDemoFilter] = useState<StoryFilter>("all");

  const translateX = useSharedValue(0);
  const dragStartX = useSharedValue(0);
  const nudgeX = useSharedValue(0);
  const indexSV = useSharedValue(0);
  const pageWidthSV = useSharedValue(pageWidth);

  const allActivities = useMemo(() => (p.id === "me" ? activitiesOf(p) : library), [p]);
  const { preset: activePreset, steps: sampleSteps, swapCandidate } = useMemo(
    () => getStorySampleActivities(allActivities, storyProgress.selectedGoalId),
    [allActivities, storyProgress.selectedGoalId],
  );

  useEffect(() => {
    translateX.value = still
      ? -index * pageWidth
      : withSpring(-index * pageWidth, { dampingRatio: 1, duration: tempo.card });
  }, [index, pageWidth, still, translateX]);

  useEffect(() => {
    indexSV.value = index;
    pageWidthSV.value = pageWidth;
  }, [index, indexSV, pageWidth, pageWidthSV]);

  const isFinal = index === LAST_INDEX;
  const demoDone = isStorySlideUnlocked(index, storyProgress);

  const goTo = useCallback((nextIndex: number) => {
    setIndex(Math.max(0, Math.min(LAST_INDEX, nextIndex)));
  }, []);

  const closeTour = useCallback(() => {
    hapticImpact();
    if (router.canGoBack()) router.back();
    else router.replace("/profile");
  }, []);

  const goNext = useCallback(() => {
    hapticImpact();
    if (isFinal) {
      closeTour();
      return;
    }
    goTo(index + 1);
  }, [closeTour, goTo, index, isFinal]);

  const goBack = useCallback(() => {
    if (index <= 0) return;
    hapticImpact();
    goTo(index - 1);
  }, [goTo, index]);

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
    setStoryProgress((prev) => ({
      ...prev,
      selectedGoalId: id,
      splitDone: false,
      demoSwapped: false,
      demoCheckedId: null,
    }));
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
      const minAllowed = -Math.min(LAST_INDEX, curIndex + 1) * w;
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
      const projected = translateX.value + project(e.velocityX, 0.992);
      const currentX = -curIndex * w;
      const threshold = w * 0.22;
      if (projected > currentX + threshold && curIndex > 0) {
        scheduleOnRN(goBack);
      } else if (projected < currentX - threshold && curIndex < LAST_INDEX) {
        scheduleOnRN(goNext);
      } else {
        translateX.value = withSpring(currentX, { dampingRatio: 1, duration: 280 });
      }
    },
  });

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value + nudgeX.value }],
  }));

  const topPad = insets.top + 8 + 44 + 12;
  const dockClearance = insets.bottom + 124;
  const currentMeta = TOUR_SLIDES[index];
  const dockHint = demoDone ? `${index + 1} of ${TOUR_SLIDES.length}` : currentMeta.hint;

  return (
    <ThemeOverrideProvider colors={onboardingTokens} scheme="dark" burntColor={ONBOARDING_BURNT}>
      <View style={[{ flex: 1, backgroundColor: "#120B0C" }, onboardingVars]}>
        <OnboardingBackdrop />

        <GestureDetector gesture={pan}>
          <View style={{ flex: 1, overflow: "hidden" }}>
            <Animated.View
              style={[
                {
                  flex: 1,
                  flexDirection: "row",
                  width: pageWidth * TOUR_SLIDES.length,
                },
                trackStyle,
              ]}
            >
              {TOUR_SLIDES.map((meta, i) => (
                <View key={meta.id} style={{ width: pageWidth, flex: 1 }}>
                  {renderStorySlide({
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
                    onSelectGoal: (id) => {
                      hapticSelect();
                      handleSelectGoal(id);
                    },
                  })}
                </View>
              ))}
            </Animated.View>
          </View>
        </GestureDetector>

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
            colors={[
              ONBOARDING_GRADIENT_COLORS[0],
              `${ONBOARDING_GRADIENT_COLORS[0]}CC`,
              `${ONBOARDING_GRADIENT_COLORS[0]}00`,
            ]}
            locations={[0, 0.65, 1]}
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none" }}
          />
          <View style={[readable, { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }]}>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={`Step ${index + 1} of ${TOUR_SLIDES.length}`}
              accessibilityValue={{ min: 1, max: TOUR_SLIDES.length, now: index + 1 }}
              style={{ flex: 1, flexDirection: "row", gap: 5 }}
            >
              {TOUR_SLIDES.map((s, i) => (
                <View
                  key={s.id}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: i <= index ? "#FFE0C2" : "rgba(255, 255, 255, 0.24)",
                  }}
                />
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={closeTour}
              hitSlop={8}
              style={{ flexShrink: 0 }}
              className="min-h-[44px] justify-center active:opacity-60"
            >
              <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                Close
              </T>
            </Pressable>
          </View>
        </View>

        <SoftGlassDock
          bottomInset={insets.bottom}
          showBack={index > 0}
          onBack={goBack}
          isFinal={isFinal}
          unlocked
          hint={dockHint}
          nextLabel={isFinal ? "Done" : "Next"}
          onNext={goNext}
        />
      </View>
    </ThemeOverrideProvider>
  );
}
