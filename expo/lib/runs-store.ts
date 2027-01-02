import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { dayKey } from "./engine";
import {
  type ActiveRunState,
  appendPointToRun,
  computeActiveMs,
  formatDistanceLabel,
  pauseActiveRun,
  type Point,
  resumeActiveRun,
  type Run,
} from "./run-math";
import { createSerialQueue } from "./serial-queue";
import { createRunStorage, LEGACY_RUNS_KEY } from "./run-storage";
import { newId, recordLinkedCompletion, removeCompletionBySource } from "./store";

export const RUNS_STORAGE_KEY = LEGACY_RUNS_KEY;
const runStorage = createRunStorage(AsyncStorage);

export type RunsSnapshot = {
  runs: Run[];
  activeRun: ActiveRunState | null;
  screenOffOptIn: boolean;
};

let snapshot: RunsSnapshot = {
  runs: [],
  activeRun: null,
  screenOffOptIn: false,
};
let runsReady = false;
const listeners = new Set<() => void>();
let persistTimer: ReturnType<typeof setTimeout> | undefined;
let persistedSegments: Point[][] | undefined;

function emit() {
  for (const listener of listeners) listener();
}

// Serialize foreground checkpoints and background updates within the JS runtime.
const withStorageLock = createSerialQueue();

function flushToStorage(data: RunsSnapshot): Promise<void> {
  return withStorageLock(async () => {
    try {
      // A newer edit may have arrived while this write waited in the queue.
      const latest = data === snapshot ? data : snapshot;
      await runStorage.write(latest);
      persistedSegments = latest.activeRun?.run.segments;
    } catch {
      // Keep in-memory state responsive if storage briefly fails.
    }
  });
}

function commit(next: RunsSnapshot, immediate = false) {
  snapshot = next;
  emit();
  if (persistTimer) clearTimeout(persistTimer);
  if (immediate) {
    void flushToStorage(next);
  } else {
    persistTimer = setTimeout(() => {
      void flushToStorage(snapshot);
    }, 300);
  }
}

export async function hydrateRuns(): Promise<RunsSnapshot> {
  try {
    const parsed = await runStorage.load();
    if (parsed) {
      snapshot = {
        runs: parsed.runs,
        activeRun: parsed.activeRun ?? null,
        screenOffOptIn: Boolean(parsed.screenOffOptIn),
      };
    }
  } catch {
    // Start cleanly if stored JSON is unreadable.
  } finally {
    runsReady = true;
    emit();
  }
  return snapshot;
}

const initialHydration = hydrateRuns();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useRunsState(): RunsSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}

const getRunHistory = () => snapshot.runs;

/** Screens that only display completed runs need not render on each GPS point. */
export function useRunHistory(): Run[] {
  return useSyncExternalStore(subscribe, getRunHistory, getRunHistory);
}

const getRunResumeKey = () => {
  const active = snapshot.activeRun;
  return active ? `${active.run.id}:${active.status}:${formatDistanceLabel(active.run.metres)}` : "";
};

/** Subscribe only when the displayed resume information changes. */
export function useRunResumeKey(): string {
  return useSyncExternalStore(subscribe, getRunResumeKey, getRunResumeKey);
}

export function useRunsReady(): boolean {
  return useSyncExternalStore(subscribe, () => runsReady, () => runsReady);
}

export function getRunsSnapshot(): RunsSnapshot {
  return snapshot;
}

export function setScreenOffOptIn(enabled: boolean) {
  commit({ ...snapshot, screenOffOptIn: enabled }, true);
}

export function startNewRun(backgroundEnabled = false, now = Date.now()): ActiveRunState {
  const run: Run = {
    id: `run-${newId()}`,
    startedAt: now,
    activeMs: 0,
    metres: 0,
    segments: [[]],
  };
  const activeRun: ActiveRunState = {
    run,
    status: "running",
    segmentStartedAt: now,
    accumulatedMs: 0,
    backgroundEnabled,
    lastSavedAt: now,
  };
  commit({ ...snapshot, activeRun }, true);
  return activeRun;
}

export function recordRunPoint(candidate: Point, forceSave = false): boolean {
  const cur = snapshot.activeRun;
  if (!cur || cur.status !== "running") return false;
  const { run, accepted } = appendPointToRun(cur.run, candidate);
  if (!accepted) return false;
  const now = candidate.at || Date.now();
  const activeMs = computeActiveMs({ ...cur, run }, now);
  const mustPersist = forceSave || now - cur.lastSavedAt >= 10000;
  const nextActive: ActiveRunState = {
    ...cur,
    run: { ...run, activeMs },
    lastSavedAt: mustPersist ? now : cur.lastSavedAt,
  };
  snapshot = { ...snapshot, activeRun: nextActive };
  emit();
  if (mustPersist) void flushToStorage(snapshot);
  return true;
}

