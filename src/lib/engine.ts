import { spacedDomains } from "./domains";
import { getCompletionHistory } from "./completion-history";
import { getActivityIndex } from "./activity-catalog";
import type { Activity, Completion, Level, Prefs } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

export function dayKey(d: Date | number): string {
  const x = typeof d === "number" ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
export function keyToDate(key: string): Date {
  const [y = 2026, m = 1, d = 1] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}
export function addDays(key: string, n: number): string {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / 86400000);
}
/** Monday of the week holding `key`. */
export function weekStart(key: string): string {
  const dow = (keyToDate(key).getDay() + 6) % 7;
  return addDays(key, -dow);
}
export function weekKeys(key: string): string[] {
  const start = weekStart(key);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i));
}

/** XP comes only from finishing something: longer and harder earns more, opening the app earns nothing. */
export function xpFor(minutes: number, effort: number): number {
  return Math.round(5 + minutes * (0.6 + 0.2 * effort));
}

/** Level L starts at 50 * L * (L - 1) XP: 0, 100, 300, 600, 1000… */
export function levelFor(xp: number): { level: number; into: number; span: number } {
  let level = 1;
  while (50 * (level + 1) * level <= xp) level++;
  const floor = 50 * level * (level - 1);
  return { level, into: xp - floor, span: 100 * level };
}

export const totalXp = (completions: Completion[]) => completions.reduce((s, c) => s + c.xp, 0);

/**
 * Active days in the current run. Up to `rest` missed days in a row are rest, not a break, and today never
 * counts against the run before it is over. A longer gap starts a new run; nothing earned is removed.
 */
export function streak(days: Iterable<string>, today: string, rest = 2): number {
  const set = new Set(days);
  let count = 0;
  let gap = 0;
  for (let i = 0; i < 730; i++) {
    const key = addDays(today, -i);
    if (set.has(key)) {
      count++;
      gap = 0;
    } else if (i > 0) {
      gap++;
      if (gap > rest) break;
    }
  }
  return count;
}

const streakCache = new WeakMap<Completion[], { today: string; rest: number; value: number }>();
export function completionStreak(completions: Completion[], today: string, rest = 2): number {
  const cached = streakCache.get(completions);
  if (cached?.today === today && cached.rest === rest) return cached.value;
  const value = streak(getCompletionHistory(completions).dates, today, rest);
  streakCache.set(completions, { today, rest, value });
  return value;
}

export type Ctx = {
  prefs: Prefs;
  completions: Completion[];
  favourites: string[];
  dismissed: string[];
  today: string;
  domainName: (id: string) => string;
};
export type Scored = { activity: Activity; score: number; reason: string };

const levelRank: Record<Level, number> = { new: 0, building: 1, experienced: 2 };

const studentStages = new Set(["school", "university"]);
const adultDomains = new Set(["finance", "career"]);

export function minutesForDay(prefs: Prefs, today: string): number {
  const day = keyToDate(today).getDay();
  return prefs.weekendDiffers && (day === 0 || day === 6)
    ? prefs.weekendMinutes
    : prefs.dailyMinutes;
}

/** Safety-first relevance gate shared by Today, Explore, Surprise me and plan building. */
export function isActivityRelevant(
  a: Activity,
  prefs: Prefs,
  chosen: ReadonlySet<string> = new Set(prefs.domains),
): boolean {
  if (!prefs.showAllActivities && chosen.size && !chosen.has(a.domain)) return false;
  if (
    a.audience?.lifeStages?.length &&
    prefs.lifeStage &&
    !a.audience.lifeStages.includes(prefs.lifeStage)
  )
    return false;
  if (a.audience?.ageBands?.length && prefs.ageBand && !a.audience.ageBands.includes(prefs.ageBand))
    return false;
  if (
    !prefs.showAllActivities &&
    !chosen.has(a.domain) &&
    prefs.lifeStage &&
    studentStages.has(prefs.lifeStage) &&
    adultDomains.has(a.domain)
  )
    return false;
  if (!chosen.has(a.domain) && prefs.ageBand === "under16" && adultDomains.has(a.domain))
    return false;
  return true;
}

