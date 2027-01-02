import { describe, expect, it } from "vitest";

import { getCompletionHistory } from "../lib/completion-history";
import { library } from "../lib/activities";
import { rank, type Ctx } from "../lib/engine";
import { defaultPrefs } from "../lib/samples";
import { summarizeCompletions } from "../lib/completion-summary";
import type { Completion } from "../lib/types";

const item: Completion = {
  id: "one",
  activityId: "walk",
  title: "Walk",
  domain: "fitness",
  date: "2026-12-18",
  at: 1,
  minutes: 10,
  xp: 12,
};

describe("completion history cache", () => {
  it("reuses indexes and refreshes them after an immutable edit", () => {
    const items = [item];
    expect(getCompletionHistory(items)).toBe(getCompletionHistory(items));
    expect(summarizeCompletions(items, item.date)).toBe(summarizeCompletions(items, item.date));
    const edited = [...items, { ...item, id: "two", minutes: 5 }];
    expect(getCompletionHistory(edited).xp).toBe(24);
    expect(summarizeCompletions(edited, item.date).weekByDomain.get("fitness")).toEqual({
      count: 2,
      minutes: 15,
    });
  });
});

it("reuses rankings and refreshes them when feedback changes", () => {
  const ctx: Ctx = {
    prefs: defaultPrefs(),
    completions: [],
    favourites: [],
    dismissed: [],
    today: item.date,
    domainName: (id) => id,
  };
  const ranked = rank(library, ctx);
  expect(ranked.length).toBeGreaterThan(0);
  expect(rank(library, { ...ctx })).toBe(ranked);
  const first = ranked[0]!.activity.id;
  const updated = rank(library, { ...ctx, dismissed: [first] });
  expect(updated.some((entry) => entry.activity.id === first)).toBe(false);
});
