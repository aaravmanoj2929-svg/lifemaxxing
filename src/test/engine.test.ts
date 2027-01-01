import { describe, expect, it } from "vitest";

import { addDays, daysBetween, levelFor, streak, weekKeys, xpFor } from "@/lib/engine";

describe("planning dates", () => {
  it("handles month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-31", "2027-01-02")).toBe(2);
  });

  it("returns Monday through Sunday for a Sunday", () => {
    expect(weekKeys("2027-01-03")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("progress", () => {
  it("advances levels at the XP boundaries", () => {
    expect(levelFor(99)).toEqual({ level: 1, into: 99, span: 100 });
    expect(levelFor(100)).toEqual({ level: 2, into: 0, span: 200 });
    expect(levelFor(300)).toEqual({ level: 3, into: 0, span: 300 });
    expect(xpFor(10, 2)).toBe(15);
  });

  it("allows rest days without counting them as active days", () => {
    expect(streak(["2027-01-03", "2026-12-31"], "2027-01-03")).toBe(2);
    expect(streak(["2027-01-03", "2026-12-30"], "2027-01-03")).toBe(1);
    expect(streak(["2027-01-02"], "2027-01-03")).toBe(1);
  });
});
