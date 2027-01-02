import type { SFSymbol } from "expo-symbols";

export type Level = "new" | "building" | "experienced";
export type Effort = 1 | 2 | 3;
export type SourceId = "oecd" | "who" | "nih" | "habit" | "learning" | "sdt" | "cfpb" | "wcag";

export type Activity = {
  id: string;
  domain: string;
  title: string;
  minutes: number;
  effort: Effort;
  levels: Level[];
  benefit: string;
  steps: string[];
  resources: string[];
  frequency?: string;
  done: string;
  reflect?: string;
  source?: SourceId;
  custom?: boolean;
  audience?: {
    lifeStages?: LifeStage[];
    ageBands?: Exclude<Prefs["ageBand"], "">[];
    tags?: string[];
  };
  interaction?: {
    mode: InteractionMode;
    workMinutes?: number;
    breakMinutes?: number;
    prompt?: string;
    steps?: string[];
  };
};

export type Domain = {
  id: string;
  name: string;
  short: string;
  symbol: SFSymbol;
  android: string;
  blurb: string;
  includes: string[];
  goals: string[];
  note?: { text: string; source: SourceId };
  custom?: boolean;
};

export type ThemeId = "universal" | "editorial" | "performance" | "studio" | "architect" | "nature";
export type AccentId = "theme" | "ink" | "cobalt" | "amber" | "sage" | "clay" | "slate" | "moss" | "plum" | "ochre";
export type FontChoice = "theme" | "newsreader" | "lora" | "instrument" | "system";
export type LineSpacing = "cozy" | "airy";
export type HeadlineTone = "burnt" | "accent" | "ink";
export type ArchetypeId = "scholar" | "athlete" | "creator" | "builder" | "explorer" | "generalist" | "mix";
export type Appearance = "system" | "light" | "dark" | "contrast";
export type Density = "minimal" | "expressive" | "data";
export type LifeStage = "school" | "university" | "working" | "exploring";
export type TaskStyle = "timed" | "checklist" | "writing" | "reset" | "challenge";
export type InteractionMode = "checklist" | "focus" | "reflection" | "breath" | "quiz";
export type HealthLogKind = "movement" | "sleep" | "water" | "break" | "study";
export type ModuleId = "quests" | "focus" | "week" | "special" | "domains" | "level";
export type ModuleSetting = { id: ModuleId; shown: boolean; large: boolean };

export type Prefs = {
  name: string;
  ageBand: "" | "under16" | "16to17" | "18to24" | "25plus";
  lifeStage: LifeStage | "";
  studyFocus: string[];
  domains: string[];
  primary: string;
  secondary: string[];
  levels: Record<string, Level>;
  dailyMinutes: number;
  sessionMinutes: number;
  sessionsPerWeek: number;
  effort: number;
  pace: number;
  emphasis: Record<string, number>;
  varies: boolean;
  weekendDiffers: boolean;
  weekendMinutes: number;
  taskStyle: TaskStyle;
  showAllActivities: boolean;
  motivations: string[];
  obstacles: string[];
  archetype: ArchetypeId;
  theme: ThemeId;
  appearance: Appearance;
  glass: "regular" | "clear";
  accent: AccentId;
  fontChoice?: FontChoice;
  textScale?: number;
  lineSpacing?: LineSpacing;
  headlineTone?: HeadlineTone;
  density: Density;
  reduceMotion: boolean;
  largerText: boolean;
  reduceTransparency: boolean;
  lowClutter: boolean;
  streaks: boolean;
  restDays: number;
  paused: boolean;
  gameFeatures?: boolean;
  modules: ModuleSetting[];
};

export type ChapterLength = 5 | 10 | 20;

export type Goal = {
  id: string;
  title: string;
  domain: string;
  outcome: string;
  nextAction: string;
  perWeek: number;
  reviewDate: string;
  deadline?: string;
  status: "active" | "paused";
  chapterLength?: ChapterLength;
};

export type ChapterState = {
  goalId: string;
  chapterNumber: number;
  stepInChapter: number;
  chapterLength: ChapterLength;
  totalLinked: number;
  completedChapters: number;
  chapterSteps: Completion[];
};

export type ChapterKeepsake = {
  id: string;
  goalId: string;
  goalTitle: string;
  domain: string;
  chapterNumber: number;
  steps: number;
  completedOn: string;
  stepTitles: string[];
};

export type BadgeProgress = {
  id: string;
  title: string;
  detail: string;
  symbol: string;
  current: number;
  target: number;
  earned: boolean;
};

