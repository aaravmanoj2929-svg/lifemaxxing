import { describe, expect, test } from "bun:test";

import {
  dedupeLinkedCompletions,
  formatChapterLabel,
  getChapterKeepsakes,
  getGoalChapterState,
  resolveGoalIdForDomain,
} from "./chapters";
import { addDays, rank, type Ctx } from "./engine";
import {
  QUICK_TIME_OPTIONS,
  filterByMinutes,
  getRecentTryAgain,
  getRelevantCollections,
  getShortTrueReason,
} from "./explore-features";
import { getBadgesWithProgress, getFreshStartOffer, getNextThreeBadges, pickDailyThree, pickWeeklySideQuest } from "./rewards";
import type { Activity, Completion, Exam, Goal, Prefs } from "./types";

const makeGoal = (over: Partial<Goal> = {}): Goal => ({
  id: "g1",
  title: "Prepare for chemistry",
  domain: "academics",
  outcome: "Complete mock papers",
  nextAction: "Timed section",
  perWeek: 4,
  reviewDate: "2026-12-30",
  status: "active",
  chapterLength: 10,
  ...over,
});

const makeCompletion = (i: number, over: Partial<Completion> = {}): Completion => ({
  id: `c-${i}`,
  activityId: `a-${i}`,
  title: `Task ${i}`,
  domain: "academics",
  minutes: 15,
  xp: 20,
  date: addDays("2026-12-01", i),
  at: 1000 + i * 100,
  goalId: "g1",
  ...over,
});

const makeAct = (id: string, domain: string, minutes: number, effort: 1 | 2 | 3 = 1): Activity => ({
  id,
  domain,
  title: `Act ${id}`,
  minutes,
  effort,
  levels: ["new", "building"],
  benefit: "",
  steps: [],
  resources: [],
  done: "",
});

const basePrefs = (over: Partial<Prefs> = {}): Prefs => ({
  name: "Alex",
  ageBand: "",
  lifeStage: "",
  studyFocus: [],
  domains: ["academics", "fitness", "sleep", "hobbies"],
  primary: "academics",
  secondary: ["fitness"],
  levels: {},
  dailyMinutes: 60,
  sessionMinutes: 20,
  sessionsPerWeek: 5,
  effort: 2,
  pace: 3,
  emphasis: {},
  varies: false,
  weekendDiffers: false,
  weekendMinutes: 30,
  taskStyle: "timed",
  showAllActivities: false,
  motivations: [],
  obstacles: [],
  archetype: "generalist",
  theme: "universal",
  appearance: "system",
  glass: "regular",
  accent: "theme",
  density: "expressive",
  reduceMotion: false,
  largerText: false,
  reduceTransparency: false,
  lowClutter: false,
  streaks: true,
  restDays: 2,
  paused: false,
  gameFeatures: true,
  modules: [],
  ...over,
});

