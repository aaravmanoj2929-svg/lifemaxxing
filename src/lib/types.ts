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
  frequency?: string | undefined;
  done: string;
  reflect?: string | undefined;
  source?: SourceId | undefined;
  custom?: boolean | undefined;
  audience?:
    | {
        lifeStages?: LifeStage[] | undefined;
        ageBands?: Exclude<Prefs["ageBand"], "">[] | undefined;
        tags?: string[] | undefined;
      }
    | undefined;
  interaction?:
    | {
        mode: InteractionMode;
        workMinutes?: number | undefined;
        breakMinutes?: number | undefined;
        prompt?: string | undefined;
        steps?: string[] | undefined;
      }
    | undefined;
};

export type Domain = {
  id: string;
  name: string;
  short: string;
  symbol: string;
  android: string;
  blurb: string;
  includes: string[];
  goals: string[];
  note?: { text: string; source: SourceId } | undefined;
  custom?: boolean | undefined;
};

export type ThemeId = "universal" | "editorial" | "performance" | "studio" | "architect" | "nature";
export type AccentId = "theme" | "ink" | "cobalt" | "amber" | "sage" | "clay";
export type ArchetypeId =
  "scholar" | "athlete" | "creator" | "builder" | "explorer" | "generalist" | "mix";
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
  density: Density;
  reduceMotion: boolean;
  largerText: boolean;
  reduceTransparency: boolean;
  lowClutter: boolean;
  streaks: boolean;
  restDays: number;
  paused: boolean;
  modules: ModuleSetting[];
};

export type Goal = {
  id: string;
  title: string;
  domain: string;
  outcome: string;
  nextAction: string;
  perWeek: number;
  reviewDate: string;
  status: "active" | "paused";
};

export type Completion = {
  id: string;
  activityId: string;
  title: string;
  domain: string;
  minutes: number;
  xp: number;
  date: string;
  at: number;
  reflection?: string | undefined;
};

export type HealthLog = {
  id: string;
  kind: HealthLogKind;
  minutes?: number | undefined;
  value?: number | undefined;
  date: string;
  note?: string | undefined;
  at: number;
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
  reflection?: string | undefined;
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
  session: { activityId: string; startedAt: number } | null;
};

export type AppState = { onboarded: boolean; activeId: string; profiles: Record<string, Profile> };
