import { library } from "../lib/activities";
import { getChapterKeepsakes } from "../lib/chapters";
import { rank, type Ctx } from "../lib/engine";
import { defaultPrefs } from "../lib/samples";
import type { Completion, Goal } from "../lib/types";

// Deterministic workload for comparing planning costs across changes.
const today = "2027-01-02";
const prefs = { ...defaultPrefs(), domains: ["academics", "fitness", "focus"], primary: "academics" };
const goals: Goal[] = Array.from({ length: 100 }, (_, i) => ({
  id: `goal-${i}`, title: `Goal ${i}`, domain: prefs.domains[i % 3]!, status: "active",
  perWeek: 3, nextAction: "Start", outcome: "Finish", reviewDate: today, chapterLength: 10,
}));
const completions: Completion[] = Array.from({ length: 10000 }, (_, i) => ({
  id: `completion-${i}`, activityId: library[i % library.length]!.id,
  title: "Activity", domain: prefs.domains[i % 3]!, minutes: 15, xp: 20,
  date: `2026-12-${String(i % 28 + 1).padStart(2, "0")}`, at: i, goalId: goals[i % goals.length]!.id,
}));
const ctx: Ctx = { prefs, completions, today, favourites: [], dismissed: [], domainName: (id) => id };

function measure(name: string, repetitions: number, operation: () => unknown) {
  operation();
  const start = performance.now();
  for (let i = 0; i < repetitions; i++) operation();
  console.log(`${name}: ${((performance.now() - start) / repetitions).toFixed(4)} ms/op`);
}

console.log(`${library.length} activities, ${completions.length} completions, ${goals.length} goals`);
measure("rank, cached", 1000, () => rank(library, ctx));
measure("rank, fresh inputs", 20, () => rank([...library], { ...ctx, completions: [...completions] }));
measure("chapter keepsakes, cached", 1000, () => getChapterKeepsakes(goals, completions));
measure("chapter keepsakes, fresh inputs", 10, () => getChapterKeepsakes([...goals], [...completions]));
