import { library } from "@/lib/activities";
import { domains, sources } from "@/lib/domains";
import type { Activity, Domain } from "@/lib/types";

/** Built-in, public catalog only. Personal plans and progress live on each phone and are never reachable here. */
export const areas = domains;
export const activities = library;
export const areaIds = new Set(domains.map((d) => d.id));

export const toAreaJson = (d: Domain) => ({
  id: d.id,
  name: d.name,
  summary: d.blurb,
  includes: [...d.includes],
  exampleGoals: [...d.goals],
  activityCount: library.filter((a) => a.domain === d.id).length,
});

export const toActivitySummaryJson = (a: Activity) => ({
  id: a.id,
  area: a.domain,
  title: a.title,
  minutes: a.minutes,
  effort: a.effort,
  benefit: a.benefit,
});

export const toActivityJson = (a: Activity) => {
  const src = a.source ? sources[a.source] : undefined;
  return {
    ...toActivitySummaryJson(a),
    levels: [...a.levels],
    steps: [...a.steps],
    resources: [...a.resources],
    doneWhen: a.done,
    reflection: a.reflect ?? null,
    frequency: a.frequency ?? null,
    source: src ? { title: src.title, by: src.by, url: src.url } : null,
  };
};
