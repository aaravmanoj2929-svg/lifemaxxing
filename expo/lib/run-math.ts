export type Point = {
  lat: number;
  lon: number;
  accuracy: number;
  at: number;
};

export type Run = {
  id: string;
  startedAt: number;
  endedAt?: number;
  activeMs: number;
  metres: number;
  note?: string;
  segments: Point[][];
};

export type ActiveRunState = {
  run: Run;
  status: "running" | "paused";
  /** Timestamp when the current active running segment began; null while paused. */
  segmentStartedAt: number | null;
  /** Accumulated active milliseconds from prior completed segments. */
  accumulatedMs: number;
  /** Whether the user opted in to screen-off tracking for this run. */
  backgroundEnabled: boolean;
  lastSavedAt: number;
};

export const RUN_MAX_ACCURACY_M = 25;
export const RUN_MAX_SPEED_MPS = 12;
export const RUN_MIN_MOVE_M = 3;
export const RUN_PACE_MIN_METRES = 50;

const EARTH_RADIUS_M = 6371000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle haversine distance in metres between two WGS84 coordinates. */
export function haversineMetres(a: Pick<Point, "lat" | "lon">, b: Pick<Point, "lat" | "lon">): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** True when a GPS reading meets accuracy and coordinate validity rules. */
export function isUsableAccuracy(p: Point): boolean {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lon) &&
    Number.isFinite(p.accuracy) &&
    Number.isFinite(p.at) &&
    p.accuracy >= 0 &&
    p.accuracy <= RUN_MAX_ACCURACY_M
  );
}

/**
 * Evaluates a candidate GPS point against the latest point in the current segment.
 * Rejects points with accuracy worse than 25 m, movement under 3 m, or speed above 12 m/s.
 */
export function evaluatePoint(
  prev: Point | undefined,
  candidate: Point,
): { accepted: boolean; distanceMetres: number; reason?: "accuracy" | "time" | "small_move" | "speed" } {
  if (!isUsableAccuracy(candidate)) {
    return { accepted: false, distanceMetres: 0, reason: "accuracy" };
  }
  if (!prev) {
    return { accepted: true, distanceMetres: 0 };
  }
  const dtSec = (candidate.at - prev.at) / 1000;
  if (dtSec <= 0) {
    return { accepted: false, distanceMetres: 0, reason: "time" };
  }
  const dist = haversineMetres(prev, candidate);
  if (dist < RUN_MIN_MOVE_M) {
    return { accepted: false, distanceMetres: 0, reason: "small_move" };
  }
  const speed = dist / dtSec;
  if (speed > RUN_MAX_SPEED_MPS) {
    return { accepted: false, distanceMetres: 0, reason: "speed" };
  }
  return { accepted: true, distanceMetres: dist };
}

/** Total distance in metres across segments; gaps between segments add zero distance. */
export function totalDistanceMetres(segments: Point[][]): number {
  let total = 0;
  for (const seg of segments) {
    for (let i = 1; i < seg.length; i++) {
      total += haversineMetres(seg[i - 1], seg[i]);
    }
  }
  return total;
}

/** Appends a GPS point into the last segment of a run if it passes all filters. */
export function appendPointToRun(run: Run, candidate: Point): { run: Run; accepted: boolean } {
  const segments = run.segments.length ? run.segments : [[]];
  const lastSeg = segments[segments.length - 1];
  const prev = lastSeg[lastSeg.length - 1];
  const result = evaluatePoint(prev, candidate);
  if (!result.accepted) return { run, accepted: false };

  const nextLastSeg = [...lastSeg, candidate];
  const nextSegments = [...segments.slice(0, -1), nextLastSeg];
  return {
    accepted: true,
    run: {
      ...run,
      segments: nextSegments,
      metres: run.metres + result.distanceMetres,
    },
  };
}

/** Active elapsed milliseconds derived from timestamps, excluding paused intervals. */
export function computeActiveMs(active: ActiveRunState, now = Date.now()): number {
  if (active.status === "paused" || active.segmentStartedAt == null) {
    return Math.max(0, active.accumulatedMs);
  }
  return Math.max(0, active.accumulatedMs + Math.max(0, now - active.segmentStartedAt));
}