export type DailyThreeSlot = "easy" | "main" | "fun";
export type DailyThreeItem = {
  slot: DailyThreeSlot;
  label: string;
  activity: Activity;
  done: boolean;
};

export type WeeklySideQuestState = {
  weekStart: string;
  activityId: string;
  dismissed?: boolean;
};

export type CompletionSourceKind = "run" | "study" | "wind-down" | "reset" | "project";
export type CompletionSource = { kind: CompletionSourceKind; id: string };

export type Completion = {
  id: string;
  activityId: string;
  title: string;
  domain: string;
  minutes: number;
  xp: number;
  date: string;
  at: number;
  reflection?: string;
  source?: CompletionSource;
  goalId?: string;
};

export type HealthLog = {
  id: string;
  kind: HealthLogKind;
  minutes?: number;
  value?: number;
  date: string;
  note?: string;
  at: number;
  sourceId?: string;
};

export type TopicConfidence = "not_yet" | "shaky" | "confident";
export type ExamTopic = {
  id: string;
  title: string;
  confidence: TopicConfidence;
};
export type Exam = {
  id: string;
  subject: string;
  /** Local date key YYYY-MM-DD */
  date: string;
  topics: ExamTopic[];
};

export type WindDownItem = {
  id: string;
  label: string;
  done: boolean;
};

export type SleepEntry = {
  id: string;
  /** HH:mm 24-hour local bedtime */
  bedtime: string;
  /** HH:mm 24-hour local wake time */
  wakeTime: string;
  /** Wake-up local date key YYYY-MM-DD */
  date: string;
  minutes: number;
  note?: string;
  at: number;
};

export type ToolTimerState = {
  id: string;
  kind: "study" | "wind-down" | "reset" | "project";
  label: string;
  phase: "focus" | "break" | "single";
  durationMs: number;
  /** Epoch ms when currently running segment started; null when paused. */
  startedAt: number | null;
  /** Milliseconds remaining at startedAt (or right now when paused). */
  remainingMs: number;
  running: boolean;
  workMinutes?: number;
  breakMinutes?: number;
  meta?: Record<string, string>;
};

export type SpendingEntry = {
  id: string;
  /** Stored strictly as integer cents to avoid floating-point drift. */
  amountCents: number;
  category: string;
  /** Local date key YYYY-MM-DD */
  date: string;
  note?: string;
  at: number;
};

export type SavingsGoal = {
  name: string;
  targetCents: number;
  savedCents: number;
};

export type ResetReflection = {
  id: string;
  text: string;
  date: string;
  minutes: number;
  at: number;
};

export type ProjectChecklistItem = {
  id: string;
  label: string;
  done: boolean;
};

export type Review = {
  id: string;
  date: string;
  well: string;
  hard: string;
  next: string;
  summary: string;
};

export type StampKind = "full" | "quiet" | "rest";
/** A keepsake for one closed day. What was done that day is read from the completions, never copied here. */
export type Stamp = {
  id: string;
  date: string;
  kind: StampKind;
  signoff: string;
  reflection?: string;
  at: number;
};

export type Profile = {
  id: string;
  sample: boolean;
  prefs: Prefs;
  goals: Goal[];
  completions: Completion[];
  plan: Record<string, string[]>;
  /** Activities the person put on a day by hand; a rebuilt plan always keeps them. */
  manual: Record<string, string[]>;
  lighter: Record<string, boolean>;
  favourites: string[];
  saved: string[];
  dismissed: string[];
  custom: Activity[];
  customDomains: { id: string; name: string }[];
  reviews: Review[];
  stamps: Stamp[];
  healthLogs: HealthLog[];
  returnDismissedOn?: string;
  freshStartDismissedOn?: string;
  moreLikeThis?: string[];
  tooHard?: string[];
  weeklySideQuest?: WeeklySideQuestState | null;
  session: { activityId: string; startedAt: number } | null;
  exams?: Exam[];
  windDownChecklist?: WindDownItem[];
  sleepEntries?: SleepEntry[];
  windDownReminderTime?: string;
  windDownReminderId?: string;
  toolTimer?: ToolTimerState | null;
  spendingEntries?: SpendingEntry[];
  savingsGoal?: SavingsGoal | null;
  resetReflections?: ResetReflection[];
  projectChecklists?: Record<string, ProjectChecklistItem[]>;
};

export type AppState = { onboarded: boolean; activeId: string; profiles: Record<string, Profile> };
