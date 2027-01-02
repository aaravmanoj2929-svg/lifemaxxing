import {
  AI_MAX_INPUT_CHARS,
  PRACTICE_MAX_TURNS,
  SAFETY_MESSAGE,
  TEACH_BACK_MAX_QUESTIONS,
  type AIFeatureId,
  type AIResponseMap,
  type BrainDumpResponse,
  type GoalToChapterResponse,
  type PhotoToPlanResponse,
  type PracticeRoomResponse,
  type RoomResetResponse,
  type RoomResetStep,
  type SnapToTasksResponse,
  type TeachBackResponse,
  type UnstickResponse,
} from "./types";

const DANGER_PATTERNS: RegExp[] = [
  /\b(kill|hurt|harm|end)\s+(myself|my life)\b/i,
  /\bsuicid(e|al)\b/i,
  /\bself[- ]?harm\b/i,
  /\bwant to die\b/i,
  /\bno reason to live\b/i,
  /\boverdose\b/i,
  /\bimmediate danger\b/i,
];

/**
 * Checks user text for signs of immediate danger or self-harm.
 * When matched, the app stops the task immediately and shows emergency help info.
 */
export function detectImmediateDanger(text: string): boolean {
  const sample = text.trim();
  if (!sample) return false;
  return DANGER_PATTERNS.some((re) => re.test(sample));
}

export function validateInputLength(text: string): { ok: boolean; length: number; error?: string } {
  const length = text.length;
  if (length > AI_MAX_INPUT_CHARS) {
    return {
      ok: false,
      length,
      error: `Keep this under ${AI_MAX_INPUT_CHARS.toLocaleString()} characters (currently ${length.toLocaleString()}).`,
    };
  }
  return { ok: true, length };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, maxLen = 280): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

function cleanMinutes(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 180) return null;
  return rounded;
}

function isDateKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseGoalToChapterResponse(raw: unknown): GoalToChapterResponse | null {
  if (!isRecord(raw)) return null;
  const title = cleanText(raw.title, 120);
  if (!title || !Array.isArray(raw.steps) || raw.steps.length === 0 || raw.steps.length > 20) return null;
  const steps = [];
  for (const item of raw.steps) {
    if (!isRecord(item)) return null;
    const text = cleanText(item.text, 200);
    const minutes = cleanMinutes(item.minutes);
    if (!text || !minutes) return null;
    steps.push({ text, minutes });
  }
  return { title, steps };
}

export function parseUnstickResponse(raw: unknown): UnstickResponse | null {
  if (!isRecord(raw)) return null;
  const summary = cleanText(raw.summary, 280);
  const suggestion = raw.suggestion;
  if (!summary || (suggestion !== "smaller-step" && suggestion !== "lighter-day")) return null;
  if (!isRecord(raw.smallerStep)) return null;
  const text = cleanText(raw.smallerStep.text, 200);
  const minutes = cleanMinutes(raw.smallerStep.minutes);
  if (!text || !minutes) return null;
  if (!Array.isArray(raw.keepStarted)) return null;
  const keepStarted: string[] = [];
  for (const k of raw.keepStarted.slice(0, 12)) {
    const cleaned = cleanText(k, 120);
    if (!cleaned) return null;
    keepStarted.push(cleaned);
  }
  return { summary, suggestion, smallerStep: { text, minutes }, keepStarted };
}

export function parseBrainDumpResponse(raw: unknown): BrainDumpResponse | null {
  if (!isRecord(raw)) return null;
  if (!Array.isArray(raw.now) || !Array.isArray(raw.later) || !Array.isArray(raw.letGo)) return null;
  const now = [];
  for (const item of raw.now.slice(0, 10)) {
    if (!isRecord(item)) return null;
    const text = cleanText(item.text, 160);
    const minutes = cleanMinutes(item.minutes);
    if (!text || !minutes) return null;
    now.push({ text, minutes });
  }
  const later: string[] = [];
  for (const item of raw.later.slice(0, 12)) {
    const text = cleanText(item, 160);
    if (!text) return null;
    later.push(text);
  }
  const letGo: string[] = [];
  for (const item of raw.letGo.slice(0, 12)) {
    const text = cleanText(item, 160);
    if (!text) return null;
    letGo.push(text);
  }
  if (!now.length && !later.length && !letGo.length) return null;
  return { now, later, letGo };
}

export function parseTeachBackResponse(raw: unknown): TeachBackResponse | null {
  if (!isRecord(raw)) return null;
  const summary = cleanText(raw.summary, 320);
  const confidence = raw.suggestedConfidence;
  if (
    !summary ||
    (confidence !== "not_yet" && confidence !== "shaky" && confidence !== "confident") ||
    !Array.isArray(raw.questions) ||
    !Array.isArray(raw.gaps)
  ) {
    return null;
  }
  const questions: string[] = [];
  for (const q of raw.questions.slice(0, TEACH_BACK_MAX_QUESTIONS)) {
    const text = cleanText(q, 220);
    if (!text) return null;
    questions.push(text);
  }
  const gaps: string[] = [];
  for (const g of raw.gaps.slice(0, 6)) {
    const text = cleanText(g, 200);
    if (!text) return null;
    gaps.push(text);
  }
  const disclaimer =
    cleanText(raw.disclaimer, 220) ?? "Feedback may be wrong. You decide whether to mark this topic Shaky.";
  return { questions, gaps, summary, suggestedConfidence: confidence, disclaimer };
}