describe("chapter map counting, deduplication, and undo", () => {
  test("formats exact chapter and step labels from linked completions", () => {
    const goal = makeGoal({ chapterLength: 10 });
    expect(formatChapterLabel(getGoalChapterState(goal, []))).toBe("Chapter 1 · step 0 of 10");

    const four = [0, 1, 2, 3].map((i) => makeCompletion(i));
    const state4 = getGoalChapterState(goal, four);
    expect(formatChapterLabel(state4)).toBe("Chapter 1 · step 4 of 10");
    expect(state4.completedChapters).toBe(0);
    expect(getChapterKeepsakes([goal], four)).toHaveLength(0);
  });

  test("never counts duplicate ids or duplicate tool sources twice", () => {
    const goal = makeGoal({ chapterLength: 10 });
    const list: Completion[] = [
      makeCompletion(1, { id: "dup-id" }),
      makeCompletion(2, { id: "dup-id" }),
      makeCompletion(3, { id: "s1", source: { kind: "study", id: "block-1" } }),
      makeCompletion(4, { id: "s2", source: { kind: "study", id: "block-1" } }),
      makeCompletion(5, { id: "other-goal", goalId: "g2" }),
    ];
    const deduped = dedupeLinkedCompletions(list, "g1");
    expect(deduped).toHaveLength(2);
    expect(formatChapterLabel(getGoalChapterState(goal, list))).toBe("Chapter 1 · step 2 of 10");
  });

  test("finishing a chapter creates a keepsake card and undo removes it cleanly", () => {
    const goal = makeGoal({ chapterLength: 10 });
    const ten = Array.from({ length: 10 }, (_, i) => makeCompletion(i));

    const doneState = getGoalChapterState(goal, ten);
    expect(doneState.chapterNumber).toBe(2);
    expect(doneState.stepInChapter).toBe(0);
    expect(doneState.completedChapters).toBe(1);

    const keepsakes = getChapterKeepsakes([goal], ten);
    expect(keepsakes).toHaveLength(1);
    expect(keepsakes[0].chapterNumber).toBe(1);
    expect(keepsakes[0].steps).toBe(10);
    expect(keepsakes[0].goalTitle).toBe("Prepare for chemistry");

    // Undo the 10th completion -> steps back to 9 of 10 and removes the keepsake.
    const undone = ten.slice(0, 9);
    const undoneState = getGoalChapterState(goal, undone);
    expect(formatChapterLabel(undoneState)).toBe("Chapter 1 · step 9 of 10");
    expect(undoneState.completedChapters).toBe(0);
    expect(getChapterKeepsakes([goal], undone)).toHaveLength(0);
  });

  test("adjusting chapter length to 5 or 20 preserves every completion", () => {
    const seven = Array.from({ length: 7 }, (_, i) => makeCompletion(i));
    const len5 = getGoalChapterState(makeGoal({ chapterLength: 5 }), seven);
    expect(formatChapterLabel(len5)).toBe("Chapter 2 · step 2 of 5");
    expect(getChapterKeepsakes([makeGoal({ chapterLength: 5 })], seven)).toHaveLength(1);

    const len20 = getGoalChapterState(makeGoal({ chapterLength: 20 }), seven);
    expect(formatChapterLabel(len20)).toBe("Chapter 1 · step 7 of 20");
    expect(getChapterKeepsakes([makeGoal({ chapterLength: 20 })], seven)).toHaveLength(0);
  });

  test("resolves matching active goal id for a domain and ignores paused goals", () => {
    const paused = makeGoal({ id: "p", domain: "academics", status: "paused" });
    const active = makeGoal({ id: "a", domain: "academics", status: "active" });
    expect(resolveGoalIdForDomain([paused, active], "academics")).toBe("a");
    expect(resolveGoalIdForDomain([paused], "academics")).toBeUndefined();
  });
});

describe("explore time filters, collections, Try again, and feedback", () => {
  const pool: Activity[] = [
    makeAct("ac5", "academics", 5, 1),
    makeAct("ac15", "academics", 15, 2),
    makeAct("ac30", "academics", 30, 3),
    makeAct("fi10", "fitness", 10, 2),
    makeAct("fi20", "fitness", 20, 2),
    makeAct("sl5", "sleep", 5, 1),
    makeAct("hb15", "hobbies", 15, 1),
  ];

  test("filters tasks cleanly for 5, 15, and 30 minutes", () => {
    expect([...QUICK_TIME_OPTIONS]).toEqual([5, 15, 30]);
    expect(filterByMinutes(pool, 5).map((a) => a.id)).toEqual(["ac5", "sl5"]);
    expect(filterByMinutes(pool, 15).every((a) => a.minutes <= 15)).toBe(true);
    expect(filterByMinutes(pool, 30)).toHaveLength(pool.length);
  });

  test("shows Exam week, Wind down, and Get moving only when relevant", () => {
    const exam: Exam = { id: "e1", subject: "Bio", date: "2026-12-25", topics: [] };

    const studentNoFitness = getRelevantCollections({
      activities: pool,
      prefs: basePrefs({ domains: ["academics"], primary: "academics" }),
      goals: [],
      exams: [exam],
      today: "2026-12-18",
      hour: 10,
    });
    expect(studentNoFitness.map((c) => c.id)).toEqual(["exam-week"]);

    const eveningRunner = getRelevantCollections({
      activities: pool,
      prefs: basePrefs({ domains: ["fitness"], primary: "fitness" }),
      goals: [],
      exams: [],
      today: "2026-12-18",
      hour: 20,
    });
    expect(eveningRunner.map((c) => c.id)).toEqual(["wind-down", "get-moving"]);
  });

  test("deduplicates Try again newest first and skips blocked tasks", () => {
    const comps = [
      makeCompletion(1, { activityId: "ac5", at: 100 }),
      makeCompletion(2, { activityId: "fi10", at: 300 }),
      makeCompletion(3, { activityId: "ac5", at: 500 }),
      makeCompletion(4, { activityId: "sl5", at: 400 }),
    ];
    expect(getRecentTryAgain(pool, comps, new Set(["sl5"])).map((a) => a.id)).toEqual(["ac5", "fi10"]);
  });

  test("More like this boosts matching domain, while Not for me and Too hard exclude items", () => {
    const baseCtx: Ctx = {
      prefs: basePrefs({ domains: ["academics", "hobbies"], primary: "academics" }),
      completions: [],
      favourites: [],
      dismissed: ["ac15"],
      tooHard: ["ac30"],
      moreLikeThis: ["hb15"],
      today: "2026-12-18",
      domainName: (id) => id,
    };
    const ranked = rank(pool, baseCtx);
    expect(ranked.some((r) => r.activity.id === "ac15")).toBe(false);
    expect(ranked.some((r) => r.activity.id === "ac30")).toBe(false);
    const hb = ranked.find((r) => r.activity.id === "hb15");
    expect(hb).toBeDefined();
    expect(getShortTrueReason(hb!, baseCtx.prefs, (id) => id, { moreLikeThisIds: ["hb15"] })).toBe("Similar to one you liked.");
  });
});

