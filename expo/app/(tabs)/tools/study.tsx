import { router, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { ToolEmptyPreview } from "@/components/tools/ToolEmptyPreview";
import { isAIFeaturesVisible } from "@/lib/ai/types";
import { dayKey } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import {
  deleteExam,
  newId,
  recordLinkedCompletion,
  saveExam,
  setToolTimer,
  setTopicConfidence,
} from "@/lib/store";
import {
  computeRemainingMs,
  confidenceLabel,
  daysUntilExam,
  formatMmSs,
  isValidDateKey,
  parseTopicList,
  suggestNextStudyTopic,
} from "@/lib/study";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import type { TopicConfidence } from "@/lib/types";

const CONFIDENCE_ORDER: TopicConfidence[] = ["not_yet", "shaky", "confident"];

export default function StudyRoom() {
  const { p, today } = useDay();
  const c = useThemeColors();
  const burnt = useBurnt();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

  const exams = p.exams ?? [];
  const suggestion = useMemo(
    () => suggestNextStudyTopic(p.exams ?? [], today),
    [p.exams, today],
  );

  // Add-exam form
  const [subject, setSubject] = useState("");
  const [dateInput, setDateInput] = useState(dayKey(Date.now() + 14 * 86400000));
  const [topicsInput, setTopicsInput] = useState("");
  const [formError, setFormError] = useState("");

  // Adjustable 25/5 focus timer (background-accurate using toolTimer.startedAt)
  const studyTimer = p.toolTimer?.kind === "study" ? p.toolTimer : null;
  const [workMins, setWorkMins] = useState(studyTimer?.workMinutes ?? 25);
  const [breakMins, setBreakMins] = useState(studyTimer?.breakMinutes ?? 5);
  const [now, setNow] = useState(Date.now());

  const remainingMs = studyTimer ? computeRemainingMs(studyTimer, now) : workMins * 60000;

  useEffect(() => {
    if (!studyTimer?.running) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const left = computeRemainingMs(studyTimer, t);
      if (left <= 0) {
        if (studyTimer.phase === "focus") {
          const mins = studyTimer.workMinutes ?? workMins;
          recordLinkedCompletion({
            source: { kind: "study", id: studyTimer.id },
            activityId: "tool-study",
            title: studyTimer.label || "Study session",
            domain: "academics",
            minutes: mins,
            effort: 2,
            date: today,
          });
          setToolTimer({
            ...studyTimer,
            phase: "break",
            durationMs: (studyTimer.breakMinutes ?? breakMins) * 60000,
            remainingMs: (studyTimer.breakMinutes ?? breakMins) * 60000,
            startedAt: null,
            running: false,
          });
        } else {
          setToolTimer(null);
        }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [breakMins, studyTimer, today, workMins]);

  const startOrPauseTimer = () => {
    const t = Date.now();
    if (!studyTimer) {
      const durationMs = workMins * 60000;
      setToolTimer({
        id: `study-${newId()}`,
        kind: "study",
        label: suggestion ? `${suggestion.exam.subject}: ${suggestion.topic.title}` : "Study focus",
        phase: "focus",
        durationMs,
        remainingMs: durationMs,
        startedAt: t,
        running: true,
        workMinutes: workMins,
        breakMinutes: breakMins,
      });
      setNow(t);
      return;
    }
    if (studyTimer.running) {
      setToolTimer({
        ...studyTimer,
        remainingMs: computeRemainingMs(studyTimer, t),
        startedAt: null,
        running: false,
      });
    } else {
      setToolTimer({
        ...studyTimer,
        startedAt: t,
        running: true,
      });
      setNow(t);
    }
  };

  const resetTimer = () => {
    setToolTimer(null);
  };

  const addExam = () => {
    const cleanSubject = subject.trim();
    const cleanDate = dateInput.trim();
    const parsedTopics = parseTopicList(topicsInput);
    if (!cleanSubject) {
      setFormError("Enter an exam subject.");
      return;
    }
    if (!isValidDateKey(cleanDate)) {
      setFormError("Use YYYY-MM-DD for the exam date.");
      return;
    }
    if (!parsedTopics.length) {
      setFormError("Add at least one topic separated by commas or new lines.");
      return;
    }
    setFormError("");
    saveExam({
      id: `exam-${newId()}`,
      subject: cleanSubject,
      date: cleanDate,
      topics: parsedTopics.map((title) => ({ id: `top-${newId()}`, title, confidence: "not_yet" })),
    });
    setSubject("");
    setTopicsInput("");
  };

  const confirmDeleteExam = (id: string, name: string) => {
    Alert.alert(`Remove ${name}?`, "All topic progress for this exam will be deleted.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteExam(id) },
    ]);
  };

  const cardStyle = {
    backgroundColor: c.card,
    borderRadius: 20,
    padding: 18,
    gap: 12,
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
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Study room" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: clearance + insets.bottom + 32,
            gap: 16,
          },
        ]}
      >
        {/* Next suggested topic */}
        <View style={cardStyle}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
            STUDY ROOM
          </T>
          <T size={26} display accessibilityRole="header" style={{ color: burnt }}>
            {suggestion ? suggestion.topic.title : "Add your first exam"}
          </T>
          <T size={15} tone="muted">
            {suggestion
              ? `${suggestion.exam.subject} · ${suggestion.daysLeft === 0 ? "Today" : `${suggestion.daysLeft} days left`} · Next "${confidenceLabel(suggestion.topic.confidence)}" topic`
              : "Add an exam with its date and topics below to get a realistic next topic."}
          </T>
          {isAIFeaturesVisible() ? (
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              <QuietButton
                label="Teach it back"
                icon="sparkles"
                onPress={() =>
                  router.push({
                    pathname: "/ai/teach-back",
                    params: suggestion
                      ? {
                          examId: suggestion.exam.id,
                          topicId: suggestion.topic.id,
                          topic: suggestion.topic.title,
                        }
                      : {},
                  })
                }
              />
              <QuietButton
                label="Photo to plan"
                icon="camera"
                onPress={() => router.push("/ai/photo-to-plan")}
              />
            </View>
          ) : null}
        </View>

        {/* Background-accurate 25/5 focus timer */}
        <View style={cardStyle}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
            {studyTimer?.phase === "break" ? "BREAK TIMER" : "FOCUS TIMER"}
          </T>
          <T size={34} display tabular style={{ color: burnt }}>
            {formatMmSs(remainingMs)}
          </T>
          {!studyTimer ? (
            <View className="flex-row" style={{ gap: 10 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <T size={13} tone="muted">
                  Focus (min)
                </T>
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <Pressable onPress={() => setWorkMins((m) => Math.max(5, m - 5))} className="min-h-[40px] min-w-[40px] items-center justify-center rounded-control bg-secondary">
                    <T weight="700">-</T>
                  </Pressable>
                  <T size={16} weight="600" tabular style={{ minWidth: 28, textAlign: "center" }}>
                    {workMins}
                  </T>
                  <Pressable onPress={() => setWorkMins((m) => Math.min(90, m + 5))} className="min-h-[40px] min-w-[40px] items-center justify-center rounded-control bg-secondary">
                    <T weight="700">+</T>
                  </Pressable>
                </View>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <T size={13} tone="muted">
                  Break (min)
                </T>
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <Pressable onPress={() => setBreakMins((m) => Math.max(1, m - 1))} className="min-h-[40px] min-w-[40px] items-center justify-center rounded-control bg-secondary">
                    <T weight="700">-</T>
                  </Pressable>
                  <T size={16} weight="600" tabular style={{ minWidth: 28, textAlign: "center" }}>
                    {breakMins}
                  </T>
                  <Pressable onPress={() => setBreakMins((m) => Math.min(30, m + 1))} className="min-h-[40px] min-w-[40px] items-center justify-center rounded-control bg-secondary">
                    <T weight="700">+</T>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <T size={13} tone="muted">
              Stays accurate if you switch apps. Completed focus blocks log under Learning.
            </T>
          )}
          <PrimaryButton
            label={studyTimer?.running ? "Pause" : studyTimer ? "Resume" : "Start focus"}
            icon={studyTimer?.running ? "pause" : "play.fill"}
            onPress={startOrPauseTimer}
          />
          {studyTimer ? <QuietButton label="Reset timer" icon="arrow.counterclockwise" onPress={resetTimer} /> : null}
        </View>

        {/* Exams list */}
        {exams.length === 0 ? <ToolEmptyPreview toolId="study" /> : null}
        {exams.map((exam) => {
          const left = daysUntilExam(exam.date, today);
          return (
            <View key={exam.id} style={cardStyle}>
              <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <T size={22} display style={{ color: burnt }}>
                    {exam.subject}
                  </T>
                  <T size={14} tone="muted">
                    {exam.date} · {left < 0 ? `${Math.abs(left)} days ago` : left === 0 ? "Today" : `${left} days remaining`}
                  </T>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${exam.subject}`}
                  onPress={() => confirmDeleteExam(exam.id, exam.subject)}
                  className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
                >
                  <SymbolView {...symbolProps("trash")} size={18} tintColor={c.destructive} />
                </Pressable>
              </View>
              <View style={{ gap: 10 }}>
                {exam.topics.map((topic) => (
                  <View key={topic.id} style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                    <T size={16} weight="600">
                      {topic.title}
                    </T>
                    <View className="flex-row" style={{ gap: 6, flexWrap: "wrap" }}>
                      {CONFIDENCE_ORDER.map((level) => {
                        const selected = topic.confidence === level;
                        return (
                          <Pressable
                            key={level}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => setTopicConfidence(exam.id, topic.id, level)}
                            style={{
                              minHeight: 38,
                              paddingHorizontal: 12,
                              borderRadius: 999,
                              justifyContent: "center",
                              backgroundColor: selected ? c.primary : c.secondary,
                            }}
                          >
                            <T size={13} weight={selected ? "600" : "400"} tone={selected ? "onPrimary" : "default"}>
                              {confidenceLabel(level)}
                            </T>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          );
        })}

        {/* Add exam form */}
        <View style={cardStyle}>
          <T size={20} display style={{ color: burnt }}>
            Add an exam
          </T>
          <TextInput
            accessibilityLabel="Exam subject"
            value={subject}
            onChangeText={setSubject}
            placeholder="Subject (e.g. Biology)"
            placeholderTextColor={c.mutedForeground}
            style={inputStyle}
          />
          <TextInput
            accessibilityLabel="Exam date YYYY-MM-DD"
            value={dateInput}
            onChangeText={setDateInput}
            placeholder="Date (YYYY-MM-DD)"
            placeholderTextColor={c.mutedForeground}
            style={inputStyle}
          />
          <TextInput
            accessibilityLabel="Exam topics"
            value={topicsInput}
            onChangeText={setTopicsInput}
            placeholder="Topics separated by commas or new lines"
            placeholderTextColor={c.mutedForeground}
            multiline
            style={[inputStyle, { minHeight: 80, textAlignVertical: "top" }]}
          />
          {formError ? (
            <T size={14} tone="destructive">
              {formError}
            </T>
          ) : null}
          <QuietButton label="Add exam" icon="plus" onPress={addExam} />
        </View>
      </ScrollView>
    </View>
  );
}
