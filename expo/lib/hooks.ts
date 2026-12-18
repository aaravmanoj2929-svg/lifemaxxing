import { useMemo } from "react";

import { useToast } from "@/components/ui/Toast";

import { levelFor, rank, streak, totalXp, weekStats } from "./engine";
import { success } from "./haptics";
import { ctxFor } from "./samples";
import { activitiesOf, completeActivity, undoCompletion, useProfile, useToday } from "./store";
import type { Activity } from "./types";

/** Everything a screen needs about today for the active profile, worked out once per change. */
export function useDay() {
  const p = useProfile();
  const today = useToday();
  return useMemo(() => {
    const all = activitiesOf(p);
    const byId = new Map(all.map((a) => [a.id, a]));
    const ranked = rank(all, ctxFor(p, today));
    const reasons = new Map(ranked.map((r) => [r.activity.id, r.reason]));
    const plan = (p.plan[today] ?? []).map((id) => byId.get(id)).filter((a): a is Activity => !!a);
    const doneToday = p.completions.filter((c) => c.date === today);
    const done = new Set(doneToday.map((c) => c.activityId));
    const xp = totalXp(p.completions);
    const days = new Set(p.completions.map((c) => c.date));
    return {
      p,
      today,
      all,
      byId,
      ranked,
      reasons,
      plan,
      done,
      doneToday,
      next: plan.find((a) => !done.has(a.id)),
      stats: weekStats(p.completions, today),
      xp,
      level: levelFor(xp),
      run: streak(days, today, p.prefs.restDays),
      lighter: !!p.lighter[today],
    };
  }, [p, today]);
}

/** Marks an activity done at once, says what it earned, and offers Undo. Milestones get their own quiet line. */
export function useComplete() {
  const toast = useToast();
  return (id: string, reflection?: string) => {
    const result = completeActivity(id, reflection);
    if (!result) return;
    success();
    toast.show({
      message: `${result.completion.title} done, +${result.completion.xp} XP`,
      action: { label: "Undo", onPress: () => undoCompletion(result.completion.id) },
    });
    if (result.levelUp) toast.show({ message: `Level ${result.levelUp} reached`, symbol: "trophy" });
    for (const m of result.earned) toast.show({ message: `Milestone: ${m.title}`, symbol: "rosette" });
    return result;
  };
}
