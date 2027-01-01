import { describe, expect, test } from "bun:test";

import { library } from "./activities";
import {
  ALL_ACTIVITY_GUIDES,
  AREA_GUIDES,
  formatClock,
  formatExerciseTarget,
  getActivityGuide,
  getAreaGuide,
  personalizeActivityGuide,
  scaleRepsForLevel,
} from "./activity-guide";
import { domains } from "./domains";
import type { Activity, Goal, Prefs } from "./types";

const basePrefs: Prefs = {
  name: "",
  ageBand: "",
  lifeStage: "university",
  studyFocus: [],
  domains: ["academics", "fitness", "sleep"],
  primary: "academics",
  secondary: ["fitness"],
  levels: { academics: "new", fitness: "building" },
  dailyMinutes: 15,
  sessionMinutes: 15,
  sessionsPerWeek: 4,
  effort: 2,
  pace: 2,
  emphasis: {},
  varies: false,
  weekendDiffers: false,
  weekendMinutes: 20,
  taskStyle: "checklist",
  showAllActivities: false,
  motivations: [],
  obstacles: [],
  archetype: "generalist",
  theme: "universal",
  appearance: "system",
  glass: "regular",
  accent: "theme",
  density: "minimal",
  reduceMotion: false,
  largerText: false,
  reduceTransparency: false,
  lowClutter: false,
  streaks: true,
  restDays: 1,
  paused: false,
  modules: [],
};

describe("area guides", () => {
  test("every built-in domain has one sentence explaining what it helps with and a concrete example", () => {
    expect(domains.length).toBe(15);
    for (const dom of domains) {
      expect(AREA_GUIDES[dom.id]).toBeDefined();
      const guide = getAreaGuide(dom, library.filter((a) => a.domain === dom.id));
      expect(guide.helpsWith.trim().length).toBeGreaterThan(20);
      expect(guide.example.trim().length).toBeGreaterThan(15);
    }
  });

  test("custom domain falls back cleanly without inventing fake content", () => {
    const customDomain = {
      id: "custom-1",
      name: "Gardening",
      short: "Gardening",
      symbol: "leaf" as const,
      android: "eco",
      blurb: "Tend herbs and potted plants.",
      includes: [],
      goals: [],
      custom: true,
    };
    const guide = getAreaGuide(customDomain, []);
    expect(guide.helpsWith).toBe("Tend herbs and potted plants.");
    expect(guide.example.length).toBeGreaterThan(10);
  });
});

