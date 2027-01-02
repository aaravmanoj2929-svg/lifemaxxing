import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { LessonId } from "./types";

const STORAGE_KEY = "lifemaxxing.lessons.reviewed.v1";

/**
 * Quiet local record of which lessons were reviewed.
 * Strictly separate from activity completions, XP, streaks, and chapters.
 */
let reviewedSet = new Set<string>();
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        reviewedSet = new Set(parsed.filter((x): x is string => typeof x === "string"));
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

export function isLessonReviewed(id: LessonId | string): boolean {
  return reviewedSet.has(id);
}

export function markLessonReviewed(id: LessonId | string): void {
  if (reviewedSet.has(id)) return;
  const next = new Set(reviewedSet);
  next.add(id);
  reviewedSet = next;
  loaded = true;
  emit();
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...next])).catch(() => {});
}

/** Test-only helper to clear in-memory reviewed state cleanly. */
export function resetReviewedLessonsForTest(): void {
  reviewedSet = new Set();
  loaded = true;
  emit();
}

export function useLessonReviewed(id: LessonId | string | undefined): boolean {
  return useSyncExternalStore(
    subscribe,
    () => (id ? reviewedSet.has(id) : false),
    () => (id ? reviewedSet.has(id) : false),
  );
}
