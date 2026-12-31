import { describe, expect, test } from "bun:test";

import { formatActivityCsv, formatActivityJson } from "./activity-export";

describe("activity exports", () => {
  test("formats completions and health logs as CSV", () => {
    const csv = formatActivityCsv(
      [{ id: "c1", activityId: "a1", title: "Study", domain: "academics", minutes: 25, xp: 35, date: "2026-12-30", at: 1 }],
      [{ id: "h1", kind: "sleep", minutes: 480, date: "2026-12-30", at: 2 }],
    );
    expect(csv).toContain('"completion","c1"');
    expect(csv).toContain('"health","h1"');
  });

  test("formats a structured JSON export", () => {
    const parsed = JSON.parse(formatActivityJson([], [])) as { completions: unknown[]; healthLogs: unknown[] };
    expect(parsed.completions).toEqual([]);
    expect(parsed.healthLogs).toEqual([]);
  });
});