/** Rule-based and explainable: every score part is something the person told the app or did in it. */
function computeRank(all: Activity[], ctx: Ctx): Scored[] {
  const { prefs, today } = ctx;
  const dismissed = new Set(ctx.dismissed);
  const favourites = new Set(ctx.favourites);
  const dailyMinutes = minutesForDay(prefs, today);
  const chosen = new Set(prefs.domains);
  const { lastByActivity: lastDone } = getCompletionHistory(ctx.completions);
  const gaps = new Map<string, number>();
  const out: Scored[] = [];
  for (const a of all) {
    if (dismissed.has(a.id)) continue;
    if (!isActivityRelevant(a, prefs, chosen)) continue;
    if (a.minutes > dailyMinutes) continue;
    const why: string[] = [];
    let score = 0;
    const name = ctx.domainName(a.domain);
    if (a.domain === prefs.primary) {
      score += 40;
      why.push(`${name} is your main focus`);
    } else if (prefs.secondary.includes(a.domain)) {
      score += 25;
      why.push(`you chose ${name}`);
    } else {
      score += 12;
      why.push(`you chose ${name}`);
    }
    score *= 0.4 + ((prefs.emphasis[a.domain] ?? 50) / 50) * 0.6;

    const mine = prefs.levels[a.domain] ?? "new";
    if (a.levels.includes(mine)) score += 15;
    else {
      const nearest = Math.min(...a.levels.map((l) => levelRank[l] - levelRank[mine]));
      score -= nearest > 0 ? 12 + nearest * 10 : 6;
    }
    if (prefs.pace >= 4 && a.levels.some((l) => levelRank[l] === levelRank[mine] + 1)) score += 6;

    if (a.minutes <= prefs.sessionMinutes) {
      score += 10;
      why.push(`it fits your ${prefs.sessionMinutes}-minute sessions`);
    } else score -= 20;
    if (a.effort <= prefs.effort) score += 5;
    else score -= 12 * (a.effort - prefs.effort);

    const last = lastDone.get(a.id);
    let gap: number | null = null;
    if (last) {
      gap = gaps.get(last) ?? daysBetween(last, today);
      gaps.set(last, gap);
    }
    if (gap !== null && gap <= 1) score -= 30;
    else if (gap !== null && gap >= 3 && spacedDomains.has(a.domain)) {
      score += 9;
      why.push(`you last did it ${gap} days ago, a good gap for spaced practice`);
    } else if (gap !== null && gap >= 7) score += 4;
    else if (gap === null) {
      score += 5;
      if (prefs.motivations.includes("exploration")) {
        score += 8;
        why.push("it is new to you");
      }
    }
    if (prefs.motivations.includes("calm") && a.effort === 1) score += 6;
    if (prefs.motivations.includes("mastery") && gap !== null) score += 4;
    if (prefs.motivations.includes("structure") && a.minutes >= 15) score += 3;
    if (prefs.obstacles.includes("time") && a.minutes <= 10) {
      score += 8;
      why.push("it is quick");
    }
    if (prefs.obstacles.includes("energy") && a.effort === 1) score += 6;
    if (prefs.obstacles.includes("equipment") && a.resources.length === 0) {
      score += 8;
      why.push("it needs nothing special");
    }
    if (favourites.has(a.id)) {
      score += 10;
      why.push("you marked it as a favourite");
    }
    const reason = `Suggested because ${why.slice(0, 2).join(" and ")}.`;
    out.push({ activity: a, score, reason });
  }
  return out.sort((x, y) => y.score - x.score || x.activity.id.localeCompare(y.activity.id));
}

const rankCache = new WeakMap<Activity[], { ctx: Ctx; result: Scored[] }>();
/** Reuse rankings across planning, swaps and screen renders while inputs are unchanged. */
export function rank(all: Activity[], ctx: Ctx): Scored[] {
  const cached = rankCache.get(all);
  const old = cached?.ctx;
  if (
    old &&
    old.prefs === ctx.prefs &&
    old.completions === ctx.completions &&
    old.favourites === ctx.favourites &&
    old.dismissed === ctx.dismissed &&
    old.today === ctx.today &&
    old.domainName === ctx.domainName
  )
    return cached!.result;
  const result = computeRank(all, ctx);
  rankCache.set(all, { ctx: { ...ctx }, result });
  return result;
}