/** Starts a pause: freezes activeMs from timestamps. */
export function pauseActiveRun(active: ActiveRunState, now = Date.now()): ActiveRunState {
  if (active.status === "paused") return active;
  const elapsed = computeActiveMs(active, now);
  return {
    ...active,
    status: "paused",
    segmentStartedAt: null,
    accumulatedMs: elapsed,
    run: { ...active.run, activeMs: elapsed },
    lastSavedAt: now,
  };
}

/** Resumes a paused run: starts a brand new segment so paused travel adds no distance. */
export function resumeActiveRun(active: ActiveRunState, now = Date.now()): ActiveRunState {
  if (active.status === "running") return active;
  const segments = active.run.segments;
  const lastSeg = segments[segments.length - 1];
  const nextSegments = !lastSeg || lastSeg.length > 0 ? [...segments, []] : segments;
  return {
    ...active,
    status: "running",
    segmentStartedAt: now,
    run: { ...active.run, segments: nextSegments },
    lastSavedAt: now,
  };
}

/** Pace in seconds per km, or null before 50 m have been recorded. */
export function paceSecondsPerKm(activeMs: number, metres: number): number | null {
  if (metres < RUN_PACE_MIN_METRES || activeMs <= 0) return null;
  const sec = activeMs / 1000;
  const km = metres / 1000;
  return sec / km;
}

export function formatPace(secPerKm: number | null): string {
  if (secPerKm == null || !Number.isFinite(secPerKm) || secPerKm <= 0) return "--:-- /km";
  const rounded = Math.round(secPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")} /km`;
}

export function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDistanceLabel(metres: number): string {
  const safe = Math.max(0, metres);
  if (safe < 1000) return `${Math.round(safe)} m`;
  const km = safe / 1000;
  return `${km.toFixed(2)} km`;
}

export type SvgRouteProjection = {
  polylines: string[];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  pointCount: number;
};

/**
 * Projects GPS segments into an SVG viewport while preserving geographic aspect ratio
 * using a cosine-latitude equirectangular scale and uniform fit.
 */
export function projectRouteToSvg(
  segments: Point[][],
  width: number,
  height: number,
  pad = 16,
): SvgRouteProjection {
  const allPts: Point[] = [];
  for (const seg of segments) {
    for (const pt of seg) allPts.push(pt);
  }
  if (!allPts.length) return { polylines: [], pointCount: 0 };

  const meanLat = allPts.reduce((s, p) => s + p.lat, 0) / allPts.length;
  const lonScale = Math.max(0.2, Math.cos(toRad(meanLat)));

  const xs = allPts.map((p) => p.lon * lonScale);
  const ys = allPts.map((p) => p.lat);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const innerW = Math.max(1, width - pad * 2);
  const innerH = Math.max(1, height - pad * 2);
  const scale = Math.min(innerW / spanX, innerH / spanY);

  const drawW = spanX * scale;
  const drawH = spanY * scale;
  const offsetX = pad + (innerW - drawW) / 2;
  const offsetY = pad + (innerH - drawH) / 2;

  const mapPoint = (p: Point) => ({
    x: Number((offsetX + (p.lon * lonScale - minX) * scale).toFixed(1)),
    y: Number((offsetY + (maxY - p.lat) * scale).toFixed(1)),
  });

  if (allPts.length === 1) {
    const center = { x: width / 2, y: height / 2 };
    return { polylines: [], start: center, end: center, pointCount: 1 };
  }

  const polylines = segments
    .filter((seg) => seg.length >= 2)
    .map((seg) =>
      seg
        .map(mapPoint)
        .map((pt) => `${pt.x},${pt.y}`)
        .join(" "),
    );

  return {
    polylines,
    start: mapPoint(allPts[0]),
    end: mapPoint(allPts[allPts.length - 1]),
    pointCount: allPts.length,
  };
}
