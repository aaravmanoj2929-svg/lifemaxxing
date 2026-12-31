import { describe, expect, test } from "bun:test";

import { addDays, buildPlan, isActivityRelevant, levelFor, planMinutes, rank, streak, xpFor, type Ctx } from "./engine";
import type { Activity, Prefs } from "./types";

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
