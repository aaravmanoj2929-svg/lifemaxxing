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
  type ScrollViewInstance,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChapterMapSvg } from "@/components/ChapterMapSvg";
import { GoogleButton } from "@/components/GoogleButton";
import { MiniPhoneDemo } from "@/components/onboarding/MiniPhoneDemo";
import {
  AmbientRingsSvg,
  MomentumCurveSvg,
  OverwhelmToClaritySvg,
} from "@/components/onboarding/OnboardingArtwork";
import { DarkCard, OnboardingBackdrop, SoftGlassDock } from "@/components/onboarding/StoryPrimitives";
import { Chip, DomainArt, PrimaryButton } from "@/components/parts";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { signInWithGoogle, useAccount } from "@/lib/auth";
import { planMinutes } from "@/lib/engine";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { GENERAL_PRESET, GOAL_PRESETS, type GoalPreset } from "@/lib/onboarding-story";
import { planDefaults } from "@/lib/samples";
import {
  activitiesOf,
  applySimpleOnboarding,
  beginOnboarding,
  domainOf,
  finishOnboarding,
  skipOnboarding,
  startSession,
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

const TOTAL_SCREENS = 3;

const hapticTap = () => {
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
  const { width: winWidth } = useWindowDimensions();
  const isWide = winWidth >= 768;
  const still = useReduceMotion();
  const account = useAccount();
  const onboardingVars = useMemo(() => vars(tokenVars(onboardingTokens)), []);

  const [screen, setScreen] = useState(0); // 0: Interactive story + mini phone, 1: Goal & time, 2: First step
  const [name, setName] = useState(p.id === "me" ? p.prefs.name : "");
  const [goal, setGoal] = useState(
    p.id === "me" ? (p.goals.find((g) => g.status === "active")?.title ?? "") : "",
  );
  const [selectedPreset, setSelectedPreset] = useState<GoalPreset>(GOAL_PRESETS[0]);
  const [demoScene, setDemoScene] = useState(0);
  const [dailyMinutes, setDailyMinutes] = useState(
    p.id === "me" ? p.prefs.dailyMinutes : planDefaults.dailyMinutes,
  );
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [planReady, setPlanReady] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    beginOnboarding();
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen > 0) {
        setScreen((s) => s - 1);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [screen]);

  const handleSkip = useCallback(() => {
    hapticTap();
    skipOnboarding();
    router.replace("/today");
  }, []);

  const goBack = useCallback(() => {
    hapticTap();
    setScreen((s) => Math.max(0, s - 1));
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const goNext = useCallback(() => {
    hapticTap();
    Keyboard.dismiss();
    if (screen === 0) {
      setScreen(1);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (screen === 1) {
      const trimmedGoal = goal.trim();
      if (trimmedGoal) {
        applySimpleOnboarding({ name, goal: trimmedGoal, dailyMinutes });
        setPlanReady(true);
      } else {
        setPlanReady(false);
      }
      setScreen(2);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    hapticSuccess();
    finishOnboarding();
    router.replace("/today");
  }, [dailyMinutes, goal, name, screen]);

  const startFirstStep = useCallback((activityId?: string) => {
    hapticSuccess();
    finishOnboarding();
    if (activityId) {
      startSession(activityId);
      router.replace({ pathname: "/activity/[id]", params: { id: activityId } });
    } else {
      router.replace("/today");
    }
  }, []);

  const pickPreviewGoal = useCallback((preset: GoalPreset) => {
    hapticTap();
    setSelectedPreset(preset);
    setGoal(preset.goalText);
    setDemoScene(0);
  }, []);

  const google = () => {
    setAuthError("");
    setAuthBusy(true);
    signInWithGoogle()
      .then(setAuthError)
      .catch(() => setAuthError("Google sign-in did not finish. Try again."))
      .finally(() => setAuthBusy(false));
  };

  if (p.id !== "me") return <View className="flex-1 bg-background" />;

  const allActivities = activitiesOf(p);
  const byId = new Map(allActivities.map((a) => [a.id, a]));
  const planIds = planReady ? (p.plan[today] ?? []) : [];
  const planItems = planIds
    .map((id) => byId.get(id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));
  const firstStep = planItems[0];
  const restSteps = planItems.slice(1);
  const totalMinutes = planMinutes(planIds, allActivities);

  const estimatedSteps = Math.max(1, Math.min(4, Math.floor(dailyMinutes / 12)));
  const activePresetForDemo =
    GOAL_PRESETS.find((pr) => pr.goalText === goal.trim()) ?? selectedPreset ?? GENERAL_PRESET;

  const topPad = insets.top + 8 + 44 + 12;
  const bottomPad = keyboardOpen ? 40 : insets.bottom + 124;

  const inputStyle = {
    minHeight: 54,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    color: "#FFFFFF",
    backgroundColor: "rgba(18, 11, 12, 0.88)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 232, 212, 0.55)",
  };

  const enterAnim = (delay = 0) =>
    still ? undefined : FadeInDown.duration(420).delay(delay);

  return (
    <ThemeOverrideProvider colors={onboardingTokens} scheme="dark" burntColor={ONBOARDING_BURNT}>
      <View style={[{ flex: 1, backgroundColor: "#120B0C" }, onboardingVars]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <OnboardingBackdrop />
          <AmbientRingsSvg />

          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              screen === 0 && isWide
                ? { width: "100%", maxWidth: 960, alignSelf: "center" }
                : readable,
              {
                paddingHorizontal: 20,
                paddingTop: topPad,
                paddingBottom: bottomPad,
                gap: 20,
              },
            ]}
          >
            {screen === 0 ? (
              <>
                <View
                  style={
                    isWide
                      ? { flexDirection: "row", alignItems: "center", gap: 36, paddingTop: 12 }
                      : { gap: 20 }
                  }
                >
                  {/* Editorial narrative column */}
                  <Animated.View entering={enterAnim(0)} style={{ flex: isWide ? 1 : undefined, gap: 14 }}>
                    <View style={{ gap: 10 }}>
                      <T
                        size={12}
                        weight="700"
                        style={{ letterSpacing: 1.8, color: "#FFC899" }}
                      >
                        LIFEMAXXING
                      </T>
                      <T
                        size={isWide ? 38 : 32}
                        display
                        accessibilityRole="header"
                        style={{
                          color: "#FFFBF7",
                          letterSpacing: -0.7,
                          lineHeight: isWide ? 44 : 38,
                          textShadowColor: "rgba(0,0,0,0.35)",
                          textShadowOffset: { width: 0, height: 2 },
                          textShadowRadius: 8,
                        }}
                      >
                        Turn your goal into one small step you can do today.
                      </T>
                      <T size={16} style={{ color: "rgba(255, 245, 234, 0.90)", lineHeight: 23 }}>
                        When a goal feels too big to start, clarity disappears. LifeMaxxing breaks it into one calm, realistic action matched to your time today.
                      </T>
                    </View>

                    {/* Personalize the live miniature phone right on Screen 1 */}
                    <View style={{ gap: 8 }}>
                      <T size={12} weight="700" style={{ letterSpacing: 1.2, color: "rgba(255, 224, 194, 0.80)" }}>
                        TRY A GOAL IN THE PREVIEW
                      </T>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                        {GOAL_PRESETS.map((preset) => {
                          const selected = activePresetForDemo.id === preset.id;
                          return (
                            <Pressable
                              key={preset.id}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              onPress={() => pickPreviewGoal(preset)}
                              style={{
                                minHeight: 36,
                                paddingHorizontal: 12,
                                borderRadius: 99,
                                justifyContent: "center",
                                backgroundColor: selected ? "#FFE4C7" : "rgba(20, 12, 13, 0.56)",
                                borderWidth: 1,
                                borderColor: selected ? "#FFE4C7" : "rgba(255, 232, 212, 0.25)",
                              }}
                            >
                              <T
                                size={13}
                                weight="600"
                                style={{ color: selected ? "#2B1505" : "#FFF3E8" }}
                              >
                                {preset.label}
                              </T>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    {isWide ? (
                      <DarkCard style={{ gap: 10, paddingVertical: 14 }}>
                        <MomentumCurveSvg activeStep={demoScene} />
                      </DarkCard>
                    ) : null}
                  </Animated.View>

                  {/* Realistic interactive miniature phone */}
                  <Animated.View
                    entering={enterAnim(140)}
                    style={{ alignItems: "center", justifyContent: "center" }}
                  >
                    <MiniPhoneDemo
                      preset={activePresetForDemo}
                      sceneIndex={demoScene}
                      onSceneChange={setDemoScene}
                    />
                  </Animated.View>
                </View>

                {!isWide ? (
                  <Animated.View entering={enterAnim(220)}>
                    <DarkCard style={{ gap: 10, paddingVertical: 14 }}>
                      <MomentumCurveSvg activeStep={demoScene} />
                    </DarkCard>
                  </Animated.View>
                ) : null}

                {/* 3 concise value pillars + custom SVG transformation diagram */}
                <Animated.View entering={enterAnim(280)}>
                  <DarkCard strong style={{ gap: 14 }}>
                    <OverwhelmToClaritySvg compact />
                    <View style={{ gap: 10 }}>
                      {[
                        {
                          n: "1",
                          title: "Pick what matters",
                          body: "One personal goal — type your own or tap an example.",
                        },
                        {
                          n: "2",
                          title: "Start with one doable step",
                          body: "Matched to your time, with a 2-minute option on low-energy days.",
                        },
                        {
                          n: "3",
                          title: "Keep it private",
                          body: "Everything stays on this device. Sign-in is always optional.",
                        },
                      ].map((item, idx) => (
                        <View key={item.n}>
                          {idx > 0 ? (
                            <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.10)", marginBottom: 10 }} />
                          ) : null}
                          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                            <View
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: 12,
                                backgroundColor: "rgba(242, 140, 56, 0.24)",
                                borderWidth: 1,
                                borderColor: "rgba(255, 198, 148, 0.45)",
                                alignItems: "center",
                                justifyContent: "center",
                                marginTop: 1,
                              }}
                            >
                              <T size={12} weight="700" style={{ color: "#FFE0C2" }}>
                                {item.n}
                              </T>
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                              <T size={15} weight="600" style={{ color: "#FFFBF7" }}>
                                {item.title}
                              </T>
                              <T size={13} style={{ color: "rgba(255, 240, 224, 0.78)" }}>
                                {item.body}
                              </T>
                            </View>
                          </View>
                        </View>
                      ))}
                    </View>
                  </DarkCard>
                </Animated.View>
              </>
            ) : screen === 1 ? (
              <>
                <Animated.View entering={enterAnim(0)} style={{ gap: 8 }}>
                  <T size={12} weight="700" style={{ letterSpacing: 1.6, color: "#FFC899" }}>
                    STEP 2 OF 3
                  </T>
                  <T
                    size={32}
                    display
                    accessibilityRole="header"
                    style={{
                      color: "#FFFBF7",
                      letterSpacing: -0.6,
                      textShadowColor: "rgba(0,0,0,0.35)",
                      textShadowOffset: { width: 0, height: 2 },
                      textShadowRadius: 8,
                    }}
                  >
                    Make it about you
                  </T>
                  <T size={16} style={{ color: "rgba(255, 245, 234, 0.90)" }}>
                    {goal.trim()
                      ? `We pre-filled "${goal.trim()}" from your preview. Adjust it or start fresh.`
                      : "Tap an example or write your own goal. You can change this anytime."}
                  </T>
                </Animated.View>

                <Animated.View entering={enterAnim(80)}>
                  <DarkCard style={{ gap: 8, paddingVertical: 14 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <T size={12} weight="700" style={{ letterSpacing: 1.2, color: "#FFC899" }}>
                        YOUR DAILY FIT
                      </T>
                      <T size={13} weight="600" style={{ color: "#FFFBF7" }}>
                        ~{estimatedSteps} small {estimatedSteps === 1 ? "step" : "steps"} · {minutesText(dailyMinutes)}
                      </T>
                    </View>
                    <OverwhelmToClaritySvg compact />
                  </DarkCard>
                </Animated.View>

                <Animated.View entering={enterAnim(140)}>
                  <DarkCard strong style={{ gap: 18 }}>
                    <View style={{ gap: 8 }}>
                      <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                        Example goals
                      </T>
                      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                        {GOAL_PRESETS.map((preset) => (
                          <Chip
                            key={preset.id}
                            label={preset.label}
                            selected={goal.trim() === preset.goalText}
                            onPress={() => {
                              setSelectedPreset(preset);
                              setGoal(preset.goalText);
                            }}
                          />
                        ))}
                      </View>
                    </View>

                    <View style={{ gap: 8 }}>
                      <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                        Your goal (optional)
                      </T>
                      <TextInput
                        accessibilityLabel="Your goal"
                        value={goal}
                        onChangeText={setGoal}
                        placeholder="Write a goal in your own words"
                        placeholderTextColor="rgba(255, 240, 224, 0.58)"
                        multiline
                        style={[inputStyle, { minHeight: 74, textAlignVertical: "top" }]}
                      />
                    </View>

                    <Slider
                      label="Time available today"
                      value={dailyMinutes}
                      min={10}
                      max={120}
                      step={5}
                      exact
                      defaultValue={planDefaults.dailyMinutes}
                      format={(v) => minutesText(v)}
                      minLabel="10 min"
                      maxLabel="2 h"
                      detail="Start small so it feels easy to finish."
                      onChange={setDailyMinutes}
                    />

                    <View style={{ gap: 8 }}>
                      <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                        What should we call you? (optional)
                      </T>
                      <TextInput
                        accessibilityLabel="What should we call you?"
                        value={name}
                        onChangeText={setName}
                        placeholder="Your first name"
                        placeholderTextColor="rgba(255, 240, 224, 0.58)"
                        returnKeyType="done"
                        style={inputStyle}
                      />
                    </View>
                  </DarkCard>
                </Animated.View>
              </>
            ) : (
              <>
                <Animated.View entering={enterAnim(0)} style={{ gap: 8 }}>
                  <T size={12} weight="700" style={{ letterSpacing: 1.6, color: "#FFC899" }}>
                    STEP 3 OF 3
                  </T>
                  <T
                    size={32}
                    display
                    accessibilityRole="header"
                    style={{
                      color: "#FFFBF7",
                      letterSpacing: -0.6,
                      textShadowColor: "rgba(0,0,0,0.35)",
                      textShadowOffset: { width: 0, height: 2 },
                      textShadowRadius: 8,
                    }}
                  >
                    {firstStep
                      ? `${name.trim() ? `${name.trim()}, ` : ""}your first step is ready`
                      : "Ready when you are"}
                  </T>
                  <T size={16} style={{ color: "rgba(255, 245, 234, 0.90)" }}>
                    {firstStep
                      ? `For "${goal.trim()}" — ${minutesText(totalMinutes)} of your ${minutesText(dailyMinutes)}.`
                      : "Open your clean Today screen and add a goal whenever you want."}
                  </T>
                </Animated.View>

                {firstStep ? (
                  <Animated.View entering={enterAnim(100)}>
                    <DarkCard highlighted strong style={{ gap: 16 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                        <DomainArt domain={domainOf(p, firstStep.domain)} rounded={14} style={{ width: 60, height: 60 }} />
                        <View style={{ flex: 1, gap: 3 }}>
                          <T size={11} weight="700" style={{ letterSpacing: 1.4, color: "#FFB37A" }}>
                            CHAPTER 1 · STEP 1 OF 10
                          </T>
                          <T size={22} display style={{ color: "#FFFBF7", lineHeight: 26 }}>
                            {firstStep.title}
                          </T>
                          <T size={13} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
                            {domainOf(p, firstStep.domain).short} · {minutesText(firstStep.minutes)}
                          </T>
                        </View>
                      </View>

                      <ChapterMapSvg chapterNumber={1} stepInChapter={0} chapterLength={10} compact />

                      <PrimaryButton
                        label="Start my first step"
                        icon="play.fill"
                        onPress={() => startFirstStep(firstStep.id)}
                      />

                      {restSteps.length > 0 ? (
                        <View style={{ gap: 8, borderTopWidth: 1, borderColor: "rgba(255,255,255,0.12)", paddingTop: 12 }}>
                          <T size={11} weight="700" style={{ letterSpacing: 1.3, color: "rgba(255, 240, 224, 0.72)" }}>
                            LATER TODAY
                          </T>
                          {restSteps.map((step, i) => (
                            <View key={step.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                              <View
                                style={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 10,
                                  backgroundColor: "rgba(255,255,255,0.12)",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <T size={11} weight="700" style={{ color: "rgba(255,245,234,0.85)" }}>
                                  {i + 2}
                                </T>
                              </View>
                              <T size={14} style={{ color: "rgba(255, 245, 234, 0.90)", flex: 1 }}>
                                {step.title}
                              </T>
                              <T size={13} style={{ color: "rgba(255, 240, 224, 0.68)" }}>
                                {minutesText(step.minutes)}
                              </T>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </DarkCard>
                  </Animated.View>
                ) : (
                  <Animated.View entering={enterAnim(100)}>
                    <DarkCard strong style={{ gap: 12 }}>
                      <T size={16} style={{ color: "#FFFBF7" }}>
                        No goal picked yet. You can add one right on Today, or explore activities first.
                      </T>
                      <PrimaryButton label="Open my Today" onPress={() => startFirstStep()} />
                    </DarkCard>
                  </Animated.View>
                )}

                <Animated.View entering={enterAnim(180)}>
                  <DarkCard style={{ gap: 12 }}>
                    {account.status === "signedIn" ? (
                      <>
                        <T size={18} display style={{ color: ONBOARDING_BURNT }}>
                          Signed in
                        </T>
                        <T size={14} style={{ color: "rgba(255, 240, 224, 0.84)" }}>
                          {account.email || "Your account"}
                        </T>
                      </>
                    ) : (
                      <>
                        <T size={17} display style={{ color: ONBOARDING_BURNT }}>
                          Save with an account (optional)
                        </T>
                        <T size={13} style={{ color: "rgba(255, 240, 224, 0.78)" }}>
                          Your goal and steps already stay safely on this phone.
                        </T>
                        <GoogleButton onPress={google} disabled={authBusy} />
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => router.push("/sign-in")}
                          className="min-h-[48px] items-center justify-center rounded-control px-inset active:opacity-75"
                          style={{
                            backgroundColor: "rgba(255,255,255,0.09)",
                            borderWidth: 1,
                            borderColor: "rgba(255,255,255,0.18)",
                          }}
                        >
                          <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                            Continue with email
                          </T>
                        </Pressable>
                        {authError ? (
                          <T size={13} tone="destructive">
                            {authError}
                          </T>
                        ) : null}
                      </>
                    )}
                  </DarkCard>
                </Animated.View>
              </>
            )}
          </ScrollView>

          {/* Top progress bar & Skip (always opens user's own empty Today) */}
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
            <View
              style={[
                screen === 0 && isWide
                  ? { width: "100%", maxWidth: 960, alignSelf: "center" }
                  : readable,
                { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
              ]}
            >
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={`Step ${screen + 1} of ${TOTAL_SCREENS}`}
                accessibilityValue={{ min: 1, max: TOTAL_SCREENS, now: screen + 1 }}
                style={{ flex: 1, flexDirection: "row", gap: 6 }}
              >
                {[0, 1, 2].map((i) => (
                  <View
                    key={i}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: i <= screen ? "#FFE0C2" : "rgba(255, 255, 255, 0.24)",
                    }}
                  />
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={handleSkip}
                hitSlop={8}
                style={{ flexShrink: 0 }}
                className="min-h-[44px] justify-center active:opacity-60"
              >
                <T size={15} weight="600" style={{ color: "#FFF7F0" }}>
                  {state.onboarded ? "Close" : "Skip"}
                </T>
              </Pressable>
            </View>
          </View>

          {!keyboardOpen ? (
            <SoftGlassDock
              bottomInset={insets.bottom}
              showBack={screen > 0}
              onBack={goBack}
              isFinal={screen === 2}
              unlocked
              hint={`${screen + 1} of ${TOTAL_SCREENS}`}
              nextLabel={screen === 2 ? "Open Today" : "Next"}
              onNext={goNext}
            />
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </ThemeOverrideProvider>
  );
}
