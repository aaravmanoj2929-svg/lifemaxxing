import { router, Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { HeaderActions, LiveTime } from "@/components/native";
import { DomainArt, PrimaryButton, QuietButton } from "@/components/parts";
import { Block, Field, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { sources } from "@/lib/domains";
import { tick } from "@/lib/haptics";
import { useComplete, useDay } from "@/lib/hooks";
import { addToPlan, dismissActivity, domainOf, endSession, removeFromPlan, replaceInPlan, restoreDismissed, startRitual, startSession, toggleFavourite, toggleSaved, undoCompletion } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { useReduceMotion } from "@/lib/motion";
import { effortName, levelsText, minutesText } from "@/lib/words";

export default function ActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDay();
  const { p } = d;
  const a = d.byId.get(id);
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const complete = useComplete();
  const [reflection, setReflection] = useState("");
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [timerRunning, setTimerRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerStarted, setTimerStarted] = useState(false);
  const [breathPulse] = useState(() => new Animated.Value(0));
  const reduceMotion = useReduceMotion();
  const mode = a?.interaction?.mode ?? (a?.domain === "academics" || a?.domain === "focus" ? "focus" : a?.domain === "wellbeing" || a?.domain === "sleep" || a?.domain === "fitness" ? "breath" : a?.reflect ? "reflection" : "checklist");

  useEffect(() => {
    if (!a || mode !== "focus" || !timerRunning) return;
    const timer = setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [a, mode, timerRunning]);

  useEffect(() => {
    if (mode !== "focus" || !timerRunning || secondsLeft > 0) return;
    setTimerRunning(false);
    tick();
    toast.show({ message: "Time is up. Finish the activity or save a reflection whenever you are ready." });
  }, [mode, secondsLeft, timerRunning, toast]);

  useEffect(() => {
    if (mode !== "breath" || reduceMotion) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathPulse, { toValue: 1, duration: 3600, useNativeDriver: true }),
      Animated.timing(breathPulse, { toValue: 0, duration: 3600, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [breathPulse, mode, reduceMotion]);

  if (!a) {
    return (
      <Screen>
        <T size={22} display>This activity is no longer here</T>
        <View className="mt-inset"><PrimaryButton label="Back" onPress={() => router.back()} /></View>
      </Screen>
    );
  }
  const domain = domainOf(p, a.domain);
  const planned = d.plan.some((x) => x.id === id);
  const doneEntry = d.doneToday.find((x) => x.activityId === id);
  const running = p.session?.activityId === id;
  const fav = p.favourites.includes(id);
  const saved = p.saved.includes(id);
  const reason = d.reasons.get(id);
  const times = p.completions.filter((x) => x.activityId === id).length;
  const ritualEligible = mode === "focus" || a.domain === "academics" || /reading|read/i.test(a.title);
  const beginRitual = () => {
    if (!p.ritualSession) {
      startRitual({ activityId: a.id, title: a.title, domain: a.domain, areaName: domain.short, prompt: a.interaction?.prompt, minutes: a.interaction?.workMinutes ?? a.minutes });
    }
    router.push({ pathname: "/ritual", params: { from: "activity", activityId: a.id } });
  };

  const finish = () => {
    complete(id, reflection);
    setReflection("");
  };
  const notForMe = () => {
    dismissActivity(id);
    toast.show({ message: "Hidden from suggestions", action: { label: "Undo", onPress: () => restoreDismissed(id) } });
    router.back();
  };
  const swap = () => {
    const next = replaceInPlan(id);
    if (next) {
      toast.show({ message: `Replaced with ${next.title}` });
      router.replace({ pathname: "/activity/[id]", params: { id: next.id } });
    } else toast.show({ message: "Nothing else fits right now" });
  };
  const runnerSteps = a.interaction?.steps?.length ? a.interaction.steps : a.steps;
  const toggleStep = (index: number) => {
    setCheckedSteps((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };
  const formatClock = (value: number) => {
    const minutes = Math.floor(value / 60).toString().padStart(2, "0");
    const seconds = (value % 60).toString().padStart(2, "0");
    return minutes + ":" + seconds;
  };
  const runner = (
    <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 12 }}>
      <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
        {mode === "focus" ? "FOCUS SESSION" : mode === "reflection" ? "REFLECTION" : mode === "breath" ? "GUIDED RESET" : "DO IT STEP BY STEP"}
      </T>
      {mode === "focus" ? (
        <>
          <T size={28} display tabular>{timerStarted ? formatClock(secondsLeft) : String(a.interaction?.workMinutes ?? a.minutes) + ":00"}</T>
          <T tone="muted">Work in one calm block. Pause whenever you need to.</T>
          <View className="flex-row" style={{ gap: 8 }}>
            <View style={{ flex: 1 }}><PrimaryButton label={timerRunning ? "Pause" : timerStarted && secondsLeft === 0 ? "Start again" : timerStarted ? "Resume focus" : "Start focus"} onPress={() => {
              if (timerRunning) setTimerRunning(false);
              else {
                const duration = (a.interaction?.workMinutes ?? a.minutes) * 60;
                setSecondsLeft((current) => current === 0 ? duration : current);
                setTimerStarted(true);
                setTimerRunning(true);
              }
              if (!p.session) startSession(id);
            }} /></View>
            <QuietButton label="Reset" onPress={() => { setTimerRunning(false); setTimerStarted(false); setSecondsLeft(0); }} />
          </View>
        </>
      ) : mode === "breath" ? (
        <>
          <View style={{ alignItems: "center", paddingVertical: 8 }}>
            <Animated.View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: c.primary, opacity: 0.22, transform: [{ scale: breathPulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.08] }) }] }} />
            <View style={{ position: "absolute", top: 36 }}><T size={18} weight="600">Breathe</T></View>
          </View>
          <T tone="muted">Inhale for four, hold for four, exhale for six. Repeat at your own pace.</T>
        </>
      ) : mode === "reflection" ? (
        <>
          <T size={18} weight="600">{a.interaction?.prompt ?? a.reflect ?? "What do you notice?"}</T>
          <T size={15} tone="muted">Write a few honest lines. There is no perfect answer.</T>
          <Field label="Your note" value={reflection} onChangeText={setReflection} multiline placeholder="Start wherever you are..." />
        </>
      ) : (
        <>
          <T tone="muted">Tap each step as you complete it. The progress stays local and updates instantly.</T>
          <View style={{ gap: 8 }}>
            {runnerSteps.map((step, index) => (
              <Pressable key={index} accessibilityRole="checkbox" accessibilityState={{ checked: checkedSteps.has(index) }} onPress={() => toggleStep(index)} className="min-h-[52px] flex-row items-center rounded-control bg-secondary px-inset active:opacity-70">
                <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: checkedSteps.has(index) ? c.primary : c.border, backgroundColor: checkedSteps.has(index) ? c.primary : "transparent", marginRight: 12 }} />
                <T style={{ flex: 1, textDecorationLine: checkedSteps.has(index) ? "line-through" : "none" }}>{step}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.secondary, overflow: "hidden" }}>
            <View style={{ height: 6, width: (runnerSteps.length ? (checkedSteps.size / runnerSteps.length) * 100 : 0) + "%", backgroundColor: c.primary }} />
          </View>
        </>
      )}
    </View>
  );

  const facts: [string, string][] = [
    ["Time", minutesText(a.minutes)],
    ["Effort", effortName[a.effort]],
    ["Suits", levelsText(a)],
    ["How often", a.frequency ?? "Whenever you like"],
    ["You need", a.resources.length ? a.resources.join(", ") : "Nothing special"],
  ];

  const footer = (
    <Glass style={{ position: "absolute", left: 12, right: 12, bottom: insets.bottom + 12, borderRadius: 28, padding: 8, flexDirection: "row", alignItems: "center", gap: 8 }}>
      {doneEntry ? (
        <>
          <T style={{ flex: 1, paddingLeft: 12 }} weight="600">Done today, +{doneEntry.xp} XP</T>
          <Pressable accessibilityRole="button" onPress={() => undoCompletion(doneEntry.id)} className="min-h-[48px] justify-center rounded-full px-inset active:opacity-60">
            <T tone="primary" weight="600">Undo</T>
          </Pressable>
        </>
      ) : running ? (
        <>
          <View style={{ paddingLeft: 12, minWidth: 76 }}>
            <LiveTime date={new Date(p.session!.startedAt)} format="timer" size={22} weight="semibold" color={c.foreground} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Stop without finishing" onPress={endSession} className="min-h-[48px] justify-center px-item active:opacity-60">
            <T tone="muted">Stop</T>
          </Pressable>
          <View style={{ flex: 1 }}><PrimaryButton label="Finish" icon="checkmark" onPress={finish} /></View>
        </>
      ) : (
        <>
          <Pressable accessibilityRole="button" onPress={finish} className="min-h-[52px] justify-center px-inset active:opacity-60">
            <T weight="600">Mark done</T>
          </Pressable>
          <View style={{ flex: 1 }}><PrimaryButton label="Do now" icon="play.fill" onPress={() => startSession(id)} /></View>
        </>
      )}
    </Glass>
  );

  return (
    <Screen bottom={96} footer={footer}>
      <Stack.Screen options={{ title: "" }} />
      <HeaderActions actions={[{ icon: fav ? "star.fill" : "star", label: fav ? "Remove favourite" : "Favourite", onPress: () => toggleFavourite(id) }]} />
      <DomainArt domain={domain} rounded={0} style={{ height: 220, marginHorizontal: -20, borderWidth: 0 }} />
      <View style={{ gap: 4, marginTop: 16 }}>
        <T size={15} tone="muted">{domain.name}</T>
        <T size={28} display accessibilityRole="header">{a.title}</T>
        <T>{a.benefit}</T>
      </View>
      {ritualEligible ? (
        <View className="mt-inset">
          <PrimaryButton label={p.ritualSession ? `Resume ${p.ritualSession.title}` : "Begin ritual"} onPress={beginRitual} />
        </View>
      ) : null}
      {reason && p.prefs.domains.includes(a.domain) ? <T size={15} tone="muted" style={{ marginTop: 12 }}>{reason}</T> : null}
      {runner}

      <View className="mt-inset overflow-hidden rounded-card bg-card">
        {facts.map(([k, v], i) => (
          <View key={k}>
            {i > 0 ? <View className="ml-inset h-hairline bg-border" /> : null}
            <View className="min-h-[40px] flex-row items-center gap-item px-inset py-stack">
              <T size={15} tone="muted" style={{ width: 88 }}>{k}</T>
              <T size={15} style={{ flex: 1 }}>{v}</T>
            </View>
          </View>
        ))}
      </View>

      <View className="mt-inset flex-row flex-wrap gap-stack">
        <QuietButton label={planned ? "Remove from today" : "Add to my plan"} icon={planned ? "minus" : "plus"} onPress={() => (planned ? removeFromPlan(id) : addToPlan(id))} />
        <QuietButton label={saved ? "Saved" : "Save for later"} icon={saved ? "bookmark.fill" : "bookmark"} onPress={() => toggleSaved(id)} />
      </View>

      <Block title="Steps">
        {a.steps.map((s, i) => (
          <View key={i} className="flex-row gap-item">
            <T tone="muted" weight="600" tabular style={{ width: 20 }}>{i + 1}</T>
            <T style={{ flex: 1 }}>{s}</T>
          </View>
        ))}
      </Block>
      <Block title="Done when">
        <T>{a.done}</T>
        {times ? <T size={15} tone="muted">You have done this {times} {times === 1 ? "time" : "times"}.</T> : null}
      </Block>
      {!doneEntry ? (
        <Block title="Reflection">
          <Field label={`${a.reflect ?? "Anything you want to remember?"} Optional.`} value={reflection} onChangeText={setReflection} multiline placeholder="A line or two" />
        </Block>
      ) : doneEntry.reflection ? (
        <Block title="Reflection"><T>{doneEntry.reflection}</T></Block>
      ) : null}
      {a.source ? (
        <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(sources[a.source!].url)} className="mt-inset min-h-[44px] justify-center active:opacity-60">
          <T size={15} tone="primary">Why this helps: {sources[a.source].by}, {sources[a.source].title}</T>
        </Pressable>
      ) : null}
      <View className="mt-group flex-row flex-wrap gap-stack">
        {planned && !doneEntry ? <QuietButton label="Replace with another" icon="arrow.triangle.2.circlepath" onPress={swap} /> : null}
        <QuietButton label="Not for me" icon="hand.thumbsdown" onPress={notForMe} />
      </View>
    </Screen>
  );
}
