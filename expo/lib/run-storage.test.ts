import { describe, expect, test } from "bun:test";

import {
  ACTIVE_RUN_KEY,
  createRunStorage,
  LEGACY_RUNS_KEY,
  RUN_HISTORY_KEY,
  type RunData,
} from "./run-storage";

function memoryStorage() {
  const values = new Map<string, string>();
  const writes: string[] = [];
  return {
    values,
    writes,
    async getItem(key: string) {
      return values.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      writes.push(key);
      values.set(key, value);
    },
    async removeItem(key: string) {
      values.delete(key);
    },
  };
}

describe("run storage", () => {
  test("migrates legacy data and writes history only when it changes", async () => {
    const storage = memoryStorage();
    const data: RunData = {
      runs: [{ id: "one", startedAt: 1, activeMs: 2, metres: 3, segments: [] }],
      activeRun: null,
      screenOffOptIn: true,
    };
    storage.values.set(LEGACY_RUNS_KEY, JSON.stringify(data));
    const store = createRunStorage(storage);
    const loaded = (await store.load())!;
    expect(loaded).toEqual(data);
    await store.write(loaded);
    expect(storage.values.has(LEGACY_RUNS_KEY)).toBe(false);
    expect(storage.writes).toEqual([RUN_HISTORY_KEY, ACTIVE_RUN_KEY]);
    storage.writes.length = 0;
    await store.write({ ...loaded, screenOffOptIn: false });
    expect(storage.writes).toEqual([ACTIVE_RUN_KEY]);
    expect(await createRunStorage(storage).load()).toEqual({ ...data, screenOffOptIn: false });
  });

  test("keeps legacy data if migration fails before the active record is written", async () => {
    const storage = memoryStorage();
    const data: RunData = { runs: [], activeRun: null, screenOffOptIn: false };
    storage.values.set(LEGACY_RUNS_KEY, JSON.stringify(data));
    const failing = {
      ...storage,
      async setItem(key: string, value: string) {
        if (key === ACTIVE_RUN_KEY) throw new Error("storage unavailable");
        await storage.setItem(key, value);
      },
    };
    const store = createRunStorage(failing);
    await expect(store.write(data)).rejects.toThrow("storage unavailable");
    expect(await createRunStorage(storage).load()).toEqual(data);
  });
});
