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
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoogleButton } from "@/components/GoogleButton";
import { DarkCard, OnboardingBackdrop, SoftGlassDock } from "@/components/onboarding/StoryPrimitives";
import { Chip, PrimaryButton } from "@/components/parts";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { signInWithGoogle, useAccount } from "@/lib/auth";
import { planMinutes } from "@/lib/engine";
import { readable } from "@/lib/layout";
import { GOAL_PRESETS } from "@/lib/onboarding-story";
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
  const account = useAccount();
  const onboardingVars = useMemo(() => vars(tokenVars(onboardingTokens)), []);

  const [screen, setScreen] = useState(0); // 0: What it does, 1: Goal & time, 2: First step
  const [name, setName] = useState(p.id === "me" ? p.prefs.name : "");
  const [goal, setGoal] = useState(
    p.id === "me" ? (p.goals.find((g) => g.status === "active")?.title ?? "") : "",
  );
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
    // Screen 2: finish and open user's own Today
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

  const topPad = insets.top + 8 + 44 + 16;
  const bottomPad = keyboardOpen ? 40 : insets.bottom + 128;

  const inputStyle = {
    minHeight: 54,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    color: "#FFFFFF",
    backgroundColor: "rgba(18, 11, 12, 0.90)",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  };

  return (
    <ThemeOverrideProvider colors={onboardingTokens} scheme="dark" burntColor={ONBOARDING_BURNT}>
      <View style={[{ flex: 1, backgroundColor: "#120B0C" }, onboardingVars]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <OnboardingBackdrop />

          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              readable,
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
                <View style={{ gap: 10 }}>
                  <T size={12} weight="700" style={{ letterSpacing: 1.6, color: ONBOARDING_BURNT }}>
                    LIFEMAXXING
                  </T>
                  <T
                    size={34}
                    display
                    accessibilityRole="header"
                    style={{
                      color: "#FFFBF7",
                      letterSpacing: -0.6,
                      lineHeight: 40,
                      textShadowColor: "rgba(0,0,0,0.35)",
                      textShadowOffset: { width: 0, height: 2 },
                      textShadowRadius: 8,
                    }}
                  >
                    Turn your goal into one small step you can do today.
                  </T>
                  <T size={17} style={{ color: "rgba(255, 245, 234, 0.92)", lineHeight: 24 }}>
                    No long setup and no pressure. Pick something that matters, choose how much time you have, and start with one doable step.
                  </T>
                </View>

                <DarkCard strong style={{ gap: 16 }}>
                  <View style={{ gap: 4 }}>
                    <T size={16} weight="600" style={{ color: "#FFFBF7" }}>
                      1. Pick one goal
                    </T>
                    <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
                      Type your own or tap an example.
                    </T>
                  </View>
                  <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.12)" }} />
                  <View style={{ gap: 4 }}>
                    <T size={16} weight="600" style={{ color: "#FFFBF7" }}>
                      2. Get one small step
                    </T>
                    <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
                      Matched to your time, with a 2-minute option when energy is low.
                    </T>
                  </View>
                  <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.12)" }} />
                  <View style={{ gap: 4 }}>
                    <T size={16} weight="600" style={{ color: "#FFFBF7" }}>
                      3. Keep it private
                    </T>
                    <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
                      Everything stays on this phone. Sign-in is optional.
                    </T>
                  </View>
                </DarkCard>
              </>
            ) : screen === 1 ? (
              <>
                <View style={{ gap: 8 }}>
                  <T size={12} weight="700" style={{ letterSpacing: 1.6, color: ONBOARDING_BURNT }}>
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
                    Your goal and time
                  </T>
                  <T size={16} style={{ color: "rgba(255, 245, 234, 0.90)" }}>
                    Tap an example or write your own. You can change this anytime.
                  </T>
                </View>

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
                          onPress={() => setGoal(preset.goalText)}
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
                      placeholderTextColor="rgba(255, 240, 224, 0.65)"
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
                      placeholderTextColor="rgba(255, 240, 224, 0.65)"
                      returnKeyType="done"
                      style={inputStyle}
                    />
                  </View>
                </DarkCard>
              </>
            ) : (
              <>
                <View style={{ gap: 8 }}>
                  <T size={12} weight="700" style={{ letterSpacing: 1.6, color: ONBOARDING_BURNT }}>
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
                    {firstStep ? "Your first step" : "Ready when you are"}
                  </T>
                  <T size={16} style={{ color: "rgba(255, 245, 234, 0.90)" }}>
                    {firstStep
                      ? `For "${goal.trim()}" — ${minutesText(totalMinutes)} of your ${minutesText(dailyMinutes)}.`
                      : "You can open your empty Today now and add a goal whenever you want."}
                  </T>
                </View>

                {firstStep ? (
                  <DarkCard highlighted strong style={{ gap: 14 }}>
                    <View style={{ gap: 4 }}>
                      <T size={12} weight="700" style={{ letterSpacing: 1.4, color: "#FFB37A" }}>
                        NEXT STEP
                      </T>
                      <T size={24} display style={{ color: "#FFFBF7" }}>
                        {firstStep.title}
                      </T>
                      <T size={14} style={{ color: "rgba(255, 240, 224, 0.85)" }}>
                        {domainOf(p, firstStep.domain).short} · {minutesText(firstStep.minutes)}
                      </T>
                    </View>
                    <PrimaryButton
                      label="Start my first step"
                      icon="play.fill"
                      onPress={() => startFirstStep(firstStep.id)}
                    />
                    {restSteps.length > 0 ? (
                      <View style={{ gap: 6, borderTopWidth: 1, borderColor: "rgba(255,255,255,0.12)", paddingTop: 12 }}>
                        <T size={12} weight="700" style={{ letterSpacing: 1.2, color: "rgba(255, 240, 224, 0.72)" }}>
                          ALSO IN TODAY
                        </T>
                        {restSteps.map((step) => (
                          <T key={step.id} size={14} style={{ color: "rgba(255, 245, 234, 0.88)" }}>
                            {step.title} · {minutesText(step.minutes)}
                          </T>
                        ))}
                      </View>
                    ) : null}
                  </DarkCard>
                ) : (
                  <DarkCard strong style={{ gap: 12 }}>
                    <T size={16} style={{ color: "#FFFBF7" }}>
                      No goal picked yet. You can add one right on Today, or explore activities first.
                    </T>
                    <PrimaryButton label="Open my Today" onPress={() => startFirstStep()} />
                  </DarkCard>
                )}

                <DarkCard strong style={{ gap: 12 }}>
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
                      <T size={18} display style={{ color: ONBOARDING_BURNT }}>
                        Sign in (optional)
                      </T>
                      <T size={14} style={{ color: "rgba(255, 240, 224, 0.80)" }}>
                        Your goal and steps stay on this phone either way.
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
                        <T size={13} tone="destructive">
                          {authError}
                        </T>
                      ) : null}
                    </>
                  )}
                </DarkCard>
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
            <View style={[readable, { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }]}>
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
