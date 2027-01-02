import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { completionStreak, dayKey, levelFor, weekKeys } from "./engine";
import { getCompletionHistory } from "./completion-history";
import { getPlanning } from "./planning-cache";
import { completeActivity, undoCompletion, useHydrated, useProfile } from "./store";
import type { Activity } from "./types";

export function useToday(): string {
  const hydrated = useHydrated();
  const [today, setToday] = useState("2026-12-31");
  useEffect(() => {
    if (!hydrated) return;
    setToday(dayKey(new Date()));
    const timer = window.setInterval(() => setToday(dayKey(new Date())), 60000);
    return () => window.clearInterval(timer);
  }, [hydrated]);
  return today;
}

export function useSystemScheme(): "light" | "dark" {
  const [scheme, setScheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setScheme(mq.matches ? "dark" : "light");
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return scheme;
}

// Profiles are updated immutably. Share derived results across mounted screens.
function computeDay(p: ReturnType<typeof useProfile>, today: string) {
  const { all, byId, ranked, reasons } = getPlanning(p, today);
  const plan = (p.plan[today] ?? []).map((id) => byId.get(id)).filter((a): a is Activity => !!a);
  const history = getCompletionHistory(p.completions);
  const doneToday = history.byDay.get(today)?.items ?? [];
  const done = new Set(doneToday.map((c) => c.activityId));
  const xp = history.xp;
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
    stats: weekKeys(today).map((key) => ({
      key,
      count: history.byDay.get(key)?.count ?? 0,
      minutes: history.byDay.get(key)?.minutes ?? 0,
    })),
    xp,
    level: levelFor(xp),
    run: completionStreak(p.completions, today, p.prefs.restDays),
    lighter: !!p.lighter[today],
  };
}

const dayCache = new WeakMap<
  ReturnType<typeof useProfile>,
  { today: string; value: ReturnType<typeof computeDay> }
>();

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

export function useComplete() {
  return (id: string, reflection?: string) => {
    const result = completeActivity(id, reflection);
    if (!result) return;
    toast(`${result.completion.title} done, +${result.completion.xp} XP`, {
      action: {
        label: "Undo",
        onClick: () => undoCompletion(result.completion.id),
      },
    });
    if (result.levelUp) {
      toast(`Level ${result.levelUp} reached`);
    }
    for (const m of result.earned) {
      toast(`Milestone: ${m.title}`);
    }
    return result;
  };
}
