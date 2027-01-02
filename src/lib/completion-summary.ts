import { weekKeys } from "./engine";
import type { Completion } from "./types";

/** Summarize a completion history in one pass for the Today and Progress screens. */
export function summarizeCompletions(completions: Completion[], today: string) {
  const week = new Set(weekKeys(today));
  const countByDomain = new Map<string, number>();
  const weekByDomain = new Map<string, { count: number; minutes: number }>();
  const minutesByDay = new Map<string, number>();
  let totalMinutes = 0;
  for (const item of completions) {
    totalMinutes += item.minutes;
    countByDomain.set(item.domain, (countByDomain.get(item.domain) ?? 0) + 1);
    minutesByDay.set(item.date, (minutesByDay.get(item.date) ?? 0) + item.minutes);
    if (week.has(item.date)) {
      const total = weekByDomain.get(item.domain) ?? { count: 0, minutes: 0 };
      total.count++;
      total.minutes += item.minutes;
      weekByDomain.set(item.domain, total);
    }
  }
  return { countByDomain, weekByDomain, minutesByDay, totalMinutes };
}
