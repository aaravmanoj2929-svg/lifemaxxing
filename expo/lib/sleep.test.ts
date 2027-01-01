import { describe, expect, it } from "bun:test";

import { computeSleepMinutes, formatSleepDuration, getLastSevenSleepEntries, parseTimeHHmm } from "./sleep";
import type { SleepEntry } from "./types";

describe("Wind-down sleep helpers", () => {
  it("parses valid 24-hour times and rejects invalid input", () => {
    expect(parseTimeHHmm("23:15")).toBe(23 * 60 + 15);
    expect(parseTimeHHmm("07:05")).toBe(7 * 60 + 5);
    expect(parseTimeHHmm("24:00")).toBeNull();
    expect(parseTimeHHmm("bad")).toBeNull();
  });

  it("calculates overnight and same-day sleep durations accurately", () => {
    expect(computeSleepMinutes("23:15", "07:05")).toBe(470);
    expect(computeSleepMinutes("00:30", "08:00")).toBe(450);
    expect(computeSleepMinutes("13:00", "13:45")).toBe(45);
    expect(formatSleepDuration(470)).toBe("7h 50m");
    expect(formatSleepDuration(420)).toBe("7h");
    expect(formatSleepDuration(45)).toBe("45m");
  });

  it("returns only the seven newest entries", () => {
    const entries: SleepEntry[] = Array.from({ length: 10 }, (_, i) => ({
      id: `s${i}`,
      bedtime: "23:00",
      wakeTime: "07:00",
      date: `2026-12-${String(i + 1).padStart(2, "0")}`,
      minutes: 480,
      at: i + 1,
    }));
    const last7 = getLastSevenSleepEntries(entries);
    expect(last7.length).toBe(7);
    expect(last7[0].date).toBe("2026-12-10");
    expect(last7[6].date).toBe("2026-12-04");
  });
});
