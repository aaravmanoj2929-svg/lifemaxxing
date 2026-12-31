import { describe, expect, test } from "bun:test";

import { library } from "./activities";
import { streak } from "./engine";
import {
  buildSampleWeekStats,
  filterStoryExplore,
  formatDemoClock,
  getStorySampleActivities,
  INITIAL_STORY_PROGRESS,
  isStorySlideUnlocked,
  STORY_SAMPLE_IDS,
  STORY_SLIDES,
  STORY_SWAP_ID,
} from "./onboarding-story";

describe("onboarding story real library grounding", () => {
  test("resolves the 3 real study activities and a distinct swap candidate from the catalog", () => {
    const { steps, swapCandidate } = getStorySampleActivities(library);
    expect(steps.map((a) => a.id)).toEqual([...STORY_SAMPLE_IDS]);
    expect(swapCandidate?.id).toBe(STORY_SWAP_ID);
    expect(steps.some((s) => s.id === swapCandidate?.id)).toBe(false);
    for (const s of steps) {
      expect(s.domain).toBe("academics");
      expect(s.minutes).toBeGreaterThan(0);
    }
  });

  test("filters explore preview items honestly against the real catalog", () => {
    expect(filterStoryExplore(library, "all", 3)).toHaveLength(3);
    const quick = filterStoryExplore(library, "quick", 5);
    expect(quick.length).toBeGreaterThan(0);
    expect(quick.every((a) => a.minutes <= 10)).toBe(true);

    const study = filterStoryExplore(library, "study", 5);
    expect(study.length).toBeGreaterThan(0);
    expect(study.every((a) => a.domain === "academics")).toBe(true);

    const focus = filterStoryExplore(library, "focus", 5);
    expect(focus.length).toBeGreaterThan(0);
    expect(focus.every((a) => a.domain === "focus")).toBe(true);
  });
});

describe("onboarding story unlock gating", () => {
  test("locks every interactive slide until its demo action is completed, while final setup is always open", () => {
    for (let i = 0; i < STORY_SLIDES.length - 1; i++) {
      expect(isStorySlideUnlocked(i, INITIAL_STORY_PROGRESS)).toBe(false);
    }
    expect(isStorySlideUnlocked(STORY_SLIDES.length - 1, INITIAL_STORY_PROGRESS)).toBe(true);

    expect(isStorySlideUnlocked(0, { ...INITIAL_STORY_PROGRESS, problemTapped: true })).toBe(true);
    expect(isStorySlideUnlocked(1, { ...INITIAL_STORY_PROGRESS, splitDone: true })).toBe(true);
    expect(isStorySlideUnlocked(2, { ...INITIAL_STORY_PROGRESS, todayConfirmed: true })).toBe(true);
    expect(isStorySlideUnlocked(3, { ...INITIAL_STORY_PROGRESS, demoCheckedId: "ac-cards" })).toBe(true);
    expect(isStorySlideUnlocked(4, { ...INITIAL_STORY_PROGRESS, demoSwapped: true })).toBe(true);
    expect(isStorySlideUnlocked(5, { ...INITIAL_STORY_PROGRESS, chapterRevealed: true })).toBe(true);
    expect(isStorySlideUnlocked(6, { ...INITIAL_STORY_PROGRESS, exploreFilterTapped: true })).toBe(true);
    expect(isStorySlideUnlocked(7, { ...INITIAL_STORY_PROGRESS, pomodoroTapped: true })).toBe(true);
  });
});

describe("onboarding story sample progress helpers", () => {
  test("sample week stats include an intentional rest day that preserves the forgiving run", () => {
    const today = "2026-12-18"; // Friday
    const stats = buildSampleWeekStats(today);
    expect(stats).toHaveLength(7);
    expect(stats.some((d) => d.count === 0 && d.key < today)).toBe(true);
    const activeDates = stats.filter((d) => d.count > 0).map((d) => d.key);
    expect(streak(activeDates, today, 2)).toBeGreaterThanOrEqual(4);
  });

  test("formats the Pomodoro demo clock cleanly", () => {
    expect(formatDemoClock(25 * 60)).toBe("25:00");
    expect(formatDemoClock(65)).toBe("01:05");
    expect(formatDemoClock(-4)).toBe("00:00");
  });
});
