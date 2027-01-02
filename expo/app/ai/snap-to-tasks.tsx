import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { CameraCaptureCard, type CapturedPhoto } from "@/components/ai/CameraCaptureCard";
import { QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { SAMPLE_SNAP_TO_TASKS } from "@/lib/ai/samples";
import { saveScanList } from "@/lib/ai/scans-store";
import type { AISheetStatus, SnapToTasksResponse } from "@/lib/ai/types";
import { addDays } from "@/lib/engine";
import { tick } from "@/lib/haptics";
import { newId, saveGoal, setProjectChecklist, useProfile, useToday } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import type { ChapterLength } from "@/lib/types";

export default function SnapToTasksScreen() {
  const params = useLocalSearchParams<{ launch?: string; sample?: string }>();
  const c = useThemeColors();
  const p = useProfile();
  const today = useToday();
  const toast = useToast();

  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [draft, setDraft] = useState<SnapToTasksResponse | null>(null);
  const [selected, setSelected] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (params.sample === "1") {
      handleTrySample();
    }
    return () => {
      setPhoto(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.sample]);

  const autoLaunch =
    params.launch === "camera" ? "camera" : params.launch === "library" ? "library" : undefined;

  const runLiveRequest = async () => {
    if (!photo) return;
    setStatus("loading");
    setErrorMessage("");
    setIsSample(false);
    const res = await callAIFeature({
      feature: "snap-to-tasks",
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
    const nextDraft = res.envelope.data;
    setDraft(nextDraft);
    const allChecked: Record<number, boolean> = {};
    nextDraft.tasks.forEach((_, i) => {
      allChecked[i] = true;
    });
    setSelected(allChecked);
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleSubmit = async () => {
    if (!photo) return;
    const consented = await hasAIConsent("snap-to-tasks");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveRequest();
  };

  const handleTrySample = () => {
    setDraft(SAMPLE_SNAP_TO_TASKS);
    const allChecked: Record<number, boolean> = {};
    SAMPLE_SNAP_TO_TASKS.tasks.forEach((_, i) => {
      allChecked[i] = true;
    });
    setSelected(allChecked);
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const checkedItems = draft
    ? draft.tasks.filter((item, i) => selected[i] && item.text.trim().length > 0)
    : [];

  const handleSaveToTools = () => {
    if (!draft || checkedItems.length === 0) return;
    saveScanList({
      id: `scan-${newId()}`,
      kind: "snap-to-tasks",
      title: draft.title.trim() || "Scanned checklist",
      items: checkedItems.map((item) => ({
        id: newId(),
        text: item.text.trim(),
        minutes: Math.max(1, item.minutes),
        done: false,
        area: item.area,
      })),
    });
    setPhoto(null);
    toast.show({ message: `Saved ${checkedItems.length} ${checkedItems.length === 1 ? "task" : "tasks"} to Tools` });
    router.back();
  };

  const handleSaveAsGoal = () => {
    if (!draft || checkedItems.length === 0) return;
    const goalId = newId();
    const len: ChapterLength = checkedItems.length <= 5 ? 5 : checkedItems.length <= 10 ? 10 : 20;
    const domain = p.prefs.primary || p.prefs.domains[0] || "growth";
    saveGoal({
      id: goalId,
      title: draft.title.trim() || "Scanned goal",
      domain,
      outcome: `Finish ${checkedItems.length} scanned tasks`,
      nextAction: checkedItems[0].text.trim(),
      perWeek: 3,
      reviewDate: addDays(today, 14),
      status: "active",
      chapterLength: len,
    });
    setProjectChecklist(
      goalId,
      checkedItems.map((item) => ({
        id: newId(),
        label: `${item.text.trim()} (${Math.max(1, item.minutes)} min)`,
        done: false,
      })),
    );
    setPhoto(null);
    toast.show({ message: "Saved scanned tasks as a Goal chapter" });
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
      <Stack.Screen options={{ title: "Snap to tasks" }} />
      <AISheet
        feature="snap-to-tasks"
        title="Snap to tasks"
        subtitle="Capture a whiteboard, sticky notes, or written list and turn it into an editable checklist right inside Tools."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Read tasks from photo"
        submitDisabled={!photo}
        onSubmit={handleSubmit}
        onApproveConsent={async () => {
          await grantAIConsent("snap-to-tasks");
          await runLiveRequest();
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={runLiveRequest}
        onTrySample={handleTrySample}
        onPreviewStatus={(next) => (next === "result" ? handleTrySample() : setStatus(next))}
        acceptLabel={checkedItems.length > 0 ? `Save ${checkedItems.length} to Tools` : "Select tasks above"}
        acceptDisabled={checkedItems.length === 0}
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
              permissionHint="Allow camera or photo access in Settings to scan a list or whiteboard."
              autoLaunch={autoLaunch}
            />
            <TextInput
              accessibilityLabel="Optional scan note"
              value={note}
              onChangeText={setNote}
              placeholder="Optional note (e.g. Only items circled in blue)"
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
          </View>
        }
        resultContent={
          draft ? (
            <View style={{ gap: 14 }}>
              <View style={{ gap: 6 }}>
                <T size={13} weight="600" tone="muted">
                  Checklist name
                </T>
                <TextInput
                  accessibilityLabel="Checklist name"
                  value={draft.title}
                  onChangeText={(title) => setDraft({ ...draft, title })}
                  style={inputStyle}
                />
              </View>

              <View style={{ gap: 10 }}>
                <T size={13} weight="600" tone="muted">
                  Review and edit ({checkedItems.length} selected)
                </T>
                {draft.tasks.map((task, i) => {
                  const checked = Boolean(selected[i]);
                  return (
                    <View
                      key={i}
                      style={{
                        gap: 8,
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderColor: c.border,
                        paddingTop: i === 0 ? 0 : 10,
                      }}
                    >
                      <View className="flex-row items-center gap-2">
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          accessibilityLabel={`Include ${task.text}`}
                          onPress={() => {
                            tick();
                            setSelected((prev) => ({ ...prev, [i]: !prev[i] }));
                          }}
                          style={{
                            width: 24,
                            height: 24,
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
                        </Pressable>
                        <TextInput
                          accessibilityLabel={`Task ${i + 1}`}
                          value={task.text}
                          onChangeText={(text) =>
                            setDraft({
                              ...draft,
                              tasks: draft.tasks.map((t, idx) => (idx === i ? { ...t, text } : t)),
                            })
                          }
                          style={[inputStyle, { flex: 1, minHeight: 42 }]}
                        />
                        <TextInput
                          accessibilityLabel={`Minutes for task ${i + 1}`}
                          keyboardType="number-pad"
                          value={String(task.minutes)}
                          onChangeText={(val) =>
                            setDraft({
                              ...draft,
                              tasks: draft.tasks.map((t, idx) =>
                                idx === i ? { ...t, minutes: Math.max(1, Math.min(180, Number(val) || 1)) } : t,
                              ),
                            })
                          }
                          style={[inputStyle, { width: 58, minHeight: 42, textAlign: "center" }]}
                        />
                      </View>
                      {task.area ? (
                        <T size={12} tone="muted" style={{ marginLeft: 32 }}>
                          Area: {task.area}
                        </T>
                      ) : null}
                    </View>
                  );
                })}
              </View>

              <QuietButton
                label="Or save as a Goal chapter"
                icon="flag"
                onPress={handleSaveAsGoal}
              />
            </View>
          ) : null
        }
      />
    </>
  );
}
