import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { createSerialQueue } from "../serial-queue";

const SCANS_KEY = "lifemaxxing.ai.scans.v1";
const MAX_SAVED_SCANS = 10;

export type SavedScanItem = {
  id: string;
  text: string;
  minutes: number;
  done: boolean;
  area?: string;
};

export type SavedScanList = {
  id: string;
  kind: "snap-to-tasks" | "room-reset";
  title: string;
  createdAt: string;
  items: SavedScanItem[];
};

let cache: SavedScanList[] = [];
let loaded = false;
let revision = 0;
const withStorageLock = createSerialQueue();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function persist() {
  const json = JSON.stringify(cache);
  void withStorageLock(() => AsyncStorage.setItem(SCANS_KEY, json)).catch(() => {});
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  const initialRevision = revision;
  AsyncStorage.getItem(SCANS_KEY)
    .then((raw) => {
      if (!raw || revision !== initialRevision) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cache = parsed.slice(0, MAX_SAVED_SCANS) as SavedScanList[];
        emit();
      }
    })
    .catch(() => {});
}

function subscribe(listener: () => void) {
  ensureLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): SavedScanList[] {
  return cache;
}

/** Local Tools-only store for confirmed camera-scan checklists. Never stores photos or alters Today. */
export function useSavedScans(): SavedScanList[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function saveScanList(entry: Omit<SavedScanList, "createdAt">): SavedScanList {
  const full: SavedScanList = {
    ...entry,
    createdAt: new Date().toISOString(),
  };
  cache = [full, ...cache.filter((x) => x.id !== full.id)].slice(0, MAX_SAVED_SCANS);
  loaded = true;
  revision++;
  emit();
  persist();
  return full;
}

export function toggleScanItemDone(listId: string, itemId: string): void {
  revision++;
  cache = cache.map((list) =>
    list.id === listId
      ? {
          ...list,
          items: list.items.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item)),
        }
      : list,
  );
  emit();
  persist();
}

export function deleteScanList(listId: string): void {
  revision++;
  cache = cache.filter((list) => list.id !== listId);
  emit();
  persist();
}

/** Clear saved task text when the person erases their profile. */
export function clearSavedScans(): Promise<void> {
  revision++;
  loaded = true;
  cache = [];
  emit();
  return withStorageLock(() => AsyncStorage.removeItem(SCANS_KEY));
}
