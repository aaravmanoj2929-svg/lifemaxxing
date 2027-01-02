import type { ActiveRunState, Run } from "./run-math";

export const LEGACY_RUNS_KEY = "lifemaxxing.runs.v1";
export const RUN_HISTORY_KEY = "lifemaxxing.runs.history.v2";
export const ACTIVE_RUN_KEY = "lifemaxxing.runs.active.v2";

export type RunData = { runs: Run[]; activeRun: ActiveRunState | null; screenOffOptIn: boolean };
type RunHead = Omit<RunData, "runs">;
type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

/** Keep completed routes separate so GPS checkpoints only write the active route. */
export function createRunStorage(storage: Storage) {
  let savedHistory: Run[] | undefined;
  let removeLegacy = true;

  async function load(): Promise<RunData | null> {
    const [head, history] = await Promise.all([
      storage.getItem(ACTIVE_RUN_KEY),
      storage.getItem(RUN_HISTORY_KEY),
    ]);
    if (head && history) {
      try {
        const parsedHead = JSON.parse(head) as RunHead;
        const runs = JSON.parse(history) as Run[];
        if (parsedHead && Array.isArray(runs)) {
          savedHistory = runs;
          return { ...parsedHead, runs };
        }
      } catch {
        /* Try the previous storage format. */
      }
    }
    const legacy = await storage.getItem(LEGACY_RUNS_KEY);
    if (!legacy) return null;
    const parsed = JSON.parse(legacy) as RunData;
    return parsed && Array.isArray(parsed.runs) ? parsed : null;
  }

  async function write(data: RunData): Promise<void> {
    // Write history first. The active record is the marker that migration completed.
    if (savedHistory !== data.runs) {
      await storage.setItem(RUN_HISTORY_KEY, JSON.stringify(data.runs));
      savedHistory = data.runs;
    }
    const { activeRun, screenOffOptIn } = data;
    await storage.setItem(ACTIVE_RUN_KEY, JSON.stringify({ activeRun, screenOffOptIn }));
    if (removeLegacy) {
      try {
        await storage.removeItem(LEGACY_RUNS_KEY);
        removeLegacy = false;
      } catch {
        /* Retry removing the old copy on the next write. */
      }
    }
  }

  async function readActive(): Promise<ActiveRunState | null> {
    const raw = (await storage.getItem(ACTIVE_RUN_KEY)) ?? (await storage.getItem(LEGACY_RUNS_KEY));
    return raw ? ((JSON.parse(raw) as RunHead).activeRun ?? null) : null;
  }

  return { load, write, readActive };
}
