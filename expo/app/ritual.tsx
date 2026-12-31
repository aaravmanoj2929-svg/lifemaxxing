import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { cancelAnimation, FadeIn, SlideInUp, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { PressScale } from "@/components/PressScale";
import { QuietButton } from "@/components/parts";
import { Wash } from "@/components/Wash";
import { Field } from "@/components/Screen";
import { T } from "@/components/T";
import { impact, success, tick } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { radius } from "@/lib/radius";
import { advanceRitual, finishRitualEarly, saveSessionSlip, toggleRitualPause, addRitualMinutes, useProfile } from "@/lib/store";
import { ritualElapsedSeconds, ritualRemainingSeconds } from "@/lib/ritual-clock";
import { useThemeColors } from "@/lib/theme";
import type { ArchetypeId, SessionSlip } from "@/lib/types";
import { minutesText } from "@/lib/words";

const signoffs: Record<ArchetypeId, string> = {
  scholar: "Keep the page you turned.",
  athlete: "The work can rest now.",
  creator: "A small mark still counts.",
  builder: "You laid one more stone.",
  explorer: "Curiosity can wait here.",
  generalist: "That was enough for today.",
  mix: "You made room for what matters.",
};

function clock(seconds: number) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const remainder = String(safe % 60).padStart(2, "0");
  if (minutes < 60) return `${String(minutes).padStart(2, "0")}:${remainder}`;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${remainder}`;
}

function durationLabel(seconds: number) {
  if (seconds < 30) return "A brief moment";
  if (seconds < 60) return "Under a minute";
  return minutesText(Math.max(1, Math.round(seconds / 60)));
}

function dateLabel(value: string | number) {
  const date = typeof value === "number" ? new Date(value) : new Date(`${value}T12:00:00`);
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

export default function QuietDeskRitual() {
  const { slipId, from, activityId } = useLocalSearchParams<{ slipId?: string; from?: string; activityId?: string }>();
  const p = useProfile();
  const session = p.ritualSession;
  const savedFromHistory = slipId ? p.sessionSlips.find((slip) => slip.id === slipId) : undefined;
  const [savedSlip, setSavedSlip] = useState<SessionSlip | null>(null);
  const [reflection, setReflection] = useState("");
  const [controlsVisible, setControlsVisible] = useState(true);
  const [now, setNow] = useState(Date.now());
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const reduceMotion = useReduceMotion();
  const breath = useSharedValue(1);
  const breathStyle = useAnimatedStyle(() => ({ transform: [{ scale: breath.value }] }));
  const slip = savedSlip ?? savedFromHistory;
  const completed = session?.phase === "done";
  const showSlip = !!slip || completed;
  const remaining = session ? ritualRemainingSeconds(session, now) : 0;
  const elapsed = session ? ritualElapsedSeconds(session, now) : slip?.durationSeconds ?? 0;

  useEffect(() => {
    if (!session || session.paused || session.phase === "done") return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [session?.id, session?.paused, session?.phase]);

  useEffect(() => {
    if (!session || session.paused || session.phase === "done" || session.phaseEndsAt === null || session.phaseEndsAt > now) return;
    const wasBreak = session.phase === "break";
    if (advanceRitual(now)) (wasBreak ? impact : tick)();
  }, [now, session]);

  useEffect(() => {
    if (reduceMotion || session?.phase !== "settle" || session.paused) {
      cancelAnimation(breath);
      breath.value = 1;
      return;
    }
    breath.value = withRepeat(withTiming(1.045, { duration: 3200 }), -1, true);
    return () => cancelAnimation(breath);
  }, [breath, reduceMotion, session?.id, session?.paused, session?.phase]);

  const finishEarly = () => {
    if (finishRitualEarly()) impact();
  };
  const saveSlip = () => {
    const saved = saveSessionSlip(reflection, signoffs[p.prefs.archetype]);
    if (!saved) return;
    setSavedSlip(saved);
    setControlsVisible(true);
    success();
  };
  const leave = () => {
    if (from === "progress") router.replace("/(tabs)/progress");
    else if (from === "activity" && activityId) router.replace({ pathname: "/activity/[id]", params: { id: activityId } });
    else router.replace("/(tabs)/today");
  };

  const slipData = slip
    ? { title: slip.title, areaName: slip.areaName, date: slip.date, durationSeconds: slip.durationSeconds, reflection: slip.reflection, signoff: slip.signoff }
    : session && completed
      ? { title: session.title, areaName: session.areaName, date: session.startedAt, durationSeconds: elapsed, reflection, signoff: signoffs[p.prefs.archetype] }
      : null;
  const depth = c.shadow as ViewStyle;

  return (
    <View style={{ flex: 1, overflow: "hidden", backgroundColor: c.background }}>
      <Stack.Screen options={{ headerShown: false, presentation: "fullScreenModal", animation: reduceMotion ? "none" : "fade" }} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, breathStyle]}>
        <Wash />
      </Animated.View>

      {!showSlip && session ? (
        <>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 28 }]}>
            <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(420)} style={{ width: "100%", maxWidth: 560, alignItems: "center", gap: 20 }}>
              <T size={13} weight="700" tone="primary" caps>THE QUIET DESK</T>
              <T size={18} tone="muted">{session.phase === "settle" ? "Settle" : session.phase === "break" ? "Short break" : "Focus"}</T>
              <T size={32} display style={{ textAlign: "center" }}>{session.title}</T>
              {session.phase === "settle" ? (
                <>
                  <Animated.View style={[{ width: 94, height: 94, borderRadius: 47, backgroundColor: c.primary, opacity: 0.16 }, breathStyle]} />
                  <T size={15} serif italic tone="muted" style={{ textAlign: "center" }}>Let your shoulders drop. Breathe in, then let it go.</T>
                </>
              ) : session.phase === "focus" ? (
                <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(520)}>
                  <T size={17} serif italic tone="muted" style={{ textAlign: "center" }}>{session.prompt}</T>
                </Animated.View>
              ) : (
                <T size={17} serif italic tone="muted" style={{ textAlign: "center" }}>Let your eyes rest for a few moments.</T>
              )}
              <T size={60} display tabular style={{ fontVariant: ["tabular-nums"], letterSpacing: -1 }}>{clock(remaining)}</T>
              {session.paused ? <T size={15} tone="muted">Paused. Pick it up whenever you like.</T> : null}
            </Animated.View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={controlsVisible ? "Hide ritual controls" : "Show ritual controls"}
            onPress={() => setControlsVisible((visible) => !visible)}
            style={[StyleSheet.absoluteFill, { zIndex: 2 }]}
          />

          {controlsVisible ? (
            <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + 8, left: 20, right: 20, bottom: insets.bottom + 18, zIndex: 3, justifyContent: "space-between" }}>
              <View pointerEvents="box-none" style={{ flexDirection: "row", justifyContent: "flex-start" }}>
                <PressScale accessibilityRole="button" accessibilityLabel="Leave ritual and keep it saved" onPress={leave} className="min-h-[44px] justify-center rounded-full bg-card px-inset active:opacity-70">
                  <T size={15} weight="600">Leave quietly</T>
                </PressScale>
              </View>
              <View pointerEvents="box-none" style={{ gap: 10 }}>
                <View className="flex-row" style={{ gap: 8 }}>
                  <QuietButton label={session.paused ? "Resume" : "Pause"} onPress={() => toggleRitualPause()} />
                  {session.phase === "focus" ? <QuietButton label="Add 5 minutes" onPress={() => addRitualMinutes(5)} /> : null}
                </View>
                <QuietButton label="Finish for now" onPress={finishEarly} />
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      {showSlip && slipData ? (
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: "flex-end", paddingHorizontal: 18, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 18 }]}>
          <Animated.View entering={reduceMotion ? undefined : SlideInUp.springify().damping(22).stiffness(150)} style={[depth, { width: "100%", maxWidth: 560, alignSelf: "center", gap: 14, padding: 20, borderRadius: radius.hero, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.card }]}>
            <T size={13} weight="700" tone="primary" caps>SESSION SLIP</T>
            <T size={28} display>{slipData.title}</T>
            <View style={{ gap: 4 }}>
              <T size={13} tone="muted" tabular caps>{dateLabel(slipData.date)}</T>
              <T size={13} tone="muted" tabular caps>{durationLabel(slipData.durationSeconds)} · {slipData.areaName}</T>
            </View>
            {slip ? (
              slipData.reflection ? <T size={16} serif>{slipData.reflection}</T> : null
            ) : (
              <Field label="What moved forward? (optional)" value={reflection} onChangeText={setReflection} multiline placeholder="One small thing is enough." />
            )}
            <T size={17} serif italic tone="muted">{slipData.signoff}</T>
            {slip ? (
              <PressScale accessibilityRole="button" onPress={leave} className="min-h-[48px] flex-row items-center justify-center rounded-control bg-primary px-inset active:opacity-85">
                <T weight="600" tone="onPrimary">Done</T>
              </PressScale>
            ) : (
              <PressScale accessibilityRole="button" onPress={saveSlip} className="min-h-[52px] flex-row items-center justify-center rounded-control bg-primary px-inset active:opacity-85">
                <T weight="600" tone="onPrimary">Save slip</T>
              </PressScale>
            )}
          </Animated.View>
        </View>
      ) : null}

      {!session && !savedFromHistory && !savedSlip ? (
        <View style={{ flex: 1, justifyContent: "center", padding: 28, gap: 12 }}>
          <T size={13} tone="primary" caps>THE QUIET DESK</T>
          <T size={28} display>No ritual is open.</T>
          <T tone="muted">Your session stays saved if you leave partway through.</T>
          <PressScale accessibilityRole="button" onPress={leave} className="min-h-[48px] flex-row items-center justify-center rounded-control bg-primary px-inset active:opacity-85">
            <T weight="600" tone="onPrimary">Back to LifeMaxxing</T>
          </PressScale>
        </View>
      ) : null}
    </View>
  );
}
