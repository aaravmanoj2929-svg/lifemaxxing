import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Chip, PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { formatClock } from "@/lib/activity-guide";
import type { PersonalizedGuide } from "@/lib/activity-guide-types";
import { useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { pathName } from "@/lib/words";

import { ExerciseFigure } from "./ExerciseFigure";

type SelfScore = "got_it" | "nearly" | "not_yet";

type Props = {
  guide: PersonalizedGuide;
  activityTitle: string;
  steps: string[];
  reflection: string;
  onReflectionChange: (text: string) => void;
  onStartSession?: () => void;
};

/** Task-specific interactive "Try it" section for every activity across all 15 areas. */
export function ActivityInteraction({
  guide,
  activityTitle,
  steps,
  reflection,
  onReflectionChange,
  onStartSession,
}: Props) {
  const c = useThemeColors();
  const still = useReduceMotion();

  // Context input (subject, topic, goal, task) — never pre-filled with guessed details.
  const [contextText, setContextText] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");

  // Recall prompts self-check state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, SelfScore>>({});

  // Background-accurate countdown timer (shared by focus, movement card timer, breath)
  const initialFocusSec = Math.max(60, guide.suggestedMinutes * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusLeft, setFocusLeft] = useState(initialFocusSec);
  const focusEndRef = useRef<number | null>(null);

  // Movement exercise card navigation & per-card timer
  const [exIndex, setExIndex] = useState(0);
  const [exTimerRunning, setExTimerRunning] = useState(false);
  const [exLeft, setExLeft] = useState(0);
  const exEndRef = useRef<number | null>(null);

  // Optional breathing toggle (used ONLY for we-breath or sl-wind optional step)
  const [breathOpen, setBreathOpen] = useState(guide.interaction === "breath");
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathLeft, setBreathLeft] = useState(180);
  const breathEndRef = useRef<number | null>(null);
  const breathPulse = useSharedValue(0);

  // Checklist & planner state
  const checklistItems = guide.checklistItems?.length ? guide.checklistItems : steps;
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [planValues, setPlanValues] = useState<Record<string, string>>({});

  // Sync focus timer when user changes target
  useEffect(() => {
    if (!focusRunning) {
      setFocusLeft(initialFocusSec);
    }
  }, [focusRunning, initialFocusSec]);

  useEffect(() => {
    if (!focusRunning) return;
    const id = setInterval(() => {
      const end = focusEndRef.current;
      if (!end) return;
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setFocusLeft(left);
      if (left <= 0) {
        setFocusRunning(false);
        focusEndRef.current = null;
      }
    }, 500);
    return () => clearInterval(id);
  }, [focusRunning]);

  useEffect(() => {
    if (!exTimerRunning) return;
    const id = setInterval(() => {
      const end = exEndRef.current;
      if (!end) return;
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setExLeft(left);
      if (left <= 0) {
        setExTimerRunning(false);
        exEndRef.current = null;
      }
    }, 500);
    return () => clearInterval(id);
  }, [exTimerRunning]);

  useEffect(() => {
    if (!breathRunning) return;
    const id = setInterval(() => {
      const end = breathEndRef.current;
      if (!end) return;
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setBreathLeft(left);
      if (left <= 0) {
        setBreathRunning(false);
        breathEndRef.current = null;
      }
    }, 500);
    return () => clearInterval(id);
  }, [breathRunning]);

  useEffect(() => {
    if (!breathRunning || still) {
      cancelAnimation(breathPulse);
      breathPulse.value = 0;
      return;
    }
    breathPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 6000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(breathPulse);
  }, [breathPulse, breathRunning, still]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.78 + breathPulse.value * 0.28 }],
  }));

  const inputStyle = {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: c.secondary,
    color: c.foreground,
    fontSize: 16,
  };

  const toggleChecked = (i: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const renderContextPicker = (label: string, placeholder: string) => (
    <View style={{ gap: 8 }}>
      <T size={14} tone="muted">
        {label}
      </T>
      {guide.subjects.length > 0 ? (
        <View className="flex-row flex-wrap" style={{ gap: 6 }}>
          {guide.subjects.map((sub) => (
            <Chip
              key={sub}
              label={sub}
              selected={selectedSubject === sub}
              onPress={() => {
                setSelectedSubject(sub === selectedSubject ? "" : sub);
                if (sub !== selectedSubject) setContextText(sub);
              }}
            />
          ))}
        </View>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        value={contextText}
        onChangeText={setContextText}
        placeholder={placeholder}
        placeholderTextColor={c.mutedForeground}
        style={inputStyle}
      />
    </View>
  );

  const renderGoalHint = () => {
    if (!guide.matchingGoal) return null;
    return (
      <T size={13} tone="muted">
        For your goal: {guide.matchingGoal.title}
      </T>
    );
  };

  const renderBreathBlock = () => {
    const breathPhase = !breathRunning
      ? "Ready when you are"
      : (180 - breathLeft) % 10 < 4
        ? "Breathe in (4)"
        : "Breathe out (6)";
    return (
      <View style={{ gap: 12, alignItems: "center", paddingVertical: 6 }}>
        <Animated.View
          style={[
            {
              width: 112,
              height: 112,
              borderRadius: 56,
              backgroundColor: c.secondary,
              borderWidth: 2.5,
              borderColor: c.primary,
              alignItems: "center",
              justifyContent: "center",
            },
            orbStyle,
          ]}
        >
          <T size={22} display tabular>
            {formatClock(breathLeft)}
          </T>
        </Animated.View>
        <T weight="600">{breathPhase}</T>
        <View className="flex-row" style={{ gap: 8, width: "100%" }}>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={breathRunning ? "Pause" : "Start breathing"}
              icon={breathRunning ? "pause" : "play.fill"}
              onPress={() => {
                if (breathRunning) {
                  setBreathRunning(false);
                  breathEndRef.current = null;
                } else {
                  breathEndRef.current = Date.now() + breathLeft * 1000;
                  setBreathRunning(true);
                }
              }}
            />
          </View>
          <QuietButton
            label="Reset"
            onPress={() => {
              setBreathRunning(false);
              breathEndRef.current = null;
              setBreathLeft(180);
            }}
          />
        </View>
      </View>
    );
  };

  // --- MOVEMENT ---
  if (guide.interaction === "movement") {
    const cards = guide.scaledExercises;
    const current = cards[Math.min(exIndex, Math.max(0, cards.length - 1))];
    const hasTimer = current?.durationSeconds != null;
    const activeLeft = exTimerRunning || exLeft > 0 ? exLeft : (current?.durationSeconds ?? 0);

    const switchCard = (nextIdx: number) => {
      setExTimerRunning(false);
      exEndRef.current = null;
      setExLeft(0);
      setExIndex(Math.max(0, Math.min(cards.length - 1, nextIdx)));
    };

    return (
      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 14 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
          <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
            TRY IT · MOVEMENT
          </T>
          <T size={13} tone="muted">
            {pathName[guide.level]} level
          </T>
        </View>
        {renderGoalHint()}

        {current ? (
          <View style={{ gap: 14 }}>
            <View className="flex-row items-center" style={{ gap: 14 }}>
              <ExerciseFigure kind={current.figure} size={96} active />
              <View style={{ flex: 1, gap: 4 }}>
                <T size={13} tone="muted" tabular>
                  Exercise {exIndex + 1} of {cards.length}
                </T>
                <T size={18} weight="600">
                  {current.name}
                </T>
                <T size={15} tone="primary" weight="600" tabular>
                  {current.targetText}
                </T>
              </View>
            </View>

            <T size={15}>{current.cue}</T>

            <View className="rounded-control bg-secondary p-3" style={{ gap: 2 }}>
              <T size={12} weight="700" tone="muted" style={{ letterSpacing: 0.9 }}>
                SAFETY NOTE
              </T>
              <T size={14} tone="muted">
                {current.safety}
              </T>
            </View>

            {hasTimer ? (
              <View className="flex-row items-center" style={{ gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    label={exTimerRunning ? `Pause · ${formatClock(activeLeft)}` : `Start ${formatClock(activeLeft)}`}
                    icon={exTimerRunning ? "pause" : "play.fill"}
                    onPress={() => {
                      if (exTimerRunning) {
                        setExTimerRunning(false);
                        exEndRef.current = null;
                      } else {
                        const startFrom = activeLeft > 0 ? activeLeft : (current.durationSeconds ?? 30);
                        setExLeft(startFrom);
                        exEndRef.current = Date.now() + startFrom * 1000;
                        setExTimerRunning(true);
                        onStartSession?.();
                      }
                    }}
                  />
                </View>
                {exLeft > 0 || exTimerRunning ? (
                  <QuietButton
                    label="Reset"
                    onPress={() => {
                      setExTimerRunning(false);
                      exEndRef.current = null;
                      setExLeft(current.durationSeconds ?? 0);
                    }}
                  />
                ) : null}
              </View>
            ) : null}

            <View className="flex-row" style={{ gap: 8 }}>
              {exIndex > 0 ? <QuietButton label="Previous" onPress={() => switchCard(exIndex - 1)} /> : null}
              {exIndex < cards.length - 1 ? (
                <QuietButton label="Next exercise" icon="arrow.right" onPress={() => switchCard(exIndex + 1)} />
              ) : null}
            </View>
          </View>
        ) : null}

        {guide.safetyNote ? (
          <T size={13} tone="muted">
            {guide.safetyNote}
          </T>
        ) : null}
      </View>
    );
  }

  // --- RECALL / SELF-CHECK ---
  if (guide.interaction === "recall") {
    const prompts = guide.recallPrompts ?? [];
    const scoreLabels: { id: SelfScore; label: string }[] = [
      { id: "got_it", label: "Got it" },
      { id: "nearly", label: "Nearly" },
      { id: "not_yet", label: "Not yet" },
    ];
    return (
      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 14 }}>
        <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
          TRY IT · RECALL & SELF-CHECK
        </T>
        {renderGoalHint()}
        {renderContextPicker(
          guide.contextLabel ?? "Subject or topic",
          guide.contextPlaceholder ?? "Type the topic you are practising",
        )}
        {prompts.map((pr) => (
          <View key={pr.id} className="rounded-control bg-secondary p-3" style={{ gap: 8 }}>
            <T size={15} weight="600">
              {pr.question}
            </T>
            <T size={13} tone="muted">
              {pr.hint}
            </T>
            <TextInput
              accessibilityLabel={pr.question}
              value={answers[pr.id] ?? ""}
              onChangeText={(text) => setAnswers((prev) => ({ ...prev, [pr.id]: text }))}
              placeholder="Write your recall from memory..."
              placeholderTextColor={c.mutedForeground}
              multiline
              style={[inputStyle, { backgroundColor: c.card, minHeight: 68, textAlignVertical: "top" }]}
            />
            <View className="flex-row flex-wrap" style={{ gap: 6 }}>
              {scoreLabels.map((s) => {
                const selected = scores[pr.id] === s.id;
                return (
                  <Pressable
                    key={s.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setScores((prev) => ({ ...prev, [pr.id]: s.id }))}
                    className={`min-h-[38px] justify-center rounded-full px-3 active:opacity-75 ${selected ? "bg-primary" : "bg-card"}`}
                  >
                    <T size={13} weight="600" tone={selected ? "onPrimary" : "default"}>
                      {s.label}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    );
  }

  // --- FOCUS TIMER ---
  if (guide.interaction === "focus") {
    return (
      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 14 }}>
        <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
          TRY IT · FOCUS TIMER
        </T>
        {renderGoalHint()}
        {guide.shorterThanDefault ? (
          <T size={13} tone="muted">
            Adjusted to {guide.suggestedMinutes} min to fit your available time.
          </T>
        ) : null}
        {renderContextPicker(
          guide.contextLabel ?? "What you are focusing on",
          guide.contextPlaceholder ?? activityTitle,
        )}
        <T size={34} display tabular>
          {formatClock(focusLeft)}
        </T>
        <View className="flex-row" style={{ gap: 8 }}>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={focusRunning ? "Pause" : "Start focus"}
              icon={focusRunning ? "pause" : "play.fill"}
              onPress={() => {
                if (focusRunning) {
                  setFocusRunning(false);
                  focusEndRef.current = null;
                } else {
                  const startFrom = focusLeft > 0 ? focusLeft : initialFocusSec;
                  setFocusLeft(startFrom);
                  focusEndRef.current = Date.now() + startFrom * 1000;
                  setFocusRunning(true);
                  onStartSession?.();
                }
              }}
            />
          </View>
          <QuietButton
            label="Reset"
            onPress={() => {
              setFocusRunning(false);
              focusEndRef.current = null;
              setFocusLeft(initialFocusSec);
            }}
          />
        </View>
      </View>
    );
  }

  // --- WIND-DOWN CHECKLIST (breathing ONLY optional when task explicitly calls for it) ---
  if (guide.interaction === "wind-down") {
    const pct = checklistItems.length ? Math.round((checked.size / checklistItems.length) * 100) : 0;
    return (
      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 12 }}>
        <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
          TRY IT · WIND-DOWN CHECKLIST
        </T>
        {renderGoalHint()}
        <View style={{ gap: 8 }}>
          {checklistItems.map((item, i) => {
            const isDone = checked.has(i);
            return (
              <Pressable
                key={i}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isDone }}
                onPress={() => toggleChecked(i)}
                className="min-h-[48px] flex-row items-center rounded-control bg-secondary px-inset py-2 active:opacity-75"
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    borderWidth: isDone ? 0 : 1.5,
                    borderColor: c.mutedForeground,
                    backgroundColor: isDone ? c.primary : "transparent",
                    marginRight: 12,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {isDone ? <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} /> : null}
                </View>
                <T style={{ flex: 1, textDecorationLine: isDone ? "line-through" : "none" }} tone={isDone ? "muted" : "default"}>
                  {item}
                </T>
              </Pressable>
            );
          })}
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.secondary, overflow: "hidden" }}>
          <View style={{ height: 6, width: `${pct}%`, backgroundColor: c.primary }} />
        </View>

        {guide.optionalBreathStep ? (
          <View style={{ gap: 10, paddingTop: 4 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: breathOpen }}
              onPress={() => setBreathOpen((v) => !v)}
              className="min-h-[40px] flex-row items-center justify-between active:opacity-70"
            >
              <T size={14} weight="600" tone="primary">
                {breathOpen ? "Hide optional breathing" : "Optional: slow breathing step"}
              </T>
              <SymbolView {...symbolProps(breathOpen ? "chevron.up" : "chevron.down")} size={14} tintColor={c.primary} />
            </Pressable>
            {breathOpen ? renderBreathBlock() : null}
          </View>
        ) : null}
      </View>
    );
  }

  // --- BREATH (strictly for activities whose task is breathing, i.e. we-breath) ---
  if (guide.interaction === "breath") {
    return (
      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 12 }}>
        <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
          TRY IT · BREATHING TIMER
        </T>
        {renderBreathBlock()}
      </View>
    );
  }

  // --- PLANNER ---
  if (guide.interaction === "planner") {
    const fields = guide.plannerFields ?? [
      { id: "plan", label: "Your short plan", placeholder: "Write your own next step..." },
    ];
    return (
      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 12 }}>
        <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
          TRY IT · SHORT PLANNER
        </T>
        {renderGoalHint()}
        {fields.map((field) => (
          <View key={field.id} style={{ gap: 6 }}>
            <T size={14} tone="muted">
              {field.label}
            </T>
            <TextInput
              accessibilityLabel={field.label}
              value={planValues[field.id] ?? ""}
              onChangeText={(text) => {
                const next = { ...planValues, [field.id]: text };
                setPlanValues(next);
                const summary = fields
                  .map((f) => (next[f.id]?.trim() ? `${f.label}: ${next[f.id].trim()}` : ""))
                  .filter(Boolean)
                  .join(" | ");
                onReflectionChange(summary);
              }}
              placeholder={field.placeholder}
              placeholderTextColor={c.mutedForeground}
              style={inputStyle}
            />
          </View>
        ))}
      </View>
    );
  }

  // --- REFLECTION ---
  if (guide.interaction === "reflection") {
    return (
      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 12 }}>
        <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
          TRY IT · REFLECTION
        </T>
        {renderGoalHint()}
        <T size={16} weight="600">
          {guide.reflectionPrompt ?? "What do you notice?"}
        </T>
        <TextInput
          accessibilityLabel={guide.reflectionPrompt ?? "Your reflection"}
          value={reflection}
          onChangeText={onReflectionChange}
          placeholder="Write a few honest lines..."
          placeholderTextColor={c.mutedForeground}
          multiline
          style={[inputStyle, { minHeight: 92, textAlignVertical: "top" }]}
        />
      </View>
    );
  }

  // --- CHECKLIST ---
  const pct = checklistItems.length ? Math.round((checked.size / checklistItems.length) * 100) : 0;
  return (
    <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 12 }}>
      <T size={13} tone="primary" weight="700" style={{ letterSpacing: 1.4 }}>
        TRY IT · CHECKLIST
      </T>
      {renderGoalHint()}
      <View style={{ gap: 8 }}>
        {checklistItems.map((item, i) => {
          const isDone = checked.has(i);
          return (
            <Pressable
              key={i}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isDone }}
              onPress={() => toggleChecked(i)}
              className="min-h-[48px] flex-row items-center rounded-control bg-secondary px-inset py-2 active:opacity-75"
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: isDone ? 0 : 1.5,
                  borderColor: c.mutedForeground,
                  backgroundColor: isDone ? c.primary : "transparent",
                  marginRight: 12,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {isDone ? <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} /> : null}
              </View>
              <T style={{ flex: 1, textDecorationLine: isDone ? "line-through" : "none" }} tone={isDone ? "muted" : "default"}>
                {item}
              </T>
            </Pressable>
          );
        })}
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.secondary, overflow: "hidden" }}>
        <View style={{ height: 6, width: `${pct}%`, backgroundColor: c.primary }} />
      </View>
    </View>
  );
}
