import { describe, expect, test } from "bun:test";

import { addDays, buildPlan, findSwapCandidate, getReturnOffer, inferDomainsFromGoal, isActivityRelevant, levelFor, planMinutes, rank, streak, xpFor, type Ctx } from "./engine";
import type { Activity, Completion, Prefs } from "./types";

const act = (id: string, domain: string, minutes: number, effort: 1 | 2 | 3 = 1): Activity => ({
  id, domain, title: id, minutes, effort, levels: ["new", "building"], benefit: "", steps: [], resources: [], done: "",
});
const all = [act("a1", "academics", 10), act("a2", "academics", 20), act("a3", "academics", 45, 2), act("f1", "fitness", 15), act("f2", "fitness", 30, 2), act("c1", "creativity", 25)];
const prefs = (over: Partial<Prefs> = {}): Prefs => ({
  name: "", ageBand: "", domains: ["academics", "fitness"], primary: "academics", secondary: ["fitness"], levels: {},
  dailyMinutes: 60, sessionMinutes: 30, sessionsPerWeek: 5, effort: 2, pace: 3, emphasis: {}, varies: false, weekendDiffers: false, weekendMinutes: 30, taskStyle: "timed", showAllActivities: false, lifeStage: "", studyFocus: [], motivations: [], obstacles: [],
  archetype: "scholar", theme: "editorial", appearance: "system", glass: "regular", accent: "theme", density: "expressive",
  reduceMotion: false, largerText: false, reduceTransparency: false, lowClutter: false, streaks: true, restDays: 2, paused: false, modules: [],
  ...over,
});
const ctx = (over: Partial<Prefs> = {}): Ctx => ({ prefs: prefs(over), completions: [], favourites: [], dismissed: [], today: "2026-12-18", domainName: (id) => id });

describe("xp and levels", () => {
  test("xp grows with minutes and effort, and is never earned for nothing", () => {
    expect(xpFor(10, 1)).toBe(13);
    expect(xpFor(30, 2)).toBe(35);
    expect(xpFor(30, 3)).toBeGreaterThan(xpFor(30, 1));
  });
  test("levels start at 0, 100, 300, 600 XP", () => {
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(300).level).toBe(3);
    expect(levelFor(650)).toEqual({ level: 4, into: 50, span: 400 });
  });
});

describe("forgiving streak", () => {
  const t = "2026-12-18";
  test("rest days do not break a run", () => {
    expect(streak([addDays(t, -1), addDays(t, -2), addDays(t, -4)], t, 2)).toBe(3);
  });
  test("today not done yet does not break it", () => {
    expect(streak([addDays(t, -1)], t, 2)).toBe(1);
  });
  test("a gap longer than the rest allowance starts a new run", () => {
    expect(streak([t, addDays(t, -4)], t, 2)).toBe(1);
  });
});

describe("recommendations", () => {
  test("only chosen areas are suggested, main focus first", () => {
    const r = rank(all, ctx());
    expect(r.some((s) => s.activity.domain === "creativity")).toBe(false);
    expect(r[0].activity.domain).toBe("academics");
    expect(r[0].reason).toContain("Suggested because");
  });
  test("the plan never exceeds the daily minutes", () => {
    for (const m of [10, 25, 60, 120]) {
      const plan = buildPlan(all, ctx({ dailyMinutes: m }));
      expect(planMinutes(plan, all)).toBeLessThanOrEqual(m);
      expect(plan.length).toBeGreaterThan(0);
    }
  });
  test("less time means a shorter plan", () => {
    const long = buildPlan(all, ctx({ dailyMinutes: 90 }));
    const short = buildPlan(all, ctx({ dailyMinutes: 15 }));
    expect(short.length).toBeLessThan(long.length);
  });
  test("a lighter day halves the minutes and keeps at most two", () => {
    const plan = buildPlan(all, ctx({ dailyMinutes: 60 }), { lighter: true });
    expect(plan.length).toBeLessThanOrEqual(2);
    expect(planMinutes(plan, all)).toBeLessThanOrEqual(30);
  });
  test("dismissed activities never come back", () => {
    const c = { ...ctx(), dismissed: ["a1"] };
    expect(rank(all, c).some((s) => s.activity.id === "a1")).toBe(false);
  });
  test("student relevance hides unselected adult domains by default", () => {
    const finance = act("money", "finance", 15);
    const student = prefs({ lifeStage: "school", domains: ["academics"] });
    expect(isActivityRelevant(finance, student)).toBe(false);
    expect(isActivityRelevant(finance, { ...student, showAllActivities: true })).toBe(true);
  });
});

