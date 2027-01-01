import { daysBetween } from "./engine";
import type { Exam, ExamTopic, ToolTimerState } from "./types";

/** Days remaining until an exam date (negative if past, 0 if today). */
export function daysUntilExam(examDate: string, todayKey: string): number {
  return daysBetween(todayKey, examDate);
}

/**
 * Picks the next study topic to work on from the nearest upcoming (or today) exam:
 * first "not_yet" topic, then first "shaky" topic. Falls back to future exams if
 * the nearest has all topics confident.
 */
export function suggestNextStudyTopic(
  exams: Exam[],
  todayKey: string,
): { exam: Exam; topic: ExamTopic; daysLeft: number } | null {
  const upcoming = [...exams]
    .map((exam) => ({ exam, daysLeft: daysUntilExam(exam.date, todayKey) }))
    .filter((item) => item.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  for (const { exam, daysLeft } of upcoming) {
    const notYet = exam.topics.find((t) => t.confidence === "not_yet");
    if (notYet) return { exam, topic: notYet, daysLeft };
    const shaky = exam.topics.find((t) => t.confidence === "shaky");
    if (shaky) return { exam, topic: shaky, daysLeft };
  }
  return null;
}

/** Background-accurate remaining time in milliseconds for a running or paused timer. */
export function computeRemainingMs(timer: Pick<ToolTimerState, "running" | "startedAt" | "remainingMs">, now = Date.now()): number {
  if (!timer.running || timer.startedAt == null) {
    return Math.max(0, timer.remainingMs);
  }
  return Math.max(0, timer.remainingMs - Math.max(0, now - timer.startedAt));
}

export function formatMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function parseTopicList(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function confidenceLabel(confidence: ExamTopic["confidence"]): string {
  if (confidence === "not_yet") return "Not yet";
  if (confidence === "shaky") return "Shaky";
  return "Confident";
}
