import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { library } from "../activities";
import { getLessonById, getLessonForActivity, getLessonForDomain, LESSONS } from "./data";
import {
  compareSavingsOptions,
  computeSavingsTimeline,
  computeSquatPose,
  formatCurrency,
  retentionCurvePoints,
  scoreRecallSelection,
} from "./math";
import { isLessonReviewed, markLessonReviewed, resetReviewedLessonsForTest } from "./store";

describe("interactive lessons registry and data", () => {
  test("every lesson maps to a real activity in the library and has complete stages", () => {
    expect(LESSONS.length).toBe(3);
    for (const lesson of LESSONS) {
      expect(getLessonById(lesson.id)?.id).toBe(lesson.id);
      expect(getLessonForDomain(lesson.domainId)?.id).toBe(lesson.id);
      expect(getLessonForActivity(lesson.activityId)?.id).toBe(lesson.id);
      expect(library.some((a) => a.id === lesson.activityId)).toBe(true);
      expect(lesson.seeSteps.length).toBeGreaterThanOrEqual(3);
      expect(lesson.checkQuestions.length).toBeGreaterThanOrEqual(2);
      for (const q of lesson.checkQuestions) {
        expect(q.options.some((o) => o.correct)).toBe(true);
        expect(q.options.some((o) => !o.correct)).toBe(true);
        for (const opt of q.options) {
          expect(opt.explanation.trim().length).toBeGreaterThan(10);
        }
      }
    }
  });

  test("returns undefined for areas and activities without a lesson", () => {
    expect(getLessonForDomain("sleep")).toBeUndefined();
    expect(getLessonForDomain("community")).toBeUndefined();
    expect(getLessonForActivity("ac-read")).toBeUndefined();
    expect(getLessonForActivity("non-existent")).toBeUndefined();
  });
});

describe("Money lesson math and currency formatting", () => {
  test("computes whole weeks rounded up and leftover amount", () => {
    const plan = computeSavingsTimeline(90, 20);
    expect(plan.weeks).toBe(5);
    expect(plan.totalSavedAtFinish).toBe(100);
    expect(plan.leftover).toBe(10);
    expect(plan.milestones[0].week).toBe(0);
    expect(plan.milestones[plan.milestones.length - 1].week).toBe(5);
  });

  test("compares two savings options cleanly", () => {
    const diff = compareSavingsOptions(
      { price: 120, weeklySaving: 15 },
      { price: 120, weeklySaving: 25 },
    );
    expect(diff.optionA.weeks).toBe(8);
    expect(diff.optionB.weeks).toBe(5);
    expect(diff.weeksSaved).toBe(3);
    expect(diff.fasterLabel).toContain("Option B finishes 3 weeks sooner.");
  });

  test("formats supported currencies cleanly", () => {
    expect(formatCurrency(120, "$")).toBe("$120");
    expect(formatCurrency(120, "£")).toBe("£120");
    expect(formatCurrency(120, "€")).toBe("€120");
  });
});

describe("Learning lesson curve and recall scoring", () => {
  test("self-testing curve holds higher than rereading after day 1", () => {
    expect(retentionCurvePoints("self-test", 3)).toBeGreaterThan(retentionCurvePoints("reread", 3));
    expect(retentionCurvePoints("self-test", 7)).toBeGreaterThan(retentionCurvePoints("reread", 7));
  });

  test("scores everyday item recall hits, misses, and extra picks accurately", () => {
    const lesson = getLessonById("learning-memory");
    expect(lesson?.id).toBe("learning-memory");
    if (!lesson || lesson.id !== "learning-memory") return;

    const result = scoreRecallSelection(lesson.recallItems, ["keys", "lemon", "spoon"]);
    expect(result.totalTargets).toBe(5);
    expect(result.hits.length).toBe(2);
    expect(result.missed.length).toBe(3);
    expect(result.extraPicks.map((i) => i.id)).toEqual(["spoon"]);
  });
});

describe("Movement squat pose interpolation", () => {
  test("interpolates hip, knee, and shoulder smoothly inside safe SVG bounds", () => {
    const stand = computeSquatPose(0);
    const half = computeSquatPose(50);
    const bottom = computeSquatPose(100);

    expect(bottom.hip.y).toBeGreaterThan(stand.hip.y);
    expect(bottom.hip.x).toBeLessThan(stand.hip.x);
    expect(half.hip.y).toBeGreaterThan(stand.hip.y);
    expect(half.hip.y).toBeLessThan(bottom.hip.y);
    expect(bottom.kneeOverToesOk).toBe(true);
    expect(bottom.backNeutral).toBe(true);
    expect(computeSquatPose(250).depth).toBe(100);
    expect(computeSquatPose(-40).depth).toBe(0);
  });
});

describe("Reviewed store isolation and Explore card cleanup", () => {
  test("markLessonReviewed tracks locally without importing completion/XP stores", () => {
    resetReviewedLessonsForTest();
    expect(isLessonReviewed("money-purchase")).toBe(false);
    markLessonReviewed("money-purchase");
    expect(isLessonReviewed("money-purchase")).toBe(true);

    const storeCode = readFileSync(resolve(import.meta.dir, "store.ts"), "utf8");
    expect(storeCode).not.toContain("addCompletion");
    expect(storeCode).not.toContain("recordLinkedCompletion");
    expect(storeCode).not.toContain("../store");
  });

  test("Explore area cards remove truncated Example text", () => {
    const explore = readFileSync(resolve(import.meta.dir, "../../app/(tabs)/explore/index.tsx"), "utf8");
    expect(explore).not.toContain("Example: {areaGuide.example}");
  });
});