describe("activity guide coverage and integrity", () => {
  test("every single built-in library activity has a dedicated guide", () => {
    expect(library.length).toBeGreaterThanOrEqual(90);
    const missing = library.filter((a) => !ALL_ACTIVITY_GUIDES[a.id]).map((a) => a.id);
    expect(missing).toEqual([]);
  });

  test("every guide has plain whatYouDo, honest whyItHelps, worked example, and per-step guidance", () => {
    for (const act of library) {
      const g = getActivityGuide(act);
      expect(g.whatYouDo.trim().length).toBeGreaterThan(10);
      expect(g.whyItHelps.trim().length).toBeGreaterThan(10);
      expect(g.example.trim().length).toBeGreaterThan(20);
      expect(g.stuckTip.trim().length).toBeGreaterThan(10);
      expect(g.easierVersion.trim().length).toBeGreaterThan(10);
      expect(g.stepHelp.length).toBe(act.steps.length);
      for (const sh of g.stepHelp) {
        expect(sh.stuckTip.trim().length).toBeGreaterThan(5);
        expect(sh.easier.trim().length).toBeGreaterThan(5);
      }
    }
  });

  test("fitness activities never default to breathing and every one has movement cards with safety notes", () => {
    const fitness = library.filter((a) => a.domain === "fitness");
    expect(fitness.length).toBeGreaterThan(0);
    for (const act of fitness) {
      const g = getActivityGuide(act);
      expect(g.interaction).toBe("movement");
      expect(g.exercises && g.exercises.length).toBeGreaterThan(0);
      expect(g.safetyNote && g.safetyNote.length).toBeGreaterThan(10);
      for (const ex of g.exercises ?? []) {
        expect(ex.safety.trim().length).toBeGreaterThan(5);
        expect(ex.reps != null || ex.durationSeconds != null).toBe(true);
      }
    }
  });

  test("breathing is used only where the task explicitly calls for it", () => {
    const breathActivities = library.filter((a) => getActivityGuide(a).interaction === "breath").map((a) => a.id);
    expect(breathActivities).toEqual(["we-breath"]);

    const sleepActivities = library.filter((a) => a.domain === "sleep");
    for (const act of sleepActivities) {
      const g = getActivityGuide(act);
      expect(g.interaction === "wind-down" || g.interaction === "planner").toBe(true);
    }
    expect(getActivityGuide(library.find((a) => a.id === "sl-wind")!).optionalBreathStep).toBe(true);
  });

  test("learning activities use recall, focus, or planner interactions", () => {
    const learning = library.filter((a) => a.domain === "academics");
    for (const act of learning) {
      const g = getActivityGuide(act);
      expect(["recall", "focus", "planner"]).toContain(g.interaction);
    }
  });

  test("custom fitness activity never defaults to breathing", () => {
    const customFitness: Activity = {
      id: "custom-squat",
      domain: "fitness",
      title: "Quick stair climb",
      minutes: 8,
      effort: 2,
      levels: ["new"],
      benefit: "Gets legs moving and heart rate up.",
      steps: ["Walk up two flights calmly.", "Walk back down carefully."],
      resources: [],
      done: "Two sets complete.",
      custom: true,
    };
    const g = getActivityGuide(customFitness);
    expect(g.interaction).toBe("movement");
    expect(g.exercises?.length).toBeGreaterThan(0);
  });
});

describe("personalization helpers", () => {
  test("scales reps by level and formats exercise targets cleanly", () => {
    expect(scaleRepsForLevel(8, "new")).toBe(6);
    expect(scaleRepsForLevel(8, "building")).toBe(8);
    expect(scaleRepsForLevel(8, "experienced")).toBe(10);

    expect(
      formatExerciseTarget(
        { id: "x", name: "Squats", figure: "squat", cue: "", reps: 8, rounds: 3, safety: "Stop if pain." },
        "new",
      ),
    ).toBe("3× 6 reps");

    expect(
      formatExerciseTarget(
        { id: "y", name: "Plank", figure: "plank", cue: "", durationSeconds: 90, safety: "Stop if pain." },
        "building",
      ),
    ).toBe("1m 30s");

    expect(formatClock(125)).toBe("02:05");
  });

  test("uses user's level, available time, subjects, and matching goal without guessing missing details", () => {
    const goal: Goal = {
      id: "g1",
      title: "Pass biology midterm",
      domain: "academics",
      outcome: "Feel confident across chapters 1–5",
      nextAction: "Recall chapter 2",
      perWeek: 4,
      reviewDate: "2027-02-01",
      status: "active",
    };

    const recall = library.find((a) => a.id === "ac-past")!;
    const pWithDetails = personalizeActivityGuide({
      activity: recall,
      prefs: { ...basePrefs, studyFocus: ["Biology", "Chemistry"], dailyMinutes: 20, sessionMinutes: 20 },
      domain: domains[0],
      activeGoals: [goal],
    });
    expect(pWithDetails.shorterThanDefault).toBe(true);
    expect(pWithDetails.suggestedMinutes).toBe(20);
    expect(pWithDetails.subjects).toEqual(["Biology", "Chemistry"]);
    expect(pWithDetails.matchingGoal?.title).toBe("Pass biology midterm");

    const pEmpty = personalizeActivityGuide({
      activity: recall,
      prefs: { ...basePrefs, studyFocus: [] },
      domain: domains[0],
      activeGoals: [],
    });
    expect(pEmpty.subjects).toEqual([]);
    expect(pEmpty.matchingGoal).toBeNull();
  });
});
