import { addDays, type DayStat, weekKeys } from "./engine";
import type { Activity } from "./types";

export const STORY_SAMPLE_IDS = ["ac-cards", "ac-recall", "ac-plan"] as const;
export const STORY_SWAP_ID = "ac-teach" as const;

export type StoryGoalId = "exams" | "fitness" | "sleep" | "finance" | "focus";

export type GoalPreset = {
  id: StoryGoalId | "general";
  /** Short selectable chip label on Page 1. */
  label: string;
  /** Full goal text echoed on Page 2, Your next chapter, and prefilled on Make it yours. */
  goalText: string;
  /** Primary life-area ID for matching fallback lookups. */
  domain: string;
  /** Real activity IDs from expo/lib/activities. */
  activityIds: readonly [string, string, string];
  /** Distinct real swap candidate from the same area. */
  swapId: string;
};

export const TYPEWRITER_GOALS: readonly string[] = [
  "Revise for exams",
  "Make better financial decisions",
  "Improve my physical body",
  "Sleep more consistently",
  "Stay focused without burning out",
];

export const PAGE1_EXPLANATION =
  "One big goal becomes a few small, doable steps you can actually start today.";

export function splitWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export const GOAL_PRESETS: GoalPreset[] = [
  {
    id: "exams",
    label: "Revise for exams",
    goalText: "Revise for exams",
    domain: "academics",
    activityIds: ["ac-cards", "ac-recall", "ac-plan"],
    swapId: "ac-teach",
  },
  {
    id: "fitness",
    label: "Body conditioning",
    goalText: "Improve my physical body",
    domain: "fitness",
    activityIds: ["fi-mobility", "fi-walk", "fi-strength"],
    swapId: "fi-balance",
  },
  {
    id: "sleep",
    label: "Sleep",
    goalText: "Sleep more consistently",
    domain: "sleep",
    activityIds: ["sl-dump", "sl-light", "sl-wind"],
    swapId: "sl-time",
  },
  {
    id: "finance",
    label: "Financial decisions",
    goalText: "Make better financial decisions",
    domain: "finance",
    activityIds: ["mo-track", "mo-compare", "mo-budget"],
    swapId: "mo-want",
  },
  {
    id: "focus",
    label: "Focus",
    goalText: "Stay focused without burning out",
    domain: "focus",
    activityIds: ["fo-start", "fo-three", "fo-block"],
    swapId: "fo-tidy",
  },
];

export const GENERAL_PRESET: GoalPreset = {
  id: "general",
  label: "A general example",
  goalText: "Build momentum one step at a time",
  domain: "growth",
  activityIds: ["gr-goal", "fo-start", "fi-walk"],
  swapId: "we-breath",
};

export function getGoalPreset(goalId: StoryGoalId | null): GoalPreset {
  if (!goalId) return GENERAL_PRESET;
  return GOAL_PRESETS.find((p) => p.id === goalId) ?? GENERAL_PRESET;
}

export type StoryFilter = "all" | "quick" | "study" | "focus";

export const STORY_FILTERS: { id: StoryFilter; label: string }[] = [
  { id: "all", label: "For you" },
  { id: "quick", label: "Quick ≤10 min" },
  { id: "study", label: "Study" },
  { id: "focus", label: "Focus" },
];

export type StoryProgress = {
  /** Flips true after Page 1 finishes one automatic typewriter cycle (or immediately under Reduce Motion). */
  typewriterDone: boolean;
  /** Optional goal picked on Page 1 after the cycle finishes. */
  selectedGoalId: StoryGoalId | null;
  splitDone: boolean;
  todayConfirmed: boolean;
  demoCheckedId: string | null;
  demoSwapped: boolean;
  chapterRevealed: boolean;
  exploreFilterTapped: boolean;
  pomodoroTapped: boolean;
};

export const INITIAL_STORY_PROGRESS: StoryProgress = {
  typewriterDone: false,
  selectedGoalId: null,
  splitDone: false,
  todayConfirmed: false,
  demoCheckedId: null,
  demoSwapped: false,
  chapterRevealed: false,
  exploreFilterTapped: false,
  pomodoroTapped: false,
};

