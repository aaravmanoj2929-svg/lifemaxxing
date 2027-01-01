import { daysBetween, levelFor, streak, totalXp, weekStart, type Ctx, type Scored } from "./engine";
import type { Activity, BadgeProgress, Completion, DailyThreeItem, Prefs, WeeklySideQuestState } from "./types";

const FUN_DOMAINS = new Set(["hobbies", "creativity", "social", "community"]);

/**
 * Computes real milestone badges with honest current/target progress counts.
 * Zero fake metrics, rankings, or penalties.
 */
export function getBadgesWithProgress(
  completions: Completion[],
  reviewsCount: number,
  today: string,
  chaptersCompleted = 0,
): BadgeProgress[] {
  const days = [...new Set(completions.map((c) => c.date))].sort();
  const areas = new Set(completions.map((c) => c.domain));
  let maxGap = 0;
  for (let i = 1; i < days.length; i++) {
    const gap = daysBetween(days[i - 1], days[i]);
    if (gap > maxGap) maxGap = gap;
  }
  const perArea = new Map<string, number>();
  for (const c of completions) perArea.set(c.domain, (perArea.get(c.domain) ?? 0) + 1);
  const bestArea = Math.max(0, ...perArea.values());
  const lvl = levelFor(totalXp(completions)).level;
  const run = streak(days, today);

  const badge = (
    id: string,
    title: string,
    detail: string,
    symbol: string,
    current: number,
    target: number,
  ): BadgeProgress => ({
    id,
    title,
    detail,
    symbol,
    current: Math.min(current, target),
    target,
    earned: current >= target,
  });

  return [
    badge("first", "First step", "Finish your first activity", "flag", completions.length, 1),
    badge("chapter", "First chapter", "Complete a full goal chapter", "map", chaptersCompleted, 1),
    badge("ten", "Ten done", "Finish 10 activities", "checkmark.circle", completions.length, 10),
    badge("areas", "Wide view", "Practise 3 different areas", "square.grid.2x2", areas.size, 3),
    badge("week", "Seven active days", "Be active on 7 different days", "calendar", days.length, 7),
    badge("skill", "Practised", "Do 6 sessions in one area", "star", bestArea, 6),
    badge("review", "Looked back", "Finish a weekly review", "book", reviewsCount, 1),
    badge("level3", "Level 3", "Reach level 3", "trophy", lvl, 3),
    badge("level5", "Level 5", "Reach level 5", "rosette", lvl, 5),
    badge("run", "Steady streak", "Keep a 10-day streak going", "flame", run, 10),
    badge("back", "Fresh start", "Return after 5 or more days away", "arrow.uturn.backward", maxGap >= 5 ? 1 : 0, 1),
  ];
}

/** Returns the three unearned badges closest to completion, ordered by real progress ratio. */
export function getNextThreeBadges(badges: BadgeProgress[]): BadgeProgress[] {
  return badges
    .filter((b) => !b.earned)
    .sort((a, b) => {
      const ratioA = a.target > 0 ? a.current / a.target : 0;
      const ratioB = b.target > 0 ? b.current / b.target : 0;
      if (ratioB !== ratioA) return ratioB - ratioA;
      return a.target - b.target;
    })
    .slice(0, 3);
}

/**
 * Selects today's Daily Three (Easy, Main, Fun) from today's planned tasks strictly
 * within the user's daily time budget, with no duplicates.
 */
