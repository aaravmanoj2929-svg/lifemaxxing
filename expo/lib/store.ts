import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { useNow } from "@/components/native/useNow";

import { library } from "./activities";
import { getDomain } from "./domains";
import { buildPlan, dayKey, findSwapCandidate, inferDomainsFromGoal, milestones, xpFor, type Milestone } from "./engine";
import { ctxFor, defaultModules, defaultPrefs, emptyProfile, makeSamples } from "./samples";
import type { Activity, AppState, Completion, Goal, HealthLog, Prefs, Profile, Review } from "./types";

const KEY = "lifemaxxing.state.v1";

let state: AppState = { onboarded: false, activeId: "scholar", profiles: makeSamples() };
let ready = false;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  for (const l of listeners) l();
}
function commit(next: AppState) {
  state = next;
  emit();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, 250);
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) {
      const saved = JSON.parse(raw) as AppState;
      if (saved?.profiles && saved.profiles[saved.activeId]) {
        // Profiles saved before Day Stamps existed have no list yet.
        for (const p of Object.values(saved.profiles)) {
          p.stamps ??= [];
          p.healthLogs ??= [];
          p.prefs.lifeStage ??= "";
          p.prefs.studyFocus ??= [];
          p.prefs.weekendDiffers ??= false;
          p.prefs.weekendMinutes ??= p.prefs.dailyMinutes;
          p.prefs.taskStyle ??= "timed";
          p.prefs.showAllActivities ??= false;
        }
        state = saved;
      }
    }
  })
  .catch(() => {})
  .finally(() => {
    ready = true;
    emit();
  });

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useReady(): boolean {
  return useSyncExternalStore(subscribe, () => ready, () => ready);
}
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
export function useProfile(): Profile {
  const s = useAppState();
  return s.profiles[s.activeId];
}
/** Today's local date key, moving on at midnight and when the app comes back to the front. */
export function useToday(): string {
  return dayKey(useNow("minute"));
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const activitiesOf = (p: Profile): Activity[] => [...library, ...p.custom];
export const findActivity = (p: Profile, id: string) => activitiesOf(p).find((a) => a.id === id);
export const domainOf = (p: Profile, id: string) => getDomain(id, p.customDomains);
const today = () => dayKey(new Date());

function update(fn: (p: Profile) => Profile) {
  const p = state.profiles[state.activeId];
  commit({ ...state, profiles: { ...state.profiles, [state.activeId]: fn(p) } });
}

/** Rebuilds today around what is already done and what was added by hand. */
function replanned(p: Profile, day = today()): Profile {
  const doneToday = p.completions.filter((c) => c.date === day).map((c) => c.activityId);
  const keep = [...new Set([...doneToday.filter((id) => (p.plan[day] ?? []).includes(id)), ...(p.manual[day] ?? [])])];
  const plan = buildPlan(activitiesOf(p), ctxFor(p, day), { keep, lighter: !!p.lighter[day] });
  return { ...p, plan: { ...p.plan, [day]: plan } };
}

export function ensureToday() {
  const p = state.profiles[state.activeId];
  if (!p.plan[today()]) update((x) => replanned(x));
}

export function setPrefs(patch: Partial<Prefs>, replan = false) {
  update((p) => {
    const next = { ...p, prefs: { ...p.prefs, ...patch } };
    return replan ? replanned(next) : next;
  });
}

export function setLighter(on: boolean) {
  update((p) => replanned({ ...p, lighter: { ...p.lighter, [today()]: on } }));
}

export function addToPlan(id: string) {
  update((p) => {
    const day = today();
    const plan = p.plan[day] ?? [];
    if (plan.includes(id)) return p;
    return { ...p, plan: { ...p.plan, [day]: [...plan, id] }, manual: { ...p.manual, [day]: [...(p.manual[day] ?? []), id] } };
  });
}

export function removeFromPlan(id: string) {
  update((p) => {
    const day = today();
    return {
      ...p,
      plan: { ...p.plan, [day]: (p.plan[day] ?? []).filter((x) => x !== id) },
      manual: { ...p.manual, [day]: (p.manual[day] ?? []).filter((x) => x !== id) },
    };
  });
}

/** Swaps a suggestion for the next best relevant one. Returns the new activity, if any. */
export function replaceInPlan(id: string, exclude: string[] = []): Activity | undefined {
  const p = state.profiles[state.activeId];
  const day = today();
  const plan = p.plan[day] ?? [];
  const all = activitiesOf(p);
  const doneTodayIds = p.completions.filter((c) => c.date === day).map((c) => c.activityId);
  const next = findSwapCandidate(all, ctxFor(p, day), plan, id, { exclude, doneTodayIds });
  if (!next) return undefined;
  update((x) => {
    const curPlan = x.plan[day] ?? [];
    const replaced = curPlan.includes(id) ? curPlan.map((i) => (i === id ? next.activity.id : i)) : curPlan;
    const curManual = x.manual[day] ?? [];
    const nextManual = curManual.includes(id) ? curManual.map((i) => (i === id ? next.activity.id : i)) : curManual;
    return { ...x, plan: { ...x.plan, [day]: replaced }, manual: { ...x.manual, [day]: nextManual } };
  });
  return next.activity;
}

/** Restores a swapped task back into its slot (used by Undo). */
export function restoreInPlan(oldId: string, newIdToReplace: string) {
  update((x) => {
    const day = today();
    const curPlan = x.plan[day] ?? [];
    const curManual = x.manual[day] ?? [];
    return {
      ...x,
      plan: { ...x.plan, [day]: curPlan.map((i) => (i === newIdToReplace ? oldId : i)) },
      manual: { ...x.manual, [day]: curManual.map((i) => (i === newIdToReplace ? oldId : i)) },
    };
  });
}

export function dismissReturn() {
  update((p) => ({ ...p, returnDismissedOn: today() }));
}

export function startLightReturn() {
  update((p) => replanned({ ...p, returnDismissedOn: today(), lighter: { ...p.lighter, [today()]: true } }));
}

export function dismissActivity(id: string) {
  update((p) => replanned({ ...p, dismissed: [...new Set([...p.dismissed, id])], plan: { ...p.plan, [today()]: (p.plan[today()] ?? []).filter((x) => x !== id) } }));
}
export function restoreDismissed(id: string) {
  update((p) => ({ ...p, dismissed: p.dismissed.filter((x) => x !== id) }));
}

const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const toggleFavourite = (id: string) => update((p) => ({ ...p, favourites: toggled(p.favourites, id) }));
export const toggleSaved = (id: string) => update((p) => ({ ...p, saved: toggled(p.saved, id) }));

export type CompleteResult = { completion: Completion; earned: Milestone[]; levelUp: number | null };

export function completeActivity(id: string, reflection?: string): CompleteResult | undefined {
  const p = state.profiles[state.activeId];
  const a = findActivity(p, id);
  if (!a) return undefined;
  const day = today();
  const completion: Completion = {
    id: newId(),
    activityId: a.id,
    title: a.title,
    domain: a.domain,
    minutes: a.minutes,
    xp: xpFor(a.minutes, a.effort),
    date: day,
    at: Date.now(),
    reflection: reflection?.trim() || undefined,
  };
  const before = milestones(p.completions, p.reviews.length, day);
  const completions = [...p.completions, completion];
  const after = milestones(completions, p.reviews.length, day);
  const earned = after.filter((m, i) => m.earned && !before[i].earned);
  const lvl = (list: Completion[]) => {
    let xp = 0;
    for (const c of list) xp += c.xp;
    let level = 1;
    while (50 * (level + 1) * level <= xp) level++;
    return level;
  };
  const levelUp = lvl(completions) > lvl(p.completions) ? lvl(completions) : null;
  update((x) => ({ ...x, completions, session: x.session?.activityId === id ? null : x.session }));
  return { completion, earned, levelUp };
}

export function undoCompletion(completionId: string) {
  update((p) => ({ ...p, completions: p.completions.filter((c) => c.id !== completionId) }));
}

export function addHealthLog(input: Omit<HealthLog, "id" | "at">): HealthLog {
  const log: HealthLog = { ...input, id: newId(), at: Date.now() };
  update((p) => ({ ...p, healthLogs: [...(p.healthLogs ?? []), log] }));
  return log;
}

export function removeHealthLog(id: string) {
  update((p) => ({ ...p, healthLogs: (p.healthLogs ?? []).filter((x) => x.id !== id) }));
}

export function logFocusBlock(minutes: number) {
  const value = Math.max(1, Math.round(minutes));
  update((p) => {
    const day = today();
    const completion: Completion = {
      id: newId(),
      activityId: "manual-focus",
      title: "Focus block",
      domain: "focus",
      minutes: value,
      xp: xpFor(value, 2),
      date: day,
      at: Date.now(),
    };
    return { ...p, completions: [...p.completions, completion] };
  });
}

export function addCustomActivity(input: { title: string; domain: string; minutes: number; effort: 1 | 2 | 3 }): Activity {
  const a: Activity = {
    id: `my-${newId()}`,
    domain: input.domain,
    title: input.title.trim(),
    minutes: input.minutes,
    effort: input.effort,
    levels: ["new", "building", "experienced"],
    benefit: "Something you chose to do for yourself.",
    steps: ["Do it your way.", "Stop when it feels complete."],
    resources: [],
    done: "You did what you set out to do.",
    reflect: "How did it go?",
    custom: true,
  };
  update((p) => {
    const day = today();
    return {
      ...p,
      custom: [...p.custom, a],
      plan: { ...p.plan, [day]: [...(p.plan[day] ?? []), a.id] },
      manual: { ...p.manual, [day]: [...(p.manual[day] ?? []), a.id] },
    };
  });
  return a;
}

export function addCustomDomain(name: string): string {
  const id = `custom-${newId()}`;
  update((p) => ({
    ...p,
    customDomains: [...p.customDomains, { id, name: name.trim() }],
    prefs: { ...p.prefs, domains: [...p.prefs.domains, id] },
  }));
  return id;
}

export function saveGoal(goal: Goal) {
  update((p) => ({ ...p, goals: p.goals.some((g) => g.id === goal.id) ? p.goals.map((g) => (g.id === goal.id ? goal : g)) : [...p.goals, goal] }));
}
export function deleteGoal(id: string) {
  update((p) => ({ ...p, goals: p.goals.filter((g) => g.id !== id) }));
}
/** Puts a goal first and makes its area the main focus; today's plan follows. */
export function prioritiseGoal(id: string) {
  update((p) => {
    const g = p.goals.find((x) => x.id === id);
    if (!g) return p;
    const domains = p.prefs.domains.includes(g.domain) ? p.prefs.domains : [...p.prefs.domains, g.domain];
    const secondary = [p.prefs.primary, ...p.prefs.secondary].filter((d) => d && d !== g.domain).slice(0, 2);
    return replanned({ ...p, goals: [g, ...p.goals.filter((x) => x.id !== id)], prefs: { ...p.prefs, domains, primary: g.domain, secondary } });
  });
}

export function saveReview(review: Review, changes: { pause: string[]; lighter: boolean; dailyMinutes: number }) {
  update((p) =>
    replanned({
      ...p,
      reviews: [...p.reviews, review],
      goals: p.goals.map((g) => (changes.pause.includes(g.id) ? { ...g, status: "paused" } : g)),
      prefs: { ...p.prefs, dailyMinutes: changes.dailyMinutes },
    }),
  );
}

export const startSession = (activityId: string) => update((p) => ({ ...p, session: { activityId, startedAt: Date.now() } }));
export const endSession = () => update((p) => ({ ...p, session: null }));

export function switchProfile(id: string) {
  if (!state.profiles[id]) return;
  commit({ ...state, activeId: id });
  ensureToday();
}

/** Opens the person's own profile for setup, creating it the first time, so their choices preview live. */
export function beginOnboarding() {
  const me = state.profiles.me ?? emptyProfile("me", defaultPrefs());
  commit({ ...state, activeId: "me", profiles: { ...state.profiles, me } });
}

/** Leaves setup. With nothing chosen, the person looks around with an example profile instead. */
export function skipOnboarding() {
  const me = state.profiles.me;
  if (me && !me.prefs.domains.length && !me.completions.length) {
    const { me: _gone, ...rest } = state.profiles;
    commit({ onboarded: true, activeId: "scholar", profiles: rest });
  } else {
    commit({ ...state, onboarded: true });
    if (me) update((p) => replanned(p));
  }
}

/**
 * Configures the person's profile from the streamlined onboarding inputs (optional name, one goal in
 * their own words, and available time) while preserving any existing goals and progress.
 * Rebuilds today's plan using the existing relevance rules and returns the generated activity IDs.
 */
export function applySimpleOnboarding(input: { name: string; goal: string; dailyMinutes: number }): string[] {
  const day = today();
  const goalTitle = input.goal.trim();
  const inferred = inferDomainsFromGoal(goalTitle);
  const primary = inferred[0] ?? "growth";
  let generatedPlan: string[] = [];
  update((p) => {
    const existingDomains = p.prefs.domains;
    const domains = [...new Set([...inferred, ...existingDomains])];
    const secondary = inferred.slice(1, 3).filter((d) => d !== primary);
    const sessionMinutes = Math.min(Math.max(10, Math.round(input.dailyMinutes / 2 / 5) * 5), input.dailyMinutes, 30);
    const nextPrefs: Prefs = {
      ...p.prefs,
      name: input.name.trim(),
      domains,
      primary,
      secondary,
      dailyMinutes: input.dailyMinutes,
      sessionMinutes,
      modules: p.prefs.modules.length ? p.prefs.modules : defaultModules(p.prefs.archetype),
    };
    const draft: Profile = { ...p, prefs: nextPrefs };
    const keep = [...new Set(draft.completions.filter((c) => c.date === day).map((c) => c.activityId))];
    const plan = buildPlan(activitiesOf(draft), ctxFor(draft, day), { keep });
    generatedPlan = plan;
    const firstActivity = activitiesOf(draft).find((a) => a.id === plan[0]);
    const existingGoal = goalTitle ? p.goals.find((g) => g.title.toLowerCase() === goalTitle.toLowerCase()) : undefined;
    const nextGoals = goalTitle
      ? [
          {
            id: existingGoal?.id ?? newId(),
            title: goalTitle,
            domain: primary,
            outcome: existingGoal?.outcome ?? "",
            nextAction: firstActivity?.title ?? "Start with one small session",
            perWeek: existingGoal?.perWeek ?? Math.min(5, Math.max(2, Math.round(nextPrefs.sessionsPerWeek * 0.6))),
            reviewDate: existingGoal?.reviewDate ?? dayKey(Date.now() + 14 * 86400000),
            status: "active" as const,
          },
          ...p.goals.filter((g) => g.title.toLowerCase() !== goalTitle.toLowerCase()),
        ]
      : p.goals;
    return {
      ...draft,
      goals: nextGoals,
      plan: { ...draft.plan, [day]: plan },
      lighter: { ...draft.lighter, [day]: false },
    };
  });
  return generatedPlan;
}

export function finishOnboarding() {
  commit({ ...state, onboarded: true, activeId: "me" });
  ensureToday();
}

/** Example profiles go back to how they shipped; the person's own profile is untouched. */
export function resetExamples() {
  const fresh = makeSamples();
  commit({ ...state, profiles: { ...fresh, ...(state.profiles.me ? { me: state.profiles.me } : {}) } });
}

/** Removes the person's own profile and everything in it. */
export function eraseMine() {
  const { me: _gone, ...rest } = state.profiles;
  commit({ onboarded: false, activeId: "scholar", profiles: rest });
}

export function resetMyProgress() {
  update((p) => replanned({ ...p, completions: [], plan: {}, manual: {}, lighter: {}, reviews: [], stamps: [], healthLogs: [], session: null }));
}
