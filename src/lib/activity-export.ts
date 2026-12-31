import type { Completion, HealthLog } from "./types";

export function activityExportRows(completions: Completion[], healthLogs: HealthLog[]) {
  return {
    completions: completions.map((x) => ({
      id: x.id,
      activityId: x.activityId,
      title: x.title,
      domain: x.domain,
      minutes: x.minutes,
      xp: x.xp,
      date: x.date,
      reflection: x.reflection ?? "",
    })),
    healthLogs: healthLogs.map((x) => ({
      id: x.id,
      kind: x.kind,
      minutes: x.minutes ?? "",
      value: x.value ?? "",
      date: x.date,
      note: x.note ?? "",
    })),
  };
}

export function formatActivityJson(completions: Completion[], healthLogs: HealthLog[]): string {
  return JSON.stringify(activityExportRows(completions, healthLogs), null, 2);
}

export function formatActivityCsv(completions: Completion[], healthLogs: HealthLog[]): string {
  const rows = [
    ["type", "id", "activity", "title", "domain_or_kind", "minutes", "xp_or_value", "date", "note"],
  ];
  for (const x of completions)
    rows.push([
      "completion",
      x.id,
      x.activityId,
      x.title,
      x.domain,
      String(x.minutes),
      String(x.xp),
      x.date,
      x.reflection ?? "",
    ]);
  for (const x of healthLogs)
    rows.push([
      "health",
      x.id,
      "",
      "",
      x.kind,
      String(x.minutes ?? ""),
      String(x.value ?? ""),
      x.date,
      x.note ?? "",
    ]);
  return rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll(`"`, `""`)}"`).join(","))
    .join("\n");
}
