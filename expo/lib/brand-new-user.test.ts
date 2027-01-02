import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { goalDeadlineText } from "./chapters";
import { addDays, buildPlan, inferDomainsFromGoal, milestones } from "./engine";
import { GOAL_PRESETS } from "./onboarding-story";
import { getBadgesWithProgress } from "./rewards";
import { ctxFor, defaultPrefs, emptyProfile } from "./samples";
import { library } from "./activities";
import { layoutLabel } from "./words";

const today = "2026-12-18";

describe("brand-new user journey", () => {
  test("empty user profile has no fake goals, completions, or example name", () => {
    const me = emptyProfile("me", defaultPrefs());
    expect(me.id).toBe("me");
    expect(me.sample).toBe(false);
    expect(me.prefs.name).toBe("");
    expect(me.goals).toEqual([]);
    expect(me.completions).toEqual([]);
    expect(me.plan).toEqual({});
    expect(me.prefs.domains).toEqual([]);
  });

  test("tapping an example goal produces a realistic first step with optional empty name", () => {
    for (const preset of GOAL_PRESETS) {
      const domains = inferDomainsFromGoal(preset.goalText);
      const prefs = {
        ...defaultPrefs(),
        name: "", // optional
        domains,
        primary: domains[0],
        secondary: domains.slice(1),
        dailyMinutes: 25,
        sessionMinutes: 15,
      };
      const me = emptyProfile("me", prefs);
      const planIds = buildPlan(library, ctxFor(me, today));
      expect(planIds.length).toBeGreaterThan(0);
      const first = library.find((a) => a.id === planIds[0]);
      expect(first).toBeDefined();
      expect(first!.minutes).toBeLessThanOrEqual(25);
    }
  });

  test("skipOnboarding always lands on the user's own empty profile, never a sample profile", () => {
    const storeCode = readFileSync(resolve(import.meta.dir, "store.ts"), "utf8");
    const skipFnMatch = storeCode.match(/export function skipOnboarding\(\)\s*\{[\s\S]*?\n\}/);
    expect(skipFnMatch).not.toBeNull();
    const skipFn = skipFnMatch![0];
    expect(skipFn).toContain('activeId: "me"');
    expect(skipFn).toContain('emptyProfile("me"');
    expect(skipFn).not.toContain('"scholar"');
  });

  test("optional goal deadline formats days left clearly", () => {
    expect(goalDeadlineText(undefined, today)).toBeNull();
    expect(goalDeadlineText("", today)).toBeNull();
    expect(goalDeadlineText("invalid", today)).toBeNull();
    expect(goalDeadlineText(addDays(today, 12), today)).toBe("12 days left");
    expect(goalDeadlineText(addDays(today, 1), today)).toBe("1 day left");
    expect(goalDeadlineText(today, today)).toBe("Due today");
    expect(goalDeadlineText(addDays(today, -1), today)).toBe("1 day past");
    expect(goalDeadlineText(addDays(today, -4), today)).toBe("4 days past");
  });

  test("plain language uses streak for active days and avoids archetype labels", () => {
    const ms = milestones([], 0, today);
    const streakMilestone = ms.find((m) => m.id === "run");
    expect(streakMilestone?.title).toBe("Steady streak");
    expect(streakMilestone?.detail.toLowerCase()).toContain("streak");
    expect(streakMilestone?.detail.toLowerCase()).not.toContain("run");

    const badges = getBadgesWithProgress([], 0, today, 0);
    const streakBadge = badges.find((b) => b.id === "run");
    expect(streakBadge?.title).toBe("Steady streak");
    expect(streakBadge?.detail.toLowerCase()).toContain("streak");
    expect(streakBadge?.detail.toLowerCase()).not.toContain("run");

    for (const label of Object.values(layoutLabel)) {
      expect(label).not.toContain("The ");
      expect(label.toLowerCase()).not.toContain("archetype");
    }
  });

  test("onboarding has 5 focused screens with promise, never blocks Next, and Progress has no duplicate focus timer", () => {
    const onboarding = readFileSync(resolve(import.meta.dir, "../app/onboarding.tsx"), "utf8");
    expect(onboarding).toContain("Turn your goal into one small step you can do today.");
    expect(onboarding).toContain('"explore-tools"');
    expect(onboarding).toContain('"ai"');
    expect(onboarding).toContain('"setup"');
    expect(onboarding).toContain('"first-step"');
    expect(onboarding).toContain("unlocked");
    expect(onboarding).not.toContain("isStorySlideUnlocked");

    const progress = readFileSync(resolve(import.meta.dir, "../app/(tabs)/progress/index.tsx"), "utf8");
    expect(progress).not.toContain("pomodoroSeconds");
    expect(progress).not.toContain("Pomodoro focus");
    expect(progress).toContain("Open focus timer in Study room");
  });
});
