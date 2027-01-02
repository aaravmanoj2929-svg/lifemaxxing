import { weekKeys } from "./engine";
import { getCompletionHistory } from "./completion-history";
import type { Completion } from "./types";

const cache = new WeakMap<Completion[], { today: string; index: ReturnType<typeof buildIndex> }>();

function buildIndex(completions: Completion[], today: string) {
  const week = weekKeys(today);
  const { countByDomain, lastByActivity, fitnessDays, byDay } = getCompletionHistory(completions);
  const weekByDomain = new Map<string, { count: number; minutes: number }>();
  const daily = week.map((key) => {
    const day = byDay.get(key);
    for (const [domain, value] of day?.byDomain ?? []) {
      const total = weekByDomain.get(domain) ?? { count: 0, minutes: 0 };
      total.count += value.count;
      total.minutes += value.minutes;
      weekByDomain.set(domain, total);
    }
    return { key, count: day?.count ?? 0, minutes: day?.minutes ?? 0 };
  });
  return { countByDomain, weekByDomain, lastByActivity, fitnessDays, daily };
}

export function indexCompletions(completions: Completion[], today: string) {
  const cached = cache.get(completions);
  if (cached?.today === today) return cached.index;
  const index = buildIndex(completions, today);
  cache.set(completions, { today, index });
  return index;
}
