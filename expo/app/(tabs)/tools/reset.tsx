import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import {
  addResetReflection,
  deleteResetReflection,
  newId,
  recordLinkedCompletion,
  setToolTimer,
} from "@/lib/store";
import { computeRemainingMs, formatMmSs } from "@/lib/study";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";

const DURATIONS = [1, 3, 5] as const;

export default function ResetTool() {
  const { p, today } = useDay();
  const c = useThemeColors();
  const burnt = useBurnt();
  const cardSurface = useCardSurface();
  const still = useReduceMotion();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const header = useHeaderHeight();
  const top = Platform.OS === "ios" ? 8 : header + 8;

  const reflections = p.resetReflections ?? [];
  const timer = p.toolTimer?.kind === "reset" ? p.toolTimer : null;
  const [selectedMin, setSelectedMin] = useState<number>(3);
  const [now, setNow] = useState(Date.now());
  const [reflectionText, setReflectionText] = useState("");
  const [completedNote, setCompletedNote] = useState("");

  const remainingMs = timer ? computeRemainingMs(timer, now) : selectedMin * 60000;
  const elapsedSec = timer ? Math.floor((timer.durationMs - remainingMs) / 1000) : 0;
  const phase = !timer?.running
    ? "Ready"
    : elapsedSec % 8 < 4
      ? "Breathe in slowly"
      : "Breathe out slowly";

  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!timer?.running || still) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 4000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [pulse, still, timer?.running]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (computeRemainingMs(timer, t) <= 0) {
        const mins = Math.max(1, Math.round(timer.durationMs / 60000));
        recordLinkedCompletion({
          source: { kind: "reset", id: timer.id },
          activityId: "tool-reset",
          title: `Breathing reset (${mins} min)`,
          domain: "wellbeing",
          minutes: mins,
          effort: 1,
          date: today,
        });
        setToolTimer(null);
        setCompletedNote(`Logged a ${mins}-minute reset under Wellbeing.`);
      }
    }, 500);
    return () => clearInterval(id);
  }, [timer, today]);

  const startReset = () => {
    const t = Date.now();
    const durationMs = selectedMin * 60000;
    setCompletedNote("");
    setToolTimer({
      id: `reset-${newId()}`,
      kind: "reset",
      label: `${selectedMin}-min breathing reset`,
      phase: "single",
      durationMs,
      remainingMs: durationMs,
      startedAt: t,
      running: true,
    });
    setNow(t);
  };

  const stopReset = () => {
    setToolTimer(null);
  };

  const saveReflection = () => {
    const text = reflectionText.trim();
    if (!text) return;
    addResetReflection({ text, minutes: selectedMin, date: today });
    setReflectionText("");
  };

  const confirmDeleteReflection = (id: string) => {
    Alert.alert("Delete private reflection?", "This permanently removes it from your phone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteResetReflection(id) },
    ]);
  };

  const cardStyle = {
    backgroundColor: cardSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    padding: 18,
    gap: 12,
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Reset", headerTransparent: true }} />
      <Wash />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 20,
            paddingTop: top,
            paddingBottom: clearance + insets.bottom + 32,
            gap: 16,
          },
        ]}
      >
        <View style={cardStyle}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
            BREATHING RESET
          </T>
          <View style={{ alignItems: "center", paddingVertical: 16, gap: 14 }}>
            <Animated.View
              style={[
                {
                  width: 124,
                  height: 124,
                  borderRadius: 62,
                  backgroundColor: c.secondary,
                  borderWidth: 3,
                  borderColor: c.primary,
                  alignItems: "center",
                  justifyContent: "center",
                },
                orbStyle,
              ]}
            >
              <T size={28} display tabular style={{ color: burnt }}>
                {formatMmSs(remainingMs)}
              </T>
            </Animated.View>
            <T size={17} weight="600">
              {phase}
            </T>
          </View>

          {!timer ? (
            <View className="flex-row" style={{ gap: 8 }}>
              {DURATIONS.map((m) => (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedMin === m }}
                  onPress={() => setSelectedMin(m)}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 14,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selectedMin === m ? c.primary : c.secondary,
                  }}
                >
                  <T size={15} weight="600" tone={selectedMin === m ? "onPrimary" : "default"}>
                    {m} min
                  </T>
                </Pressable>
              ))}
            </View>
          ) : null}

          {timer ? (
            <QuietButton label="Stop" icon="stop" destructive onPress={stopReset} />
          ) : (
            <PrimaryButton label={`Start ${selectedMin}-minute reset`} icon="play.fill" onPress={startReset} />
          )}

          {completedNote ? (
            <T size={14} weight="600" style={{ color: burnt }}>
              {completedNote}
            </T>
          ) : null}
        </View>

        <View style={cardStyle}>
          <T size={22} display style={{ color: burnt }}>
            Private reflection
          </T>
          <T size={14} tone="muted">
            Optional. Stored only on this device and deletable at any time.
          </T>
          <TextInput
            accessibilityLabel="Private reflection"
            value={reflectionText}
            onChangeText={setReflectionText}
            placeholder="Write a few honest lines, or leave blank."
            placeholderTextColor={c.mutedForeground}
            multiline
            style={{
              minHeight: 84,
              borderRadius: 14,
              padding: 12,
              backgroundColor: c.secondary,
              color: c.foreground,
              fontSize: 16,
              textAlignVertical: "top",
            }}
          />
          <QuietButton label="Save reflection" icon="checkmark" onPress={saveReflection} />

          {reflections.map((ref) => (
            <View
              key={ref.id}
              style={{
                borderTopWidth: 1,
                borderColor: c.border,
                paddingTop: 10,
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
              }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <T size={15} serif>
                  {ref.text}
                </T>
                <T size={12} tone="muted">
                  {ref.date} · {ref.minutes} min
                </T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete reflection"
                onPress={() => confirmDeleteReflection(ref.id)}
                className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
              >
                <SymbolView {...symbolProps("trash")} size={16} tintColor={c.destructive} />
              </Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
