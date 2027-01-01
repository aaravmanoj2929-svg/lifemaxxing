import type { Activity, Domain, Goal, Level, Prefs } from "./types";

export type GuideInteractionKind =
  | "recall"
  | "focus"
  | "movement"
  | "wind-down"
  | "breath"
  | "planner"
  | "reflection"
  | "checklist";

export type FigureKind =
  | "squat"
  | "pushup"
  | "plank"
  | "walk"
  | "run"
  | "catcow"
  | "reach"
  | "balance"
  | "stretch"
  | "armcircle"
  | "toss";

export type ExerciseCard = {
  id: string;
  name: string;
  figure: FigureKind;
  cue: string;
  /** Either reps or durationSeconds is provided; reps scale by user level. */
  reps?: number;
  repLabel?: string;
  durationSeconds?: number;
  rounds?: number;
  safety: string;
};

export type RecallPrompt = {
  id: string;
  question: string;
  hint: string;
};

export type PlannerField = {
  id: string;
  label: string;
  placeholder: string;
};

export type StepGuidance = {
  stuckTip: string;
  easier: string;
};

export type ActivityGuide = {
  /** One plain sentence describing what the user will do. */
  whatYouDo: string;
  /** One honest sentence describing why it helps, with no exaggerated claims. */
  whyItHelps: string;
  /** A worked example specific to this activity. */
  example: string;
  /** Per-step "I'm stuck" tip and easier version (matches activity.steps order). */
  stepHelp: StepGuidance[];
  /** Activity-level fallback when a step or custom activity has no per-step tip. */
  stuckTip: string;
  easierVersion: string;
  interaction: GuideInteractionKind;
  /** Optional subject/topic prompt label for learning & writing tasks. */
  contextLabel?: string;
  contextPlaceholder?: string;
  /** Learning recall / self-check prompts. */
  recallPrompts?: RecallPrompt[];
  /** Focus timer default duration in minutes. */
  focusMinutes?: number;
  /** Movement exercise cards (required for every fitness activity). */
  exercises?: ExerciseCard[];
  safetyNote?: string;
  /** Planner fields (never pre-filled with guessed personal details). */
  plannerFields?: PlannerField[];
  /** Interactive checklist items (defaults to activity.steps when omitted). */
  checklistItems?: string[];
  /** Reflection prompt when interaction is "reflection". */
  reflectionPrompt?: string;
  /** True only when a wind-down activity explicitly includes a breathing step. */
  optionalBreathStep?: boolean;
};

export type AreaGuide = {
  helpsWith: string;
  example: string;
};

export type PersonalizedGuide = ActivityGuide & {
  level: Level;
  /** Suggested minutes adjusted to the user's daily/session time if shorter than activity.minutes. */
  suggestedMinutes: number;
  shorterThanDefault: boolean;
  /** User's chosen subjects from prefs.studyFocus (empty array if none set). */
  subjects: string[];
  /** Matching active goal if one exists, otherwise null (never invented). */
  matchingGoal: Goal | null;
  /** Scaled exercises when interaction === "movement". */
  scaledExercises: (ExerciseCard & { targetText: string })[];
};

export type GuideInput = {
  activity: Activity;
  prefs: Prefs;
  domain: Domain;
  activeGoals: Goal[];
};