export function parsePracticeRoomResponse(raw: unknown): PracticeRoomResponse | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.turn !== "number" || !Number.isInteger(raw.turn) || raw.turn < 1 || raw.turn > PRACTICE_MAX_TURNS) {
    return null;
  }
  if (typeof raw.done !== "boolean") return null;
  const reply = cleanText(raw.reply, 400);
  if (!reply) return null;
  const done = raw.done || raw.turn >= PRACTICE_MAX_TURNS;
  const strength = done ? cleanText(raw.strength, 240) ?? undefined : undefined;
  const improvement = done ? cleanText(raw.improvement, 240) ?? undefined : undefined;
  if (done && (!strength || !improvement)) return null;
  return { turn: raw.turn, done, reply, strength, improvement };
}

export function parsePhotoToPlanResponse(raw: unknown): PhotoToPlanResponse | null {
  if (!isRecord(raw)) return null;
  const subject = cleanText(raw.subject, 120);
  if (!subject || !Array.isArray(raw.dates) || raw.dates.length === 0 || raw.dates.length > 20) return null;
  const dates = [];
  for (const item of raw.dates) {
    if (!isRecord(item)) return null;
    const title = cleanText(item.title, 120);
    if (!title || !isDateKey(item.date) || !Array.isArray(item.topics)) return null;
    const topics: string[] = [];
    for (const t of item.topics.slice(0, 15)) {
      const cleaned = cleanText(t, 120);
      if (!cleaned) return null;
      topics.push(cleaned);
    }
    dates.push({ title, date: item.date, topics });
  }
  return { subject, dates };
}

export function parseSnapToTasksResponse(raw: unknown): SnapToTasksResponse | null {
  if (!isRecord(raw)) return null;
  const title = cleanText(raw.title, 120);
  if (!title || !Array.isArray(raw.tasks) || raw.tasks.length === 0 || raw.tasks.length > 12) return null;
  const tasks = [];
  for (const item of raw.tasks) {
    if (!isRecord(item)) return null;
    const text = cleanText(item.text, 180);
    const minutes = cleanMinutes(item.minutes);
    if (!text || !minutes) return null;
    const area = typeof item.area === "string" ? cleanText(item.area, 40) ?? undefined : undefined;
    tasks.push(area ? { text, minutes, area } : { text, minutes });
  }
  return { title, tasks };
}

export function parseRoomResetResponse(raw: unknown): RoomResetResponse | null {
  if (!isRecord(raw)) return null;
  const summary = cleanText(raw.summary, 280);
  if (!summary || !isRecord(raw.starterStep)) return null;
  const starterText = cleanText(raw.starterStep.text, 180);
  const starterMinutes = cleanMinutes(raw.starterStep.minutes);
  if (!starterText || !starterMinutes || !Array.isArray(raw.steps) || raw.steps.length === 0 || raw.steps.length > 8) {
    return null;
  }
  const steps: RoomResetStep[] = [];
  for (const item of raw.steps) {
    if (!isRecord(item)) return null;
    const text = cleanText(item.text, 180);
    const minutes = cleanMinutes(item.minutes);
    const impact = item.impact;
    if (!text || !minutes || (impact !== "quick-win" && impact !== "visual-impact")) return null;
    steps.push({ text, minutes, impact });
  }
  return {
    summary,
    starterStep: { text: starterText, minutes: Math.min(15, starterMinutes) },
    steps,
  };
}

export function parseAIResponse<F extends AIFeatureId>(feature: F, raw: unknown): AIResponseMap[F] | null {
  switch (feature) {
    case "goal-to-chapter":
      return parseGoalToChapterResponse(raw) as AIResponseMap[F] | null;
    case "unstick":
      return parseUnstickResponse(raw) as AIResponseMap[F] | null;
    case "brain-dump":
      return parseBrainDumpResponse(raw) as AIResponseMap[F] | null;
    case "teach-back":
      return parseTeachBackResponse(raw) as AIResponseMap[F] | null;
    case "practice-room":
      return parsePracticeRoomResponse(raw) as AIResponseMap[F] | null;
    case "photo-to-plan":
      return parsePhotoToPlanResponse(raw) as AIResponseMap[F] | null;
    case "snap-to-tasks":
      return parseSnapToTasksResponse(raw) as AIResponseMap[F] | null;
    case "room-reset":
      return parseRoomResetResponse(raw) as AIResponseMap[F] | null;
  }
}

export { SAFETY_MESSAGE };
