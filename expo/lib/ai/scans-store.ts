import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

const SCANS_KEY = "lifemaxxing.ai.scans.v1";
const MAX_SAVED_SCANS = 12;

export type SavedScanItem = {
  id: string;
  text: string;
  minutes: number;
  done: boolean;
  area?: string;
};

export type SavedScanList = {
  id: string;
  kind: "snap-to-tasks" | "room-reset" | "manual";
  title: string;
  createdAt: string;
  items: SavedScanItem[];
};

let cache: SavedScanList[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function persist() {
  AsyncStorage.setItem(SCANS_KEY, JSON.stringify(cache)).catch(() => {});
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(SCANS_KEY)
    .then((raw) => {
      if (!raw) return;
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

/** Local Tools-only store for confirmed camera-scan and quick checklists. Never stores photos or alters Today. */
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
  emit();
  persist();
  return full;
}

export function toggleScanItemDone(listId: string, itemId: string): void {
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

export function addScanItem(listId: string, item: Omit<SavedScanItem, "done">): void {
  const text = item.text.trim();
  if (!text) return;
  cache = cache.map((list) =>
    list.id === listId
      ? {
          ...list,
          items: [
            ...list.items,
            { ...item, text, minutes: Math.max(1, Math.min(180, Math.round(item.minutes))), done: false },
          ],
        }
      : list,
  );
  emit();
  persist();
}

export function clearDoneScanItems(listId: string): void {
  cache = cache.map((list) =>
    list.id === listId
      ? {
          ...list,
          items: list.items.filter((item) => !item.done),
        }
      : list,
  );
  emit();
  persist();
}

export function deleteScanList(listId: string): void {
  cache = cache.filter((list) => list.id !== listId);
  emit();
  persist();
}
