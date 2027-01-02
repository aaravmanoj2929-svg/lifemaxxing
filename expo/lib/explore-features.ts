import { daysBetween, type Scored } from "./engine";
import type { Activity, Completion, Exam, Goal, Prefs } from "./types";

export const QUICK_TIME_OPTIONS = [5, 15, 30] as const;
export type QuickTimeOption = (typeof QUICK_TIME_OPTIONS)[number];

/** Returns activities that comfortably fit inside `maxMinutes`, shortest or best match preserved. */
export function filterByMinutes(activities: Activity[], maxMinutes: number): Activity[] {
  return activities.filter((a) => a.minutes <= maxMinutes);
}

/**
 * One short, honest sentence explaining why a task is recommended.
 * Derived strictly from user settings and activity properties.
 */
export function getShortTrueReason(
  scored: Scored,
  prefs: Prefs,
  domainName: (id: string) => string,
  opts: { moreLikeThisIds?: string[]; doneIds?: Pick<Set<string>, "has">; maxMinutes?: number } = {},
): string {
  const { activity } = scored;
  if (opts.maxMinutes && activity.minutes <= opts.maxMinutes) {
    return `Fits your ${opts.maxMinutes} minutes.`;
  }
  if (opts.moreLikeThisIds?.length && scored.reason.includes("asked to see more of")) {
    return "Similar to one you liked.";
  }
  if (activity.domain === prefs.primary) {
    return `Matches your main focus (${domainName(activity.domain)}).`;
  }
  if (activity.minutes <= 10) {
    return `Quick ${activity.minutes}-minute step.`;
  }
  if (activity.minutes <= prefs.sessionMinutes) {
    return `Fits your ${prefs.sessionMinutes}-min session.`;
  }
  if (opts.doneIds && !opts.doneIds.has(activity.id)) {
    return `New to you in ${domainName(activity.domain)}.`;
  }
  return `Chosen from ${domainName(activity.domain)}.`;
}

export type ExploreCollection = {
  id: "exam-week" | "wind-down" | "get-moving";
  title: string;
  subtitle: string;
  activities: Activity[];
};

/**
 * Builds "Exam week", "Wind down", and "Get moving" collections strictly when relevant
 * to the user's areas, goals, upcoming exams, or evening hour.
 */
export function getRelevantCollections(input: {
  activities: Activity[];
  prefs: Prefs;
  goals: Goal[];
  exams?: Exam[];
  today: string;
  hour?: number;
  blockedIds?: Set<string>;
}): ExploreCollection[] {
  const { activities, prefs, goals, exams = [], today, hour = 12, blockedIds = new Set() } = input;
  const available = activities.filter((a) => !blockedIds.has(a.id));
  const activeGoalDomains = new Set(goals.filter((g) => g.status === "active").map((g) => g.domain));
  const hasUpcomingExam = exams.some((e) => {
    const days = daysBetween(today, e.date);
    return days >= 0 && days <= 21;
  });

  const collections: ExploreCollection[] = [];

  // Exam week
  if (
    hasUpcomingExam ||
    prefs.domains.includes("academics") ||
    activeGoalDomains.has("academics") ||
    (prefs.studyFocus?.length ?? 0) > 0
  ) {
    const items = available
      .filter((a) => a.domain === "academics" || a.domain === "focus")
      .sort((a, b) => (a.domain === "academics" ? -1 : 1) - (b.domain === "academics" ? -1 : 1) || a.minutes - b.minutes)
      .slice(0, 3);
    if (items.length) {
      collections.push({
        id: "exam-week",
        title: "Exam week",
        subtitle: hasUpcomingExam ? "Short recall and focus blocks for your upcoming exam." : "Focused study steps for steady revision.",
        activities: items,
      });
    }
  }

  // Wind down
  if (
    prefs.domains.includes("sleep") ||
    prefs.domains.includes("wellbeing") ||
    activeGoalDomains.has("sleep") ||
    hour >= 18
  ) {
    const items = available
      .filter((a) => a.domain === "sleep" || (a.domain === "wellbeing" && a.effort === 1))
      .sort((a, b) => a.minutes - b.minutes)
      .slice(0, 3);
    if (items.length) {
      collections.push({
        id: "wind-down",
        title: "Wind down",
        subtitle: hour >= 18 ? "Calm options to ease out of the evening." : "Low-effort steps to support rest and recovery.",
        activities: items,
      });
    }
  }

  // Get moving
  if (prefs.domains.includes("fitness") || activeGoalDomains.has("fitness")) {
    const items = available
      .filter((a) => a.domain === "fitness")
      .sort((a, b) => a.minutes - b.minutes)
      .slice(0, 3);
    if (items.length) {
      collections.push({
        id: "get-moving",
        title: "Get moving",
        subtitle: "Movement sessions matched to your fitness focus.",
        activities: items,
      });
    }
  }

  return collections;
}

/** Returns up to `limit` unique recently completed activities, newest first, for "Try again". */
export function getRecentTryAgain(
  activities: Activity[],
  completions: Completion[],
  blockedIds: Set<string> = new Set(),
  limit = 4,
): Activity[] {
  const byId = new Map(activities.map((a) => [a.id, a]));
  const sorted = [...completions].sort((a, b) => b.at - a.at);
  const seen = new Set<string>();
  const out: Activity[] = [];
  for (const c of sorted) {
    if (seen.has(c.activityId) || blockedIds.has(c.activityId)) continue;
    const act = byId.get(c.activityId);
    if (!act) continue;
    seen.add(c.activityId);
    out.push(act);
    if (out.length >= limit) break;
  }
  return out;
}
