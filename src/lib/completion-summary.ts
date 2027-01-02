import { weekKeys } from "./engine";
import { getCompletionHistory } from "./completion-history";
import type { Completion } from "./types";

/** Summarize a completion history in one pass for the Today and Progress screens. */
function buildSummary(completions: Completion[], today: string) {
  const week = new Set(weekKeys(today));
  const { countByDomain, byDay, totalMinutes } = getCompletionHistory(completions);
  const weekByDomain = new Map<string, { count: number; minutes: number }>();
  const minutesByDay = new Map([...byDay].map(([date, day]) => [date, day.minutes]));
  for (const date of week) {
    for (const [domain, area] of byDay.get(date)?.byDomain ?? []) {
      const total = weekByDomain.get(domain) ?? { count: 0, minutes: 0 };
      total.count += area.count;
      total.minutes += area.minutes;
      weekByDomain.set(domain, total);
    }
  }
  return { countByDomain, weekByDomain, minutesByDay, totalMinutes };
}

const cache = new WeakMap<
  Completion[],
  { today: string; summary: ReturnType<typeof buildSummary> }
>();
export function summarizeCompletions(completions: Completion[], today: string) {
  const cached = cache.get(completions);
  if (cached?.today === today) return cached.summary;
  const summary = buildSummary(completions, today);
  cache.set(completions, { today, summary });
  return summary;
}
