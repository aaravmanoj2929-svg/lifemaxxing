import { router, Stack } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { samplePracticeTurn } from "@/lib/ai/samples";
import {
  AI_MAX_INPUT_CHARS,
  PRACTICE_MAX_TURNS,
  type AISheetStatus,
  type PracticeRoomResponse,
  type PracticeScenario,
  type PracticeTurnMessage,
} from "@/lib/ai/types";
import { detectImmediateDanger, SAFETY_MESSAGE, validateInputLength } from "@/lib/ai/validation";
import { recordLinkedCompletion } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function PracticeRoomScreen() {
  const c = useThemeColors();
  const toast = useToast();

  const [scenario, setScenario] = useState<PracticeScenario>("interview");
  const [prompt, setPrompt] = useState("");
  const [turnInput, setTurnInput] = useState("");
  const [history, setHistory] = useState<PracticeTurnMessage[]>([]);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [latestReply, setLatestReply] = useState<PracticeRoomResponse | null>(null);
  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);

  const combined = `${prompt}\n${turnInput}\n${history.map((m) => m.text).join(" ")}`;
  const lenCheck = validateInputLength(turnInput || prompt);

  const runLiveTurn = async (nextTurn: number, nextHistory: PracticeTurnMessage[]) => {
    setStatus("loading");
    setErrorMessage("");
    setIsSample(false);
    const res = await callAIFeature({
      feature: "practice-room",
      scenario,
      prompt: prompt.trim() || `${scenario} practice`,
      turn: nextTurn,
      history: nextHistory,
    });
    if (!res.ok) {
      setErrorMessage(res.message);
      setStatus(res.kind === "disabled" ? "error" : res.kind);
      return;
    }
    const reply = res.envelope.data;
    setCurrentTurn(reply.turn);
    setLatestReply(reply);
    setHistory([...nextHistory, { role: "assistant", text: reply.reply }]);
    setTurnInput("");
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleStart = async () => {
    if (!prompt.trim() || !lenCheck.ok) return;
    if (detectImmediateDanger(combined)) {
      setErrorMessage(SAFETY_MESSAGE);
      setStatus("safety");
      return;
    }
    const consented = await hasAIConsent("practice-room");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveTurn(1, [{ role: "user", text: prompt.trim() }]);
  };

  const handleSendNextTurn = async () => {
    if (currentTurn >= PRACTICE_MAX_TURNS || !turnInput.trim()) return;
    if (detectImmediateDanger(turnInput)) {
      setErrorMessage(SAFETY_MESSAGE);
      setStatus("safety");
      return;
    }
    const nextTurn = currentTurn + 1;
    const nextHistory: PracticeTurnMessage[] = [...history, { role: "user", text: turnInput.trim() }];
    if (isSample) {
      const sample = samplePracticeTurn(scenario, nextTurn);
      setCurrentTurn(sample.turn);
      setLatestReply(sample);
      setHistory([...nextHistory, { role: "assistant", text: sample.reply }]);
      setTurnInput("");
      return;
    }
    await runLiveTurn(nextTurn, nextHistory);
  };

  const handleTrySample = () => {
    const sample = samplePracticeTurn(scenario, 1);
    setCurrentTurn(1);
    setLatestReply(sample);
    setHistory([
      { role: "user", text: prompt.trim() || `Sample ${scenario} topic` },
      { role: "assistant", text: sample.reply },
    ]);
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const handleAccept = () => {
    if (!isSample && latestReply?.done) {
      recordLinkedCompletion({
        source: { kind: "project", id: `practice-${Date.now()}` },
        activityId: "tool-practice",
        title: scenario === "interview" ? "Interview practice" : "Speech practice",
        domain: "communication",
        minutes: 10,
        effort: 2,
      });
      toast.show({ message: "Practice session saved" });
    }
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
      <Stack.Screen options={{ title: "Practice room" }} />
      <AISheet
        feature="practice-room"
        title="Practice room"
        subtitle="Up to 5 short turns for a speech or interview, ending with one strength and one improvement."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Start practice (1 of 5)"
        submitDisabled={!prompt.trim() || !lenCheck.ok}
        onSubmit={handleStart}
        onApproveConsent={async () => {
          await grantAIConsent("practice-room");
          await runLiveTurn(1, [{ role: "user", text: prompt.trim() }]);
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={() => runLiveTurn(Math.max(1, currentTurn), history)}
        onTrySample={handleTrySample}
        onPreviewStatus={(next) => (next === "result" ? handleTrySample() : setStatus(next))}
        acceptLabel={latestReply?.done ? (isSample ? "Done" : "Save practice") : "Finish early"}
        onAccept={handleAccept}
        onDiscard={() => router.back()}
        inputContent={
          <View style={{ gap: 10 }}>
            <T size={14} weight="600">
              Choose a scenario
            </T>
            <View className="flex-row" style={{ gap: 8 }}>
              {(["interview", "speech"] as PracticeScenario[]).map((opt) => {
                const selected = scenario === opt;
                return (
                  <Pressable
                    key={opt}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setScenario(opt)}
                    style={{
                      minHeight: 42,
                      paddingHorizontal: 16,
                      borderRadius: 999,
                      justifyContent: "center",
                      backgroundColor: selected ? c.primary : c.secondary,
                    }}
                  >
                    <T size={14} weight={selected ? "600" : "400"} tone={selected ? "onPrimary" : "default"}>
                      {opt === "interview" ? "Interview" : "Speech"}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            <T size={14} weight="600">
              What are you practising for?
            </T>
            <TextInput
              accessibilityLabel="Practice scenario prompt"
              value={prompt}
              onChangeText={setPrompt}
              placeholder={scenario === "interview" ? "e.g. Junior designer interview" : "e.g. 2-minute history presentation"}
              placeholderTextColor={c.mutedForeground}
              multiline
              style={[inputStyle, { minHeight: 84, textAlignVertical: "top" }]}
            />
            <T size={12} tone={lenCheck.ok ? "muted" : "destructive"} tabular>
              {prompt.length} / {AI_MAX_INPUT_CHARS} characters
            </T>
          </View>
        }
        resultContent={
          latestReply ? (
            <View style={{ gap: 12 }}>
              <T size={12} weight="700" tone="muted" tabular>
                TURN {currentTurn} OF {PRACTICE_MAX_TURNS}
              </T>
              <View style={{ gap: 8 }}>
                {history.slice(-4).map((m, i) => (
                  <View
                    key={i}
                    className="rounded-control bg-secondary px-3 py-2"
                    style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "92%" }}
                  >
                    <T size={12} tone="muted">
                      {m.role === "user" ? "You" : "Prompt"}
                    </T>
                    <T size={14}>{m.text}</T>
                  </View>
                ))}
              </View>

              {latestReply.done ? (
                <View style={{ gap: 8, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <T size={14} weight="700">
                    One strength
                  </T>
                  <T size={14}>{latestReply.strength}</T>
                  <T size={14} weight="700">
                    One improvement
                  </T>
                  <T size={14}>{latestReply.improvement}</T>
                </View>
              ) : (
                <View style={{ gap: 8, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <TextInput
                    accessibilityLabel="Your next practice reply"
                    value={turnInput}
                    onChangeText={setTurnInput}
                    placeholder="Type your response..."
                    placeholderTextColor={c.mutedForeground}
                    multiline
                    style={[inputStyle, { minHeight: 72, textAlignVertical: "top" }]}
                  />
                  <PrimaryButton
                    label={`Send turn ${currentTurn + 1} of ${PRACTICE_MAX_TURNS}`}
                    disabled={!turnInput.trim()}
                    onPress={handleSendNextTurn}
                  />
                </View>
              )}
            </View>
          ) : null
        }
      />
    </>
  );
}
