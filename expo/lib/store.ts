import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { useNow } from "@/components/native/useNow";

import { library } from "./activities";
import { getChapterKeepsakes, getGoalChapterState, normalizeChapterLength, resolveGoalIdForDomain } from "./chapters";
import { getDomain } from "./domains";
import { buildPlan, dayKey, findSwapCandidate, inferDomainsFromGoal, milestones, xpFor, type Milestone } from "./engine";
import { ctxFor, defaultModules, defaultPrefs, emptyProfile, makeSamples } from "./samples";
import { DEFAULT_WIND_DOWN_CHECKLIST } from "./sleep";
import type {
  Activity,
  AppState,
  ChapterKeepsake,
  ChapterLength,
  Completion,
  CompletionSource,
  CompletionSourceKind,
  Exam,
  Goal,
  HealthLog,
  Prefs,
  Profile,
  ProjectChecklistItem,
  ResetReflection,
  Review,
  SavingsGoal,
  SleepEntry,
  SpendingEntry,
  ToolTimerState,
  TopicConfidence,
  WindDownItem,
} from "./types";

const KEY = "lifemaxxing.state.v1";
const RUNS_KEY = "lifemaxxing.runs.v1";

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
          // Phase 4 optional tool records load safely for pre-existing profiles.
          p.exams ??= [];
          p.windDownChecklist ??= DEFAULT_WIND_DOWN_CHECKLIST.map((item) => ({ ...item }));
          p.sleepEntries ??= [];
          p.toolTimer ??= null;
          // Phase 5 optional tool records load safely for pre-existing profiles.
          p.spendingEntries ??= [];
          p.savingsGoal ??= null;
          p.resetReflections ??= [];
          p.projectChecklists ??= {};
          // Chapter map, Explore feedback, and rewards defaults for existing profiles.
          p.prefs.gameFeatures ??= true;
          p.moreLikeThis ??= [];
          p.tooHard ??= [];
          p.weeklySideQuest ??= null;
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
const getActiveProfile = () => state.profiles[state.activeId];
export function useProfile(): Profile {
  // Subscribe to the active profile's identity, so changes to other profiles
  // do not trigger a render in screens that only read the active profile.
  return useSyncExternalStore(subscribe, getActiveProfile, getActiveProfile);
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
  update((p) => ({ ...p, returnDismissedOn: today(), freshStartDismissedOn: today() }));
}

export function startLightReturn() {
  update((p) => replanned({ ...p, returnDismissedOn: today(), freshStartDismissedOn: today(), lighter: { ...p.lighter, [today()]: true } }));
}

export function dismissFreshStart() {
  update((p) => ({ ...p, freshStartDismissedOn: today(), returnDismissedOn: today() }));
}

export function dismissActivity(id: string) {
  update((p) => replanned({ ...p, dismissed: [...new Set([...p.dismissed, id])], plan: { ...p.plan, [today()]: (p.plan[today()] ?? []).filter((x) => x !== id) } }));
}
export function restoreDismissed(id: string) {
  update((p) => ({ ...p, dismissed: p.dismissed.filter((x) => x !== id) }));
}

export function markMoreLikeThis(id: string) {
  update((p) => ({
    ...p,
    moreLikeThis: [...new Set([...(p.moreLikeThis ?? []), id])],
    tooHard: (p.tooHard ?? []).filter((x) => x !== id),
    dismissed: p.dismissed.filter((x) => x !== id),
  }));
}
export function unmarkMoreLikeThis(id: string) {
  update((p) => ({ ...p, moreLikeThis: (p.moreLikeThis ?? []).filter((x) => x !== id) }));
}

export function markTooHard(id: string) {
  update((p) =>
    replanned({
      ...p,
      tooHard: [...new Set([...(p.tooHard ?? []), id])],
      moreLikeThis: (p.moreLikeThis ?? []).filter((x) => x !== id),
      plan: { ...p.plan, [today()]: (p.plan[today()] ?? []).filter((x) => x !== id) },
    }),
  );
}
export function restoreTooHard(id: string) {
  update((p) => ({ ...p, tooHard: (p.tooHard ?? []).filter((x) => x !== id) }));
}

export function resetExploreFeedback(): { dismissed: string[]; moreLikeThis: string[]; tooHard: string[] } {
  const p = state.profiles[state.activeId];
  const prev = {
    dismissed: [...p.dismissed],
    moreLikeThis: [...(p.moreLikeThis ?? [])],
    tooHard: [...(p.tooHard ?? [])],
  };
  update((x) => replanned({ ...x, dismissed: [], moreLikeThis: [], tooHard: [] }));
  return prev;
}
export function restoreExploreFeedback(prev: { dismissed: string[]; moreLikeThis: string[]; tooHard: string[] }) {
  update((x) => replanned({ ...x, dismissed: prev.dismissed, moreLikeThis: prev.moreLikeThis, tooHard: prev.tooHard }));
}

