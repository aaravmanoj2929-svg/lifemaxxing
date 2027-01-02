import { useSyncExternalStore } from "react";

import { getActivityCatalog } from "./activity-catalog";
import { getDomain } from "./domains";
import { buildPlan, dayKey, milestones, rank, xpFor, type Milestone } from "./engine";
import { ctxFor, defaultPrefs, emptyProfile, makeSamples } from "./samples";
import type {
  Activity,
  AppState,
  Completion,
  Goal,
  HealthLog,
  Prefs,
  Profile,
  Review,
} from "./types";

const KEY = "lifemaxxing.state.v1";

// Deterministic initial state so SSR and initial hydration always agree.
const initialState: AppState = {
  onboarded: false,
  activeId: "scholar",
  profiles: makeSamples("2026-12-31"),
};

let state: AppState = initialState;
let hydrated = false;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  for (const l of listeners) l();
}

function commit(next: AppState) {
  state = next;
  emit();
  if (typeof window === "undefined") return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, 150);
}

export function hydrateStore() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as AppState;
      if (saved?.profiles && saved.profiles[saved.activeId]) {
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
        emit();
        ensureToday();
        return;
      }
    }
  } catch {
    // Ignore corrupted saved state
  }
  state = { onboarded: false, activeId: "scholar", profiles: makeSamples(dayKey(new Date())) };
  emit();
  ensureToday();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => false,
  );
}
export function useAppState(): AppState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initialState,
  );
}
const getActiveProfile = (): Profile => {
  const profile = state.profiles[state.activeId] ?? Object.values(state.profiles)[0];
  if (!profile) throw new Error("No active profile available");
  return profile;
};
const getInitialProfile = (): Profile => {
  const profile = initialState.profiles[initialState.activeId];
  if (!profile) throw new Error("No initial profile available");
  return profile;
};
export function useProfile(): Profile {
  return useSyncExternalStore(subscribe, getActiveProfile, getInitialProfile);
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const activitiesOf = (p: Profile): Activity[] => getActivityCatalog(p.custom).all;
export const findActivity = (p: Profile, id: string) => activitiesOf(p).find((a) => a.id === id);
export const domainOf = (p: Profile, id: string) => getDomain(id, p.customDomains);
const today = () => dayKey(new Date());

function currentProfile(): Profile {
  const profile = state.profiles[state.activeId] ?? Object.values(state.profiles)[0];
  if (!profile) {
    throw new Error("No active profile available");
  }
  return profile;
}

function update(fn: (p: Profile) => Profile) {
  const p = currentProfile();
  commit({ ...state, profiles: { ...state.profiles, [p.id]: fn(p) } });
}

function replanned(p: Profile, day = today()): Profile {
  const doneToday = p.completions.filter((c) => c.date === day).map((c) => c.activityId);
  const keep = [
    ...new Set([
      ...doneToday.filter((id) => (p.plan[day] ?? []).includes(id)),
      ...(p.manual[day] ?? []),
    ]),
  ];
  const plan = buildPlan(activitiesOf(p), ctxFor(p, day), { keep, lighter: !!p.lighter[day] });
  return { ...p, plan: { ...p.plan, [day]: plan } };
}

export function ensureToday() {
  const p = currentProfile();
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
    return {
      ...p,
      plan: { ...p.plan, [day]: [...plan, id] },
      manual: { ...p.manual, [day]: [...(p.manual[day] ?? []), id] },
    };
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

export function replaceInPlan(id: string): Activity | undefined {
  const p = currentProfile();
  const day = today();
  const plan = p.plan[day] ?? [];
  const all = activitiesOf(p);
  const old = all.find((a) => a.id === id);
  const next = rank(all, ctxFor(p, day)).find(
    (s) => !plan.includes(s.activity.id) && s.activity.minutes <= (old?.minutes ?? 30) + 5,
  );
  if (!next) return undefined;
  update((x) => ({
    ...x,
    plan: { ...x.plan, [day]: plan.map((i) => (i === id ? next.activity.id : i)) },
  }));
  return next.activity;
}

export function dismissActivity(id: string) {
  update((p) =>
    replanned({
      ...p,
      dismissed: [...new Set([...p.dismissed, id])],
      plan: { ...p.plan, [today()]: (p.plan[today()] ?? []).filter((x) => x !== id) },
    }),
  );
}
export function restoreDismissed(id: string) {
  update((p) => ({ ...p, dismissed: p.dismissed.filter((x) => x !== id) }));
}

const toggled = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
export const toggleFavourite = (id: string) =>
  update((p) => ({ ...p, favourites: toggled(p.favourites, id) }));
export const toggleSaved = (id: string) => update((p) => ({ ...p, saved: toggled(p.saved, id) }));

export type CompleteResult = {
  completion: Completion;
  earned: Milestone[];
  levelUp: number | null;
};

export function completeActivity(id: string, reflection?: string): CompleteResult | undefined {
  const p = currentProfile();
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
  const earned = after.filter((m, i) => m.earned && !before[i]?.earned);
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

export function addCustomActivity(input: {
  title: string;
  domain: string;
  minutes: number;
  effort: 1 | 2 | 3;
}): Activity {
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
  update((p) => ({
    ...p,
    goals: p.goals.some((g) => g.id === goal.id)
      ? p.goals.map((g) => (g.id === goal.id ? goal : g))
      : [...p.goals, goal],
  }));
}
export function deleteGoal(id: string) {
  update((p) => ({ ...p, goals: p.goals.filter((g) => g.id !== id) }));
}
export function prioritiseGoal(id: string) {
  update((p) => {
    const g = p.goals.find((x) => x.id === id);
    if (!g) return p;
    const domains = p.prefs.domains.includes(g.domain)
      ? p.prefs.domains
      : [...p.prefs.domains, g.domain];
    const secondary = [p.prefs.primary, ...p.prefs.secondary]
      .filter((d) => d && d !== g.domain)
      .slice(0, 2);
    return replanned({
      ...p,
      goals: [g, ...p.goals.filter((x) => x.id !== id)],
      prefs: { ...p.prefs, domains, primary: g.domain, secondary },
    });
  });
}

export function saveReview(
  review: Review,
  changes: { pause: string[]; lighter: boolean; dailyMinutes: number },
) {
  update((p) =>
    replanned({
      ...p,
      reviews: [...p.reviews, review],
      goals: p.goals.map((g) => (changes.pause.includes(g.id) ? { ...g, status: "paused" } : g)),
      prefs: { ...p.prefs, dailyMinutes: changes.dailyMinutes },
    }),
  );
}

export const startSession = (activityId: string) =>
  update((p) => ({ ...p, session: { activityId, startedAt: Date.now() } }));
export const endSession = () => update((p) => ({ ...p, session: null }));

export function switchProfile(id: string) {
  if (!state.profiles[id]) return;
  commit({ ...state, activeId: id });
  ensureToday();
}

export function beginOnboarding() {
  const me = state.profiles["me"] ?? emptyProfile("me", defaultPrefs());
  commit({ ...state, activeId: "me", profiles: { ...state.profiles, me } });
}

export function skipOnboarding() {
  const me = state.profiles["me"];
  if (me && !me.prefs.domains.length && !me.completions.length) {
    const { me: _gone, ...rest } = state.profiles;
    commit({ onboarded: true, activeId: "scholar", profiles: rest });
  } else {
    commit({ ...state, onboarded: true });
    if (me) update((p) => replanned(p));
  }
}

export function finishOnboarding() {
  commit({ ...state, onboarded: true, activeId: "me" });
  update((p) => replanned(p));
}

export function resetExamples() {
  const fresh = makeSamples();
  const me = state.profiles["me"];
  commit({ ...state, profiles: { ...fresh, ...(me ? { me } : {}) } });
}

export function eraseMine() {
  const { me: _gone, ...rest } = state.profiles;
  commit({ onboarded: false, activeId: "scholar", profiles: rest });
}

export function resetMyProgress() {
  update((p) =>
    replanned({
      ...p,
      completions: [],
      plan: {},
      manual: {},
      lighter: {},
      reviews: [],
      stamps: [],
      healthLogs: [],
      session: null,
    }),
  );
}
