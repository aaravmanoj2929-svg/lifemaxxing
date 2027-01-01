import { router, Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import {
  domainOf,
  newId,
  recordLinkedCompletion,
  setProjectChecklist,
  setToolTimer,
  updateGoalNextAction,
} from "@/lib/store";
import { computeRemainingMs, formatMmSs } from "@/lib/study";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";

export default function ProjectDesk() {
  const { p, today } = useDay();
  const c = useThemeColors();
  const burnt = useBurnt();
  const cardSurface = useCardSurface();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const header = useHeaderHeight();
  const top = Platform.OS === "ios" ? 8 : header + 8;

  const activeGoals = p.goals.filter((g) => g.status === "active");
  const [selectedGoalId, setSelectedGoalId] = useState<string>(activeGoals[0]?.id ?? "");
  const goal = activeGoals.find((g) => g.id === selectedGoalId) ?? activeGoals[0];

  const [newStep, setNewStep] = useState("");
  const [promptNext, setPromptNext] = useState(false);
  const [nextActionDraft, setNextActionDraft] = useState("");

  const items = goal ? (p.projectChecklists?.[goal.id] ?? []) : [];
  const timer = p.toolTimer?.kind === "project" ? p.toolTimer : null;
  const [workMinutes, setWorkMinutes] = useState(20);
  const [now, setNow] = useState(Date.now());
  const remainingMs = timer ? computeRemainingMs(timer, now) : workMinutes * 60000;

  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (computeRemainingMs(timer, t) <= 0) {
        const mins = Math.max(1, Math.round(timer.durationMs / 60000));
        recordLinkedCompletion({
          source: { kind: "project", id: timer.id },
          activityId: "tool-project",
          title: timer.label,
          domain: goal?.domain ?? p.prefs.primary ?? "growth",
          minutes: mins,
          effort: 2,
          date: today,
        });
        setToolTimer(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [goal?.domain, p.prefs.primary, timer, today]);

  const toggleTimer = () => {
    const t = Date.now();
    if (!timer) {
      const durationMs = workMinutes * 60000;
      setToolTimer({
        id: `proj-${newId()}`,
        kind: "project",
        label: goal ? `Project: ${goal.title}` : "Project focus",
        phase: "single",
        durationMs,
        remainingMs: durationMs,
        startedAt: t,
        running: true,
      });
      setNow(t);
      return;
    }
    if (timer.running) {
      setToolTimer({ ...timer, remainingMs: computeRemainingMs(timer, t), startedAt: null, running: false });
    } else {
      setToolTimer({ ...timer, startedAt: t, running: true });
      setNow(t);
    }
  };

  const completeCurrentNextAction = () => {
    if (!goal) return;
    recordLinkedCompletion({
      source: { kind: "project", id: `next-${goal.id}-${Date.now()}` },
      activityId: "tool-project-step",
      title: goal.nextAction || goal.title,
      domain: goal.domain,
      minutes: 15,
      effort: 2,
      date: today,
    });
    setNextActionDraft("");
    setPromptNext(true);
  };

  const saveFollowingAction = () => {
    if (!goal || !nextActionDraft.trim()) return;
    updateGoalNextAction(goal.id, nextActionDraft);
    setNextActionDraft("");
    setPromptNext(false);
  };

  const addChecklistItem = () => {
    if (!goal || !newStep.trim()) return;
    setProjectChecklist(goal.id, [...items, { id: `pc-${newId()}`, label: newStep.trim(), done: false }]);
    setNewStep("");
  };

  const toggleItem = (id: string) => {
    if (!goal) return;
    setProjectChecklist(
      goal.id,
      items.map((x) => (x.id === id ? { ...x, done: !x.done } : x)),
    );
  };

  const removeItem = (id: string) => {
    if (!goal) return;
    setProjectChecklist(goal.id, items.filter((x) => x.id !== id));
  };

  const cardStyle = {
    backgroundColor: cardSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    padding: 18,
    gap: 12,
  };

  const inputStyle = {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: c.secondary,
    color: c.foreground,
    fontSize: 16,
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Project desk", headerTransparent: true }} />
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
        {!goal ? (
          <View style={cardStyle}>
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
              PROJECT DESK
            </T>
            <T size={26} display accessibilityRole="header" style={{ color: burnt }}>
              Start with one goal.
            </T>
            <T size={15} tone="muted">
              Choose or write a goal to track its outcome, next action, checklist and focus timer here.
            </T>
            <PrimaryButton label="Write a goal" icon="plus" onPress={() => router.push("/goal")} />
          </View>
        ) : (
          <>
            {/* Goal switcher */}
            {activeGoals.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {activeGoals.map((g) => {
                  const selected = g.id === goal.id;
                  return (
                    <Pressable
                      key={g.id}
                      onPress={() => {
                        setSelectedGoalId(g.id);
                        setPromptNext(false);
                      }}
                      style={{
                        minHeight: 40,
                        paddingHorizontal: 14,
                        borderRadius: 999,
                        justifyContent: "center",
                        backgroundColor: selected ? c.primary : cardSurface,
                        borderWidth: 1,
                        borderColor: selected ? c.primary : c.border,
                      }}
                    >
                      <T size={14} weight="600" tone={selected ? "onPrimary" : "default"}>
                        {g.title}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {/* Outcome & next action */}
            <View style={cardStyle}>
              <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                {domainOf(p, goal.domain).short.toUpperCase()} · PROJECT
              </T>
              <T size={26} display accessibilityRole="header" style={{ color: burnt }}>
                {goal.title}
              </T>
              {goal.outcome ? (
                <View style={{ gap: 2 }}>
                  <T size={12} weight="700" tone="muted">
                    OUTCOME
                  </T>
                  <T size={15}>{goal.outcome}</T>
                </View>
              ) : null}

              {promptNext ? (
                <View style={{ gap: 10, padding: 14, borderRadius: 14, backgroundColor: c.secondary }}>
                  <T size={15} weight="600" style={{ color: burnt }}>
                    Nice work! What is the next concrete action?
                  </T>
                  <TextInput
                    accessibilityLabel="Next concrete action"
                    value={nextActionDraft}
                    onChangeText={setNextActionDraft}
                    placeholder="Write the very next small step"
                    placeholderTextColor={c.mutedForeground}
                    style={[inputStyle, { backgroundColor: c.card }]}
                  />
                  <PrimaryButton label="Save next action" icon="checkmark" onPress={saveFollowingAction} />
                </View>
              ) : (
                <View style={{ gap: 8, padding: 14, borderRadius: 14, backgroundColor: c.secondary }}>
                  <T size={12} weight="700" tone="muted">
                    NEXT ACTION
                  </T>
                  <T size={17} weight="600">
                    {goal.nextAction || "Define the very next small step"}
                  </T>
                  <PrimaryButton label="Complete next action" icon="checkmark" onPress={completeCurrentNextAction} />
                </View>
              )}
              <QuietButton label="Create another goal" icon="plus" onPress={() => router.push("/goal")} />
            </View>

            {/* Checklist */}
            <View style={cardStyle}>
              <T size={22} display style={{ color: burnt }}>
                Checklist
              </T>
              {items.map((item) => (
                <View key={item.id} className="flex-row items-center" style={{ gap: 10 }}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.done }}
                    onPress={() => toggleItem(item.id)}
                    className="flex-1 flex-row items-center"
                    style={{ gap: 10, minHeight: 44 }}
                  >
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        borderWidth: item.done ? 0 : 1.5,
                        borderColor: c.mutedForeground,
                        backgroundColor: item.done ? c.primary : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {item.done ? <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} /> : null}
                    </View>
                    <T size={15} tone={item.done ? "muted" : "default"} style={item.done ? { textDecorationLine: "line-through", flex: 1 } : { flex: 1 }}>
                      {item.label}
                    </T>
                  </Pressable>
                  <Pressable onPress={() => removeItem(item.id)} className="h-[44px] w-[44px] items-center justify-center">
                    <SymbolView {...symbolProps("xmark")} size={16} tintColor={c.mutedForeground} />
                  </Pressable>
                </View>
              ))}
              <View className="flex-row" style={{ gap: 8 }}>
                <TextInput
                  accessibilityLabel="New checklist step"
                  value={newStep}
                  onChangeText={setNewStep}
                  placeholder="Add a step"
                  placeholderTextColor={c.mutedForeground}
                  style={[inputStyle, { flex: 1 }]}
                />
                <Pressable onPress={addChecklistItem} className="min-h-[48px] justify-center rounded-control bg-secondary px-4">
                  <T weight="600">Add</T>
                </Pressable>
              </View>
            </View>

            {/* Focus timer */}
            <View style={cardStyle}>
              <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                PROJECT TIMER
              </T>
              <T size={32} display tabular style={{ color: burnt }}>
                {formatMmSs(remainingMs)}
              </T>
              {!timer ? (
                <View className="flex-row" style={{ gap: 8 }}>
                  {[10, 20, 45].map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setWorkMinutes(m)}
                      style={{
                        flex: 1,
                        minHeight: 40,
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: workMinutes === m ? c.primary : c.secondary,
                      }}
                    >
                      <T size={14} weight="600" tone={workMinutes === m ? "onPrimary" : "default"}>
                        {m} min
                      </T>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <QuietButton
                label={timer?.running ? "Pause timer" : timer ? "Resume timer" : "Start timer"}
                icon={timer?.running ? "pause" : "play.fill"}
                onPress={toggleTimer}
              />
              {timer ? <QuietButton label="Stop timer" icon="stop" onPress={() => setToolTimer(null)} /> : null}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