export function setGoalChapterLength(goalId: string, length: ChapterLength) {
  const normalized = normalizeChapterLength(length);
  update((p) => ({
    ...p,
    goals: p.goals.map((g) => (g.id === goalId ? { ...g, chapterLength: normalized } : g)),
  }));
}

export function setWeeklySideQuest(weekStart: string, activityId: string) {
  update((p) => ({ ...p, weeklySideQuest: { weekStart, activityId, dismissed: false } }));
}
export function dismissWeeklySideQuest(weekStart: string) {
  update((p) => ({
    ...p,
    weeklySideQuest: { weekStart, activityId: p.weeklySideQuest?.activityId ?? "", dismissed: true },
  }));
}
export function restoreWeeklySideQuest(prev: Profile["weeklySideQuest"]) {
  update((p) => ({ ...p, weeklySideQuest: prev ?? null }));
}

const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const toggleFavourite = (id: string) => update((p) => ({ ...p, favourites: toggled(p.favourites, id) }));
export const toggleSaved = (id: string) => update((p) => ({ ...p, saved: toggled(p.saved, id) }));

export type CompleteResult = {
  completion: Completion;
  earned: Milestone[];
  levelUp: number | null;
  chapterCompleted: ChapterKeepsake | null;
};

export function completeActivity(id: string, reflection?: string, opts?: { goalId?: string }): CompleteResult | undefined {
  const p = state.profiles[state.activeId];
  const a = findActivity(p, id);
  if (!a) return undefined;
  const day = today();
  const goalId = resolveGoalIdForDomain(p.goals, a.domain, opts?.goalId);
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
    goalId,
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

  let chapterCompleted: ChapterKeepsake | null = null;
  if (goalId) {
    const goal = p.goals.find((g) => g.id === goalId);
    if (goal) {
      const chBefore = getGoalChapterState(goal, p.completions).completedChapters;
      const chAfter = getGoalChapterState(goal, completions).completedChapters;
      if (chAfter > chBefore) {
        chapterCompleted = getChapterKeepsakes([goal], completions)[0] ?? null;
      }
    }
  }

  update((x) => ({ ...x, completions, session: x.session?.activityId === id ? null : x.session }));
  return { completion, earned, levelUp, chapterCompleted };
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

export function restoreHealthLog(log: HealthLog) {
  update((p) => {
    const current = p.healthLogs ?? [];
    if (current.some((x) => x.id === log.id)) return p;
    return { ...p, healthLogs: [...current, log] };
  });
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

/** Creates a completion linked to a tool record at most once (never counts twice). */
export function recordLinkedCompletion(input: {
  source: CompletionSource;
  activityId: string;
  title: string;
  domain: string;
  minutes: number;
  effort?: 1 | 2 | 3;
  date?: string;
  reflection?: string;
  goalId?: string;
}): Completion | undefined {
  let created: Completion | undefined;
  update((p) => {
    const existing = p.completions.find(
      (c) => c.source?.kind === input.source.kind && c.source?.id === input.source.id,
    );
    if (existing) {
      created = existing;
      return p;
    }
    const mins = Math.max(1, Math.round(input.minutes));
    const goalId = resolveGoalIdForDomain(p.goals, input.domain, input.goalId);
    const completion: Completion = {
      id: newId(),
      activityId: input.activityId,
      title: input.title,
      domain: input.domain,
      minutes: mins,
      xp: xpFor(mins, input.effort ?? 2),
      date: input.date ?? today(),
      at: Date.now(),
      reflection: input.reflection?.trim() || undefined,
      source: input.source,
      goalId,
    };
    created = completion;
    return { ...p, completions: [...p.completions, completion] };
  });
  return created;
}

/** Removes any completion (and matching health log) linked to a deleted source record. */
export function removeCompletionBySource(kind: CompletionSourceKind, sourceId: string) {
  update((p) => ({
    ...p,
    completions: p.completions.filter((c) => !(c.source?.kind === kind && c.source?.id === sourceId)),
    healthLogs: (p.healthLogs ?? []).filter((h) => h.sourceId !== sourceId),
  }));
}

export function saveExam(exam: Exam) {
  update((p) => {
    const current = p.exams ?? [];
    const exists = current.some((e) => e.id === exam.id);
    return {
      ...p,
      exams: exists ? current.map((e) => (e.id === exam.id ? exam : e)) : [...current, exam],
    };
  });
}

export function deleteExam(examId: string) {
  update((p) => ({ ...p, exams: (p.exams ?? []).filter((e) => e.id !== examId) }));
}

export function setTopicConfidence(examId: string, topicId: string, confidence: TopicConfidence) {
  update((p) => ({
    ...p,
    exams: (p.exams ?? []).map((e) =>
      e.id === examId
        ? { ...e, topics: e.topics.map((t) => (t.id === topicId ? { ...t, confidence } : t)) }
        : e,
    ),
  }));
}

export function setWindDownChecklist(items: WindDownItem[]) {
  update((p) => ({ ...p, windDownChecklist: items }));
}

export function toggleWindDownItem(id: string) {
  update((p) => {
    const base = p.windDownChecklist ?? DEFAULT_WIND_DOWN_CHECKLIST.map((x) => ({ ...x }));
    return { ...p, windDownChecklist: base.map((item) => (item.id === id ? { ...item, done: !item.done } : item)) };
  });
}

export function resetWindDownChecklist() {
  update((p) => {
    const base = p.windDownChecklist ?? DEFAULT_WIND_DOWN_CHECKLIST.map((x) => ({ ...x }));
    return { ...p, windDownChecklist: base.map((item) => ({ ...item, done: false })) };
  });
}

export function addSleepEntry(entry: Omit<SleepEntry, "id" | "at">): SleepEntry {
  const created: SleepEntry = { ...entry, id: newId(), at: Date.now() };
  update((p) => ({
    ...p,
    sleepEntries: [created, ...(p.sleepEntries ?? [])],
    healthLogs: [
      ...(p.healthLogs ?? []),
      {
        id: newId(),
        kind: "sleep",
        minutes: created.minutes,
        date: created.date,
        note: created.note,
        at: created.at,
        sourceId: created.id,
      },
    ],
  }));
  return created;
}

export function deleteSleepEntry(id: string) {
  update((p) => ({
    ...p,
    sleepEntries: (p.sleepEntries ?? []).filter((x) => x.id !== id),
    healthLogs: (p.healthLogs ?? []).filter((h) => h.sourceId !== id),
  }));
}

export function setWindDownReminder(time: string | undefined, notificationId: string | undefined) {
  update((p) => ({
    ...p,
    windDownReminderTime: time,
    windDownReminderId: notificationId,
  }));
}

export function setToolTimer(timer: ToolTimerState | null) {
  update((p) => ({ ...p, toolTimer: timer }));
}

export function addSpendingEntry(input: Omit<SpendingEntry, "id" | "at">): SpendingEntry {
  const created: SpendingEntry = { ...input, id: newId(), at: Date.now() };
  update((p) => ({ ...p, spendingEntries: [created, ...(p.spendingEntries ?? [])] }));
  return created;
}

export function deleteSpendingEntry(id: string) {
  update((p) => ({ ...p, spendingEntries: (p.spendingEntries ?? []).filter((e) => e.id !== id) }));
}

export function saveSavingsGoal(goal: SavingsGoal) {
  update((p) => ({ ...p, savingsGoal: goal }));
}

export function clearSavingsGoal() {
  update((p) => ({ ...p, savingsGoal: null }));
}

export function addResetReflection(input: { text: string; minutes: number; date?: string }): ResetReflection {
  const created: ResetReflection = {
    id: newId(),
    text: input.text.trim(),
    minutes: input.minutes,
    date: input.date ?? today(),
    at: Date.now(),
  };
  update((p) => ({ ...p, resetReflections: [created, ...(p.resetReflections ?? [])] }));
  return created;
}

export function deleteResetReflection(id: string) {
  update((p) => ({ ...p, resetReflections: (p.resetReflections ?? []).filter((r) => r.id !== id) }));
}

export function setProjectChecklist(goalId: string, items: ProjectChecklistItem[]) {
  update((p) => ({
    ...p,
    projectChecklists: { ...(p.projectChecklists ?? {}), [goalId]: items },
  }));
}

export function updateGoalNextAction(goalId: string, nextAction: string) {
  update((p) => ({
    ...p,
    goals: p.goals.map((g) => (g.id === goalId ? { ...g, nextAction: nextAction.trim() } : g)),
  }));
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

/** Leaves setup and opens the user's own profile (never an example person). */
export function skipOnboarding() {
  const me = state.profiles.me ?? emptyProfile("me", defaultPrefs());
  const next = me.prefs.domains.length ? replanned(me) : me;
  commit({ ...state, onboarded: true, activeId: "me", profiles: { ...state.profiles, me: next } });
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

/** Removes the person's own profile and everything in it, including saved GPS runs. */
export function eraseMine() {
  const { me: _gone, ...rest } = state.profiles;
  commit({ onboarded: false, activeId: "scholar", profiles: rest });
  AsyncStorage.removeItem(RUNS_KEY).catch(() => {});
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
      sleepEntries: [],
      toolTimer: null,
      resetReflections: [],
      spendingEntries: [],
      savingsGoal: null,
      exams: [],
      projectChecklists: {},
      moreLikeThis: [],
      tooHard: [],
      weeklySideQuest: null,
      freshStartDismissedOn: undefined,
    }),
  );
  AsyncStorage.removeItem(RUNS_KEY).catch(() => {});
}
