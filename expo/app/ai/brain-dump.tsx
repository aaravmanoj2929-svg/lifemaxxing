import { router, Stack } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { SAMPLE_BRAIN_DUMP } from "@/lib/ai/samples";
import { AI_MAX_INPUT_CHARS, type AISheetStatus, type BrainDumpResponse } from "@/lib/ai/types";
import { detectImmediateDanger, SAFETY_MESSAGE, validateInputLength } from "@/lib/ai/validation";
import { addCustomActivity, useProfile } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function BrainDumpScreen() {
  const p = useProfile();
  const c = useThemeColors();
  const toast = useToast();

  const [text, setText] = useState("");
  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);
  const [draft, setDraft] = useState<BrainDumpResponse | null>(null);
  // Nothing becomes a task until the user explicitly confirms each item.
  const [confirmedNow, setConfirmedNow] = useState<Record<number, boolean>>({});

  const lenCheck = validateInputLength(text);

  const runLiveRequest = async () => {
    setStatus("loading");
    setErrorMessage("");
    setIsSample(false);
    const res = await callAIFeature({ feature: "brain-dump", text: text.trim() });
    if (!res.ok) {
      setErrorMessage(res.message);
      setStatus(res.kind === "disabled" ? "error" : res.kind);
      return;
    }
    setDraft(res.envelope.data);
    setConfirmedNow({});
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleSubmit = async () => {
    if (!text.trim() || !lenCheck.ok) return;
    if (detectImmediateDanger(text)) {
      setErrorMessage(SAFETY_MESSAGE);
      setStatus("safety");
      return;
    }
    const consented = await hasAIConsent("brain-dump");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveRequest();
  };

  const handleTrySample = () => {
    setDraft(SAMPLE_BRAIN_DUMP);
    setConfirmedNow({});
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const confirmedCount = Object.values(confirmedNow).filter(Boolean).length;

  const handleAccept = () => {
    if (!draft) return;
    const domain = p.prefs.primary || p.prefs.domains[0] || "growth";
    let added = 0;
    draft.now.forEach((item, i) => {
      if (!confirmedNow[i] || !item.text.trim()) return;
      addCustomActivity({
        title: item.text.trim(),
        domain,
        minutes: Math.max(1, item.minutes),
        effort: 1,
      });
      added++;
    });
    if (added > 0) {
      toast.show({ message: `Added ${added} confirmed ${added === 1 ? "step" : "steps"} to Today` });
    }
    router.back();
  };

  const inputStyle = {
    minHeight: 120,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: c.secondary,
    color: c.foreground,
    fontSize: 16,
    textAlignVertical: "top" as const,
  };

  return (
    <>
      <Stack.Screen options={{ title: "Brain dump" }} />
      <AISheet
        feature="brain-dump"
        title="Sort a brain dump"
        subtitle="Type or use keyboard dictation. Confirm each item before it becomes a step."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Sort into Now, Later, Let go"
        submitDisabled={!text.trim() || !lenCheck.ok}
        onSubmit={handleSubmit}
        onApproveConsent={async () => {
          await grantAIConsent("brain-dump");
          await runLiveRequest();
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={runLiveRequest}
        onTrySample={handleTrySample}
        onPreviewStatus={(next) => (next === "result" ? handleTrySample() : setStatus(next))}
        acceptLabel={confirmedCount > 0 ? `Add ${confirmedCount} confirmed` : "Confirm items above"}
        acceptDisabled={confirmedCount === 0}
        onAccept={handleAccept}
        onDiscard={() => router.back()}
        inputContent={
          <View style={{ gap: 10 }}>
            <T size={14} weight="600">
              Everything on your mind
            </T>
            <TextInput
              accessibilityLabel="Brain dump"
              value={text}
              onChangeText={setText}
              placeholder="Write or dictate anything bouncing around your head..."
              placeholderTextColor={c.mutedForeground}
              multiline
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
            <View style={{ gap: 16 }}>
              <View style={{ gap: 8 }}>
                <T size={14} weight="700">
                  NOW — tap to confirm each step
                </T>
                {draft.now.map((item, i) => {
                  const checked = Boolean(confirmedNow[i]);
                  return (
                    <Pressable
                      key={i}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      onPress={() => setConfirmedNow((prev) => ({ ...prev, [i]: !prev[i] }))}
                      className="min-h-[48px] flex-row items-center gap-3 rounded-control bg-secondary px-3 py-2 active:opacity-80"
                    >
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          borderWidth: 1.5,
                          borderColor: checked ? c.primary : c.mutedForeground,
                          backgroundColor: checked ? c.primary : "transparent",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {checked ? (
                          <T size={12} weight="700" tone="onPrimary">
                            ✓
                          </T>
                        ) : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={15} weight="600">
                          {item.text}
                        </T>
                        <T size={12} tone="muted" tabular>
                          {item.minutes} min
                        </T>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {draft.later.length > 0 ? (
                <View style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <T size={14} weight="700">
                    LATER
                  </T>
                  {draft.later.map((item, i) => (
                    <T key={i} size={14} tone="muted">
                      • {item}
                    </T>
                  ))}
                </View>
              ) : null}

              {draft.letGo.length > 0 ? (
                <View style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <T size={14} weight="700">
                    LET GO
                  </T>
                  {draft.letGo.map((item, i) => (
                    <T key={i} size={14} tone="muted">
                      • {item}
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
