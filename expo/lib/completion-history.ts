import type { Completion } from "./types";

type Totals = { count: number; minutes: number };
type DaySummary = Totals & { items: Completion[]; byDomain: Map<string, Totals> };

const cache = new WeakMap<Completion[], ReturnType<typeof buildHistory>>();

// Build each index on demand. Planning needs activity dates, while chapters need goals.
function buildHistory(completions: Completion[]) {
  let lastByActivity: Map<string, string> | undefined;
  let byGoal: Map<string, Completion[]> | undefined;
  let byDay: Map<string, DaySummary> | undefined;
  let summary: { countByDomain: Map<string, number>; fitnessDays: Set<string>; xp: number } | undefined;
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

  function goalIndex() {
    if (byGoal) return byGoal;
    byGoal = new Map();
    for (const item of completions) {
      if (!item.goalId) continue;
      const linked = byGoal.get(item.goalId) ?? [];
      linked.push(item);
      byGoal.set(item.goalId, linked);
    }
    return byGoal;
  }

  function dayIndex() {
    if (byDay) return byDay;
    byDay = new Map();
    for (const item of completions) {
      const day: DaySummary = byDay.get(item.date) ?? { count: 0, minutes: 0, items: [], byDomain: new Map() };
      day.count++;
      day.minutes += item.minutes;
      day.items.push(item);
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
    const fitnessDays = new Set<string>();
    let xp = 0;
    for (const item of completions) {
      xp += item.xp;
      countByDomain.set(item.domain, (countByDomain.get(item.domain) ?? 0) + 1);
      if (item.domain === "fitness") fitnessDays.add(item.date);
    }
    summary = { countByDomain, fitnessDays, xp };
    return summary;
  }

  return {
    get lastByActivity() { return activityDates(); },
    get byGoal() { return goalIndex(); },
    get byDay() { return dayIndex(); },
    get countByDomain() { return totals().countByDomain; },
    get fitnessDays() { return totals().fitnessDays; },
    get xp() { return totals().xp; },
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

/** Completion arrays are replaced on edits and undo. */
export function getCompletionHistory(completions: Completion[]) {
  let history = cache.get(completions);
  if (!history) {
    history = buildHistory(completions);
    cache.set(completions, history);
  }
  return history;
}
