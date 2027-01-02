import { describe, expect, it } from "vitest";

import { summarizeCompletions } from "../lib/completion-summary";
import type { Completion } from "../lib/types";

const completion = (date: string, domain: string, minutes: number): Completion => ({
  id: date + domain,
  activityId: domain,
  title: domain,
  date,
  domain,
  minutes,
  xp: 0,
  at: 0,
});

describe("completion summaries", () => {
  it("counts repeated days and excludes adjacent weeks from weekly totals", () => {
    const summary = summarizeCompletions(
      [
        completion("2026-12-13", "fitness", 20),
        completion("2026-12-14", "fitness", 10),
        completion("2026-12-14", "fitness", 15),
        completion("2026-12-20", "academics", 30),
        completion("2026-12-21", "academics", 40),
      ],
      "2026-12-18",
    );
    expect(summary.totalMinutes).toBe(115);
    expect(summary.minutesByDay.get("2026-12-14")).toBe(25);
    expect(summary.countByDomain.get("fitness")).toBe(3);
    expect(summary.weekByDomain.get("fitness")).toEqual({ count: 2, minutes: 25 });
    expect(summary.weekByDomain.get("academics")).toEqual({ count: 1, minutes: 30 });
  });
});
