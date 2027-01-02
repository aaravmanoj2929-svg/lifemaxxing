import { describe, expect, test } from "bun:test";

import { indexCompletions } from "./completion-index";
import { weekStats } from "./engine";
import type { Completion } from "./types";

const completion = (date: string, domain: string, minutes: number): Completion => ({
  id: `${date}-${domain}-${minutes}`,
  activityId: domain,
  title: domain,
  domain,
  minutes,
  xp: 0,
  date,
  at: 0,
});

describe("weekly completion summaries", () => {
  test("agree with day totals across week boundaries and repeated days", () => {
    const items = [
      completion("2026-12-13", "fitness", 50),
      completion("2026-12-14", "fitness", 10),
      completion("2026-12-14", "fitness", 15),
      completion("2026-12-20", "academics", 20),
      completion("2026-12-21", "academics", 30),
    ];
    const days = weekStats(items, "2026-12-18");
    const { weekByDomain } = indexCompletions(items, "2026-12-18");
    expect(days.reduce((sum, day) => sum + day.count, 0)).toBe(3);
    expect(days.reduce((sum, day) => sum + day.minutes, 0)).toBe(45);
    expect(days.filter((day) => day.count === 0)).toHaveLength(5);
    expect(weekByDomain.get("fitness")).toEqual({ count: 2, minutes: 25 });
    expect(weekByDomain.get("academics")).toEqual({ count: 1, minutes: 20 });
    expect(weekByDomain.get("other")).toBeUndefined();
  });
});