export type StorySlideMeta = {
  id:
    | "problem"
    | "breakdown"
    | "today"
    | "tryit"
    | "swap"
    | "chapter"
    | "explore"
    | "progress"
    | "personalize";
  eyebrow: string;
  hint: string;
};

export const STORY_SLIDES: StorySlideMeta[] = [
  { id: "problem", eyebrow: "ONE APP, ANY GOAL", hint: "Just watch for a moment" },
  { id: "breakdown", eyebrow: "SMALL STEPS", hint: "Tap to see real steps" },
  { id: "today", eyebrow: "TODAY", hint: "Tap the first step" },
  { id: "tryit", eyebrow: "TRY IT", hint: "Tick off one step" },
  { id: "swap", eyebrow: "SWAP & RETURN", hint: "Tap swap on a step" },
  { id: "chapter", eyebrow: "YOUR NEXT CHAPTER", hint: "Tap to see it move" },
  { id: "explore", eyebrow: "EXPLORE", hint: "Optional · tap Next anytime" },
  { id: "progress", eyebrow: "PROGRESS & FOCUS", hint: "Tap Start on the timer" },
  { id: "personalize", eyebrow: "MAKE IT YOURS", hint: "" },
];

export function isStorySlideUnlocked(index: number, progress: StoryProgress): boolean {
  const slide = STORY_SLIDES[index];
  if (!slide) return false;
  switch (slide.id) {
    case "problem":
      return progress.typewriterDone;
    case "breakdown":
      return progress.splitDone;
    case "today":
      return progress.todayConfirmed;
    case "tryit":
      return progress.demoCheckedId !== null;
    case "swap":
      return progress.demoSwapped;
    case "chapter":
      return progress.chapterRevealed;
    case "explore":
      // Page 7: users can tap Next without selecting anything.
      return true;
    case "progress":
      return progress.pomodoroTapped;
    case "personalize":
      return true;
  }
}

export function getStorySampleActivities(
  all: Activity[],
  goalId: StoryGoalId | null = "exams",
): {
  preset: GoalPreset;
  steps: Activity[];
  swapCandidate: Activity | undefined;
} {
  const preset = getGoalPreset(goalId);
  const byId = new Map(all.map((a) => [a.id, a]));
  const picked = preset.activityIds
    .map((id) => byId.get(id))
    .filter((a): a is Activity => Boolean(a));
  const steps =
    picked.length === 3
      ? picked
      : all.filter((a) => a.domain === preset.domain).slice(0, 3);
  const swapCandidate =
    byId.get(preset.swapId) ??
    all.find((a) => a.domain === preset.domain && !steps.some((s) => s.id === a.id)) ??
    all.find((a) => !steps.some((s) => s.id === a.id));
  return { preset, steps, swapCandidate };
}

export function filterStoryExplore(all: Activity[], filter: StoryFilter, limit = 3): Activity[] {
  const matches = all.filter((a) => {
    if (filter === "quick") return a.minutes <= 10;
    if (filter === "study") return a.domain === "academics";
    if (filter === "focus") return a.domain === "focus";
    return true;
  });
  return matches.slice(0, limit);
}

/** Realistic sample week showing that a rest day does not break a run. Never persisted. */
export function buildSampleWeekStats(today: string): DayStat[] {
  const keys = weekKeys(today);
  const pattern = [
    { minutes: 24, count: 2 },
    { minutes: 15, count: 1 },
    { minutes: 0, count: 0 }, // Intentional rest day
    { minutes: 32, count: 2 },
    { minutes: 18, count: 1 },
    { minutes: 0, count: 0 },
    { minutes: 0, count: 0 },
  ];
  return keys.map((key, i) => {
    const slot = pattern[i] ?? { minutes: 0, count: 0 };
    return { key, minutes: key > today ? 0 : slot.minutes, count: key > today ? 0 : slot.count };
  });
}

export const SAMPLE_GOAL_TITLE = "Feel ready for exams";
export const SAMPLE_TASK_TITLE = "Revise for exams";

/** Utility for tests and gentle demo timer formatting. */
export function formatDemoClock(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(clamped / 60)).padStart(2, "0");
  const ss = String(clamped % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function demoDatesEqual(a: string, b: string): boolean {
  return addDays(a, 0) === addDays(b, 0);
}
