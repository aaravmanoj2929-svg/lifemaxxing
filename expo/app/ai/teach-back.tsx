import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { SAMPLE_TEACH_BACK } from "@/lib/ai/samples";
import { AI_MAX_INPUT_CHARS, type AISheetStatus, type TeachBackResponse } from "@/lib/ai/types";
import { detectImmediateDanger, SAFETY_MESSAGE, validateInputLength } from "@/lib/ai/validation";
import { setTopicConfidence, useProfile } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import type { TopicConfidence } from "@/lib/types";

export default function TeachBackScreen() {
  const params = useLocalSearchParams<{ examId?: string; topicId?: string; topic?: string }>();
  const p = useProfile();
  const c = useThemeColors();
  const toast = useToast();

  const [topic, setTopic] = useState(params.topic ?? "");
  const [explanation, setExplanation] = useState("");
  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);
  const [draft, setDraft] = useState<TeachBackResponse | null>(null);
  const [chosenConfidence, setChosenConfidence] = useState<TopicConfidence | null>(null);

  const combined = `${topic}\n${explanation}`;
  const lenCheck = validateInputLength(combined);
  const linkedExam = params.examId && params.topicId ? p.exams?.find((e) => e.id === params.examId) : undefined;

  const runLiveRequest = async () => {
    setStatus("loading");
    setErrorMessage("");
    setIsSample(false);
    const res = await callAIFeature({
      feature: "teach-back",
      topic: topic.trim(),
      explanation: explanation.trim(),
    });
    if (!res.ok) {
      setErrorMessage(res.message);
      setStatus(res.kind === "disabled" ? "error" : res.kind);
      return;
    }
    setDraft(res.envelope.data);
    setChosenConfidence(null);
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleSubmit = async () => {
    if (!topic.trim() || !explanation.trim() || !lenCheck.ok) return;
    if (detectImmediateDanger(combined)) {
      setErrorMessage(SAFETY_MESSAGE);
      setStatus("safety");
      return;
    }
    const consented = await hasAIConsent("teach-back");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveRequest();
  };

  const handleTrySample = () => {
    setDraft(SAMPLE_TEACH_BACK);
    setChosenConfidence(null);
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const handleAccept = () => {
    if (linkedExam && params.topicId && chosenConfidence) {
      setTopicConfidence(linkedExam.id, params.topicId, chosenConfidence);
      toast.show({
        message: `Marked "${topic || "topic"}" as ${chosenConfidence === "shaky" ? "Shaky" : chosenConfidence === "confident" ? "Confident" : "Not yet"}`,
      });
    } else {
      toast.show({ message: "No topic status changed" });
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
      <Stack.Screen options={{ title: "Teach it back" }} />
      <AISheet
        feature="teach-back"
        title="Teach it back"
        subtitle="Explain a topic in your own words to spot up to 3 questions and possible gaps."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Check my explanation"
        submitDisabled={!topic.trim() || !explanation.trim() || !lenCheck.ok}
        onSubmit={handleSubmit}
        onApproveConsent={async () => {
          await grantAIConsent("teach-back");
          await runLiveRequest();
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={runLiveRequest}
        onTrySample={handleTrySample}
        onPreviewStatus={(next) => (next === "result" ? handleTrySample() : setStatus(next))}
        acceptLabel={linkedExam && chosenConfidence ? "Save my choice" : "Done"}
        onAccept={handleAccept}
        onDiscard={() => router.back()}
        inputContent={
          <View style={{ gap: 10 }}>
            <T size={14} weight="600">
              Topic
            </T>
            <TextInput
              accessibilityLabel="Topic"
              value={topic}
              onChangeText={setTopic}
              placeholder="e.g. Photosynthesis"
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
            <T size={14} weight="600">
              Explain it simply
            </T>
            <TextInput
              accessibilityLabel="Your explanation"
              value={explanation}
              onChangeText={setExplanation}
              placeholder="Write it as if teaching a friend..."
              placeholderTextColor={c.mutedForeground}
              multiline
              style={[inputStyle, { minHeight: 120, textAlignVertical: "top" }]}
            />
            <T size={12} tone={lenCheck.ok ? "muted" : "destructive"} tabular>
              {lenCheck.length} / {AI_MAX_INPUT_CHARS} characters
              {lenCheck.error ? ` · ${lenCheck.error}` : ""}
            </T>
          </View>
        }
        resultContent={
          draft ? (
            <View style={{ gap: 14 }}>
              <T size={13} tone="muted">
                {draft.disclaimer || "Feedback may be wrong. You decide whether to mark this topic Shaky."}
              </T>
              <T size={15}>{draft.summary}</T>
              {draft.questions.length > 0 ? (
                <View style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <T size={14} weight="700">
                    Questions to test yourself ({draft.questions.length}/3)
                  </T>
                  {draft.questions.map((q, i) => (
                    <T key={i} size={14}>
                      {i + 1}. {q}
                    </T>
                  ))}
                </View>
              ) : null}
              {draft.gaps.length > 0 ? (
                <View style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <T size={14} weight="700">
                    Possible gaps
                  </T>
                  {draft.gaps.map((g, i) => (
                    <T key={i} size={14} tone="muted">
                      • {g}
                    </T>
                  ))}
                </View>
              ) : null}
              {linkedExam ? (
                <View style={{ gap: 8, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <T size={14} weight="600">
                    Your decision for this topic
                  </T>
                  <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                    {(["not_yet", "shaky", "confident"] as TopicConfidence[]).map((level) => {
                      const active = chosenConfidence === level;
                      return (
                        <Pressable
                          key={level}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => setChosenConfidence(level)}
                          style={{
                            minHeight: 40,
                            paddingHorizontal: 14,
                            borderRadius: 999,
                            justifyContent: "center",
                            backgroundColor: active ? c.primary : c.secondary,
                          }}
                        >
                          <T size={13} weight={active ? "600" : "400"} tone={active ? "onPrimary" : "default"}>
                            {level === "not_yet" ? "Not yet" : level === "shaky" ? "Shaky" : "Confident"}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null
        }
      />
    </>
  );
}
