import { describe, expect, test } from "bun:test";

import { library } from "./activities";
import { streak } from "./engine";
import {
  buildSampleWeekStats,
  filterStoryExplore,
  formatDemoClock,
  GENERAL_PRESET,
  getGoalPreset,
  getStorySampleActivities,
  GOAL_PRESETS,
  INITIAL_STORY_PROGRESS,
  isStorySlideUnlocked,
  PAGE1_EXPLANATION,
  splitWords,
  STORY_SAMPLE_IDS,
  STORY_SLIDES,
  STORY_SWAP_ID,
  TYPEWRITER_GOALS,
} from "./onboarding-story";

describe("onboarding story real library grounding", () => {
  test("resolves the 3 real study activities and a distinct swap candidate by default", () => {
    const { steps, swapCandidate, preset } = getStorySampleActivities(library, "exams");
    expect(preset.id).toBe("exams");
    expect(steps.map((a) => a.id)).toEqual([...STORY_SAMPLE_IDS]);
    expect(swapCandidate?.id).toBe(STORY_SWAP_ID);
    expect(steps.some((s) => s.id === swapCandidate?.id)).toBe(false);
  });

  test("every selectable goal preset and the general fallback resolve 3 real activities with real steps", () => {
    for (const option of [...GOAL_PRESETS, GENERAL_PRESET]) {
      const id = option.id === "general" ? null : option.id;
      const { steps, swapCandidate, preset } = getStorySampleActivities(library, id);
      expect(preset.id).toBe(option.id);
      expect(steps).toHaveLength(3);
      expect(swapCandidate).toBeDefined();
      expect(steps.some((s) => s.id === swapCandidate?.id)).toBe(false);
      for (const act of steps) {
        expect(act.minutes).toBeGreaterThan(0);
        expect(act.steps.length).toBeGreaterThan(0);
      }
    }
    expect(getGoalPreset(null).id).toBe("general");
  });

  test("typewriter sequence starts with Revise for exams and covers financial and physical goals", () => {
    expect(TYPEWRITER_GOALS[0]).toBe("Revise for exams");
    expect(TYPEWRITER_GOALS).toContain("Make better financial decisions");
    expect(TYPEWRITER_GOALS).toContain("Improve my physical body");
    expect(splitWords(PAGE1_EXPLANATION).length).toBeGreaterThan(5);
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
  test("locks interactive slides until done, while Page 7 (Explore) and final setup are always open", () => {
    expect(isStorySlideUnlocked(0, INITIAL_STORY_PROGRESS)).toBe(false);
    expect(isStorySlideUnlocked(1, INITIAL_STORY_PROGRESS)).toBe(false);
    expect(isStorySlideUnlocked(2, INITIAL_STORY_PROGRESS)).toBe(false);
    expect(isStorySlideUnlocked(3, INITIAL_STORY_PROGRESS)).toBe(false);
    expect(isStorySlideUnlocked(4, INITIAL_STORY_PROGRESS)).toBe(false);
    expect(isStorySlideUnlocked(5, INITIAL_STORY_PROGRESS)).toBe(false);
    expect(isStorySlideUnlocked(6, INITIAL_STORY_PROGRESS)).toBe(true); // Page 7 Explore: no selection required
    expect(isStorySlideUnlocked(7, INITIAL_STORY_PROGRESS)).toBe(false);
    expect(isStorySlideUnlocked(8, INITIAL_STORY_PROGRESS)).toBe(true);

    expect(isStorySlideUnlocked(0, { ...INITIAL_STORY_PROGRESS, typewriterDone: true })).toBe(true);
    expect(isStorySlideUnlocked(1, { ...INITIAL_STORY_PROGRESS, splitDone: true })).toBe(true);
    expect(isStorySlideUnlocked(2, { ...INITIAL_STORY_PROGRESS, todayConfirmed: true })).toBe(true);
    expect(isStorySlideUnlocked(3, { ...INITIAL_STORY_PROGRESS, demoCheckedId: "ac-cards" })).toBe(true);
    expect(isStorySlideUnlocked(4, { ...INITIAL_STORY_PROGRESS, demoSwapped: true })).toBe(true);
    expect(isStorySlideUnlocked(5, { ...INITIAL_STORY_PROGRESS, chapterRevealed: true })).toBe(true);
    expect(isStorySlideUnlocked(7, { ...INITIAL_STORY_PROGRESS, pomodoroTapped: true })).toBe(true);
    expect(STORY_SLIDES).toHaveLength(9);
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
