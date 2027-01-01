import type { SleepEntry, WindDownItem } from "./types";

export const DEFAULT_WIND_DOWN_CHECKLIST: WindDownItem[] = [
  { id: "wd-screens", label: "Put phone on charge away from bed", done: false },
  { id: "wd-lights", label: "Dim lights and tidy bedside", done: false },
  { id: "wd-tomorrow", label: "Write tomorrow's one main task", done: false },
  { id: "wd-water", label: "Glass of water and brush teeth", done: false },
];

/** Parses "HH:mm" (24-hour) into minutes since midnight, or null if invalid. */
export function parseTimeHHmm(value: string): number | null {
  const trimmed = value.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Calculates sleep duration in minutes from local bedtime and wake time strings (HH:mm).
 * Correctly wraps overnight when wake time <= bedtime (e.g. 23:15 -> 07:05 = 470 min).
 */
export function computeSleepMinutes(bedtime: string, wakeTime: string): number | null {
  const bed = parseTimeHHmm(bedtime);
  const wake = parseTimeHHmm(wakeTime);
  if (bed == null || wake == null) return null;
  let diff = wake - bed;
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export function formatSleepDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Returns up to the 7 most recent manual sleep entries, newest first. */
export function getLastSevenSleepEntries(entries: SleepEntry[]): SleepEntry[] {
  return [...entries].sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.at - a.at)).slice(0, 7);
}
