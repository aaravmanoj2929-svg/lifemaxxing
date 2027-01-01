import { describe, expect, it } from "bun:test";

import { formatCents, monthlySpendingTotals, parseMoneyToCents, savingsProgress } from "./money";
import type { SpendingEntry } from "./types";

describe("money planner integer-cents helpers", () => {
  it("parses decimal strings into exact integer cents with no float drift", () => {
    expect(parseMoneyToCents("19.99")).toBe(1999);
    expect(parseMoneyToCents("$12.5")).toBe(1250);
    expect(parseMoneyToCents("1,000")).toBe(100000);
    expect(parseMoneyToCents("0.10")).toBe(10);
    expect(parseMoneyToCents("0", true)).toBe(0);
    expect(parseMoneyToCents("0")).toBeNull();
    expect(parseMoneyToCents("-5.00")).toBeNull();
    expect(parseMoneyToCents("12.345")).toBeNull();
    expect(parseMoneyToCents("abc")).toBeNull();
  });

  it("formats cents cleanly", () => {
    expect(formatCents(0)).toBe("$0.00");
    expect(formatCents(1250)).toBe("$12.50");
    expect(formatCents(123456)).toBe("$1,234.56");
    expect(formatCents(-405)).toBe("-$4.05");
  });

  it("sums monthly totals strictly for the requested month and sorts categories", () => {
    const entries: SpendingEntry[] = [
      { id: "1", amountCents: 1000, category: "Food", date: "2026-12-03", at: 1 },
      { id: "2", amountCents: 2550, category: "Study", date: "2026-12-12", at: 2 },
      { id: "3", amountCents: 500, category: "Food", date: "2026-12-20", at: 3 },
      { id: "4", amountCents: 9900, category: "Home", date: "2026-11-28", at: 4 },
    ];
    const summary = monthlySpendingTotals(entries, "2026-12");
    expect(summary.totalCents).toBe(4050);
    expect(summary.count).toBe(3);
    expect(summary.byCategory).toEqual([
      { category: "Study", cents: 2550 },
      { category: "Food", cents: 1500 },
    ]);
  });

  it("computes clamped savings goal progress", () => {
    expect(savingsProgress({ name: "Laptop", targetCents: 100000, savedCents: 25000 })).toEqual({
      ratio: 0.25,
      percent: 25,
      remainingCents: 75000,
    });
    expect(savingsProgress({ name: "Laptop", targetCents: 100000, savedCents: 120000 })).toEqual({
      ratio: 1,
      percent: 100,
      remainingCents: 0,
    });
    expect(savingsProgress(null)).toEqual({ ratio: 0, percent: 0, remainingCents: 0 });
  });
});
