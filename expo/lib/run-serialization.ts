import type { ActiveRunState, Point, Run } from "./run-math";

type RunData = { runs: Run[]; activeRun: ActiveRunState | null; screenOffOptIn: boolean };

// Run history and completed GPS segments are immutable. Reuse their JSON when
// checkpointing a changing active run. Weak keys allow old snapshots to be freed.
const historyJson = new WeakMap<Run[], string>();
const segmentJson = new WeakMap<Point[], string>();

function serializeSegment(points: Point[]): string {
  const cached = segmentJson.get(points);
  if (cached !== undefined) return cached;
  const json = JSON.stringify(points);
  segmentJson.set(points, json);
  return json;
}

function appendField(object: object, key: string, valueJson: string): string {
  const json = JSON.stringify(object);
  return `${json.slice(0, -1)}${json.length > 2 ? "," : ""}${JSON.stringify(key)}:${valueJson}}`;
}

/** Produce the same JSON data as JSON.stringify, retaining the existing storage format. */
export function serializeRunData(data: RunData): string {
  let runs = historyJson.get(data.runs);
  if (runs === undefined) {
    runs = JSON.stringify(data.runs);
    historyJson.set(data.runs, runs);
  }
  let active = "null";
  if (data.activeRun) {
    const { run, ...state } = data.activeRun;
    const segments = `[${run.segments.map(serializeSegment).join(",")}]`;
    const runJson = appendField({ ...run, segments: undefined }, "segments", segments);
    active = appendField(state, "run", runJson);
  }
  return `{"runs":${runs},"activeRun":${active},"screenOffOptIn":${JSON.stringify(data.screenOffOptIn)}}`;
}
