import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { useNow } from "@/components/native/useNow";

import { library } from "./activities";
import { getDomain } from "./domains";
import { buildPlan, dayKey, milestones, rank, xpFor, type Milestone } from "./engine";
import { ctxFor, defaultPrefs, emptyProfile, makeSamples } from "./samples";
import type { Activity, AppState, Completion, Goal, HealthLog, Prefs, Profile, Review, RitualSession, SessionSlip } from "./types";
import { advanceRitualSession, ritualElapsedSeconds, ritualRemainingSeconds } from "./ritual-clock";

const KEY = "lifemaxxing.state.v1";

let state: AppState = { onboarded: false, activeId: "scholar", profiles: makeSamples() };
let ready = false;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  for (const l of listeners) l();
}
function commit(next: AppState, persistImmediately = false) {
  state = next;
  emit();
  clearTimeout(saveTimer);
  if (persistImmediately) {
    saveTimer = undefined;
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    return;
  }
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
          p.sessionSlips ??= [];
          p.ritualSession ??= null;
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

function update(fn: (p: Profile) => Profile, persistImmediately = false) {
  const p = state.profiles[state.activeId];
  commit({ ...state, profiles: { ...state.profiles, [state.activeId]: fn(p) } }, persistImmediately);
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

/** Swaps a suggestion for the next best one that fits the same minutes. Returns the new activity, if any. */
export function replaceInPlan(id: string): Activity | undefined {
  const p = state.profiles[state.activeId];
  const day = today();
  const plan = p.plan[day] ?? [];
  const all = activitiesOf(p);
  const old = all.find((a) => a.id === id);
  const next = rank(all, ctxFor(p, day)).find((s) => !plan.includes(s.activity.id) && s.activity.minutes <= (old?.minutes ?? 30) + 5);
  if (!next) return undefined;
  update((x) => ({ ...x, plan: { ...x.plan, [day]: plan.map((i) => (i === id ? next.activity.id : i)) } }));
  return next.activity;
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

export function startRitual(input: { activityId?: string; title: string; domain: string; areaName: string; prompt?: string; minutes: number }): RitualSession {
  const profile = state.profiles[state.activeId];
  if (profile.ritualSession) return profile.ritualSession;
  const now = Date.now();
  const minutes = Math.min(180, Math.max(1, Math.round(input.minutes) || 1));
  const ritual: RitualSession = {
    id: newId(),
    activityId: input.activityId ?? null,
    title: input.title,
    domain: input.domain,
    areaName: input.areaName,
    prompt: input.prompt?.trim() || "Stay with the next small step.",
    startedAt: now,
    phase: "settle",
    phaseStartedAt: now,
    phaseDurationSeconds: 5,
    phaseEndsAt: now + 5000,
    remainingSeconds: 5,
    paused: false,
    focusTargetSeconds: minutes * 60,
    focusElapsedSeconds: 0,
    shortBreakCompleted: false,
  };
  update((p) => ({
    ...p,
    ritualSession: ritual,
    session: input.activityId
      ? p.session?.activityId === input.activityId
        ? p.session
        : { activityId: input.activityId, startedAt: now }
      : p.session,
  }), true);
  return ritual;
}

export function advanceRitual(now = Date.now()): boolean {
  const profile = state.profiles[state.activeId];
  if (!profile.ritualSession) return false;
  const next = advanceRitualSession(profile.ritualSession, now);
  if (!next) return false;
  update((p) => ({ ...p, ritualSession: next }), true);
  return true;
}

export function toggleRitualPause(now = Date.now()): boolean {
  const profile = state.profiles[state.activeId];
  const session = profile.ritualSession;
  if (!session || session.phase === "done") return false;
  const remaining = ritualRemainingSeconds(session, now);
  if (session.paused) {
    const seconds = Math.max(1, remaining);
    update((p) => ({
      ...p,
      ritualSession: {
        ...session,
        paused: false,
        phaseStartedAt: now,
        phaseDurationSeconds: seconds,
        phaseEndsAt: now + seconds * 1000,
        remainingSeconds: seconds,
      },
    }), true);
    return false;
  }
  const elapsed = ritualElapsedSeconds(session, now);
  update((p) => ({
    ...p,
    ritualSession: {
      ...session,
      paused: true,
      phaseStartedAt: now,
      phaseDurationSeconds: remaining,
      phaseEndsAt: null,
      remainingSeconds: remaining,
      focusElapsedSeconds: elapsed,
    },
  }), true);
  return true;
}

export function addRitualMinutes(minutes = 5): boolean {
  const session = state.profiles[state.activeId].ritualSession;
  if (!session || session.phase !== "focus" || minutes <= 0) return false;
  const extra = Math.round(minutes * 60);
  update((p) => ({
    ...p,
    ritualSession: {
      ...session,
      phaseDurationSeconds: session.phaseDurationSeconds + extra,
      phaseEndsAt: session.phaseEndsAt === null ? null : session.phaseEndsAt + extra * 1000,
      remainingSeconds: session.remainingSeconds + extra,
      focusTargetSeconds: session.focusTargetSeconds + extra,
    },
  }), true);
  return true;
}

export function finishRitualEarly(now = Date.now()): boolean {
  const session = state.profiles[state.activeId].ritualSession;
  if (!session || session.phase === "done") return false;
  update((p) => ({
    ...p,
    ritualSession: {
      ...session,
      phase: "done",
      phaseStartedAt: now,
      phaseDurationSeconds: 0,
      phaseEndsAt: null,
      remainingSeconds: 0,
      paused: false,
      focusElapsedSeconds: ritualElapsedSeconds(session, now),
    },
  }), true);
  return true;
}

export function saveSessionSlip(reflection: string, signoff: string, now = Date.now()): SessionSlip | undefined {
  const profile = state.profiles[state.activeId];
  const session = profile.ritualSession;
  if (!session) return undefined;
  const prior = profile.sessionSlips.find((slip) => slip.ritualId === session.id);
  if (prior) return prior;

  const activity = session.activityId ? findActivity(profile, session.activityId) : undefined;
  const durationSeconds = ritualElapsedSeconds(session, now);
  const durationMinutes = Math.round(durationSeconds / 60);
  const date = dayKey(new Date(now));
  const completion: Completion = {
    id: newId(),
    activityId: session.activityId ?? "manual-focus",
    title: session.title,
    domain: session.domain,
    minutes: Math.max(1, durationMinutes),
    xp: xpFor(Math.max(1, durationMinutes), activity?.effort ?? 2),
    date,
    at: now,
    reflection: reflection.trim() || undefined,
  };
  const slip: SessionSlip = {
    id: newId(),
    ritualId: session.id,
    completionId: completion.id,
    ...(session.activityId ? { activityId: session.activityId } : {}),
    title: session.title,
    domain: session.domain,
    areaName: session.areaName,
    date,
    durationSeconds,
    durationMinutes,
    reflection: reflection.trim() || undefined,
    signoff,
    at: now,
  };
  const logs: HealthLog[] = [
    { id: newId(), kind: "study", minutes: Math.max(1, durationMinutes), date, note: session.title, at: now },
    ...(session.shortBreakCompleted ? [{ id: newId(), kind: "break" as const, minutes: 5, date, note: "Quiet Desk short break", at: now }] : []),
  ];
  update((p) => ({
    ...p,
    completions: [...p.completions, completion],
    healthLogs: [...(p.healthLogs ?? []), ...logs],
    sessionSlips: [...p.sessionSlips, slip],
    ritualSession: null,
    session: session.activityId && p.session?.activityId === session.activityId ? null : p.session,
  }), true);
  return slip;
}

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

export function finishOnboarding() {
  commit({ ...state, onboarded: true, activeId: "me" });
  update((p) => replanned(p));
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
