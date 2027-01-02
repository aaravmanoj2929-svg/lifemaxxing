import { describe, expect, test } from "bun:test";

import { getCompletionHistory } from "./completion-history";
import { indexCompletions } from "./completion-index";
import { library } from "./activities";
import { rank, type Ctx } from "./engine";
import { defaultPrefs } from "./samples";
import type { Completion } from "./types";

const item: Completion = {
  id: "one", activityId: "walk", title: "Walk", domain: "fitness", date: "2026-12-18", at: 1, minutes: 10, xp: 12,
};

describe("completion history cache", () => {
  test("reuses indexes and refreshes them after an immutable edit", () => {
    const items = [item];
    expect(getCompletionHistory(items)).toBe(getCompletionHistory(items));
    expect(indexCompletions(items, item.date)).toBe(indexCompletions(items, item.date));
    const edited = [...items, { ...item, id: "two", date: "2026-12-19" }];
    expect(getCompletionHistory(edited).xp).toBe(24);
    expect(indexCompletions(edited, item.date).weekByDomain.get("fitness")?.count).toBe(2);
    expect(indexCompletions(edited, "2026-12-25").weekByDomain.get("fitness")).toBeUndefined();
  });
});

test("rankings reuse unchanged inputs and refresh when feedback changes", () => {
  const ctx: Ctx = {
    prefs: defaultPrefs(), completions: [], favourites: [], dismissed: [],
    today: item.date, domainName: (id) => id,
  };
  const ranked = rank(library, ctx);
  expect(ranked.length).toBeGreaterThan(0);
  expect(rank(library, { ...ctx })).toBe(ranked);
  const first = ranked[0]!.activity.id;
  const updated = rank(library, { ...ctx, dismissed: [first] });
  expect(updated.some((entry) => entry.activity.id === first)).toBe(false);
});
