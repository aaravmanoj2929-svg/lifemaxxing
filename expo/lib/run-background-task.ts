import { Platform } from "react-native";

import type { Point } from "./run-math";
import { appendPointsFromBackgroundTask } from "./runs-store";

export const RUN_LOCATION_TASK = "LIFEMAXXING_RUN_LOCATION_TASK";

type LocationPayload = {
  locations?: {
    coords: { latitude: number; longitude: number; accuracy: number | null };
    timestamp: number;
  }[];
};

let taskDefined = false;

/**
 * Registers the expo-task-manager background location task once on native runtimes.
 * Safe no-op on web or when the native module isn't linked (e.g., Expo Go).
 */
export function ensureRunBackgroundTaskDefined(): boolean {
  if (Platform.OS === "web") return false;
  if (taskDefined) return true;
  try {
    // Lazy-require keeps web bundles and unit test environments free of native imports.
    const TaskManager = require("expo-task-manager") as {
      defineTask: (name: string, fn: (body: { data?: LocationPayload; error?: unknown }) => Promise<void> | void) => void;
    };
    TaskManager.defineTask(RUN_LOCATION_TASK, async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      const pts: Point[] = data.locations.map((loc) => ({
        lat: loc.coords.latitude,
        lon: loc.coords.longitude,
        accuracy: loc.coords.accuracy ?? 999,
        at: loc.timestamp || Date.now(),
      }));
      await appendPointsFromBackgroundTask(pts);
    });
    taskDefined = true;
    return true;
  } catch {
    return false;
  }
}

export async function startScreenOffTracking(): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === "web") {
    return { ok: false, reason: "Available in the phone app." };
  }
  if (!ensureRunBackgroundTaskDefined()) {
    return { ok: false, reason: "Background tracking needs a development build with location enabled." };
  }
  try {
    const Location = require("expo-location") as typeof import("expo-location");
    const started = await Location.hasStartedLocationUpdatesAsync(RUN_LOCATION_TASK);
    if (started) return { ok: true };
    await Location.startLocationUpdatesAsync(RUN_LOCATION_TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      distanceInterval: 3,
      timeInterval: 2000,
      deferredUpdatesInterval: 5000,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "LifeMaxxing run tracking",
        notificationBody: "Recording your route and distance on this device only.",
        notificationColor: "#E06F2C",
      },
    });
    return { ok: true };
  } catch {
    return { ok: false, reason: "Screen-off tracking could not start. Make sure Always location is allowed in Settings." };
  }
}

export async function stopScreenOffTracking(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const Location = require("expo-location") as typeof import("expo-location");
    const started = await Location.hasStartedLocationUpdatesAsync(RUN_LOCATION_TASK);
    if (started) await Location.stopLocationUpdatesAsync(RUN_LOCATION_TASK);
  } catch {
    // Task already stopped or native module unavailable.
  }
}

// Attempt task registration at module import on native so OS background relaunches find the handler immediately.
if (Platform.OS !== "web") {
  ensureRunBackgroundTaskDefined();
}
