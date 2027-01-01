export type AIFeatureId =
  | "goal-to-chapter"
  | "unstick"
  | "brain-dump"
  | "teach-back"
  | "practice-room"
  | "photo-to-plan";

export type AISheetStatus =
  | "idle"
  | "consent"
  | "signedOut"
  | "loading"
  | "result"
  | "offline"
  | "limit"
  | "error"
  | "safety";

export const AI_MAX_INPUT_CHARS = 2000;
export const AI_MAX_OUTPUT_TOKENS = 600;
export const AI_DAILY_LIMIT = 10;
export const PRACTICE_MAX_TURNS = 5;
export const TEACH_BACK_MAX_QUESTIONS = 3;

export const SAFETY_MESSAGE =
  "I can't help with this right now. If you might be in immediate danger, please contact your local emergency services or reach out to a trusted person right away.";

/**
 * AI screens stay behind a development flag until the server secret,
 * provider age/data review, and daily-limit table are approved.
 */
export function isAIFeaturesVisible(): boolean {
  const devFlag = typeof __DEV__ !== "undefined" && __DEV__;
  const envFlag = process.env.EXPO_PUBLIC_AI_DEV === "1";
  return devFlag || envFlag;
}

export type GoalToChapterStep = {
  text: string;
  minutes: number;
};

export type GoalToChapterRequest = {
  feature: "goal-to-chapter";
  goal: string;
  answers?: string[];
};

export type GoalToChapterResponse = {
  title: string;
  steps: GoalToChapterStep[];
};

export type UnstickRequest = {
  feature: "unstick";
  blocker: string;
  minutesAvailable: number;
  currentTasks: string[];
  startedTasks: string[];
};

export type UnstickResponse = {
  summary: string;
  suggestion: "smaller-step" | "lighter-day";
  smallerStep: {
    text: string;
    minutes: number;
  };
  keepStarted: string[];
};

export type BrainDumpRequest = {
  feature: "brain-dump";
  text: string;
};

export type BrainDumpNowItem = {
  text: string;
  minutes: number;
};

export type BrainDumpResponse = {
  now: BrainDumpNowItem[];
  later: string[];
  letGo: string[];
};

export type TeachBackRequest = {
  feature: "teach-back";
  topic: string;
  explanation: string;
};

export type TeachBackResponse = {
  questions: string[];
  gaps: string[];
  summary: string;
  suggestedConfidence: "not_yet" | "shaky" | "confident";
  disclaimer: string;
};

export type PracticeScenario = "speech" | "interview";

export type PracticeTurnMessage = {
  role: "user" | "assistant";
  text: string;
};

export type PracticeRoomRequest = {
  feature: "practice-room";
  scenario: PracticeScenario;
  prompt: string;
  turn: number;
  history: PracticeTurnMessage[];
};

export type PracticeRoomResponse = {
  turn: number;
  done: boolean;
  reply: string;
  strength?: string;
  improvement?: string;
};

export type PhotoToPlanRequest = {
  feature: "photo-to-plan";
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png";
  note?: string;
};

export type PhotoToPlanDate = {
  title: string;
  date: string; // YYYY-MM-DD
  topics: string[];
};

export type PhotoToPlanResponse = {
  subject: string;
  dates: PhotoToPlanDate[];
};

export type AIRequest =
  | GoalToChapterRequest
  | UnstickRequest
  | BrainDumpRequest
  | TeachBackRequest
  | PracticeRoomRequest
  | PhotoToPlanRequest;

export type AIResponseMap = {
  "goal-to-chapter": GoalToChapterResponse;
  unstick: UnstickResponse;
  "brain-dump": BrainDumpResponse;
  "teach-back": TeachBackResponse;
  "practice-room": PracticeRoomResponse;
  "photo-to-plan": PhotoToPlanResponse;
};

export type AIEnvelope<T> = {
  data: T;
  remainingToday?: number;
  sample: boolean;
};

export type AIConsentSpec = {
  title: string;
  sent: string;
  neverSent: string;
};

export const AI_CONSENT_INFO: Record<AIFeatureId, AIConsentSpec> = {
  "goal-to-chapter": {
    title: "Goal to chapter",
    sent: "Only the goal text and up to 2 short answers you type.",
    neverSent: "GPS routes, reflections, health logs, money records, or other goals.",
  },
  unstick: {
    title: "Unstick / Replan",
    sent: "Only what you say is in the way, your available minutes, and today's task titles.",
    neverSent: "GPS routes, reflections, health logs, or money records.",
  },
  "brain-dump": {
    title: "Brain dump",
    sent: "Only the text you type or dictate in this box.",
    neverSent: "GPS routes, reflections, health logs, money records, or saved history.",
  },
  "teach-back": {
    title: "Teach it back",
    sent: "Only the topic name and your written explanation.",
    neverSent: "GPS routes, reflections, health logs, money records, or other exams.",
  },
  "practice-room": {
    title: "Practice room",
    sent: "Only the scenario choice and messages you send in this practice session.",
    neverSent: "GPS routes, reflections, health logs, or money records.",
  },
  "photo-to-plan": {
    title: "Photo to plan",
    sent: "Only the resized timetable or syllabus photo you pick right now (not kept afterward).",
    neverSent: "Your photo library, GPS routes, reflections, health logs, or money records.",
  },
};
