import { addDays, type DayStat, weekKeys } from "./engine";
import type { Activity } from "./types";

export const STORY_SAMPLE_IDS = ["ac-cards", "ac-recall", "ac-plan"] as const;
export const STORY_SWAP_ID = "ac-teach" as const;

export type StoryFilter = "all" | "quick" | "study" | "focus";

export const STORY_FILTERS: { id: StoryFilter; label: string }[] = [
  { id: "all", label: "For you" },
  { id: "quick", label: "Quick ≤10 min" },
  { id: "study", label: "Study" },
  { id: "focus", label: "Focus" },
];

export type StoryProgress = {
  problemTapped: boolean;
  splitDone: boolean;
  todayConfirmed: boolean;
  demoCheckedId: string | null;
  demoSwapped: boolean;
  chapterRevealed: boolean;
  exploreFilterTapped: boolean;
  pomodoroTapped: boolean;
};

export const INITIAL_STORY_PROGRESS: StoryProgress = {
  problemTapped: false,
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
  { id: "problem", eyebrow: "THE PROBLEM", hint: "Tap the task above" },
  { id: "breakdown", eyebrow: "SMALL STEPS", hint: "Tap to match 3 steps" },
  { id: "today", eyebrow: "TODAY", hint: "Tap the first step" },
  { id: "tryit", eyebrow: "TRY IT", hint: "Tick off one step" },
  { id: "swap", eyebrow: "SWAP & RETURN", hint: "Tap swap on a step" },
  { id: "chapter", eyebrow: "YOUR NEXT CHAPTER", hint: "Tap to see it move" },
  { id: "explore", eyebrow: "EXPLORE", hint: "Tap a filter chip" },
  { id: "progress", eyebrow: "PROGRESS & FOCUS", hint: "Tap Start on the timer" },
  { id: "personalize", eyebrow: "MAKE IT YOURS", hint: "" },
];

export function isStorySlideUnlocked(index: number, progress: StoryProgress): boolean {
  const slide = STORY_SLIDES[index];
  if (!slide) return false;
  switch (slide.id) {
    case "problem":
      return progress.problemTapped;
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
      return progress.exploreFilterTapped;
    case "progress":
      return progress.pomodoroTapped;
    case "personalize":
      return true;
  }
}

export function getStorySampleActivities(all: Activity[]): {
  steps: Activity[];
  swapCandidate: Activity | undefined;
} {
  const byId = new Map(all.map((a) => [a.id, a]));
  const picked = STORY_SAMPLE_IDS.map((id) => byId.get(id)).filter((a): a is Activity => Boolean(a));
  const steps = picked.length === 3 ? picked : all.filter((a) => a.domain === "academics").slice(0, 3);
  const swapCandidate =
    byId.get(STORY_SWAP_ID) ??
    all.find((a) => a.domain === "academics" && !steps.some((s) => s.id === a.id)) ??
    all.find((a) => !steps.some((s) => s.id === a.id));
  return { steps, swapCandidate };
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
