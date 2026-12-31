import { describe, expect, test } from "bun:test";

import type { RitualSession } from "./types";
import { advanceRitualSession, ritualElapsedSeconds, ritualRemainingSeconds } from "./ritual-clock";

const startedAt = 1_900_000_000_000;
const focusSeconds = 15 * 60;
const settle: RitualSession = {
  id: "quiet-desk-1",
  activityId: "reading-1",
  title: "Read a chapter",
  domain: "academics",
  areaName: "Study",
  prompt: "Stay with the first ten lines.",
  startedAt,
  phase: "settle",
  phaseStartedAt: startedAt,
  phaseDurationSeconds: 5,
  phaseEndsAt: startedAt + 5_000,
  remainingSeconds: 5,
  paused: false,
  focusTargetSeconds: focusSeconds,
  focusElapsedSeconds: 0,
  shortBreakCompleted: false,
};

describe("Quiet Desk clock", () => {
  test("settles for five seconds, focuses, then offers a short break", () => {
    const focus = advanceRitualSession(settle, startedAt + 5_000);
    expect(focus?.phase).toBe("focus");
    expect(focus?.phaseEndsAt).toBe(startedAt + 5_000 + focusSeconds * 1000);

    const pause = focus?.phaseEndsAt ?? 0;
    const rest = advanceRitualSession(focus!, pause);
    expect(rest?.phase).toBe("break");
    expect(ritualRemainingSeconds(rest!, pause)).toBe(300);

    const done = advanceRitualSession(rest!, pause + 300_000);
    expect(done?.phase).toBe("done");
    expect(done?.shortBreakCompleted).toBe(true);
    expect(done?.focusElapsedSeconds).toBe(focusSeconds);
  });

  test("a saved pause keeps its remaining time when reopened later", () => {
    const paused: RitualSession = {
      ...settle,
      phase: "focus",
      phaseStartedAt: startedAt + 5_000,
      phaseDurationSeconds: 123,
      phaseEndsAt: null,
      remainingSeconds: 123,
      paused: true,
      focusElapsedSeconds: 177,
    };
    expect(ritualRemainingSeconds(paused, startedAt + 80_000_000)).toBe(123);
    expect(ritualElapsedSeconds(paused, startedAt + 80_000_000)).toBe(177);

    const resumed = { ...paused, paused: false, phaseStartedAt: startedAt + 80_000_000, phaseEndsAt: startedAt + 80_123_000 };
    expect(ritualRemainingSeconds(resumed, startedAt + 80_000_000)).toBe(123);
  });

  test("a missed phase transition catches up after reopening", () => {
    const done = advanceRitualSession(settle, startedAt + 5_000 + focusSeconds * 1000 + 300_000);
    expect(done?.phase).toBe("done");
    expect(done?.shortBreakCompleted).toBe(true);
  });

  test("a fifteen-minute custom block keeps a stable tabular-clock duration", () => {
    const custom = { ...settle, phase: "focus" as const, phaseDurationSeconds: 900, focusTargetSeconds: 900, phaseStartedAt: startedAt, phaseEndsAt: startedAt + 900_000 };
    expect(ritualRemainingSeconds(custom, startedAt)).toBe(900);
    expect(ritualRemainingSeconds(custom, startedAt + 300_000)).toBe(600);
    expect(ritualElapsedSeconds(custom, startedAt + 300_000)).toBe(300);
  });
});
