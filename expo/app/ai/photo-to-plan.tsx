import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { AISheet } from "@/components/ai/AISheet";
import { CameraCaptureCard, type CapturedPhoto } from "@/components/ai/CameraCaptureCard";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { callAIFeature, grantAIConsent, hasAIConsent } from "@/lib/ai/client";
import { SAMPLE_PHOTO_TO_PLAN } from "@/lib/ai/samples";
import type { AISheetStatus, PhotoToPlanResponse } from "@/lib/ai/types";
import { newId, saveExam } from "@/lib/store";
import { isValidDateKey } from "@/lib/study";
import { useThemeColors } from "@/lib/theme";

export default function PhotoToPlanScreen() {
  const params = useLocalSearchParams<{ launch?: string; sample?: string }>();
  const c = useThemeColors();
  const toast = useToast();

  const [status, setStatus] = useState<AISheetStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | undefined>();
  const [isSample, setIsSample] = useState(false);
  const [note, setNote] = useState("");
  // Held strictly in memory for the single upload and cleared on unmount/discard/accept.
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [draft, setDraft] = useState<PhotoToPlanResponse | null>(null);
  const [confirmedDates, setConfirmedDates] = useState<Record<number, boolean>>({});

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
      feature: "photo-to-plan",
      imageBase64: photo.base64,
      mimeType: photo.mimeType,
      note: note.trim() || undefined,
    });
    // Never keep the photo after sending.
    setPhoto(null);
    if (!res.ok) {
      setErrorMessage(res.message);
      setStatus(res.kind === "disabled" ? "error" : res.kind);
      return;
    }
    setDraft(res.envelope.data);
    setConfirmedDates({});
    setRemainingToday(res.envelope.remainingToday);
    setIsSample(res.envelope.sample);
    setStatus("result");
  };

  const handleSubmit = async () => {
    if (!photo) return;
    const consented = await hasAIConsent("photo-to-plan");
    if (!consented) {
      setStatus("consent");
      return;
    }
    await runLiveRequest();
  };

  const handleTrySample = () => {
    setDraft(SAMPLE_PHOTO_TO_PLAN);
    setConfirmedDates({});
    setIsSample(true);
    setErrorMessage("");
    setStatus("result");
  };

  const confirmedIndices = draft ? draft.dates.map((_, i) => i).filter((i) => confirmedDates[i]) : [];
  const allConfirmedValid =
    confirmedIndices.length > 0 &&
    confirmedIndices.every((i) => draft && draft.dates[i].title.trim() && isValidDateKey(draft.dates[i].date));

  const handleAccept = () => {
    if (!draft || !allConfirmedValid) return;
    let saved = 0;
    for (const i of confirmedIndices) {
      const d = draft.dates[i];
      saveExam({
        id: `exam-${newId()}`,
        subject: `${draft.subject.trim() || "Study"} — ${d.title.trim()}`,
        date: d.date,
        topics: d.topics
          .filter((t) => t.trim())
          .map((title) => ({ id: `top-${newId()}`, title: title.trim(), confidence: "not_yet" })),
      });
      saved++;
    }
    setPhoto(null);
    toast.show({ message: `Saved ${saved} confirmed ${saved === 1 ? "date" : "dates"} to Study room` });
    router.back();
  };

  const handleDiscard = () => {
    setPhoto(null);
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
      <Stack.Screen options={{ title: "Photo to plan" }} />
      <AISheet
        feature="photo-to-plan"
        title="Photo to plan"
        subtitle="Scan a timetable or syllabus. Photos are shrunk before upload, not kept, and you confirm every date."
        status={status}
        errorMessage={errorMessage}
        isSample={isSample}
        remainingToday={remainingToday}
        submitLabel="Read dates from photo"
        submitDisabled={!photo}
        onSubmit={handleSubmit}
        onApproveConsent={async () => {
          await grantAIConsent("photo-to-plan");
          await runLiveRequest();
        }}
        onCancelConsent={() => setStatus("idle")}
        onRetry={runLiveRequest}
        onTrySample={handleTrySample}
        onPreviewStatus={(next) => (next === "result" ? handleTrySample() : setStatus(next))}
        acceptLabel={confirmedIndices.length > 0 ? `Save ${confirmedIndices.length} confirmed` : "Confirm dates above"}
        acceptDisabled={!allConfirmedValid}
        onAccept={handleAccept}
        onDiscard={handleDiscard}
        footerNote="Requires a new development build and an image-capable server model."
        inputContent={
          <View style={{ gap: 12 }}>
            <CameraCaptureCard
              photo={photo}
              onPhotoChange={setPhoto}
              permissionHint="Permission denied. Allow photo access in Settings to scan a timetable."
              autoLaunch={autoLaunch}
            />
            <TextInput
              accessibilityLabel="Optional note"
              value={note}
              onChangeText={setNote}
              placeholder="Optional note (e.g. Only include Chemistry dates)"
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
          </View>
        }
        resultContent={
          draft ? (
            <View style={{ gap: 14 }}>
              <T size={14} weight="600">
                Subject
              </T>
              <TextInput
                accessibilityLabel="Subject"
                value={draft.subject}
                onChangeText={(subject) => setDraft({ ...draft, subject })}
                style={inputStyle}
              />
              <T size={14} weight="600">
                Confirm each date before saving
              </T>
              {draft.dates.map((item, i) => {
                const checked = Boolean(confirmedDates[i]);
                return (
                  <View key={i} style={{ gap: 8, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      onPress={() => setConfirmedDates((prev) => ({ ...prev, [i]: !prev[i] }))}
                      className="flex-row items-center gap-3 active:opacity-80"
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
                      <T size={14} weight="600">
                        Confirm this date
                      </T>
                    </Pressable>
                    <TextInput
                      accessibilityLabel={`Title for date ${i + 1}`}
                      value={item.title}
                      onChangeText={(title) =>
                        setDraft({
                          ...draft,
                          dates: draft.dates.map((d, idx) => (idx === i ? { ...d, title } : d)),
                        })
                      }
                      style={inputStyle}
                    />
                    <TextInput
                      accessibilityLabel={`Date YYYY-MM-DD for item ${i + 1}`}
                      value={item.date}
                      onChangeText={(date) =>
                        setDraft({
                          ...draft,
                          dates: draft.dates.map((d, idx) => (idx === i ? { ...d, date } : d)),
                        })
                      }
                      style={inputStyle}
                    />
                    {!isValidDateKey(item.date) ? (
                      <T size={12} tone="destructive">
                        Use YYYY-MM-DD format
                      </T>
                    ) : null}
                    <T size={13} tone="muted">
                      Topics: {item.topics.join(", ") || "None"}
                    </T>
                  </View>
                );
              })}
            </View>
          ) : null
        }
      />
    </>
  );
}
