import { useMemo } from "react";

import { useToast } from "@/components/ui/Toast";

import { getChapterKeepsakes, getGoalChapterState } from "./chapters";
import { levelFor, rank, streak, totalXp, weekStats } from "./engine";
import { success } from "./haptics";
import { getBadgesWithProgress, getFreshStartOffer, getNextThreeBadges, pickDailyThree, pickWeeklySideQuest } from "./rewards";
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
    const ctx = ctxFor(p, today);
    const ranked = rank(all, ctx);
    const reasons = new Map(ranked.map((r) => [r.activity.id, r.reason]));
    const planIds = p.plan[today] ?? [];
    const plan = planIds.map((id) => byId.get(id)).filter((a): a is Activity => !!a);
    const doneToday = p.completions.filter((c) => c.date === today);
    const done = new Set(doneToday.map((c) => c.activityId));
    const xp = totalXp(p.completions);
    const days = new Set(p.completions.map((c) => c.date));
    const activeGoal = p.goals.find((g) => g.status === "active");
    const chapterState = activeGoal ? getGoalChapterState(activeGoal, p.completions) : null;
    const chapterKeepsakes = getChapterKeepsakes(p.goals, p.completions);
    const badges = getBadgesWithProgress(p.completions, p.reviews.length, today, chapterKeepsakes.length);
    const nextThreeBadges = getNextThreeBadges(badges);
    const dailyThree = pickDailyThree(plan, ranked, done, p.prefs);
    const weeklySideQuest = pickWeeklySideQuest(all, ranked, planIds, ctx, p.weeklySideQuest);
    const freshStartOffer = getFreshStartOffer(p.completions, today, p.freshStartDismissedOn);
    const gameFeatures = p.prefs.gameFeatures !== false;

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
      gameFeatures,
      activeGoal,
      chapterState,
      chapterKeepsakes,
      badges,
      nextThreeBadges,
      dailyThree,
      weeklySideQuest,
      freshStartOffer,
    };
  }, [p, today]);
}

/**
 * Marks an activity done at once, offers Undo, and shows AT MOST ONE brief celebration toast.
 * When game features are turned off, shows a calm plain confirmation without XP or badges.
 */
export function useComplete() {
  const toast = useToast();
  const p = useProfile();
  return (id: string, reflection?: string, opts?: { goalId?: string }) => {
    const result = completeActivity(id, reflection, opts);
    if (!result) return;
    success();
    const gameOn = p.prefs.gameFeatures !== false;
    if (!gameOn) {
      toast.show({
        message: `${result.completion.title} done`,
        action: { label: "Undo", onPress: () => undoCompletion(result.completion.id) },
      });
      return result;
    }

    let message = `${result.completion.title} done, +${result.completion.xp} XP`;
    if (result.chapterCompleted) {
      message = `Chapter ${result.chapterCompleted.chapterNumber} complete · ${result.completion.title}`;
    } else if (result.levelUp) {
      message = `${result.completion.title} done · Level ${result.levelUp}`;
    } else if (result.earned.length > 0) {
      message = `${result.completion.title} done · ${result.earned[0].title}`;
    }

    toast.show({
      message,
      action: { label: "Undo", onPress: () => undoCompletion(result.completion.id) },
    });
    return result;
  };
}
