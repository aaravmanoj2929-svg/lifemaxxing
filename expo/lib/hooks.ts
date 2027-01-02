import { useMemo } from "react";

import { useToast } from "@/components/ui/Toast";

import { getChapterKeepsakes, getGoalChapterState } from "./chapters";
import { completionStreak, levelFor } from "./engine";
import { getCompletionHistory } from "./completion-history";
import { success } from "./haptics";
import { indexCompletions } from "./completion-index";
import { getBadgesWithProgress, getFreshStartOffer, getNextThreeBadges, pickDailyThree, pickWeeklySideQuest } from "./rewards";
import { getPlanning } from "./planning-cache";
import { completeActivity, undoCompletion, useProfile, useToday } from "./store";
import type { Activity } from "./types";

// Profiles are updated immutably. Share derived results across mounted screens.
function computeDay(p: ReturnType<typeof useProfile>, today: string) {
  const { all, byId, ranked, reasons, ctx } = getPlanning(p, today);
  const planIds = p.plan[today] ?? [];
  const plan = planIds.map((id) => byId.get(id)).filter((a): a is Activity => !!a);
  const history = getCompletionHistory(p.completions);
  const completionIndex = indexCompletions(p.completions, today);
  const doneToday = history.byDay.get(today)?.items ?? [];
  const done = new Set(doneToday.map((c) => c.activityId));
  const xp = history.xp;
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
    completionIndex,
    all,
    byId,
    ranked,
    reasons,
    plan,
    done,
    doneToday,
    next: plan.find((a) => !done.has(a.id)),
    stats: completionIndex.daily,
    xp,
    level: levelFor(xp),
    run: completionStreak(p.completions, today, p.prefs.restDays),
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
}

const dayCache = new WeakMap<ReturnType<typeof useProfile>, { today: string; value: ReturnType<typeof computeDay> }>();

export function useDay() {
  const p = useProfile();
  const today = useToday();
  return useMemo(() => {
    const cached = dayCache.get(p);
    if (cached?.today === today) return cached.value;
    const value = computeDay(p, today);
    dayCache.set(p, { today, value });
    return value;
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
