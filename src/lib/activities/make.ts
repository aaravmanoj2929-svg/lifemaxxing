import type { Activity, Effort, Level, SourceId } from "../types";

const levelOf: Record<string, Level> = { n: "new", b: "building", e: "experienced" };

/** One activity, written compactly: levels as letters (n new, b building, e experienced). */
export function a(
  id: string,
  domain: string,
  title: string,
  minutes: number,
  effort: Effort,
  levels: string,
  benefit: string,
  steps: string[],
  resources: string[],
  frequency: string,
  done: string,
  reflect?: string,
  source?: SourceId,
): Activity {
  return {
    id,
    domain,
    title,
    minutes,
    effort,
    levels: levels
      .split("")
      .map((l) => levelOf[l])
      .filter((l): l is Level => Boolean(l)),
    benefit,
    steps,
    resources,
    frequency,
    done,
    reflect,
    source,
  };
}