/** Forces an immediate snapshot write of the active run (used by the 10-second autosave interval). */
export function saveActiveRunCheckpoint(now = Date.now()) {
  const cur = snapshot.activeRun;
  if (!cur) return;
  // Elapsed time is derived from timestamps while running. Avoid rewriting
  // the full checkpoint when no new GPS points have been recorded.
  if (cur.status === "running" && cur.run.segments === persistedSegments) return;
  const activeMs = computeActiveMs(cur, now);
  commit(
    {
      ...snapshot,
      activeRun: {
        ...cur,
        run: { ...cur.run, activeMs },
        lastSavedAt: now,
      },
    },
    true,
  );
}

export function pauseCurrentRun(now = Date.now()) {
  const cur = snapshot.activeRun;
  if (!cur) return;
  commit({ ...snapshot, activeRun: pauseActiveRun(cur, now) }, true);
}

export function resumeCurrentRun(now = Date.now()) {
  const cur = snapshot.activeRun;
  if (!cur) return;
  commit({ ...snapshot, activeRun: resumeActiveRun(cur, now) }, true);
}

/** Saves the finished active run to history and logs one linked completion under `fitness`. */
export function saveCompletedRun(draft: Run, note?: string, endedAt = Date.now()): Run {
  const finalRun: Run = {
    ...draft,
    endedAt,
    note: note?.trim() || undefined,
  };
  const nextRuns = [finalRun, ...snapshot.runs.filter((r) => r.id !== finalRun.id)];
  commit({ ...snapshot, runs: nextRuns, activeRun: null }, true);

  const minutes = Math.max(1, Math.round(finalRun.activeMs / 60000));
  recordLinkedCompletion({
    source: { kind: "run", id: finalRun.id },
    activityId: "tool-run",
    title: `Run · ${formatDistanceLabel(finalRun.metres)}`,
    domain: "fitness",
    minutes,
    effort: finalRun.metres >= 3000 ? 3 : 2,
    date: dayKey(finalRun.startedAt),
    reflection: finalRun.note,
  });

  return finalRun;
}

export function discardActiveRun() {
  commit({ ...snapshot, activeRun: null }, true);
}

export function deleteSavedRun(runId: string) {
  commit({ ...snapshot, runs: snapshot.runs.filter((r) => r.id !== runId) }, true);
  removeCompletionBySource("run", runId);
}

export function clearAllRuns() {
  const ids = snapshot.runs.map((r) => r.id);
  commit({ runs: [], activeRun: null, screenOffOptIn: snapshot.screenOffOptIn }, true);
  for (const id of ids) removeCompletionBySource("run", id);
}

/** Applies background-delivered points directly against persisted AsyncStorage (safe when JS UI is suspended). */
export async function appendPointsFromBackgroundTask(points: Point[]): Promise<void> {
  if (!points.length) return;
  await initialHydration;
  try {
    await withStorageLock(async () => {
      const persisted = await runStorage.readActive();
      const current = snapshot.activeRun;
      // A paused, finished or replaced run must never be resurrected by a late task.
      if (!current || current.status !== "running" ||
          persisted?.run.id !== current.run.id || persisted.status !== "running") return;

      const lastPointTime = (active: ActiveRunState) => {
        const segment = active.run.segments[active.run.segments.length - 1];
        return segment?.[segment.length - 1]?.at ?? 0;
      };
      // A background runtime may have saved points since the UI last loaded.
      const base = lastPointTime(persisted) > lastPointTime(current) ? persisted : current;
      let run = base.run;
      let changed = false;
      for (const point of points) {
        const result = appendPointToRun(run, point);
        if (result.accepted) {
          run = result.run;
          changed = true;
        }
      }
      if (!changed) return;
      const now = Date.now();
      snapshot = {
        ...snapshot,
        activeRun: {
          ...base,
          run: { ...run, activeMs: computeActiveMs({ ...base, run }, now) },
          lastSavedAt: now,
        },
      };
      const updated = snapshot;
      emit();
      await runStorage.write(updated);
      persistedSegments = updated.activeRun?.run.segments;
    });
  } catch {
    // A later background delivery can retry after a transient storage failure.
  }
}
