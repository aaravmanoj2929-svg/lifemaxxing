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
import { serializeRunData } from "./run-serialization";
import { newId, recordLinkedCompletion, removeCompletionBySource } from "./store";

export const RUNS_STORAGE_KEY = "lifemaxxing.runs.v1";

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

function emit() {
  for (const listener of listeners) listener();
}

async function flushToStorage(data: RunsSnapshot) {
  try {
    await AsyncStorage.setItem(RUNS_STORAGE_KEY, serializeRunData(data));
  } catch {
    // Keep in-memory state responsive even if storage briefly fails.
  }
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
    const raw = await AsyncStorage.getItem(RUNS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RunsSnapshot>;
      if (parsed && Array.isArray(parsed.runs)) {
        snapshot = {
          runs: parsed.runs,
          activeRun: parsed.activeRun ?? null,
          screenOffOptIn: Boolean(parsed.screenOffOptIn),
        };
      }
    }
  } catch {
    // Start cleanly if stored JSON is unreadable.
  } finally {
    runsReady = true;
    emit();
  }
  return snapshot;
}

void hydrateRuns();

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
  commit({ ...snapshot, activeRun: nextActive }, mustPersist);
  return true;
}

/** Forces an immediate snapshot write of the active run (used by the 10-second autosave interval). */
export function saveActiveRunCheckpoint(now = Date.now()) {
  const cur = snapshot.activeRun;
  if (!cur) return;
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
  try {
    const raw = await AsyncStorage.getItem(RUNS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<RunsSnapshot>;
    const cur = parsed.activeRun;
    if (!cur || cur.status !== "running") return;
    let run = cur.run;
    let changed = false;
    for (const pt of points) {
      const res = appendPointToRun(run, pt);
      if (res.accepted) {
        run = res.run;
        changed = true;
      }
    }
    if (!changed) return;
    const now = Date.now();
    const nextActive: ActiveRunState = {
      ...cur,
      run: { ...run, activeMs: computeActiveMs({ ...cur, run }, now) },
      lastSavedAt: now,
    };
    const nextSnapshot: RunsSnapshot = {
      runs: Array.isArray(parsed.runs) ? parsed.runs : snapshot.runs,
      activeRun: nextActive,
      screenOffOptIn: Boolean(parsed.screenOffOptIn),
    };
    snapshot = nextSnapshot;
    await AsyncStorage.setItem(RUNS_STORAGE_KEY, serializeRunData(nextSnapshot));
    emit();
  } catch {
    // Ignore background storage read glitches; next point will retry.
  }
}