export function buildPlan(
  all: Activity[],
  ctx: Ctx,
  opts: { keep?: string[]; lighter?: boolean } = {},
): string[] {
  const keep = opts.keep ?? [];
  const byId = getActivityIndex(all);
  const budget = Math.round(minutesForDay(ctx.prefs, ctx.today) * (opts.lighter ? 0.5 : 1));
  const cap = opts.lighter ? 2 : 5;
  const perDomain = ctx.prefs.domains.length <= 1 ? 3 : 2;
  const plan = [...keep];
  let used = keep.reduce((s, id) => s + (byId.get(id)?.minutes ?? 0), 0);
  const count = new Map<string, number>();
  for (const id of keep) {
    const dom = byId.get(id)?.domain;
    if (dom) count.set(dom, (count.get(dom) ?? 0) + 1);
  }
  const ranked = rank(all, ctx);
  for (const { activity: a } of ranked) {
    if (plan.length >= cap) break;
    if (plan.includes(a.id)) continue;
    if (used + a.minutes > budget) continue;
    if ((count.get(a.domain) ?? 0) >= perDomain) continue;
    plan.push(a.id);
    used += a.minutes;
    count.set(a.domain, (count.get(a.domain) ?? 0) + 1);
  }
  if (!plan.length && ranked.length) {
    const shortest = ranked.reduce((best, item) =>
      item.activity.minutes < best.activity.minutes ? item : best,
    );
    if (shortest) plan.push(shortest.activity.id);
  }
  return plan;
}

export const planMinutes = (ids: string[], all: Activity[]) => {
  const byId = getActivityIndex(all);
  return ids.reduce((s, id) => s + (byId.get(id)?.minutes ?? 0), 0);
};

export type DayStat = { key: string; minutes: number; count: number };
export function weekStats(completions: Completion[], today: string): DayStat[] {
  const days = weekKeys(today).map((key) => ({ key, minutes: 0, count: 0 }));
  const byDate = new Map(days.map((day) => [day.key, day]));
  for (const completion of completions) {
    const day = byDate.get(completion.date);
    if (day) {
      day.minutes += completion.minutes;
      day.count++;
    }
  }
  return days;
}

const steps = [1, 3, 6, 10, 15];
export const skillNames = [
  "Not started",
  "Started",
  "Finding a rhythm",
  "Practised",
  "Steady",
  "Skilled",
];
export function skillStep(count: number): { step: number; name: string; toNext: number } {
  const step = steps.filter((s) => count >= s).length;
  return {
    step,
    name: skillNames[step] ?? "Skilled",
    toNext: step < steps.length ? (steps[step] ?? 0) - count : 0,
  };
}

export type Milestone = {
  id: string;
  title: string;
  detail: string;
  symbol: string;
  earned: boolean;
};
export function milestones(completions: Completion[], reviews: number, today: string): Milestone[] {
  const { dates: days, countByDomain: perArea, xp } = getCompletionHistory(completions);
  let returned = false;
  for (let i = 1; i < days.length; i++) {
    const prev = days[i - 1];
    const cur = days[i];
    if (prev && cur && daysBetween(prev, cur) >= 5) returned = true;
  }
  let best = 0;
  for (const count of perArea.values()) best = Math.max(best, count);
  const lvl = levelFor(xp).level;
  const m = (
    id: string,
    title: string,
    detail: string,
    symbol: string,
    earned: boolean,
  ): Milestone => ({ id, title, detail, symbol, earned });
  return [
    m("first", "First step", "Finish your first activity", "flag", completions.length >= 1),
    m("ten", "Ten done", "Finish ten activities", "checkmark.circle", completions.length >= 10),
    m("areas", "Wide view", "Practise three different areas", "square.grid.2x2", perArea.size >= 3),
    m(
      "week",
      "Seven active days",
      "Be active on seven different days",
      "calendar",
      days.length >= 7,
    ),
    m("back", "Came back", "Return after five or more days away", "arrow.uturn.backward", returned),
    m("skill", "Practised", "Do six sessions in one area", "star", best >= 6),
    m("review", "Looked back", "Finish a weekly review", "book", reviews >= 1),
    m("level3", "Level 3", "Reach level 3", "trophy", lvl >= 3),
    m("level5", "Level 5", "Reach level 5", "rosette", lvl >= 5),
    m(
      "run",
      "Steady run",
      "Keep a ten-day run going, rest days included",
      "flame",
      completionStreak(completions, today) >= 10,
    ),
  ];
}
