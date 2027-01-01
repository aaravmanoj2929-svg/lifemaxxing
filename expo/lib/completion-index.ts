import { weekKeys } from "./engine";
import type { Completion } from "./types";

export function indexCompletions(completions: Completion[], today: string) {
  const week = new Set(weekKeys(today));
  const countByDomain = new Map<string, number>();
  const weekByDomain = new Map<string, { count: number; minutes: number }>();
  const lastByActivity = new Map<string, string>();
  const fitnessDays = new Set<string>();
  for (const item of completions) {
    countByDomain.set(item.domain, (countByDomain.get(item.domain) ?? 0) + 1);
    const last = lastByActivity.get(item.activityId);
    if (!last || last < item.date) lastByActivity.set(item.activityId, item.date);
    if (item.domain === "fitness") fitnessDays.add(item.date);
    if (week.has(item.date)) {
      const total = weekByDomain.get(item.domain) ?? { count: 0, minutes: 0 };
      total.count++;
      total.minutes += item.minutes;
      weekByDomain.set(item.domain, total);
    }
  }
  return { countByDomain, weekByDomain, lastByActivity, fitnessDays };
}