export function pickDailyThree(
  plan: Activity[],
  ranked: Scored[],
  doneIds: Set<string>,
  prefs: Prefs,
): DailyThreeItem[] {
  const budget = Math.max(5, prefs.dailyMinutes || 30);
  const pool = plan.filter((a) => a.minutes <= budget);
  const source = pool.length ? pool : ranked.map((r) => r.activity).filter((a) => a.minutes <= budget);
  if (!source.length) return [];

  const chosen = new Set<string>();
  const items: DailyThreeItem[] = [];

  // 1. Main: prefers primary focus / first planned task.
  const main =
    source.find((a) => a.domain === prefs.primary && !doneIds.has(a.id)) ??
    source.find((a) => a.domain === prefs.primary) ??
    source[0];
  if (main) {
    chosen.add(main.id);
    items.push({ slot: "main", label: "Main", activity: main, done: doneIds.has(main.id) });
  }

  // 2. Easy: lowest effort, then shortest duration among remaining tasks.
  const easyCandidates = source.filter((a) => !chosen.has(a.id));
  const easy = [...easyCandidates].sort((a, b) => a.effort - b.effort || a.minutes - b.minutes)[0];
  if (easy) {
    chosen.add(easy.id);
    items.push({ slot: "easy", label: "Easy", activity: easy, done: doneIds.has(easy.id) });
  }

  // 3. Fun: prefers creative/social/hobby/community or low-effort different area.
  const funCandidates = source.filter((a) => !chosen.has(a.id));
  const fun =
    funCandidates.find((a) => FUN_DOMAINS.has(a.domain)) ??
    funCandidates.find((a) => a.domain !== prefs.primary && a.effort <= 2) ??
    funCandidates[0];
  if (fun) {
    chosen.add(fun.id);
    items.push({ slot: "fun", label: "Fun", activity: fun, done: doneIds.has(fun.id) });
  }

  // Present in natural rhythm: Easy, Main, Fun.
  const order: Record<DailyThreeItem["slot"], number> = { easy: 0, main: 1, fun: 2 };
  return items.sort((a, b) => order[a.slot] - order[b.slot]);
}

/**
 * Picks one optional, low-pressure weekly side quest outside today's main plan.
 * Respects dismissal for the current week and never penalizes skipping.
 */
export function pickWeeklySideQuest(
  all: Activity[],
  ranked: Scored[],
  planIds: string[],
  ctx: Ctx,
  existing?: WeeklySideQuestState | null,
): { weekStart: string; activity: Activity } | null {
  const wk = weekStart(ctx.today);
  if (existing && existing.weekStart === wk && existing.dismissed) return null;

  const byId = new Map(all.map((a) => [a.id, a]));
  const blocked = new Set([...(ctx.dismissed ?? []), ...(ctx.tooHard ?? [])]);
  if (existing && existing.weekStart === wk) {
    const kept = byId.get(existing.activityId);
    if (kept && !blocked.has(kept.id)) return { weekStart: wk, activity: kept };
  }

  const inPlan = new Set(planIds);
  const doneIds = new Set(ctx.completions.map((c) => c.activityId));
  const pool = ranked
    .map((r) => r.activity)
    .filter((a) => !inPlan.has(a.id) && !blocked.has(a.id) && a.minutes <= 25);

  const freshFun = pool.find((a) => !doneIds.has(a.id) && (FUN_DOMAINS.has(a.domain) || a.effort === 1));
  const pick = freshFun ?? pool.find((a) => !doneIds.has(a.id)) ?? pool[0];
  if (!pick) return null;
  return { weekStart: wk, activity: pick };
}

export type FreshStartOffer = { missedDays: number; lastDate: string };

/**
 * Shows a calm "Fresh start" welcome strictly after five or more full days away.
 * Never fires for brand-new profiles, active users, or twice in one day.
 */
export function getFreshStartOffer(
  completions: Completion[],
  today: string,
  dismissedOn?: string,
): FreshStartOffer | null {
  if (!completions.length) return null;
  if (dismissedOn === today) return null;
  let lastDate = "";
  for (const c of completions) {
    if (c.date > lastDate) lastDate = c.date;
  }
  if (!lastDate || lastDate >= today) return null;
  const gap = daysBetween(lastDate, today);
  const missedDays = gap - 1;
  if (missedDays < 5) return null;
  return { missedDays, lastDate };
}