describe("rewards: badges, daily three, weekly side quest, and fresh start", () => {
  const today = "2026-12-18";

  test("badges show real milestone progress and next three selects closest unearned", () => {
    const comps = [
      makeCompletion(1, { domain: "academics", date: addDays(today, -1) }),
      makeCompletion(2, { domain: "fitness", date: today }),
    ];
    const badges = getBadgesWithProgress(comps, 0, today, 0);
    expect(badges.find((b) => b.id === "first")?.earned).toBe(true);
    expect(badges.find((b) => b.id === "areas")?.current).toBe(2);
    expect(badges.find((b) => b.id === "areas")?.target).toBe(3);

    const next3 = getNextThreeBadges(badges);
    expect(next3).toHaveLength(3);
    expect(next3.every((b) => !b.earned)).toBe(true);
    // Wide view is 2/3 (~67%), should be at the front.
    expect(next3[0].id).toBe("areas");
  });

  test("Daily three chooses Easy, Main, and Fun within daily time without duplicates", () => {
    const easy = makeAct("sl5", "sleep", 5, 1);
    const main = makeAct("ac20", "academics", 20, 2);
    const fun = makeAct("hb15", "hobbies", 15, 1);
    const tooLong = makeAct("ac90", "academics", 90, 3);
    const prefs = basePrefs({ dailyMinutes: 45, primary: "academics" });
    const ctx: Ctx = { prefs, completions: [], favourites: [], dismissed: [], today, domainName: (id) => id };
    const ranked = rank([easy, main, fun, tooLong], ctx);
    const three = pickDailyThree([easy, main, fun, tooLong], ranked, new Set(), prefs);

    expect(three.map((x) => x.slot)).toEqual(["easy", "main", "fun"]);
    expect(new Set(three.map((x) => x.activity.id)).size).toBe(3);
    expect(three.every((x) => x.activity.minutes <= 45)).toBe(true);
    expect(three.find((x) => x.slot === "main")?.activity.id).toBe("ac20");
    expect(three.find((x) => x.slot === "easy")?.activity.id).toBe("sl5");
    expect(three.find((x) => x.slot === "fun")?.activity.id).toBe("hb15");
  });

  test("weekly side quest picks outside today's plan and respects dismissal", () => {
    const a1 = makeAct("ac10", "academics", 10, 1);
    const side = makeAct("hb15", "hobbies", 15, 1);
    const prefs = basePrefs({ domains: ["academics", "hobbies"] });
    const ctx: Ctx = { prefs, completions: [], favourites: [], dismissed: [], today, domainName: (id) => id };
    const ranked = rank([a1, side], ctx);
    const q = pickWeeklySideQuest([a1, side], ranked, ["ac10"], ctx, null);
    expect(q?.activity.id).toBe("hb15");

    const dismissed = pickWeeklySideQuest([a1, side], ranked, ["ac10"], ctx, {
      weekStart: q!.weekStart,
      activityId: "hb15",
      dismissed: true,
    });
    expect(dismissed).toBeNull();
  });

  test("Fresh start triggers strictly at five or more full days away", () => {
    expect(getFreshStartOffer([], today)).toBeNull();
    expect(getFreshStartOffer([makeCompletion(1, { date: today })], today)).toBeNull();
    // 5 days earlier = 4 full missed days -> null
    expect(getFreshStartOffer([makeCompletion(1, { date: addDays(today, -5) })], today)).toBeNull();
    // 6 days earlier = 5 full missed days -> triggers
    expect(getFreshStartOffer([makeCompletion(1, { date: addDays(today, -6) })], today)).toEqual({
      missedDays: 5,
      lastDate: addDays(today, -6),
    });
    // Dismissed today -> null
    expect(getFreshStartOffer([makeCompletion(1, { date: addDays(today, -8) })], today, today)).toBeNull();
  });
});
