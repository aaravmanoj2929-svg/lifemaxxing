import { describe, expect, it } from "bun:test";

import {
  type ActiveRunState,
  appendPointToRun,
  computeActiveMs,
  evaluatePoint,
  formatDistanceLabel,
  formatElapsed,
  formatPace,
  haversineMetres,
  paceSecondsPerKm,
  pauseActiveRun,
  projectRouteToSvg,
  resumeActiveRun,
  type Point,
  type Run,
  totalDistanceMetres,
} from "./run-math";

const makeRun = (id = "r1"): Run => ({
  id,
  startedAt: 1000,
  activeMs: 0,
  metres: 0,
  segments: [[]],
});

describe("run math filtering and distance", () => {
  it("computes realistic haversine distance for short outdoor segments", () => {
    const a = { lat: 37.7749, lon: -122.4194 };
    const b = { lat: 37.7758, lon: -122.4194 }; // ~100 m north
    const d = haversineMetres(a, b);
    expect(d).toBeGreaterThan(95);
    expect(d).toBeLessThan(105);
  });

  it("rejects bad accuracy (>25 m), tiny jitter (<3 m), and impossible speed (>12 m/s)", () => {
    const start: Point = { lat: 37.7749, lon: -122.4194, accuracy: 8, at: 1000 };
    const badAccuracy: Point = { lat: 37.7751, lon: -122.4194, accuracy: 30, at: 5000 };
    const jitter: Point = { lat: 37.77491, lon: -122.4194, accuracy: 5, at: 3000 }; // ~1.1 m
    const teleport: Point = { lat: 37.7769, lon: -122.4194, accuracy: 6, at: 3000 }; // ~222 m in 2 s = 111 m/s
    const good: Point = { lat: 37.7751, lon: -122.4194, accuracy: 8, at: 10000 }; // ~22 m in 9 s

    expect(evaluatePoint(undefined, badAccuracy).accepted).toBe(false);
    expect(evaluatePoint(start, jitter)).toEqual({ accepted: false, distanceMetres: 0, reason: "small_move" });
    expect(evaluatePoint(start, teleport)).toEqual({ accepted: false, distanceMetres: 0, reason: "speed" });
    const ok = evaluatePoint(start, good);
    expect(ok.accepted).toBe(true);
    expect(ok.distanceMetres).toBeGreaterThan(20);
    expect(ok.distanceMetres).toBeLessThan(25);
  });

  it("does not add distance across paused segments and excludes pause duration from activeMs", () => {
    const p1: Point = { lat: 37.7749, lon: -122.4194, accuracy: 5, at: 1000 };
    const p2: Point = { lat: 37.7754, lon: -122.4194, accuracy: 5, at: 21000 }; // ~55.6 m in 20 s
    let run = makeRun();
    run = appendPointToRun(run, p1).run;
    run = appendPointToRun(run, p2).run;
    const distBeforePause = run.metres;

    let active: ActiveRunState = {
      run,
      status: "running",
      segmentStartedAt: 1000,
      accumulatedMs: 0,
      backgroundEnabled: false,
      lastSavedAt: 1000,
    };

    active = pauseActiveRun(active, 21000);
    expect(active.status).toBe("paused");
    expect(computeActiveMs(active, 121000)).toBe(20000); // 100 s pause excluded

    // Resume 100 s later at a different location (e.g., rode the bus while paused).
    active = resumeActiveRun(active, 121000);
    expect(active.run.segments.length).toBe(2);
    const afterResume: Point = { lat: 37.7854, lon: -122.4194, accuracy: 5, at: 122000 };
    const nextRun = appendPointToRun(active.run, afterResume).run;
    expect(nextRun.metres).toBeCloseTo(distBeforePause, 4);
    expect(totalDistanceMetres(nextRun.segments)).toBeCloseTo(distBeforePause, 4);
    expect(computeActiveMs(active, 131000)).toBe(30000);
  });

  it("shows pace only after 50 m and formats labels cleanly", () => {
    expect(paceSecondsPerKm(10000, 49.9)).toBeNull();
    expect(formatPace(null)).toBe("--:-- /km");
    const pace = paceSecondsPerKm(300000, 1000);
    expect(pace).toBeCloseTo(300, 2);
    expect(formatPace(pace)).toBe("5:00 /km");
    expect(formatElapsed(3665000)).toBe("1:01:05");
    expect(formatDistanceLabel(420)).toBe("420 m");
    expect(formatDistanceLabel(2400)).toBe("2.40 km");
  });

  it("projects routes into SVG preserving bounds and segments", () => {
    const segs: Point[][] = [
      [
        { lat: 37.7749, lon: -122.4194, accuracy: 5, at: 1 },
        { lat: 37.7759, lon: -122.4194, accuracy: 5, at: 2 },
      ],
      [
        { lat: 37.7765, lon: -122.4184, accuracy: 5, at: 3 },
        { lat: 37.777, lon: -122.418, accuracy: 5, at: 4 },
      ],
    ];
    const proj = projectRouteToSvg(segs, 300, 180, 16);
    expect(proj.pointCount).toBe(4);
    expect(proj.polylines.length).toBe(2);
    expect(proj.start).toBeDefined();
    expect(proj.end).toBeDefined();
  });
});
