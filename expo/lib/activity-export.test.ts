import { describe, expect, it } from "bun:test";

import { formatActivityCsv, formatActivityJson } from "./activity-export";
import type { Run } from "./run-math";
import type { Completion, HealthLog } from "./types";

const completions: Completion[] = [
  { id: "c1", activityId: "a1", title: "Recall", domain: "academics", minutes: 15, xp: 20, date: "2026-12-10", at: 1 },
];
const healthLogs: HealthLog[] = [
  { id: "h1", kind: "sleep", minutes: 450, date: "2026-12-10", at: 2 },
];
const runs: Run[] = [
  {
    id: "r1",
    startedAt: Date.UTC(2026, 11, 10, 7, 0),
    endedAt: Date.UTC(2026, 11, 10, 7, 20),
    activeMs: 1200000,
    metres: 2400,
    note: "Morning loop",
    segments: [[{ lat: 37.7749, lon: -122.4194, accuracy: 5, at: 1 }]],
  },
];

describe("activity exports", () => {
  it("formats completions and health logs as CSV without GPS routes by default", () => {
    const csv = formatActivityCsv(completions, healthLogs, { runs });
    expect(csv).toContain("Recall");
    expect(csv).toContain("2400");
    expect(csv).not.toContain("37.7749");
    expect(csv).not.toContain("route_json");
  });

  it("includes GPS routes in CSV only when explicitly chosen", () => {
    const csv = formatActivityCsv(completions, healthLogs, { runs, includeRoutes: true });
    expect(csv).toContain("route_json");
    expect(csv).toContain("37.7749");
  });

  it("formats JSON export excluding routes by default and including when chosen", () => {
    const withoutRoutes = JSON.parse(formatActivityJson(completions, healthLogs, { runs }));
    expect(withoutRoutes.runs[0].segments).toBeUndefined();

    const withRoutes = JSON.parse(formatActivityJson(completions, healthLogs, { runs, includeRoutes: true }));
    expect(withRoutes.runs[0].segments[0][0].lat).toBe(37.7749);
  });
});
