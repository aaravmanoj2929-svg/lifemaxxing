import type { SavingsGoal, SpendingEntry } from "./types";

export const SPENDING_CATEGORIES = [
  "Food",
  "Transport",
  "Study",
  "Health",
  "Home",
  "Leisure",
  "Other",
] as const;

/**
 * Parses a decimal money string (e.g. "12.50", "$12.5", "12") into exact integer cents.
 * Returns null for empty, zero, negative, or malformed input. Avoids float rounding bugs.
 */
export function parseMoneyToCents(raw: string, allowZero = false): number | null {
  const cleaned = raw.trim().replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const whole = Number(match[1]);
  const fracStr = (match[2] ?? "").padEnd(2, "0");
  const frac = Number(fracStr);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) return null;
  const total = whole * 100 + frac;
  if (!Number.isSafeInteger(total)) return null;
  if (!allowZero && total <= 0) return null;
  if (allowZero && total < 0) return null;
  return total;
}

/** Formats integer cents into a clean currency string like "$1,234.50". */
export function formatCents(cents: number): string {
  const safe = Math.round(cents);
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const formattedDollars = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}$${formattedDollars}.${String(rem).padStart(2, "0")}`;
}

export type MonthlySpendingSummary = {
  monthKey: string;
  totalCents: number;
  count: number;
  byCategory: { category: string; cents: number }[];
};

/** Sums spending entries matching a given "YYYY-MM" local month key. */
export function monthlySpendingTotals(entries: SpendingEntry[], monthKey: string): MonthlySpendingSummary {
  const matching = entries.filter((e) => e.date.startsWith(`${monthKey}-`));
  let totalCents = 0;
  const map = new Map<string, number>();
  for (const e of matching) {
    totalCents += e.amountCents;
    map.set(e.category, (map.get(e.category) ?? 0) + e.amountCents);
  }
  const byCategory = [...map.entries()]
    .map(([category, cents]) => ({ category, cents }))
    .sort((a, b) => b.cents - a.cents);
  return { monthKey, totalCents, count: matching.length, byCategory };
}

/** Clamped progress ratio (0..1) and whole percent for a single savings goal. */
export function savingsProgress(goal: SavingsGoal | null | undefined): { ratio: number; percent: number; remainingCents: number } {
  if (!goal || goal.targetCents <= 0) {
    return { ratio: 0, percent: 0, remainingCents: 0 };
  }
  const ratio = Math.min(1, Math.max(0, goal.savedCents / goal.targetCents));
  const percent = Math.round(ratio * 100);
  const remainingCents = Math.max(0, goal.targetCents - goal.savedCents);
  return { ratio, percent, remainingCents };
}
