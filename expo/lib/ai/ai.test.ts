import { describe, expect, test } from "bun:test";
import fs from "fs";
import path from "path";

import {
  SAMPLE_BRAIN_DUMP,
  SAMPLE_GOAL_TO_CHAPTER,
  SAMPLE_PHOTO_TO_PLAN,
  SAMPLE_ROOM_RESET,
  SAMPLE_SNAP_TO_TASKS,
  SAMPLE_TEACH_BACK,
  SAMPLE_UNSTICK,
  samplePracticeTurn,
} from "./samples";
import { AI_MAX_INPUT_CHARS, isAIFeaturesVisible, PRACTICE_MAX_TURNS, TEACH_BACK_MAX_QUESTIONS } from "./types";
import {
  detectImmediateDanger,
  parseAIResponse,
  parseBrainDumpResponse,
  parseGoalToChapterResponse,
  parsePhotoToPlanResponse,
  parsePracticeRoomResponse,
  parseRoomResetResponse,
  parseSnapToTasksResponse,
  parseTeachBackResponse,
  parseUnstickResponse,
  validateInputLength,
} from "./validation";

describe("AI sample responses match strict schemas", () => {
  test("every sample response passes its validator", () => {
    expect(parseGoalToChapterResponse(SAMPLE_GOAL_TO_CHAPTER)).toEqual(SAMPLE_GOAL_TO_CHAPTER);
    expect(parseUnstickResponse(SAMPLE_UNSTICK)).toEqual(SAMPLE_UNSTICK);
    expect(parseBrainDumpResponse(SAMPLE_BRAIN_DUMP)).toEqual(SAMPLE_BRAIN_DUMP);
    expect(parseTeachBackResponse(SAMPLE_TEACH_BACK)).toEqual(SAMPLE_TEACH_BACK);
    expect(parsePhotoToPlanResponse(SAMPLE_PHOTO_TO_PLAN)).toEqual(SAMPLE_PHOTO_TO_PLAN);
    expect(parseSnapToTasksResponse(SAMPLE_SNAP_TO_TASKS)).toEqual(SAMPLE_SNAP_TO_TASKS);
    expect(parseRoomResetResponse(SAMPLE_ROOM_RESET)).toEqual(SAMPLE_ROOM_RESET);
    expect(parseAIResponse("practice-room", samplePracticeTurn("interview", 1))).not.toBeNull();
    expect(parseAIResponse("practice-room", samplePracticeTurn("speech", PRACTICE_MAX_TURNS))).not.toBeNull();
  });

  test("rejects malformed or out-of-range AI outputs", () => {
    expect(parseGoalToChapterResponse({ title: "", steps: [] })).toBeNull();
    expect(parseGoalToChapterResponse({ title: "Exam", steps: [{ text: "Study", minutes: 999 }] })).toBeNull();
    expect(parseUnstickResponse({ summary: "ok", suggestion: "invalid", smallerStep: { text: "x", minutes: 5 }, keepStarted: [] })).toBeNull();
    expect(parseBrainDumpResponse({ now: [], later: [], letGo: [] })).toBeNull();
    expect(parsePhotoToPlanResponse({ subject: "Chem", dates: [{ title: "Quiz", date: "not-a-date", topics: [] }] })).toBeNull();
    expect(parseSnapToTasksResponse({ title: "Board", tasks: [] })).toBeNull();
    expect(parseRoomResetResponse({ summary: "Tidy", starterStep: { text: "Start", minutes: 2 }, steps: [{ text: "Fold", minutes: 2, impact: "wrong" }] })).toBeNull();
    expect(parsePracticeRoomResponse({ turn: 6, done: true, reply: "Too far", strength: "a", improvement: "b" })).toBeNull();
    expect(parsePracticeRoomResponse({ turn: 5, done: true, reply: "Missing feedback" })).toBeNull();
  });

  test("practice room caps at 5 turns with one strength and one improvement", () => {
    const mid = samplePracticeTurn("interview", 3);
    expect(mid.done).toBe(false);
    expect(mid.strength).toBeUndefined();
    const end = samplePracticeTurn("interview", 5);
    expect(end.done).toBe(true);
    expect(typeof end.strength).toBe("string");
    expect(typeof end.improvement).toBe("string");
  });

  test("teach it back caps questions at 3 and includes disclaimer", () => {
    const many = {
      ...SAMPLE_TEACH_BACK,
      questions: ["Q1", "Q2", "Q3", "Q4"],
    };
    const parsed = parseTeachBackResponse(many);
    expect(parsed?.questions.length).toBe(TEACH_BACK_MAX_QUESTIONS);
    expect(parsed?.disclaimer.toLowerCase()).toContain("may be wrong");
  });
});

describe("AI safety, cost limits, and secret hygiene", () => {
  test("enforces 2,000-character input limit", () => {
    expect(validateInputLength("a".repeat(AI_MAX_INPUT_CHARS)).ok).toBe(true);
    expect(validateInputLength("a".repeat(AI_MAX_INPUT_CHARS + 1)).ok).toBe(false);
  });

  test("detects immediate-danger language and leaves normal study text alone", () => {
    expect(detectImmediateDanger("I feel stuck on chemistry balancing equations")).toBe(false);
    expect(detectImmediateDanger("I want to hurt myself")).toBe(true);
    expect(detectImmediateDanger("I am in immediate danger")).toBe(true);
  });

  test("no AI API keys appear inside expo app or lib code", () => {
    const root = path.resolve(import.meta.dir, "..");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name === ".expo") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts")) files.push(full);
      }
    };
    walk(root);
    walk(path.resolve(root, "../app"));
    walk(path.resolve(root, "../components"));
    for (const file of files) {
      const code = fs.readFileSync(file, "utf8");
      expect(code).not.toMatch(/EXPO_PUBLIC_.*AI_.*KEY/);
      expect(code).not.toMatch(/EXPO_PUBLIC_.*OPENAI/);
      expect(code).not.toMatch(/AI_API_KEY/);
      expect(code).not.toMatch(/LOVABLE_API_KEY/);
    }
  });

  test("AI features are visible in published builds unless EXPO_PUBLIC_AI_DEV is 0", () => {
    const prev = process.env.EXPO_PUBLIC_AI_DEV;
    try {
      delete process.env.EXPO_PUBLIC_AI_DEV;
      expect(isAIFeaturesVisible()).toBe(true);
      process.env.EXPO_PUBLIC_AI_DEV = "0";
      expect(isAIFeaturesVisible()).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.EXPO_PUBLIC_AI_DEV;
      else process.env.EXPO_PUBLIC_AI_DEV = prev;
    }
  });
});
