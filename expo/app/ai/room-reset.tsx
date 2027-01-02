import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { CameraCaptureCard, type CapturedPhoto } from "@/components/ai/CameraCaptureCard";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { SAMPLE_ROOM_RESET } from "@/lib/ai/samples";
import { saveScanList } from "@/lib/ai/scans-store";
import type { AISheetStatus, RoomResetResponse } from "@/lib/ai/types";
import { tick } from "@/lib/haptics";
import { newId } from "@/lib/store";
import { useBurnt, useThemeColors } from "@/lib/theme";

type SortMode = "quick-win" | "visual-impact";

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function RoomResetScreen() {
  const params = useLocalSearchParams<{ launch?: string; sample?: string }>();
  const c = useThemeColors();
  const burnt = useBurnt();
  const toast = useToast();

  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [draft, setDraft] = useState<RoomResetResponse | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("quick-win");
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});
  const [starterDone, setStarterDone] = useState(false);

  // Inline 2-minute starter countdown timer (lives right inside Tools).
  const [timerSeconds, setTimerSeconds] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (params.sample === "1") {
      handleTrySample();
    }
    return () => {
      setPhoto(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.sample]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const autoLaunch =
    params.launch === "camera" ? "camera" : params.launch === "library" ? "library" : undefined;

  const runLiveRequest = async () => {
    if (!photo) return;
    setStatus("loading");
    setErrorMessage("");
    setIsSample(false);
    const res = await callAIFeature({
      feature: "room-reset",
      imageBase64: photo.base64,
      mimeType: photo.mimeType,
      note: note.trim() || undefined,
    });
    // Guarantee photo leaves memory immediately after reading.
    setPhoto(null);
    if (!res.ok) {
      setErrorMessage(res.message);
      setStatus(res.kind === "disabled" ? "error" : res.kind);
      return;
    }
    setDraft(res.envelope.data);
    setDoneSteps({});
    setStarterDone(false);
    setTimerSeconds(Math.max(60, Math.min(300, res.envelope.data.starterStep.minutes * 60)));
    setTimerRunning(false);
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleSubmit = async () => {
    if (!photo) return;
    const consented = await hasAIConsent("room-reset");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveRequest();
  };

  const handleTrySample = () => {
    setDraft(SAMPLE_ROOM_RESET);
    setDoneSteps({});
    setStarterDone(false);
    setTimerSeconds(120);
    setTimerRunning(false);
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const orderedSteps = useMemo(() => {
    if (!draft) return [];
    return draft.steps
      .map((step, index) => ({ step, index }))
      .sort((a, b) => {
        if (a.step.impact === b.step.impact) return a.step.minutes - b.step.minutes;
        return a.step.impact === sortMode ? -1 : 1;
      });
  }, [draft, sortMode]);

  const handleSaveToTools = () => {
    if (!draft) return;
    saveScanList({
      id: `room-${newId()}`,
      kind: "room-reset",
      title: "Room tidy reset",
      items: [
        {
          id: newId(),
          text: draft.starterStep.text.trim(),
          minutes: draft.starterStep.minutes,
          done: starterDone,
        },
        ...orderedSteps.map(({ step, index }) => ({
          id: newId(),
          text: step.text.trim(),
          minutes: step.minutes,
          done: Boolean(doneSteps[index]),
        })),
      ],
    });
    setPhoto(null);
    toast.show({ message: "Saved room tidy steps inside Tools" });
    router.back();
  };

  const inputStyle = {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: c.secondary,
    color: c.foreground,
    fontSize: 15,
  };

  return (
    <>
      <Stack.Screen options={{ title: "Room tidy" }} />
      <AISheet
        feature="room-reset"
        title="Room tidy"
        subtitle="Snap a messy desk, bedroom, or counter for one calm 2-minute starter step and a gentle checklist."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Build calm tidy steps"
        submitDisabled={!photo}
        onSubmit={handleSubmit}
        onApproveConsent={async () => {
          await grantAIConsent("room-reset");
          await runLiveRequest();
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={runLiveRequest}
        onTrySample={handleTrySample}
        onPreviewStatus={(next) => (next === "result" ? handleTrySample() : setStatus(next))}
        acceptLabel="Save checklist in Tools"
        onAccept={handleSaveToTools}
        onDiscard={() => {
          setPhoto(null);
          router.back();
        }}
        inputContent={
          <View style={{ gap: 12 }}>
            <CameraCaptureCard
              photo={photo}
              onPhotoChange={setPhoto}
              permissionHint="Allow camera or photo access in Settings to scan your room or desk."
              autoLaunch={autoLaunch}
            />
            <TextInput
              accessibilityLabel="Optional room note"
              value={note}
              onChangeText={setNote}
              placeholder="Optional note (e.g. Just clearing enough space to study)"
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
          </View>
        }
        resultContent={
          draft ? (
            <View style={{ gap: 16 }}>
              <T size={15} style={{ lineHeight: 22 }}>
                {draft.summary}
              </T>

              {/* Highlighted 2-minute starter step with inline timer */}
              <View
                style={{
                  borderRadius: 16,
                  backgroundColor: c.secondary,
                  padding: 14,
                  gap: 10,
                }}
              >
                <View className="flex-row items-center justify-between">
                  <T size={11.5} weight="700" style={{ letterSpacing: 1.1, color: burnt }}>
                    START HERE · {draft.starterStep.minutes} MIN
                  </T>
                  <T size={17} weight="700" tabular style={{ color: burnt }}>
                    {timerSeconds === 0 ? "Done" : formatMMSS(timerSeconds)}
                  </T>
                </View>

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: starterDone }}
                  onPress={() => {
                    tick();
                    setStarterDone((v) => !v);
                  }}
                  className="flex-row items-start gap-3 active:opacity-80"
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      marginTop: 1,
                      borderRadius: 7,
                      borderWidth: 1.5,
                      borderColor: starterDone ? c.primary : c.mutedForeground,
                      backgroundColor: starterDone ? c.primary : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {starterDone ? (
                      <T size={12} weight="700" tone="onPrimary">
                        ✓
                      </T>
                    ) : null}
                  </View>
                  <T
                    size={15}
                    weight="600"
                    style={{
                      flex: 1,
                      textDecorationLine: starterDone ? "line-through" : "none",
                      opacity: starterDone ? 0.6 : 1,
                    }}
                  >
                    {draft.starterStep.text}
                  </T>
                </Pressable>

                <View className="flex-row" style={{ gap: 8 }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      tick();
                      if (timerSeconds === 0) {
                        setTimerSeconds(Math.max(60, draft.starterStep.minutes * 60));
                        setTimerRunning(true);
                      } else {
                        setTimerRunning((r) => !r);
                      }
                    }}
                    style={{
                      flex: 1,
                      minHeight: 40,
                      borderRadius: 12,
                      backgroundColor: c.primary,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <T size={13.5} weight="700" tone="onPrimary">
                      {timerRunning ? "Pause timer" : timerSeconds === 0 ? "Restart timer" : "Start timer"}
                    </T>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      tick();
                      setTimerRunning(false);
                      setTimerSeconds(Math.max(60, draft.starterStep.minutes * 60));
                    }}
                    style={{
                      minHeight: 40,
                      paddingHorizontal: 14,
                      borderRadius: 12,
                      backgroundColor: c.card,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <T size={13} weight="600">
                      Reset
                    </T>
                  </Pressable>
                </View>
              </View>

              {/* Sort lens */}
              <View style={{ gap: 8 }}>
                <View className="flex-row items-center justify-between">
                  <T size={13} weight="600" tone="muted">
                    Follow-up steps
                  </T>
                  <View className="flex-row" style={{ gap: 6 }}>
                    {(
                      [
                        { id: "quick-win", label: "Easiest first" },
                        { id: "visual-impact", label: "Biggest impact" },
                      ] as { id: SortMode; label: string }[]
                    ).map((opt) => {
                      const active = sortMode === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            tick();
                            setSortMode(opt.id);
                          }}
                          style={{
                            minHeight: 32,
                            paddingHorizontal: 10,
                            borderRadius: 999,
                            backgroundColor: active ? c.primary : c.secondary,
                            justifyContent: "center",
                          }}
                        >
                          <T size={12} weight="600" tone={active ? "onPrimary" : "default"}>
                            {opt.label}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {orderedSteps.map(({ step, index }) => {
                  const checked = Boolean(doneSteps[index]);
                  return (
                    <Pressable
                      key={index}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      onPress={() => {
                        tick();
                        setDoneSteps((prev) => ({ ...prev, [index]: !prev[index] }));
                      }}
                      className="min-h-[48px] flex-row items-center gap-3 rounded-control bg-secondary px-3 py-2 active:opacity-80"
                    >
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 7,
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
                      <View style={{ flex: 1, gap: 1 }}>
                        <T
                          size={14.5}
                          weight="500"
                          style={{
                            textDecorationLine: checked ? "line-through" : "none",
                            opacity: checked ? 0.6 : 1,
                          }}
                        >
                          {step.text}
                        </T>
                        <T size={12} tone="muted" tabular>
                          {step.minutes} min · {step.impact === "quick-win" ? "Quick win" : "Visual impact"}
                        </T>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null
        }
      />
    </>
  );
}
