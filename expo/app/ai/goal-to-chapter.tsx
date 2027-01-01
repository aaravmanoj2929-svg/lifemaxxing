import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { sampleGoalToChapter } from "@/lib/ai/samples";
import { AI_MAX_INPUT_CHARS, type AISheetStatus, type GoalToChapterResponse } from "@/lib/ai/types";
import { detectImmediateDanger, SAFETY_MESSAGE, validateInputLength } from "@/lib/ai/validation";
import { addDays } from "@/lib/engine";
import { newId, saveGoal, setProjectChecklist, useProfile, useToday } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import type { ChapterLength } from "@/lib/types";

export default function GoalToChapterScreen() {
  const params = useLocalSearchParams<{ goal?: string; domain?: string }>();
  const p = useProfile();
  const today = useToday();
  const c = useThemeColors();
  const toast = useToast();

  const [goalText, setGoalText] = useState(params.goal ?? "");
  const [answer1, setAnswer1] = useState("");
  const [answer2, setAnswer2] = useState("");
  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);
  const [draft, setDraft] = useState<GoalToChapterResponse | null>(null);

  const combinedInput = [goalText, answer1, answer2].filter(Boolean).join("\n");
  const lenCheck = validateInputLength(combinedInput);

  const runLiveRequest = async () => {
    setStatus("loading");
    setErrorMessage("");
    setIsSample(false);
    const answers = [answer1.trim(), answer2.trim()].filter(Boolean);
    const res = await callAIFeature({
      feature: "goal-to-chapter",
      goal: goalText.trim(),
      answers: answers.length ? answers : undefined,
    });
    if (!res.ok) {
      setErrorMessage(res.message);
      setStatus(res.kind === "disabled" ? "error" : res.kind);
      return;
    }
    setDraft(res.envelope.data);
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleSubmit = async () => {
    if (!goalText.trim() || !lenCheck.ok) return;
    if (detectImmediateDanger(combinedInput)) {
      setErrorMessage(SAFETY_MESSAGE);
      setStatus("safety");
      return;
    }
    const consented = await hasAIConsent("goal-to-chapter");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveRequest();
  };

  const handleTrySample = () => {
    setDraft(sampleGoalToChapter(goalText));
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const handlePreviewStatus = (next: AISheetStatus) => {
    if (next === "result") {
      handleTrySample();
      return;
    }
    setStatus(next);
  };

  const updateStep = (index: number, patch: { text?: string; minutes?: number }) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            steps: prev.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)),
          }
        : prev,
    );
  };

  const removeStep = (index: number) => {
    setDraft((prev) => (prev ? { ...prev, steps: prev.steps.filter((_, i) => i !== index) } : prev));
  };

  const handleAccept = () => {
    if (!draft || !draft.title.trim() || !draft.steps.length) return;
    const goalId = newId();
    const len: ChapterLength = draft.steps.length <= 5 ? 5 : draft.steps.length <= 10 ? 10 : 20;
    const domain = params.domain || p.prefs.primary || p.prefs.domains[0] || "growth";
    saveGoal({
      id: goalId,
      title: draft.title.trim(),
      domain,
      outcome: `Finish ${draft.steps.length} planned steps`,
      nextAction: draft.steps[0].text.trim() || "Start step 1",
      perWeek: 3,
      reviewDate: addDays(today, 14),
      status: "active",
      chapterLength: len,
    });
    setProjectChecklist(
      goalId,
      draft.steps.map((s) => ({
        id: newId(),
        label: `${s.text.trim()} (${Math.max(1, s.minutes)} min)`,
        done: false,
      })),
    );
    toast.show({ message: isSample ? "Sample plan saved to Goals" : "Goal chapter saved" });
    router.back();
  };

  const inputStyle = {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: c.secondary,
    color: c.foreground,
    fontSize: 16,
  };

  return (
    <>
      <Stack.Screen options={{ title: "Goal to chapter" }} />
      <AISheet
        feature="goal-to-chapter"
        title="Break goal into steps"
        subtitle="Turn a big goal into small editable chapter steps."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Suggest steps"
        submitDisabled={!goalText.trim() || !lenCheck.ok}
        onSubmit={handleSubmit}
        onApproveConsent={async () => {
          await grantAIConsent("goal-to-chapter");
          await runLiveRequest();
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={runLiveRequest}
        onTrySample={handleTrySample}
        onPreviewStatus={handlePreviewStatus}
        acceptLabel={isSample ? "Save sample as goal" : "Save goal and steps"}
        acceptDisabled={!draft?.title.trim() || !draft?.steps.length}
        onAccept={handleAccept}
        onDiscard={() => router.back()}
        inputContent={
          <View style={{ gap: 10 }}>
            <T size={14} weight="600">
              What is your goal?
            </T>
            <TextInput
              accessibilityLabel="Goal"
              value={goalText}
              onChangeText={setGoalText}
              placeholder="e.g. Revise for my chemistry exam"
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
            <T size={14} weight="600">
              Optional: where are you starting from?
            </T>
            <TextInput
              accessibilityLabel="Starting point"
              value={answer1}
              onChangeText={setAnswer1}
              placeholder="e.g. Haven't started chapter 3 yet"
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
            <T size={14} weight="600">
              Optional: when do you want it done?
            </T>
            <TextInput
              accessibilityLabel="Target timing"
              value={answer2}
              onChangeText={setAnswer2}
              placeholder="e.g. Two weeks from Friday"
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
            <T size={12} tone={lenCheck.ok ? "muted" : "destructive"} tabular>
              {lenCheck.length} / {AI_MAX_INPUT_CHARS} characters
              {lenCheck.error ? ` · ${lenCheck.error}` : ""}
            </T>
          </View>
        }
        resultContent={
          draft ? (
            <View style={{ gap: 12 }}>
              <T size={14} weight="600">
                Goal title
              </T>
              <TextInput
                accessibilityLabel="Editable goal title"
                value={draft.title}
                onChangeText={(title) => setDraft({ ...draft, title })}
                style={inputStyle}
              />
              <T size={14} weight="600">
                Editable steps ({draft.steps.length})
              </T>
              {draft.steps.map((step, i) => (
                <View key={i} style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <View className="flex-row items-center gap-2">
                    <TextInput
                      accessibilityLabel={`Step ${i + 1}`}
                      value={step.text}
                      onChangeText={(text) => updateStep(i, { text })}
                      style={[inputStyle, { flex: 1 }]}
                    />
                    <TextInput
                      accessibilityLabel={`Minutes for step ${i + 1}`}
                      keyboardType="number-pad"
                      value={String(step.minutes)}
                      onChangeText={(val) => updateStep(i, { minutes: Math.max(1, Number(val) || 1) })}
                      style={[inputStyle, { width: 64, textAlign: "center" }]}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove step ${i + 1}`}
                      onPress={() => removeStep(i)}
                      className="min-h-[44px] justify-center px-2 active:opacity-60"
                    >
                      <T size={13} tone="destructive">
                        Remove
                      </T>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          ) : null
        }
      />
    </>
  );
}
