import { describe, expect, test } from "bun:test";

import type { ActiveRunState, Point, Run } from "./run-math";
import { serializeRunData } from "./run-serialization";

const points: Point[] = [{ lat: 1, lon: 2, accuracy: 5, at: 1000 }];
const run: Run = { id: "r", startedAt: 1000, activeMs: 2000, metres: 0, segments: [points] };
const active: ActiveRunState = {
  run, status: "running", segmentStartedAt: 1000, accumulatedMs: 0,
  backgroundEnabled: true, lastSavedAt: 1000,
};

describe("run checkpoint serialization", () => {
  test("preserves the existing storage shape for active and completed runs", () => {
    const data = { runs: [run], activeRun: active, screenOffOptIn: true };
    expect(JSON.parse(serializeRunData(data))).toEqual(JSON.parse(JSON.stringify(data)));
    const next = { ...data, activeRun: { ...active, run: { ...run, segments: [[...points, { ...points[0], at: 2000 }]] } } };
    expect(JSON.parse(serializeRunData(next))).toEqual(JSON.parse(JSON.stringify(next)));
  });

  test("supports empty history and no active run", () => {
    const data = { runs: [], activeRun: null, screenOffOptIn: false };
    expect(JSON.parse(serializeRunData(data))).toEqual(data);
  });
});
