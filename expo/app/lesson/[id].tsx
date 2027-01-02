import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ComparisonDiagram } from "@/components/lessons/ComparisonDiagram";
import { ControlSliderRow } from "@/components/lessons/ControlSliderRow";
import { LabelledFigureDiagram } from "@/components/lessons/LabelledFigureDiagram";
import { TimelineDiagram } from "@/components/lessons/TimelineDiagram";
import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { success, tick } from "@/lib/haptics";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { getLessonById } from "@/lib/lessons/data";
import {
  compareSavingsOptions,
  computeSavingsTimeline,
  formatCurrency,
  retentionCurvePoints,
  scoreRecallSelection,
} from "@/lib/lessons/math";
import { markLessonReviewed } from "@/lib/lessons/store";
import { CURRENCY_OPTIONS, type CurrencySymbol, type LearningLesson, type LessonDefinition, type MoneyLesson, type MovementLesson } from "@/lib/lessons/types";
import { useReduceMotion } from "@/lib/motion";
import { startSession } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";

type StageId = "see" | "try" | "check" | "use";

const STAGES: { id: StageId; label: string }[] = [
  { id: "see", label: "See" },
  { id: "try", label: "Try" },
  { id: "check", label: "Check" },
  { id: "use", label: "Use" },
];

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = getLessonById(id);
  const { byId } = useDay();
  const c = useThemeColors();
  const burnt = useBurnt();
  const still = useReduceMotion();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [stageIndex, setStageIndex] = useState(0);
  const [seeStep, setSeeStep] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});

  // Money lesson interactive state
  const [currency, setCurrency] = useState<CurrencySymbol>("$");
  const [price, setPrice] = useState(120);
  const [weeklySaving, setWeeklySaving] = useState(15);
  const [comparePrice, setComparePrice] = useState(120);
  const [compareWeeklySaving, setCompareWeeklySaving] = useState(25);
  const [moneyView, setMoneyView] = useState<"timeline" | "compare">("timeline");

  // Learning lesson interactive state
  const [dayMarker, setDayMarker] = useState(4);
  const [recallPhase, setRecallPhase] = useState<"study" | "recall" | "result">("study");
  const [pickedRecallIds, setPickedRecallIds] = useState<string[]>([]);

  // Movement lesson interactive state
  const [squatDepth, setSquatDepth] = useState(0);

  const stage = STAGES[stageIndex].id;

  // Scroll smoothly to top when stepping between ideas
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: !still });
  }, [stageIndex, seeStep, questionIndex, still]);

  // Mark lesson quietly Reviewed locally once the user reaches Use (never logs completion or XP)
  useEffect(() => {
    if (lesson && stage === "use") {
      markLessonReviewed(lesson.id);
    }
  }, [lesson, stage]);

  const recallDisplayItems = useMemo(() => {
    if (!lesson || lesson.id !== "learning-memory") return [];
    // Stable mixed order so target items are spread naturally across the grid
    const order = ["spoon", "keys", "scarf", "lemon", "mug", "umbrella", "candle", "notebook", "kettle"];
    const map = new Map(lesson.recallItems.map((item) => [item.id, item]));
    return order.map((itemId) => map.get(itemId)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [lesson]);

  if (!lesson) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-margin" style={{ gap: 16 }}>
        <Stack.Screen options={{ title: "Lesson" }} />
        <T size={22} display>Lesson not found</T>
        <PrimaryButton label="Back" onPress={() => router.back()} />
      </View>
    );
  }

  const matchedActivity = byId.get(lesson.activityId);

  const goNext = () => {
    tick();
    if (stage === "see" && seeStep < lesson.seeSteps.length - 1) {
      setSeeStep((s) => s + 1);
      return;
    }
    if (stage === "check" && questionIndex < lesson.checkQuestions.length - 1) {
      setQuestionIndex((q) => q + 1);
      return;
    }
    if (stageIndex < STAGES.length - 1) {
      setStageIndex((i) => i + 1);
    }
  };

  const goBack = () => {
    tick();
    if (stage === "see" && seeStep > 0) {
      setSeeStep((s) => s - 1);
      return;
    }
    if (stage === "check" && questionIndex > 0) {
      setQuestionIndex((q) => q - 1);
      return;
    }
    if (stageIndex > 0) {
      const prevStage = STAGES[stageIndex - 1].id;
      setStageIndex((i) => i - 1);
      if (prevStage === "see") setSeeStep(lesson.seeSteps.length - 1);
      if (prevStage === "check") setQuestionIndex(lesson.checkQuestions.length - 1);
      return;
    }
    router.back();
  };

  const startRealActivity = () => {
    success();
    startSession(lesson.activityId);
    router.replace({ pathname: "/activity/[id]", params: { id: lesson.activityId } });
  };

  // Compute step index indicator across whole lesson for calm progress bar
  const totalScreens = lesson.seeSteps.length + 1 + lesson.checkQuestions.length + 1;
  const currentScreen =
    stage === "see"
      ? seeStep + 1
      : stage === "try"
        ? lesson.seeSteps.length + 1
        : stage === "check"
          ? lesson.seeSteps.length + 1 + questionIndex + 1
          : totalScreens;

  const currentQuestion = lesson.checkQuestions[questionIndex];
  const currentAnswerId = currentQuestion ? selectedAnswers[currentQuestion.id] : undefined;
  const chosenOption = currentQuestion?.options.find((o) => o.id === currentAnswerId);

  const renderSeeDiagram = (def: LessonDefinition) => {
    const step = def.seeSteps[seeStep];
    if (def.id === "money-purchase") {
      const sample = computeSavingsTimeline(def.defaults.price, def.defaults.weeklySaving);
      const ratio = step.focus === "start" ? 0.12 : step.focus === "parts" ? 0.35 : step.focus === "mechanism" ? 0.72 : 1;
      return (
        <TimelineDiagram
          title="Example plan"
          summary={step.focus === "start" ? formatCurrency(sample.price, currency) : `${sample.weeks} weeks`}
          milestones={sample.milestones}
          progressRatio={ratio}
          compareRatio={step.focus === "result" ? 0.62 : undefined}
          compareLabel={step.focus === "result" ? "Option B" : undefined}
          accessibilityLabel={`Step ${seeStep + 1}: ${step.label}. ${step.caption}`}
        />
      );
    }
    if (def.id === "learning-memory") {
      const labels = ["Day 0", "Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];
      const rereadPts = labels.map((_, i) => retentionCurvePoints("reread", i));
      const testPts = labels.map((_, i) => retentionCurvePoints("self-test", i));
      const series =
        step.focus === "start" || step.focus === "parts"
          ? [{ label: "Rereading", points: step.focus === "start" ? rereadPts.slice(0, 3) : rereadPts, dashed: true }]
          : [
              { label: "Rereading", points: rereadPts, dashed: true },
              { label: "Self-testing", points: testPts, highlight: true },
            ];
      return (
        <ComparisonDiagram
          mode="curves"
          title="Illustrative recall over days"
          series={series}
          xLabels={labels}
          markerIndex={step.focus === "result" ? 5 : undefined}
          footnote="Illustrative shape only — actual memory varies by topic and learner."
          accessibilityLabel={`Step ${seeStep + 1}: ${step.label}. ${step.caption}`}
        />
      );
    }
    const cueMap = { start: "stance", parts: "hinge", mechanism: "knees", result: "all" } as const;
    const depthMap = { start: 0, parts: 35, mechanism: 68, result: 95 } as const;
    return <LabelledFigureDiagram depth={depthMap[step.focus]} highlightCue={cueMap[step.focus]} />;
  };

  const renderMoneyTry = (def: MoneyLesson) => {
    const primary = computeSavingsTimeline(price, weeklySaving);
    const compare = compareSavingsOptions(
      { price, weeklySaving },
      { price: comparePrice, weeklySaving: compareWeeklySaving },
    );
    const maxWeeks = Math.max(primary.weeks, compare.optionB.weeks, 1);

    return (
      <View style={{ gap: 16 }}>
        {/* Currency toggle: $, £, € */}
        <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
          <T size={13} weight="600" tone="muted">
            Currency
          </T>
          <View className="flex-row" style={{ gap: 6 }}>
            {CURRENCY_OPTIONS.map((sym) => {
              const selected = currency === sym;
              return (
                <Pressable
                  key={sym}
                  accessibilityRole="button"
                  accessibilityLabel={`Currency ${sym}`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    tick();
                    setCurrency(sym);
                  }}
                  className="min-h-[44px] min-w-[48px] items-center justify-center rounded-control active:opacity-75"
                  style={{ backgroundColor: selected ? c.primary : c.secondary }}
                >
                  <T size={16} weight="700" tone={selected ? "onPrimary" : "default"}>
                    {sym}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Switch between single Timeline & Option A vs B comparison */}
        <View className="flex-row" style={{ gap: 8 }}>
          {(["timeline", "compare"] as const).map((tab) => {
            const selected = moneyView === tab;
            return (
              <Pressable
                key={tab}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  tick();
                  setMoneyView(tab);
                }}
                className="min-h-[44px] flex-1 items-center justify-center rounded-control active:opacity-75"
                style={{ backgroundColor: selected ? c.primary : c.secondary }}
              >
                <T size={14} weight="600" tone={selected ? "onPrimary" : "default"}>
                  {tab === "timeline" ? "Savings timeline" : "Compare 2 options"}
                </T>
              </Pressable>
            );
          })}
        </View>

        {moneyView === "timeline" ? (
          <>
            <TimelineDiagram
              title="Your timeline"
              summary={`${primary.weeks} ${primary.weeks === 1 ? "week" : "weeks"}`}
              milestones={primary.milestones}
              progressRatio={1}
              compareRatio={compare.optionB.weeks < primary.weeks ? compare.optionB.weeks / maxWeeks : undefined}
              compareLabel={compare.optionB.weeks < primary.weeks ? `Opt B: Wk ${compare.optionB.weeks}` : undefined}
              accessibilityLabel={`At ${formatCurrency(weeklySaving, currency)} per week, ${formatCurrency(price, currency)} takes ${primary.weeks} weeks, about ${primary.approxMonths} months.`}
            />
            <ControlSliderRow
              label="Item price"
              value={price}
              min={20}
              max={600}
              step={10}
              onChange={setPrice}
              format={(v) => formatCurrency(v, currency)}
              defaultValue={def.defaults.price}
            />
            <ControlSliderRow
              label="Saved each week"
              value={weeklySaving}
              min={5}
              max={100}
              step={5}
              onChange={setWeeklySaving}
              format={(v) => `${formatCurrency(v, currency)}/wk`}
              defaultValue={def.defaults.weeklySaving}
            />
            <T size={13} tone="muted">
              About {primary.approxMonths} months. Saving {formatCurrency(weeklySaving, currency)} for {primary.weeks} weeks reaches {formatCurrency(primary.totalSavedAtFinish, currency)}
              {primary.leftover > 0 ? ` (${formatCurrency(primary.leftover, currency)} spare).` : "."}
            </T>
          </>
        ) : (
          <>
            <ComparisonDiagram
              mode="bars"
              title="Option A vs Option B"
              items={[
                {
                  label: `A: ${formatCurrency(price, currency)} at ${formatCurrency(weeklySaving, currency)}/wk`,
                  value: compare.optionA.weeks,
                  valueText: `${compare.optionA.weeks} wk`,
                  highlight: compare.optionA.weeks <= compare.optionB.weeks,
                },
                {
                  label: `B: ${formatCurrency(comparePrice, currency)} at ${formatCurrency(compareWeeklySaving, currency)}/wk`,
                  value: compare.optionB.weeks,
                  valueText: `${compare.optionB.weeks} wk`,
                  highlight: compare.optionB.weeks < compare.optionA.weeks,
                },
              ]}
              footnote={compare.fasterLabel}
              accessibilityLabel={`Option A takes ${compare.optionA.weeks} weeks. Option B takes ${compare.optionB.weeks} weeks. ${compare.fasterLabel}`}
            />
            <ControlSliderRow
              label="Option B price"
              value={comparePrice}
              min={20}
              max={600}
              step={10}
              onChange={setComparePrice}
              format={(v) => formatCurrency(v, currency)}
              defaultValue={def.defaults.comparePrice}
            />
            <ControlSliderRow
              label="Option B weekly saving"
              value={compareWeeklySaving}
              min={5}
              max={100}
              step={5}
              onChange={setCompareWeeklySaving}
              format={(v) => `${formatCurrency(v, currency)}/wk`}
              defaultValue={def.defaults.compareWeeklySaving}
            />
          </>
        )}
      </View>
    );
  };

  const renderLearningTry = (def: LearningLesson) => {
    const labels = ["Day 0", "Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];
    const rereadPts = labels.map((_, i) => retentionCurvePoints("reread", i));
    const testPts = labels.map((_, i) => retentionCurvePoints("self-test", i));
    const score = scoreRecallSelection(def.recallItems, pickedRecallIds);
    const targets = def.recallItems.filter((i) => i.isTarget);

    const togglePick = (itemId: string) => {
      tick();
      setPickedRecallIds((prev) => (prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]));
    };

    return (
      <View style={{ gap: 16 }}>
        <ComparisonDiagram
          mode="curves"
          title="Rereading vs self-testing"
          series={[
            { label: "Rereading", points: rereadPts, dashed: true },
            { label: "Self-testing", points: testPts, highlight: true },
          ]}
          xLabels={labels}
          markerIndex={dayMarker}
          footnote={`Day ${dayMarker}: self-testing usually holds steadier than rereading alone (illustrative curve).`}
          accessibilityLabel={`Comparison chart focused on Day ${dayMarker}. Self-testing stays higher than rereading over time.`}
        />
        <ControlSliderRow
          label="Check recall after"
          value={dayMarker}
          min={0}
          max={7}
          step={1}
          onChange={setDayMarker}
          format={(v) => (v === 0 ? "Same day" : v === 1 ? "1 day" : `${v} days`)}
          ticks
        />

        {/* Quick everyday-items active recall challenge */}
        <View
          className="rounded-card bg-card p-inset"
          style={{ gap: 12, borderWidth: 0.5, borderColor: c.border }}
        >
          <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1.2 }}>
            MINI RECALL CHALLENGE
          </T>

          {recallPhase === "study" ? (
            <>
              <T size={15} tone="muted">
                Take a few seconds to picture these 5 everyday items together, then hide the list.
              </T>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {targets.map((item) => (
                  <View
                    key={item.id}
                    className="rounded-control bg-secondary px-3 py-2"
                  >
                    <T size={15} weight="600">{item.label}</T>
                  </View>
                ))}
              </View>
              <PrimaryButton
                label="Hide list & recall"
                icon="eye.slash"
                onPress={() => {
                  tick();
                  setPickedRecallIds([]);
                  setRecallPhase("recall");
                }}
              />
            </>
          ) : recallPhase === "recall" ? (
            <>
              <T size={15} tone="muted">
                Tap the 5 items you remember seeing (selected {pickedRecallIds.length} of 5).
              </T>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {recallDisplayItems.map((item) => {
                  const selected = pickedRecallIds.includes(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      onPress={() => togglePick(item.id)}
                      className="min-h-[44px] justify-center rounded-control px-3 active:opacity-75"
                      style={{
                        backgroundColor: selected ? c.primary : c.secondary,
                      }}
                    >
                      <T size={14} weight="600" tone={selected ? "onPrimary" : "default"}>
                        {item.label}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
              <PrimaryButton
                label="Check my memory"
                icon="checkmark"
                onPress={() => {
                  success();
                  setRecallPhase("result");
                }}
              />
            </>
          ) : (
            <>
              <T size={20} display style={{ color: burnt }}>
                You recalled {score.hits.length} of {score.totalTargets}
              </T>
              <T size={14} tone="muted">
                {score.missed.length === 0
                  ? "Every single item stuck. Pulling them back without looking is active recall."
                  : `Missed: ${score.missed.map((i) => i.label).join(", ")}. Now those exact gaps are the ones your brain notices most.`}
              </T>
              {score.extraPicks.length > 0 ? (
                <T size={13} tone="muted">
                  Not on the original list: {score.extraPicks.map((i) => i.label).join(", ")}.
                </T>
              ) : null}
              <QuietButton
                label="Try again"
                icon="arrow.counterclockwise"
                onPress={() => {
                  tick();
                  setPickedRecallIds([]);
                  setRecallPhase("study");
                }}
              />
            </>
          )}
        </View>
      </View>
    );
  };

  const renderMovementTry = (def: MovementLesson) => (
    <View style={{ gap: 16 }}>
      <LabelledFigureDiagram depth={squatDepth} highlightCue="all" showSafetyLine />
      <ControlSliderRow
        label="Squat depth"
        value={squatDepth}
        min={0}
        max={100}
        step={10}
        onChange={setSquatDepth}
        format={(v) => (v === 0 ? "Standing" : v === 100 ? "Bottom" : `${v}%`)}
        presets={def.presets.map((p) => ({ label: p.label, value: p.depth }))}
      />
      <View
        className="rounded-card bg-secondary p-inset"
        style={{ gap: 4 }}
      >
        <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1 }}>
          SAFETY &amp; MODIFICATIONS
        </T>
        <T size={13.5} tone="muted">
          Use a sturdy chair behind you for support or stop shallower if heels lift or your back rounds. Stop right away if you feel sharp knee or back pain.
        </T>
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: lesson.shortTitle, headerBackButtonDisplayMode: "minimal" }} />

      {/* Minimal progress header */}
      <View style={[readable, { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6, gap: 8 }]}>
        <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
          <T size={12} weight="700" style={{ letterSpacing: 1.3, color: burnt }}>
            {STAGES[stageIndex].label.toUpperCase()}
          </T>
          <T size={12.5} tone="muted" tabular>
            {currentScreen} of {totalScreens}
          </T>
        </View>
        <View className="h-[4px] overflow-hidden rounded-full bg-secondary">
          <View
            style={{
              height: "100%",
              width: `${Math.max(6, Math.round((currentScreen / totalScreens) * 100))}%`,
              backgroundColor: c.primary,
              borderRadius: 999,
            }}
          />
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          readable,
          { paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 110, gap: 18 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          key={`${stage}-${seeStep}-${questionIndex}`}
          entering={still ? undefined : FadeIn.duration(180)}
          style={{ gap: 16 }}
        >
          {stage === "see" ? (
            <>
              <View style={{ gap: 4 }}>
                <T size={26} display accessibilityRole="header" style={{ color: burnt }}>
                  {lesson.seeSteps[seeStep].label}
                </T>
                <T size={16} tone="muted">
                  {lesson.seeSteps[seeStep].caption}
                </T>
              </View>
              {renderSeeDiagram(lesson)}
            </>
          ) : null}

          {stage === "try" ? (
            <>
              <View style={{ gap: 4 }}>
                <T size={26} display accessibilityRole="header" style={{ color: burnt }}>
                  Try it yourself
                </T>
                <T size={15} tone="muted">
                  {lesson.id === "money-purchase"
                    ? "Use the sliders or − / + buttons to watch the timeline move."
                    : lesson.id === "learning-memory"
                      ? "Move the day slider, then test yourself on five everyday items."
                      : "Slide or tap the presets to see how posture stays steady."}
                </T>
              </View>
              {lesson.id === "money-purchase"
                ? renderMoneyTry(lesson)
                : lesson.id === "learning-memory"
                  ? renderLearningTry(lesson)
                  : renderMovementTry(lesson)}
            </>
          ) : null}

          {stage === "check" && currentQuestion ? (
            <>
              <View style={{ gap: 4 }}>
                <T size={13} weight="600" tone="muted">
                  Question {questionIndex + 1} of {lesson.checkQuestions.length}
                </T>
                <T size={24} display accessibilityRole="header" style={{ color: burnt }}>
                  {currentQuestion.prompt}
                </T>
              </View>

              <View style={{ gap: 10 }}>
                {currentQuestion.options.map((opt) => {
                  const selected = currentAnswerId === opt.id;
                  const borderColor = selected
                    ? opt.correct
                      ? c.primary
                      : c.destructive
                    : c.border;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        if (opt.correct) success();
                        else tick();
                        setSelectedAnswers((prev) => ({ ...prev, [currentQuestion.id]: opt.id }));
                      }}
                      className="min-h-[52px] flex-row items-center rounded-card bg-card px-inset py-item active:opacity-80"
                      style={{
                        gap: 10,
                        borderWidth: selected ? 1.5 : 0.5,
                        borderColor,
                      }}
                    >
                      <SymbolView
                        {...symbolProps(
                          selected
                            ? opt.correct
                              ? "checkmark.circle.fill"
                              : "xmark.circle.fill"
                            : "circle",
                        )}
                        size={19}
                        tintColor={
                          selected
                            ? opt.correct
                              ? c.primary
                              : c.destructive
                            : c.mutedForeground
                        }
                      />
                      <T size={15.5} weight={selected ? "600" : "400"} style={{ flex: 1 }}>
                        {opt.label}
                      </T>
                    </Pressable>
                  );
                })}
              </View>

              {chosenOption ? (
                <View
                  className="rounded-card bg-secondary p-inset"
                  style={{ gap: 4, borderLeftWidth: 3, borderLeftColor: chosenOption.correct ? c.primary : c.destructive }}
                >
                  <T size={13} weight="700" style={{ color: chosenOption.correct ? c.primary : c.destructive }}>
                    {chosenOption.correct ? "That's right" : "Good guess — here's why"}
                  </T>
                  <T size={14.5}>{chosenOption.explanation}</T>
                </View>
              ) : null}
            </>
          ) : null}

          {stage === "use" ? (
            <>
              <View className="flex-row items-center" style={{ gap: 8 }}>
                <SymbolView {...symbolProps("checkmark.circle.fill")} size={22} tintColor={c.primary} />
                <T size={13} weight="700" tone="primary" style={{ letterSpacing: 1.1 }}>
                  REVIEWED · NO XP
                </T>
              </View>
              <T size={28} display accessibilityRole="header" style={{ color: burnt }}>
                {lesson.useTitle}
              </T>
              <T size={16} tone="muted">
                {lesson.useSummary}
              </T>
              {matchedActivity ? (
                <View
                  className="rounded-card bg-card p-inset"
                  style={{ gap: 4, borderWidth: 0.5, borderColor: c.border }}
                >
                  <T size={12} weight="700" tone="muted" style={{ letterSpacing: 1 }}>
                    MATCHING ACTIVITY
                  </T>
                  <T size={18} weight="600">{matchedActivity.title}</T>
                  <T size={13.5} tone="muted">{matchedActivity.benefit}</T>
                </View>
              ) : null}
              {lesson.safetyNote ? (
                <T size={13} tone="muted">
                  {lesson.safetyNote}
                </T>
              ) : null}
              <T size={13} tone="muted">
                Saved locally as Reviewed. Finishing a lesson does not count as doing the activity.
              </T>
              <View style={{ gap: 10, paddingTop: 4 }}>
                <PrimaryButton
                  label={lesson.tryButtonLabel}
                  icon="play.fill"
                  onPress={startRealActivity}
                />
                <QuietButton label="Done" onPress={() => router.back()} />
              </View>
            </>
          ) : null}
        </Animated.View>
      </ScrollView>

      {/* Bottom navigation bar for See, Try, and Check */}
      {stage !== "use" ? (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: c.background,
            borderTopWidth: 0.5,
            borderTopColor: c.border,
            paddingTop: 10,
            paddingBottom: Math.max(14, insets.bottom + 8),
            paddingHorizontal: 20,
          }}
        >
          <View style={[readable, { flexDirection: "row", gap: 10, alignItems: "center" }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={stageIndex === 0 && seeStep === 0 ? "Close lesson" : "Previous step"}
              onPress={goBack}
              className="min-h-[50px] justify-center rounded-control bg-secondary px-4 active:opacity-75"
            >
              <T size={15} weight="600">
                {stageIndex === 0 && seeStep === 0 ? "Close" : "Back"}
              </T>
            </Pressable>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={
                  stage === "see" && seeStep < lesson.seeSteps.length - 1
                    ? "Next step"
                    : stage === "see"
                      ? "Try it"
                      : stage === "try"
                        ? "Check understanding"
                        : questionIndex < lesson.checkQuestions.length - 1
                          ? "Next question"
                          : "Finish lesson"
                }
                icon="arrow.right"
                onPress={goNext}
              />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}
