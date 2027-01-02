import type { Completion } from "./types";

type DaySummary = {
  items: Completion[];
  count: number;
  minutes: number;
  byDomain: Map<string, { count: number; minutes: number }>;
};

const cache = new WeakMap<Completion[], ReturnType<typeof buildHistory>>();

function buildHistory(completions: Completion[]) {
  let lastByActivity: Map<string, string> | undefined;
  let byDay: Map<string, DaySummary> | undefined;
  let summary: { countByDomain: Map<string, number>; xp: number; totalMinutes: number } | undefined;
  let dates: string[] | undefined;

  function activityDates() {
    if (lastByActivity) return lastByActivity;
    lastByActivity = new Map();
    for (const item of completions) {
      const last = lastByActivity.get(item.activityId);
      if (!last || last < item.date) lastByActivity.set(item.activityId, item.date);
    }
    return lastByActivity;
  }

  function dayIndex() {
    if (byDay) return byDay;
    byDay = new Map();
    for (const item of completions) {
      const day: DaySummary = byDay.get(item.date) ?? {
        items: [],
        count: 0,
        minutes: 0,
        byDomain: new Map(),
      };
      day.items.push(item);
      day.count++;
      day.minutes += item.minutes;
      const area = day.byDomain.get(item.domain) ?? { count: 0, minutes: 0 };
      area.count++;
      area.minutes += item.minutes;
      day.byDomain.set(item.domain, area);
      byDay.set(item.date, day);
    }
    return byDay;
  }

  function totals() {
    if (summary) return summary;
    const countByDomain = new Map<string, number>();
    let xp = 0;
    let totalMinutes = 0;
    for (const item of completions) {
      xp += item.xp;
      totalMinutes += item.minutes;
      countByDomain.set(item.domain, (countByDomain.get(item.domain) ?? 0) + 1);
    }
    summary = { countByDomain, xp, totalMinutes };
    return summary;
  }

  return {
    get lastByActivity() {
      return activityDates();
    },
    get byDay() {
      return dayIndex();
    },
    get countByDomain() {
      return totals().countByDomain;
    },
    get xp() {
      return totals().xp;
    },
    get totalMinutes() {
      return totals().totalMinutes;
    },
    get dates() {
      if (!dates) {
        const unique = new Set<string>();
        for (const item of completions) unique.add(item.date);
        dates = [...unique].sort();
      }
      return dates;
    },
  };
}

/** Histories are immutable in the store. Reuse indexes until completions change. */
export function getCompletionHistory(completions: Completion[]) {
  let history = cache.get(completions);
  if (!history) {
    history = buildHistory(completions);
    cache.set(completions, history);
  }
  return history;
}