describe("goal-driven first day", () => {
  test("maps common goals to matching domains and adds a companion when only one matches", () => {
    expect(inferDomainsFromGoal("Feel ready for my exams without burnout")).toEqual(["academics", "wellbeing"]);
    expect(inferDomainsFromGoal("Train for a 5k run and build strength")).toEqual(["fitness", "focus"]);
    expect(inferDomainsFromGoal("Sleep on time and wind down")).toEqual(["sleep", "focus"]);
    expect(inferDomainsFromGoal("Sleep better and wind down earlier")[0]).toBe("sleep");
    expect(inferDomainsFromGoal("Save money with a simple budget")).toEqual(["finance", "focus"]);
  });
  test("falls back to balanced starter areas for vague or empty goals", () => {
    expect(inferDomainsFromGoal("")).toEqual(["growth", "focus", "wellbeing"]);
    expect(inferDomainsFromGoal("   ")).toEqual(["growth", "focus", "wellbeing"]);
    expect(inferDomainsFromGoal("xyzzy")).toEqual(["growth", "focus", "wellbeing"]);
  });
  test("builds a non-empty relevant first day inside the chosen time budget", () => {
    const domains = inferDomainsFromGoal("Study for my math exam");
    for (const dailyMinutes of [10, 30, 60]) {
      const plan = buildPlan(all, ctx({ domains, primary: domains[0], secondary: domains.slice(1), dailyMinutes }));
      expect(plan.length).toBeGreaterThan(0);
      expect(planMinutes(plan, all)).toBeLessThanOrEqual(dailyMinutes);
      expect(plan.some((id) => all.find((a) => a.id === id)?.domain === "academics")).toBe(true);
    }
  });
});

describe("task swap", () => {
  test("skips items already in the plan and completed today, preferring similar length", () => {
    const swap = findSwapCandidate(all, ctx({ dailyMinutes: 60 }), ["a1", "f1"], "a1", { doneTodayIds: ["a2"] });
    expect(swap?.activity.id).toBe("f2");
  });
  test("cycles past excluded candidates and gracefully relaxes exclusions when exhausted", () => {
    const first = findSwapCandidate(all, ctx({ dailyMinutes: 60 }), ["a1", "f1"], "a1");
    expect(first).toBeDefined();
    const second = findSwapCandidate(all, ctx({ dailyMinutes: 60 }), ["a1", "f1"], "a1", { exclude: [first!.activity.id] });
    expect(second).toBeDefined();
    expect(second!.activity.id).not.toBe(first!.activity.id);

    const exhausted = findSwapCandidate(all, ctx({ dailyMinutes: 60 }), ["a1", "f1"], "a1", {
      exclude: ["a2", "a3", "f2"],
    });
    expect(exhausted).toBeDefined();
    expect(["a1", "f1"]).not.toContain(exhausted!.activity.id);
  });
  test("respects lifeStage relevance when swapping", () => {
    const pool = [...all, act("money", "finance", 15)];
    const swap = findSwapCandidate(pool, ctx({ lifeStage: "school", domains: ["academics"], primary: "academics", dailyMinutes: 60 }), ["a1"], "a1");
    expect(swap?.activity.domain).not.toBe("finance");
  });
});

describe("guilt-free return offer", () => {
  const t = "2026-12-18";
  const doneOn = (date: string): Completion => ({
    id: `c-${date}`, activityId: "a1", title: "a1", domain: "academics", minutes: 10, xp: 13, date, at: 0,
  });
  test("never fires for brand-new profiles, active users, or within rest days", () => {
    expect(getReturnOffer([], t, 2)).toBeNull();
    expect(getReturnOffer([doneOn(t)], t, 2)).toBeNull();
    expect(getReturnOffer([doneOn(addDays(t, -1))], t, 2)).toBeNull();
    expect(getReturnOffer([doneOn(addDays(t, -2))], t, 2)).toBeNull();
  });
  test("triggers after missing past the rest allowance and hides once dismissed today", () => {
    const offer = getReturnOffer([doneOn(addDays(t, -5))], t, 2);
    expect(offer).toEqual({ missedDays: 4, lastDate: addDays(t, -5) });
    expect(getReturnOffer([doneOn(addDays(t, -5))], t, 2, t)).toBeNull();
    expect(getReturnOffer([doneOn(addDays(t, -5))], t, 2, addDays(t, -1))).toEqual({ missedDays: 4, lastDate: addDays(t, -5) });
  });
  test("respects zero restDays with a minimum two-day threshold", () => {
    expect(getReturnOffer([doneOn(addDays(t, -1))], t, 0)).toBeNull();
    expect(getReturnOffer([doneOn(addDays(t, -2))], t, 0)).toEqual({ missedDays: 1, lastDate: addDays(t, -2) });
  });
});

