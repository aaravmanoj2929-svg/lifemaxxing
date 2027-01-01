import { router, Stack } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { sampleUnstickFor } from "@/lib/ai/samples";
import { AI_MAX_INPUT_CHARS, type AISheetStatus, type UnstickResponse } from "@/lib/ai/types";
import { detectImmediateDanger, SAFETY_MESSAGE, validateInputLength } from "@/lib/ai/validation";
import { useDay } from "@/lib/hooks";
import { addCustomActivity, removeFromPlan, setLighter } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function UnstickScreen() {
  const d = useDay();
  const c = useThemeColors();
  const toast = useToast();

  const [blocker, setBlocker] = useState("");
  const [minutes, setMinutes] = useState(String(Math.min(20, d.p.prefs.dailyMinutes || 15)));
  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);
  const [draft, setDraft] = useState<UnstickResponse | null>(null);

  const startedTitles = d.plan
    .filter((a) => d.done.has(a.id) || d.p.session?.activityId === a.id)
    .map((a) => a.title);
  const currentTitles = d.plan.map((a) => a.title);
  const lenCheck = validateInputLength(blocker);

  const runLiveRequest = async () => {
    setStatus("loading");
    setErrorMessage("");
    setIsSample(false);
    const res = await callAIFeature({
      feature: "unstick",
      blocker: blocker.trim(),
      minutesAvailable: Math.max(5, Math.min(180, Number(minutes) || 15)),
      currentTasks: currentTitles,
      startedTasks: startedTitles,
    });
    if (!res.ok) {
      setErrorMessage(res.message);
      setStatus(res.kind === "disabled" ? "error" : res.kind);
      return;
    }
    setDraft({
      ...res.envelope.data,
      // Always keep already-started or completed tasks visible and protected.
      keepStarted: [...new Set([...startedTitles, ...res.envelope.data.keepStarted])],
    });
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleSubmit = async () => {
    if (!blocker.trim() || !lenCheck.ok) return;
    if (detectImmediateDanger(blocker)) {
      setErrorMessage(SAFETY_MESSAGE);
      setStatus("safety");
      return;
    }
    const consented = await hasAIConsent("unstick");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveRequest();
  };

  const handleTrySample = () => {
    setDraft(sampleUnstickFor(startedTitles));
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const handleAccept = () => {
    if (!draft) return;
    const prevLighter = d.lighter;
    const created = addCustomActivity({
      title: draft.smallerStep.text.trim(),
      domain: d.p.prefs.primary || d.p.prefs.domains[0] || "growth",
      minutes: Math.max(1, draft.smallerStep.minutes),
      effort: 1,
    });
    if (draft.suggestion === "lighter-day") {
      setLighter(true);
    }
    toast.show({
      message: draft.suggestion === "lighter-day" ? "Today adjusted (started steps kept)" : "Smaller step added to Today",
      action: {
        label: "Undo",
        onPress: () => {
          removeFromPlan(created.id);
          if (draft.suggestion === "lighter-day") {
            setLighter(prevLighter);
          }
        },
      },
    });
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
      <Stack.Screen options={{ title: "Unstick / Replan" }} />
      <AISheet
        feature="unstick"
        title="Unstick today"
        subtitle="Pick one smaller step or a lighter plan. Started steps stay untouched."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Suggest a smaller step"
        submitDisabled={!blocker.trim() || !lenCheck.ok}
        onSubmit={handleSubmit}
        onApproveConsent={async () => {
          await grantAIConsent("unstick");
          await runLiveRequest();
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={runLiveRequest}
        onTrySample={handleTrySample}
        onPreviewStatus={(next) => (next === "result" ? handleTrySample() : setStatus(next))}
        acceptLabel={draft?.suggestion === "lighter-day" ? "Use lighter plan" : "Add smaller step"}
        acceptDisabled={!draft?.smallerStep.text.trim()}
        onAccept={handleAccept}
        onDiscard={() => router.back()}
        inputContent={
          <View style={{ gap: 10 }}>
            <T size={14} weight="600">
              What&apos;s in the way?
            </T>
            <TextInput
              accessibilityLabel="What is in the way"
              value={blocker}
              onChangeText={setBlocker}
              placeholder="e.g. Low energy, too many meetings today"
              placeholderTextColor={c.mutedForeground}
              multiline
              style={[inputStyle, { minHeight: 84, textAlignVertical: "top" }]}
            />
            <T size={14} weight="600">
              Minutes you actually have
            </T>
            <TextInput
              accessibilityLabel="Minutes available"
              keyboardType="number-pad"
              value={minutes}
              onChangeText={setMinutes}
              style={[inputStyle, { width: 100 }]}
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
              <T size={15}>{draft.summary}</T>
              <View style={{ gap: 6 }}>
                <T size={14} weight="600">
                  Smaller step (editable)
                </T>
                <TextInput
                  accessibilityLabel="Smaller step"
                  value={draft.smallerStep.text}
                  onChangeText={(text) =>
                    setDraft({ ...draft, smallerStep: { ...draft.smallerStep, text } })
                  }
                  style={inputStyle}
                />
                <TextInput
                  accessibilityLabel="Minutes for smaller step"
                  keyboardType="number-pad"
                  value={String(draft.smallerStep.minutes)}
                  onChangeText={(val) =>
                    setDraft({
                      ...draft,
                      smallerStep: { ...draft.smallerStep, minutes: Math.max(1, Number(val) || 1) },
                    })
                  }
                  style={[inputStyle, { width: 88 }]}
                />
              </View>
              {draft.keepStarted.length > 0 ? (
                <View style={{ gap: 4, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <T size={13} weight="600">
                    Keeping what you already started
                  </T>
                  {draft.keepStarted.map((task, i) => (
                    <T key={i} size={13} tone="muted">
                      • {task}
                    </T>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null
        }
      />
    </>
  );
}
